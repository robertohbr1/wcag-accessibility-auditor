import {
  AuditIssue,
  OfficeAccessibilityReport,
  OfficeCheckItem,
  OfficeDocumentFormat,
  WcagLevel,
} from '../types/audit';
import { calculateAccessibilityScore } from './audit-score';
import { resolveComplianceReferences } from './compliance-profiles';
import { enrichIssueWithDisabilityImpact } from './disability-impact-registry';
import { resolveEmagRecommendation } from './emag-mapping';
import { buildIssueFixExample, resolveWcagReferenceUrl } from './remediation-guide';
import { readZipEntries } from './zip-reader';

const GENERIC_LINK_LABELS = new Set([
  'clique aqui',
  'saiba mais',
  'leia mais',
  'acesse aqui',
  'click here',
  'read more',
  'learn more',
]);

const GENERIC_SHEET_PATTERN = /^(sheet|planilha|plan|folha|arkusz)\s*\d*$/i;

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .trim();
}

function getEntryText(entries: Map<string, Uint8Array>, key: string): string {
  const raw = entries.get(key);
  return raw ? new TextDecoder('utf-8').decode(raw) : '';
}

function detectOfficeFormat(
  sourceName: string,
  entries: Map<string, Uint8Array>,
  explicitFormat?: OfficeDocumentFormat,
): OfficeDocumentFormat {
  if (explicitFormat) {
    return explicitFormat;
  }
  const lower = sourceName.toLowerCase();
  if (lower.endsWith('.docx')) return 'docx';
  if (lower.endsWith('.xlsx')) return 'xlsx';
  if (lower.endsWith('.pptx')) return 'pptx';

  if (entries.has('word/document.xml')) return 'docx';
  if (entries.has('xl/workbook.xml')) return 'xlsx';
  if (entries.has('ppt/presentation.xml')) return 'pptx';

  throw new Error(
    `Cannot detect Office OOXML format for "${sourceName}". Expected .docx, .xlsx, or .pptx.`,
  );
}

function extractCoreTitle(coreXml: string): string | null {
  const match = coreXml.match(/<dc:title[^>]*>([\s\S]*?)<\/dc:title>/i);
  if (!match) {
    return null;
  }
  const value = decodeXmlEntities(match[1]);
  return value || null;
}

function extractOfficeLang(
  format: OfficeDocumentFormat,
  entries: Map<string, Uint8Array>,
): string | null {
  if (format === 'docx') {
    const docXml = getEntryText(entries, 'word/document.xml');
    const stylesXml = getEntryText(entries, 'word/styles.xml');
    const match =
      docXml.match(/<w:lang\b[^>]*\bw:val="([^"]+)"/i) ||
      stylesXml.match(/<w:lang\b[^>]*\bw:val="([^"]+)"/i);
    return match ? match[1].trim() : null;
  }
  if (format === 'pptx') {
    const presXml = getEntryText(entries, 'ppt/presentation.xml');
    const slideKeys = Array.from(entries.keys()).filter((k) =>
      /^ppt\/slides\/slide\d+\.xml$/i.test(k),
    );
    const sampleSlide = slideKeys[0] ? getEntryText(entries, slideKeys[0]) : '';
    const match = presXml.match(/\blang="([^"]+)"/i) || sampleSlide.match(/\blang="([^"]+)"/i);
    return match ? match[1].trim() : null;
  }
  const coreXml = getEntryText(entries, 'docProps/core.xml');
  const langMatch = coreXml.match(/<dc:language[^>]*>([\s\S]*?)<\/dc:language>/i);
  return langMatch ? decodeXmlEntities(langMatch[1]) || null : null;
}

