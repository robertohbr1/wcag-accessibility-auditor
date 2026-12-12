import { AuditIssue, PdfAccessibilityReport, PdfCheckItem } from '../types/audit';
import { calculateAccessibilityScore } from './audit-score';
import { resolveComplianceReferences } from './compliance-profiles';
import { enrichIssueWithDisabilityImpact } from './disability-impact-registry';
import { resolveEmagRecommendation } from './emag-mapping';
import { buildIssueFixExample, resolveWcagReferenceUrl } from './remediation-guide';

const BCP47_PATTERN = /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i;

function decodePdfStringValue(raw: string): string {
  return raw
    .replace(/\\([()\\])/g, '$1')
    .replace(/\\n/g, ' ')
    .replace(/\\r/g, ' ')
    .replace(/\u0000/g, '')
    .trim();
}

function extractPdfTitle(rawText: string): string | null {
  const infoMatch = rawText.match(/\/Title\s*\(([^()\\]*(?:\\.[^()\\]*)*)\)/);
  if (infoMatch && decodePdfStringValue(infoMatch[1])) {
    return decodePdfStringValue(infoMatch[1]);
  }
  const xmpMatch = rawText.match(
    /<dc:title>[\s\S]*?<rdf:li[^>]*>([\s\S]*?)<\/rdf:li>[\s\S]*?<\/dc:title>/i,
  );
  if (xmpMatch && xmpMatch[1].trim()) {
    return xmpMatch[1].trim();
  }
  return null;
}

function extractPdfLang(rawText: string): string | null {
  const langMatch = rawText.match(/\/Lang\s*\(([^)]+)\)/);
  if (langMatch && langMatch[1].trim()) {
    return langMatch[1].trim();
  }
  const xmpLang = rawText.match(/<dc:language>[\s\S]*?<rdf:li[^>]*>([^<]+)<\/rdf:li>/i);
  if (xmpLang && xmpLang[1].trim()) {
    return xmpLang[1].trim();
  }
  return null;
}

function estimatePageCount(rawText: string): number {
  const countMatches = Array.from(
    rawText.matchAll(/\/Type\s*\/Pages\b[\s\S]{0,240}?\/Count\s+(\d+)/g),
  );
  if (countMatches.length > 0) {
    const counts = countMatches.map((m) => parseInt(m[1], 10)).filter((n) => !Number.isNaN(n));
    if (counts.length > 0) {
      return Math.max(...counts);
    }
  }
  const singlePages = rawText.match(/\/Type\s*\/Page\b(?!s)/g);
  return singlePages ? singlePages.length : 1;
}

function countFiguresWithoutAlt(rawText: string): number {
  const figureBlocks = rawText.match(/\/S\s*\/Figure\b[\s\S]{0,260}?>>/g) || [];
  let missingAlt = 0;
  for (const block of figureBlocks) {
    const altMatch = block.match(/\/Alt\s*\(([^)]*)\)/);
    if (!altMatch || !decodePdfStringValue(altMatch[1])) {
      missingAlt += 1;
    }
  }
  return missingAlt;
}

function isScreenReaderExtractionBlocked(rawText: string): {
  isEncrypted: boolean;
  blocked: boolean;
} {
  const isEncrypted = /\/Encrypt\b/.test(rawText);
  if (!isEncrypted) {
    return { isEncrypted: false, blocked: false };
  }
  const permMatch = rawText.match(/\/P\s+(-?\d+)/);
  if (!permMatch) {
    return { isEncrypted: true, blocked: false };
  }
  const perms = parseInt(permMatch[1], 10);
  if (Number.isNaN(perms)) {
    return { isEncrypted: true, blocked: false };
  }
  // Bit 10 (valor 512, 1-indexed) controla permissão de extração de texto/gráficos para acessibilidade (ISO 32000-1)
  const bit10Allowed = (perms & 512) !== 0;
  return { isEncrypted: true, blocked: !bit10Allowed };
}

