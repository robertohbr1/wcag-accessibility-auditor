import { AuditIssue, EmailAccessibilityReport, WcagLevel } from '../types/audit';
import { calculateAccessibilityScore } from './audit-score';
import { resolveComplianceReferences } from './compliance-profiles';
import { enrichIssueWithDisabilityImpact } from './disability-impact-registry';
import { resolveEmagRecommendation } from './emag-mapping';
import { buildIssueFixExample, resolveWcagReferenceUrl } from './remediation-guide';

const BCP47_PATTERN = /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i;

function createEmailIssue(
  id: string,
  ruleId: string,
  wcagCriterion: string,
  wcagLevel: WcagLevel,
  severity: 'error' | 'warning',
  title: string,
  description: string,
  recommendation: string,
  selector: string,
  snippet: string,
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
    selector,
    snippet,
  };
  const fixExample = buildIssueFixExample(baseIssue);
  return enrichIssueWithDisabilityImpact(fixExample ? { ...baseIssue, fixExample } : baseIssue);
}

function parseLineHeightRatio(rawLineHeight: string, fontSizePx: number): number | null {
  const trimmed = (rawLineHeight || '').trim().toLowerCase();
  if (!trimmed || trimmed === 'normal') {
    return null;
  }
  if (trimmed.endsWith('px')) {
    const px = parseFloat(trimmed);
    return !Number.isNaN(px) && fontSizePx > 0 ? px / fontSizePx : null;
  }
  if (trimmed.endsWith('%')) {
    const pct = parseFloat(trimmed);
    return !Number.isNaN(pct) ? pct / 100 : null;
  }
  const unitless = parseFloat(trimmed);
  return Number.isNaN(unitless) ? null : unitless;
}

/**
 * Audita boas práticas específicas de acessibilidade em e-mails HTML
 * (`role="presentation"` em tabelas de layout, idioma/direção, atributos de fallback em imagens,
 * tamanho mínimo de fonte/espaçamento, texto justificado e e-mails compostos apenas por imagens).
 */