function createOfficeIssue(
  id: string,
  ruleId: string,
  wcagCriterion: string,
  wcagLevel: WcagLevel,
  severity: 'error' | 'warning',
  title: string,
  description: string,
  recommendation: string,
  sourceName: string,
): AuditIssue {
  const compliance = resolveComplianceReferences(wcagCriterion, ruleId);
  const emagRecommendation = resolveEmagRecommendation(wcagCriterion, ruleId);
  const baseIssue: AuditIssue = {
    id,
    ruleId,
    wcagCriterion,
    wcagLevel,
    wcagUrl: resolveWcagReferenceUrl(wcagCriterion),
    ...(emagRecommendation ? { emagRecommendation } : {}),
    ...compliance,
    category: 'screen-reader',
    severity,
    title,
    description,
    recommendation,
    selector: `office://${sourceName}`,
    snippet: sourceName,
  };
  const fixExample = buildIssueFixExample(baseIssue);
  return enrichIssueWithDisabilityImpact(fixExample ? { ...baseIssue, fixExample } : baseIssue);
}

function countImagesMissingAltInAttrs(xml: string, tagPattern: RegExp): number {
  let missing = 0;
  for (const match of xml.matchAll(tagPattern)) {
    const attrs = match[1] || '';
    const descr = attrs.match(/\bdescr="([^"]*)"/i)?.[1]?.trim() || '';
    const title = attrs.match(/\btitle="([^"]*)"/i)?.[1]?.trim() || '';
    const isDecorative = /\bdecorative="(?:1|true)"/i.test(attrs);
    if (!descr && !title && !isDecorative) {
      missing += 1;
    }
  }
  return missing;
}

/**
 * Audita a acessibilidade de documentos Microsoft Office / OOXML (`.docx`, `.xlsx`, `.pptx`)
 * diretamente em memória, verificando título, idioma, texto alternativo, estrutura de cabeçalhos,
 * tabelas, títulos de slides, abas genéricas e células mescladas.
 */