function createPdfIssue(
  id: string,
  ruleId: string,
  wcagCriterion: string,
  wcagLevel: 'A' | 'AA',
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
    selector: `pdf://${sourceName}`,
    snippet: sourceName,
  };
  const fixExample = buildIssueFixExample(baseIssue);
  return enrichIssueWithDisabilityImpact(fixExample ? { ...baseIssue, fixExample } : baseIssue);
}

/**
 * Audita a estrutura de acessibilidade (PDF/UA, tags, idioma, título, texto alternativo em figuras,
 * camada textual, marcadores e permissões) diretamente sobre os bytes de um arquivo PDF.
 */
export function auditPdfBuffer(
  pdfBytes: Uint8Array,
  sourceName = 'documento.pdf',
): PdfAccessibilityReport {
  if (!pdfBytes || pdfBytes.byteLength < 8) {
    throw new Error(`Invalid PDF payload for "${sourceName}". Expected at least 8 bytes.`);
  }

  const rawText = new TextDecoder('latin1').decode(pdfBytes);
  const headerMatch = rawText.slice(0, 64).match(/%PDF-(\d+\.\d+)/);
  if (!headerMatch) {
    throw new Error(
      `Invalid PDF header for "${sourceName}". Expected "%PDF-x.y" signature at file start.`,
    );
  }
  const pdfVersion = headerMatch[1];

  const hasStructTree = /\/StructTreeRoot\b/.test(rawText);
  const hasMarkInfoTrue = /\/MarkInfo\b[\s\S]{0,120}?\/Marked\s+true\b/.test(rawText);
  const isTagged = hasStructTree && hasMarkInfoTrue;
  const documentLang = extractPdfLang(rawText);
  const hasValidLang = Boolean(documentLang && BCP47_PATTERN.test(documentLang));
  const documentTitle = extractPdfTitle(rawText);
  const hasDisplayDocTitle = /\/DisplayDocTitle\s+true\b/.test(rawText);
  const isPdfUaCandidate = /pdfuaid:part/i.test(rawText);
  const missingAltCount = countFiguresWithoutAlt(rawText);
  const hasImageObj = /\/Subtype\s*\/Image\b/.test(rawText);
  const hasFontOrTextOps =
    /\/Font\b/.test(rawText) || /\bBT\b[\s\S]{0,200}?\bT[jJ]\b/.test(rawText);
  const hasTextLayer = hasFontOrTextOps || hasStructTree;
  const isScannedSuspect = hasImageObj && !hasFontOrTextOps && !hasStructTree;
  const pageCount = estimatePageCount(rawText);
  const hasOutlines = /\/Outlines\b/.test(rawText);
  const encryption = isScreenReaderExtractionBlocked(rawText);

  const checks: PdfCheckItem[] = [];
  const issues: AuditIssue[] = [];
  let counter = 0;

  const registerCheck = (
    passed: boolean,
    ruleId: string,
    wcagCriterion: string,
    wcagLevel: 'A' | 'AA',
    severity: 'error' | 'warning',
    title: string,
    description: string,
    recommendation: string,
  ): void => {
    counter += 1;
    const id = `pdf-check-${counter}`;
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
        createPdfIssue(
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
    isTagged,
    'pdf-untagged-structure',
    '1.3.1 Informações e Relações',
    'A',
    'error',
    'PDF sem estrutura semântica de tags (/StructTreeRoot e /Marked true)',
    'O PDF não contém árvore de tags (/StructTreeRoot) ou /MarkInfo << /Marked true >>, impedindo navegação por títulos, listas e tabelas.',
    'Exporte o documento como "PDF marcado para acessibilidade" (Tagged PDF / PDF/UA) a partir do editor de origem.',
  );

  registerCheck(
    hasValidLang,
    'pdf-lang-missing',
    '3.1.1 Idioma da Página',
    'A',
    'error',
    documentLang
      ? `Idioma do PDF inválido ("${documentLang}")`
      : 'PDF sem declaração de idioma (/Lang)',
    'Sem /Lang BCP-47 no catálogo do PDF, o leitor de tela não seleciona a pronúncia correta.',
    'Defina o idioma principal do documento nas propriedades do PDF (ex.: /Lang (pt-BR)).',
  );

  registerCheck(
    Boolean(documentTitle) && hasDisplayDocTitle,
    'pdf-title-missing',
    '2.4.2 Página com Título',
    'A',
    'error',
    'PDF sem título de documento ou sem /DisplayDocTitle true',
    !documentTitle
      ? 'O documento PDF não possui título (/Title / dc:title) definido nos metadados.'
      : 'O título existe, mas /ViewerPreferences não define /DisplayDocTitle true para exibir o título na barra da janela.',
    'Preencha o título nos metadados do PDF e ative a exibição do título do documento (/DisplayDocTitle true).',
  );

  registerCheck(
    isPdfUaCandidate,
    'pdf-ua-identifier-missing',
    '4.1.2 Nome, Função e Valor',
    'AA',
    'warning',
    'PDF sem identificador de conformidade PDF/UA (pdfuaid:part)',
    'Os metadados XMP não declaram conformidade com a norma ISO 14289 (PDF/UA).',
    'Valide e salve o documento com perfil PDF/UA-1 (metadado XMP pdfuaid:part).',
  );

  registerCheck(
    missingAltCount === 0,
    'pdf-figure-alt-missing',
    '1.1.1 Conteúdo Não Textual',
    'A',
    'error',
    `${missingAltCount} figura(s) no PDF sem texto alternativo (/Alt)`,
    `Foram encontradas ${missingAltCount} ocorrências de /S /Figure na árvore de tags sem atributo /Alt preenchido.`,
    'Adicione texto alternativo (/Alt) a todas as figuras informativas ou marque elementos visuais como Artifact.',
  );

  registerCheck(
    !isScannedSuspect,
    'pdf-scanned-no-text-layer',
    '1.4.5 Imagens de Texto',
    'AA',
    'error',
    'PDF aparenta ser imagem escaneada sem camada de texto (OCR)',
    'Foram detectados objetos de imagem (/Subtype /Image) sem fontes nem operadores de texto pesquisável.',
    'Aplique OCR e gere tags de estrutura semântica ou disponibilize versão alternativa em HTML.',
  );

  if (pageCount > 4) {
    registerCheck(
      hasOutlines,
      'pdf-bookmarks-missing',
      '2.4.5 Várias Formas',
      'AA',
      'warning',
      `PDF com ${pageCount} páginas sem marcadores de navegação (/Outlines)`,
      'Documentos PDF longos (> 4 páginas) precisam de marcadores (bookmarks) correspondentes aos títulos de seção.',
      'Gere marcadores (/Outlines) automaticamente a partir dos cabeçalhos ao exportar o PDF.',
    );
  }

  registerCheck(
    !encryption.blocked,
    'pdf-accessibility-permission-blocked',
    '4.1.2 Nome, Função e Valor',
    'A',
    'error',
    'Permissões de segurança do PDF bloqueiam extração para tecnologias assistivas',
    'O dicionário /Encrypt restringe o bit 10 de /P, impedindo leitores de tela de acessar o conteúdo.',
    'Habilite "Ativar acesso ao texto para dispositivos de leitura de tela" nas permissões de segurança do PDF.',
  );

  return {
    sourceName,
    pdfVersion,
    byteLength: pdfBytes.byteLength,
    pageCount,
    isTagged,
    isPdfUaCandidate,
    hasTextLayer,
    hasOutlines,
    isEncrypted: encryption.isEncrypted,
    documentLang,
    documentTitle,
    score: calculateAccessibilityScore(issues),
    checks,
    issues,
  };
}
