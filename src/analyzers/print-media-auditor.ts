import { isElementVisible, isInsideAuditorHost } from '../dom/element-inspector';
import { getCachedComputedStyle } from '../dom/layout-snapshot-cache';

export interface PrintMediaFinding {
  severity: 'error' | 'warning';
  title: string;
  detail: string;
  selector?: string;
}

export interface PrintMediaAuditReport {
  hasPrintStylesheet: boolean;
  printRuleCount: number;
  findings: PrintMediaFinding[];
  summary: string;
}

const MAIN_CONTENT_SEL_RE = /(?:^|[\s,>])(?:main|article|#conteudo|#content|\.main-content)\b/i;

/**
 * Audita suporte a impressão (`@media print` e `<link media="print">`) identificando conteúdo
 * principal oculto, barras fixas sem ajuste para impressão e tabelas/blocos largos.
 */
export function auditPrintMediaStyles(doc: Document, win: Window): PrintMediaAuditReport {
  const findings: PrintMediaFinding[] = [];
  let hasPrintStylesheet = false;
  let printRuleCount = 0;
  let hidesMainContentInPrint = false;
  let adjustsFixedInPrint = false;
  let adjustsWideLayoutInPrint = false;

  const printLinks = Array.from(doc.querySelectorAll('link[rel~="stylesheet"][media]')).filter(
    (link) => /print/i.test(link.getAttribute('media') || ''),
  );
  if (printLinks.length > 0) {
    hasPrintStylesheet = true;
  }

  for (const sheet of Array.from(doc.styleSheets || [])) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    const sheetMedia = sheet.media?.mediaText || '';
    const wholeSheetIsPrint = /\bprint\b/i.test(sheetMedia);

    const inspectRule = (rule: CSSRule, insidePrint: boolean): void => {
      if ('media' in rule && 'cssRules' in rule) {
        const mediaRule = rule as CSSMediaRule;
        const isPrintBlock = insidePrint || /\bprint\b/i.test(mediaRule.media?.mediaText || '');
        if (isPrintBlock) {
          hasPrintStylesheet = true;
        }
        for (const inner of Array.from(mediaRule.cssRules || [])) {
          inspectRule(inner, isPrintBlock);
        }
        return;
      }
      if (!insidePrint || !('selectorText' in rule) || !('style' in rule)) {
        return;
      }
      printRuleCount += 1;
      const sr = rule as CSSStyleRule;
      const sel = sr.selectorText || '';
      const cssText = (sr.style.cssText || '').toLowerCase();
      const displayVal = (
        sr.style.getPropertyValue?.('display') ||
        sr.style.display ||
        ''
      ).toLowerCase();
      const visVal = (
        sr.style.getPropertyValue?.('visibility') ||
        sr.style.visibility ||
        ''
      ).toLowerCase();
      const posVal = (
        sr.style.getPropertyValue?.('position') ||
        sr.style.position ||
        ''
      ).toLowerCase();

      if (
        MAIN_CONTENT_SEL_RE.test(sel) &&
        (displayVal === 'none' || visVal === 'hidden' || /display\s*:\s*none/i.test(cssText))
      ) {
        hidesMainContentInPrint = true;
        findings.push({
          severity: 'error',
          title: 'Regra @media print oculta o conteúdo principal',
          detail: `O seletor "${sel}" aplica display: none ou visibility: hidden durante a impressão.`,
          selector: sel,
        });
      }
      if (
        /(?:header|nav|fixed|sticky|footer)/i.test(sel) &&
        (displayVal === 'none' || posVal === 'static' || /position\s*:\s*static/i.test(cssText))
      ) {
        adjustsFixedInPrint = true;
      }
      if (
        /(?:table|main|container|body)/i.test(sel) &&
        /(?:width|max-width|overflow|break-inside)/i.test(cssText)
      ) {
        adjustsWideLayoutInPrint = true;
      }
    };

    for (const rule of Array.from(rules || [])) {
      inspectRule(rule, wholeSheetIsPrint);
    }
  }

  const hasChrome = Boolean(doc.querySelector('header, nav, aside'));
  if (!hasPrintStylesheet && hasChrome) {
    findings.push({
      severity: 'warning',
      title: 'Ausência de regras @media print',
      detail:
        'A página possui cabeçalho/menu/lateral, mas nenhuma folha ou regra @media print para ocultar navegação na impressão.',
    });
  }

  const fixedBars = Array.from(doc.querySelectorAll('header, nav, footer, div')).filter((el) => {
    if (isInsideAuditorHost(el) || !isElementVisible(el, win)) {
      return false;
    }
    const pos = getCachedComputedStyle(el, win).position;
    return pos === 'fixed' || pos === 'sticky';
  });
  if (fixedBars.length > 0 && !adjustsFixedInPrint) {
    findings.push({
      severity: 'warning',
      title: `${fixedBars.length} barra(s) fixa(s)/sticky sem ajuste para impressão`,
      detail:
        'Elementos position: fixed podem se repetir em todas as páginas impressas cobrindo texto. Use display: none ou position: static em @media print.',
    });
  }

  const wideTables = Array.from(doc.querySelectorAll('table')).filter((tbl) => {
    if (isInsideAuditorHost(tbl) || !isElementVisible(tbl, win)) {
      return false;
    }
    const rect = tbl.getBoundingClientRect();
    const attrW = Number(tbl.getAttribute('width') || '0');
    return rect.width > 700 || attrW > 700;
  });
  if (wideTables.length > 0 && !adjustsWideLayoutInPrint) {
    findings.push({
      severity: 'warning',
      title: `${wideTables.length} tabela(s) larga(s) sem regra de impressão`,
      detail:
        'Tabelas com mais de 700px podem ser cortadas na borda direita ao imprimir em A4 retrato.',
    });
  }

  const errors = findings.filter((f) => f.severity === 'error').length;
  const summary =
    findings.length === 0
      ? `Impressão OK (${printRuleCount} regra(s) @media print verificada(s)).`
      : `Impressão: ${errors} erro(s) e ${findings.length - errors} aviso(s) (${hidesMainContentInPrint ? 'conteúdo principal oculto!' : `${printRuleCount} regra(s) @media print`}).`;

  return { hasPrintStylesheet, printRuleCount, findings, summary };
}