export function auditOfficeDocumentBuffer(
  bytes: Uint8Array,
  sourceName = 'documento.docx',
  explicitFormat?: OfficeDocumentFormat,
): OfficeAccessibilityReport {
  const entries = readZipEntries(bytes);
  const format = detectOfficeFormat(sourceName, entries, explicitFormat);
  const coreXml = getEntryText(entries, 'docProps/core.xml');
  const documentTitle = extractCoreTitle(coreXml);
  const documentLang = extractOfficeLang(format, entries);

  const checks: OfficeCheckItem[] = [];
  const issues: AuditIssue[] = [];
  let counter = 0;

  const registerCheck = (
    passed: boolean,
    ruleId: string,
    wcagCriterion: string,
    wcagLevel: WcagLevel,
    severity: 'error' | 'warning',
    title: string,
    description: string,
    recommendation: string,
  ): void => {
    counter += 1;
    const id = `office-check-${counter}`;
    checks.push({
      id,
      ruleId,
      wcagCriterion,
      wcagLevel,
      passed,
      severity,
      title,
      details: passed ? 'Conforme.' : description,
    });
    if (!passed) {
      issues.push(
        createOfficeIssue(
          id,
          ruleId,
          wcagCriterion,
          wcagLevel,
          severity,
          title,
          description,
          recommendation,
          sourceName,
        ),
      );
    }
  };

  registerCheck(
    Boolean(documentTitle),
    'office-title-missing',
    '2.4.2 Página com Título',
    'A',
    'warning',
    `Documento ${format.toUpperCase()} sem título nos metadados (docProps/core.xml)`,
    'Sem propriedade dc:title preenchida, leitores de tela e gerenciadores exibem apenas o nome do arquivo.',
    'Defina o Título nas propriedades do documento (Arquivo > Informações > Título).',
  );

  registerCheck(
    Boolean(documentLang),
    'office-lang-missing',
    '3.1.1 Idioma da Página',
    'A',
    'error',
    `Documento ${format.toUpperCase()} sem idioma principal declarado`,
    'A ausência de idioma no documento impede que leitores de tela selecionem a pronúncia correta.',
    'Configure o idioma de revisão/documento para o idioma principal do texto (ex.: pt-BR).',
  );

  if (format === 'docx') {
    const docXml = getEntryText(entries, 'word/document.xml');
    const missingAlt = countImagesMissingAltInAttrs(docXml, /<wp:docPr\b([^>]*)>/gi);
    registerCheck(
      missingAlt === 0,
      'office-image-alt-missing',
      '1.1.1 Conteúdo Não Textual',
      'A',
      'error',
      `${missingAlt} imagem(ns) no DOCX sem texto alternativo (descr)`,
      `Foram encontradas ${missingAlt} figuras (<wp:docPr>) sem descrição alternativa.`,
      'Clique com o botão direito em cada imagem > Editar Texto Alternativo ou marque como decorativa.',
    );

    const paragraphCount = (docXml.match(/<w:p\b/g) || []).length;
    const hasHeadingStyle =
      /<w:pStyle\b[^>]*\bw:val="(?:Heading[1-6]|Ttulo[1-6]?|Title|Subtitle)"/i.test(docXml) ||
      /<w:outlineLvl\b/i.test(docXml);
    if (paragraphCount >= 4) {
      registerCheck(
        hasHeadingStyle,
        'office-docx-headings-missing',
        '1.3.1 Informações e Relações',
        'A',
        'warning',
        'Documento DOCX extenso sem estilos semânticos de título (Heading 1–6)',
        'O documento possui múltiplos parágrafos mas não usa estilos nativos de título (apenas texto visual/negrito).',
        'Aplique os estilos nativos Título 1, Título 2, etc., para permitir navegação por tópicos.',
      );
    }

    const tables = docXml.match(/<w:tbl\b[\s\S]*?<\/w:tbl>/gi) || [];
    const tablesWithoutHeader = tables.filter((tbl) => !/<w:tblHeader\b/i.test(tbl)).length;
    if (tables.length > 0) {
      registerCheck(
        tablesWithoutHeader === 0,
        'office-docx-table-header-missing',
        '1.3.1 Informações e Relações',
        'A',
        'error',
        `${tablesWithoutHeader} tabela(s) no DOCX sem linha de cabeçalho marcada (<w:tblHeader>)`,
        'Tabelas sem repetição/marcação de cabeçalho impedem a associação automática de colunas por leitores de tela.',
        'Ative "Repetir linha de cabeçalho" nas propriedades da primeira linha da tabela.',
      );
    }

    const linkTexts = Array.from(docXml.matchAll(/<w:hyperlink\b[\s\S]*?<\/w:hyperlink>/gi)).map(
      (m) =>
        Array.from(m[0].matchAll(/<w:t[^>]*>([\s\S]*?)<\/w:t>/gi))
          .map((t) => decodeXmlEntities(t[1]))
          .join(' ')
          .trim()
          .toLowerCase(),
    );
    const genericLinks = linkTexts.filter((txt) => GENERIC_LINK_LABELS.has(txt));
    if (linkTexts.length > 0) {
      registerCheck(
        genericLinks.length === 0,
        'office-generic-link-text',
        '2.4.4 Finalidade do Link (Em Contexto)',
        'A',
        'warning',
        `${genericLinks.length} link(s) genérico(s) no documento DOCX`,
        'Foram detectados hiperlinks com texto genérico ("clique aqui", "saiba mais") sem contexto.',
        'Substitua o texto do hiperlink por descrição específica do destino.',
      );
    }
  } else if (format === 'pptx') {
    const slideKeys = Array.from(entries.keys())
      .filter((k) => /^ppt\/slides\/slide\d+\.xml$/i.test(k))
      .sort();
    let slidesWithoutTitle = 0;
    let missingAltCount = 0;
    const seenSlideTitles = new Map<string, number>();

    for (const key of slideKeys) {
      const slideXml = getEntryText(entries, key);
      missingAltCount += countImagesMissingAltInAttrs(slideXml, /<p:cNvPr\b([^>]*)>/gi);

      const titleMatch = slideXml.match(
        /<p:sp\b[\s\S]*?<p:ph\b[^>]*\btype="(?:title|ctrTitle)"[\s\S]*?<\/p:sp>/i,
      );
      if (!titleMatch) {
        slidesWithoutTitle += 1;
      } else {
        const titleText = Array.from(titleMatch[0].matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/gi))
          .map((t) => decodeXmlEntities(t[1]))
          .join(' ')
          .trim()
          .toLowerCase();
        if (!titleText) {
          slidesWithoutTitle += 1;
        } else {
          seenSlideTitles.set(titleText, (seenSlideTitles.get(titleText) || 0) + 1);
        }
      }
    }

    const duplicateTitlesCount = Array.from(seenSlideTitles.values()).filter((c) => c > 1).length;

    registerCheck(
      slidesWithoutTitle === 0 && duplicateTitlesCount === 0,
      'office-pptx-slide-title-missing',
      '2.4.2 Página com Título',
      'A',
      'error',
      `${slidesWithoutTitle} slide(s) sem título e ${duplicateTitlesCount} título(s) duplicado(s)`,
      'Cada slide deve ter um título único usando o placeholder de título do layout para navegação rápida.',
      'Adicione títulos únicos e descritivos a todos os slides via layout padrão.',
    );

    registerCheck(
      missingAltCount === 0,
      'office-image-alt-missing',
      '1.1.1 Conteúdo Não Textual',
      'A',
      'error',
      `${missingAltCount} elemento(s) visual(is) no PPTX sem texto alternativo`,
      'Imagens ou formas visuais em slides não possuem atributo descr de texto alternativo.',
      'Preencha o Texto Alternativo ou marque elementos puramente decorativos.',
    );
  } else if (format === 'xlsx') {
    const workbookXml = getEntryText(entries, 'xl/workbook.xml');
    const sheetNames = Array.from(workbookXml.matchAll(/<sheet\b[^>]*\bname="([^"]+)"/gi)).map(
      (m) => decodeXmlEntities(m[1]),
    );
    const genericSheets = sheetNames.filter((name) => GENERIC_SHEET_PATTERN.test(name));
    registerCheck(
      genericSheets.length === 0,
      'office-xlsx-generic-sheet-name',
      '2.4.2 Página com Título',
      'A',
      'warning',
      `Abas com nomes genéricos na planilha (${genericSheets.join(', ')})`,
      'Planilhas com nomes padrão como "Planilha1" ou "Sheet1" dificultam a localização do conteúdo.',
      'Renomeie cada aba com um título descritivo do conjunto de dados.',
    );

    const sheetKeys = Array.from(entries.keys()).filter((k) =>
      /^xl\/worksheets\/sheet\d+\.xml$/i.test(k),
    );
    let mergedCount = 0;
    for (const key of sheetKeys) {
      const sheetXml = getEntryText(entries, key);
      mergedCount += (sheetXml.match(/<mergeCell\b/gi) || []).length;
    }
    registerCheck(
      mergedCount === 0,
      'office-xlsx-merged-cells',
      '1.3.1 Informações e Relações',
      'A',
      'warning',
      `${mergedCount} célula(s) mesclada(s) detectada(s) na planilha`,
      'Células mescladas quebram a navegação linear por linha e coluna em leitores de tela.',
      'Desfaça mesclagens de células e use "Centralizar na seleção" ou repita rótulos.',
    );

    const drawingKeys = Array.from(entries.keys()).filter((k) =>
      /^xl\/drawings\/drawing\d+\.xml$/i.test(k),
    );
    let missingDrawingAlt = 0;
    for (const key of drawingKeys) {
      missingDrawingAlt += countImagesMissingAltInAttrs(
        getEntryText(entries, key),
        /<xdr:cNvPr\b([^>]*)>/gi,
      );
    }
    if (drawingKeys.length > 0) {
      registerCheck(
        missingDrawingAlt === 0,
        'office-image-alt-missing',
        '1.1.1 Conteúdo Não Textual',
        'A',
        'error',
        `${missingDrawingAlt} gráfico(s)/imagem(ns) no XLSX sem texto alternativo`,
        'Objetos gráficos inseridos na planilha não possuem descrição alternativa.',
        'Adicione Texto Alternativo descrevendo os dados principais da imagem ou gráfico.',
      );
    }
  }

  return {
    sourceName,
    format,
    byteLength: bytes.byteLength,
    entryCount: entries.size,
    documentTitle,
    documentLang,
    score: calculateAccessibilityScore(issues),
    checks,
    issues,
  };
}