export function auditHtmlEmail(
  doc: Document,
  win: Window,
  sourceName = 'email.html',
): EmailAccessibilityReport {
  const issues: AuditIssue[] = [];
  let counter = 0;

  const htmlEl = doc.documentElement;
  const rawLang = (htmlEl?.getAttribute('lang') || '').trim();
  const hasDir = Boolean((htmlEl?.getAttribute('dir') || '').trim());
  if (!rawLang || !BCP47_PATTERN.test(rawLang) || !hasDir) {
    counter += 1;
    issues.push(
      createEmailIssue(
        `email-${counter}`,
        'email-lang-or-dir-missing',
        '3.1.1 Idioma da Página',
        'A',
        !rawLang || !BCP47_PATTERN.test(rawLang) ? 'error' : 'warning',
        !rawLang
          ? 'E-mail HTML sem atributo lang na tag <html>'
          : 'E-mail HTML sem atributo dir="ltr|rtl" ou com lang inválido',
        'Clientes de e-mail removem parte do cabeçalho e dependem de lang e dir explícitos para pronúncia e direção de leitura.',
        'Defina <html lang="pt-BR" dir="ltr"> no elemento raiz do e-mail.',
        'html',
        '<html>',
      ),
    );
  }

  const documentTitle = (doc.title || '').trim() || null;
  if (!documentTitle) {
    counter += 1;
    issues.push(
      createEmailIssue(
        `email-${counter}`,
        'email-title-missing',
        '2.4.2 Página com Título',
        'A',
        'warning',
        'E-mail HTML sem <title> descritivo',
        'Ao abrir o e-mail no navegador ("Ver no navegador"), a ausência de <title> impede identificação da aba.',
        'Adicione <title> com o assunto do e-mail dentro de <head>.',
        'head',
        '<head>...</head>',
      ),
    );
  }

  const tables = Array.from(doc.querySelectorAll('table'));
  let layoutTableCount = 0;
  for (let i = 0; i < tables.length; i += 1) {
    const tbl = tables[i];
    const hasSemanticTableParts = Boolean(
      tbl.querySelector('th, caption, thead, [role="columnheader"], [role="rowheader"]'),
    );
    const role = (tbl.getAttribute('role') || '').trim().toLowerCase();
    if (!hasSemanticTableParts) {
      layoutTableCount += 1;
      if (role !== 'presentation' && role !== 'none') {
        counter += 1;
        issues.push(
          createEmailIssue(
            `email-${counter}`,
            'email-layout-table-missing-role',
            '1.3.1 Informações e Relações',
            'A',
            'error',
            'Tabela de diagramação de e-mail sem role="presentation" ou role="none"',
            'Em e-mails HTML, tabelas de layout sem role="presentation" são anunciadas como grades de dados ("linha 1, coluna 1") por leitores de tela.',
            'Adicione role="presentation" (ou role="none") em todas as <table> usadas exclusivamente para layout.',
            `table:nth-of-type(${i + 1})`,
            tbl.outerHTML.slice(0, 110),
          ),
        );
      }
    }
  }

  const images = Array.from(doc.querySelectorAll('img'));
  for (let i = 0; i < images.length; i += 1) {
    const img = images[i];
    const hasAlt = img.hasAttribute('alt');
    const altText = (img.getAttribute('alt') || '').trim();
    const role = (img.getAttribute('role') || '').trim().toLowerCase();
    const isDecorative = (hasAlt && altText === '') || role === 'presentation' || role === 'none';

    if (!hasAlt && !isDecorative) {
      counter += 1;
      issues.push(
        createEmailIssue(
          `email-${counter}`,
          'email-image-alt-or-dimensions-missing',
          '1.1.1 Conteúdo Não Textual',
          'A',
          'error',
          'Imagem no e-mail HTML sem atributo alt',
          'Clientes de e-mail bloqueiam imagens por padrão; sem alt, o destinatário e o leitor de tela não recebem informação alguma.',
          'Defina alt descritivo para imagens informativas ou alt="" para elementos decorativos.',
          `img:nth-of-type(${i + 1})`,
          img.outerHTML.slice(0, 110),
        ),
      );
    } else if (!isDecorative && (!img.hasAttribute('width') || !img.hasAttribute('height'))) {
      counter += 1;
      issues.push(
        createEmailIssue(
          `email-${counter}`,
          'email-image-alt-or-dimensions-missing',
          '1.1.1 Conteúdo Não Textual',
          'A',
          'warning',
          'Imagem informativa no e-mail sem width/height explícitos para exibição de alt',
          'Quando imagens estão bloqueadas no cliente de e-mail, dimensões explícitas preservam a área para exibir o texto alternativo.',
          'Adicione atributos width e height (e font-size/color inline) na tag <img>.',
          `img:nth-of-type(${i + 1})`,
          img.outerHTML.slice(0, 110),
        ),
      );
    }
  }

  const bodyText = (doc.body?.textContent || '').replace(/\s+/g, ' ').trim();
  if (images.length > 0 && bodyText.length < 25) {
    counter += 1;
    issues.push(
      createEmailIssue(
        `email-${counter}`,
        'email-image-only-low-text',
        '1.4.5 Imagens de Texto',
        'AA',
        'warning',
        'E-mail composto quase exclusivamente por imagens (pouco texto HTML real)',
        `O corpo do e-mail contém apenas ${bodyText.length} caractere(s) de texto real e ${images.length} imagem(ns).`,
        'Substitua banners com texto embutido por texto HTML real com botões acessíveis e imagens apenas complementares.',
        'body',
        '<body>',
      ),
    );
  }

  const textBlocks = Array.from(doc.querySelectorAll('p, td, div, span, li'));
  for (let i = 0; i < textBlocks.length; i += 1) {
    const el = textBlocks[i];
    const hasDirectText = Array.from(el.childNodes).some(
      (n) => n.nodeType === 3 && Boolean((n.textContent || '').trim()),
    );
    if (!hasDirectText) {
      continue;
    }
    const style = win.getComputedStyle(el);
    const fontSizePx = parseFloat(style.fontSize) || 16;
    const lineHeightRatio = parseLineHeightRatio(style.lineHeight, fontSizePx);
    if (fontSizePx < 13 || (lineHeightRatio !== null && lineHeightRatio < 1.3)) {
      counter += 1;
      issues.push(
        createEmailIssue(
          `email-${counter}`,
          'email-small-font-or-tight-line-height',
          '1.4.4 Redimensionamento de Texto',
          'AA',
          'warning',
          `Tipografia compacta em e-mail (${fontSizePx.toFixed(0)}px, line-height ${lineHeightRatio ? lineHeightRatio.toFixed(2) : 'normal'})`,
          'Fontes menores que 13px ou entrelinhas abaixo de 1.3 dificultam a leitura em clientes móveis e para pessoas com baixa visão.',
          'Utilize pelo menos font-size: 14px–16px e line-height: 1.5 no corpo do e-mail.',
          `${el.tagName.toLowerCase()}:nth-of-type(${i + 1})`,
          el.outerHTML.slice(0, 110),
        ),
      );
    }

    if ((style.textAlign || '').trim().toLowerCase() === 'justify') {
      counter += 1;
      issues.push(
        createEmailIssue(
          `email-${counter}`,
          'email-justified-text',
          '1.4.8 Apresentação Visual',
          'AAA',
          'warning',
          'Texto justificado (text-align: justify) em bloco de e-mail',
          'Alinhamento justificado cria espaçamento irregular ("rios de espaço") prejudicial para pessoas com dislexia.',
          'Alinhe parágrafos à esquerda (text-align: left) ou use alinhamento natural do idioma.',
          `${el.tagName.toLowerCase()}:nth-of-type(${i + 1})`,
          el.outerHTML.slice(0, 110),
        ),
      );
    }
  }

  return {
    sourceName,
    documentLang: rawLang || null,
    documentTitle,
    textLength: bodyText.length,
    imageCount: images.length,
    layoutTableCount,
    score: calculateAccessibilityScore(issues),
    issues,
  };
}
