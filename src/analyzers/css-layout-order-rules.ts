import { getOwnerWindow } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
  isInsideAuditorHost,
} from '../dom/element-inspector';
import { AuditIssue } from '../types/audit';

const DECORATIVE_CSS_CONTENT = new Set([
  '',
  'none',
  'normal',
  'open-quote',
  'close-quote',
  'no-open-quote',
  'no-close-quote',
  '/',
  '|',
  '•',
  '·',
  '›',
  '»',
  '«',
  '-',
  '–',
  '—',
  '>',
  '<',
  '\\00a0',
]);

function hasMeaningfulContentOrControl(el: Element): boolean {
  if (el.querySelector('a[href], button, input, select, textarea, [tabindex]')) {
    return true;
  }
  return Boolean((el.textContent || '').replace(/\s+/g, ' ').trim());
}

function checkVisualOrderMismatch(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    const style = getOwnerWindow(el, win).getComputedStyle(el);
    const display = style.display;
    const isFlex = display === 'flex' || display === 'inline-flex';
    const isGrid = display === 'grid' || display === 'inline-grid';
    if (!isFlex && !isGrid) {
      continue;
    }

    const visibleChildren = Array.from(el.children).filter(
      (child) => isElementVisible(child, win) && hasMeaningfulContentOrControl(child),
    );
    if (visibleChildren.length < 2) {
      continue;
    }

    const flexDir = style.flexDirection || '';
    const isReversedDirection =
      isFlex && (flexDir === 'row-reverse' || flexDir === 'column-reverse');

    let hasOrderReordering = false;
    if (!isReversedDirection) {
      let maxOrderSoFar = Number.NEGATIVE_INFINITY;
      for (const child of visibleChildren) {
        const orderRaw = getOwnerWindow(child, win).getComputedStyle(child).order;
        const parsedOrder = parseInt(orderRaw || '0', 10);
        const orderVal = Number.isNaN(parsedOrder) ? 0 : parsedOrder;
        if (orderVal < maxOrderSoFar) {
          hasOrderReordering = true;
          break;
        }
        maxOrderSoFar = orderVal;
      }
    }

    if (!isReversedDirection && !hasOrderReordering) {
      continue;
    }

    issueCounter.value += 1;
    issues.push({
      id: `css-order-${issueCounter.value}`,
      ruleId: 'css-visual-order-mismatch',
      wcagCriterion: '1.3.2 Sequência Significativa',
      wcagLevel: 'A',
      category: 'screen-reader',
      severity: 'warning',
      title: isReversedDirection
        ? `Container usa flex-direction: ${flexDir} invertendo a ordem visual frente ao DOM`
        : 'Propriedade CSS order altera a sequência visual em relação à ordem do DOM',
      description:
        'A ordem visual exibida na tela diverge da sequência em que leitores de tela e a tecla Tab percorrem o HTML (WCAG 1.3.2).',
      recommendation:
        'Reordene os elementos diretamente no HTML/JSX para refletir a sequência lógica de leitura em vez de inverter com flex-direction: *-reverse ou CSS order.',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }

  return issues;
}

function unquoteCssString(raw: string): string {
  const trimmed = raw.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function isInformativeCssContentValue(rawContent: string): boolean {
  const normalized = (rawContent || '').trim();
  if (!normalized || normalized === 'none' || normalized === 'normal') {
    return false;
  }
  // Sintaxe CSS moderna com texto alternativo explícito: content: "★" / "Favorito" ou "★" / ""
  if (/["']\s*\/\s*["']/.test(normalized)) {
    return false;
  }
  if (/^(?:attr|counter|counters|url|var)\s*\(/i.test(normalized)) {
    return false;
  }
  const inner = unquoteCssString(normalized).trim();
  if (DECORATIVE_CSS_CONTENT.has(inner.toLowerCase())) {
    return false;
  }
  // Ignora caracteres privados de icon fonts (PUA U+E000..U+F8FF) quando isolados
  if (/^[\uE000-\uF8FF]+$/.test(inner) || /^\\e[0-9a-f]{3}$/i.test(inner)) {
    return false;
  }
  return /[\p{L}\p{N}*!?+✓✔✕✖⚠]/u.test(inner);
}

function extractCssContentFromRuleText(cssText: string): string | null {
  const match = cssText.match(/\bcontent\s*:\s*([^;}{]+)/i);
  return match ? match[1].trim() : null;
}

function checkGeneratedInformativeContent(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const reportedSelectors = new Set<string>();

  try {
    for (const sheet of Array.from(doc.styleSheets || [])) {
      let rules: CSSRuleList | undefined;
      try {
        rules = sheet.cssRules;
      } catch {
        continue;
      }
      if (!rules) {
        continue;
      }
      for (const rule of Array.from(rules)) {
        const styleRule = rule as CSSStyleRule;
        const selectorText = styleRule.selectorText || '';
        if (!/::?(?:before|after)\b/i.test(selectorText)) {
          continue;
        }
        const rawContent =
          (styleRule.style && styleRule.style.content) ||
          extractCssContentFromRuleText(styleRule.cssText || '') ||
          '';
        if (!isInformativeCssContentValue(rawContent)) {
          continue;
        }

        const baseSelector = selectorText
          .split(',')[0]
          .replace(/::?(?:before|after)\b.*$/i, '')
          .trim();
        if (!baseSelector || baseSelector.includes('wcag-a11y')) {
          continue;
        }

        let targetEl: Element | null = null;
        try {
          targetEl = doc.querySelector(baseSelector);
        } catch {
          targetEl = null;
        }
        if (
          targetEl &&
          (isInsideAuditorHost(targetEl) || isHiddenFromScreenReader(targetEl, win))
        ) {
          continue;
        }

        const key = `${baseSelector}::${rawContent}`;
        if (reportedSelectors.has(key)) {
          continue;
        }
        reportedSelectors.add(key);

        issueCounter.value += 1;
        issues.push({
          id: `css-gen-${issueCounter.value}`,
          ruleId: 'css-generated-informative-content',
          wcagCriterion: '1.3.1 Informações e Relações',
          wcagLevel: 'A',
          category: 'screen-reader',
          severity: 'warning',
          title: `Conteúdo informativo inserido via CSS (${rawContent.slice(0, 32)}) sem alternativa`,
          description: `A regra "${selectorText}" injeta texto ou símbolo informativo via pseudo-elemento CSS, o que varia entre leitores de tela e não pode ser selecionado ou traduzido.`,
          recommendation:
            'Coloque o texto informativo diretamente no HTML (com .sr-only se visualmente oculto) ou use sintaxe CSS alt-text (content: "★" / "") quando for puramente decorativo.',
          selector: targetEl ? buildUniqueSelector(targetEl) : baseSelector,
          snippet: targetEl
            ? buildElementSnippet(targetEl)
            : `${selectorText} { content: ${rawContent}; }`,
          ...(targetEl ? { box: getElementBoundingBox(targetEl, win), elementRef: targetEl } : {}),
        });
      }
    }
  } catch {
    // Ignora caso styleSheets não esteja acessível
  }

  const isJsdomEnv =
    typeof win.navigator?.userAgent === 'string' && /jsdom/i.test(win.navigator.userAgent);
  if (!isJsdomEnv) {
    for (const el of elements) {
      if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
        continue;
      }
      const elSelector = buildUniqueSelector(el);
      for (const pseudo of ['::before', '::after'] as const) {
        let content = '';
        try {
          content = getOwnerWindow(el, win).getComputedStyle(el, pseudo).content || '';
        } catch {
          content = '';
        }
        if (!isInformativeCssContentValue(content)) {
          continue;
        }
        const key = `${elSelector}::${content}`;
        if (reportedSelectors.has(key)) {
          continue;
        }
        reportedSelectors.add(key);

        issueCounter.value += 1;
        issues.push({
          id: `css-gen-${issueCounter.value}`,
          ruleId: 'css-generated-informative-content',
          wcagCriterion: '1.3.1 Informações e Relações',
          wcagLevel: 'A',
          category: 'screen-reader',
          severity: 'warning',
          title: `Pseudo-elemento ${pseudo} injeta conteúdo informativo (${content.slice(0, 32)})`,
          description:
            'Texto ou símbolo gerado por CSS content pode ser omitido ou lido de maneira inconsistente por leitores de tela.',
          recommendation:
            'Mova a informação relevante para o DOM HTML ou adicione alternativa textual compatível.',
          selector: elSelector,
          snippet: buildElementSnippet(el),
          box: getElementBoundingBox(el, win),
          elementRef: el,
        });
      }
    }
  }

  return issues;
}

function checkFixedPxRootFontSize(doc: Document, issueCounter: { value: number }): AuditIssue[] {
  const htmlEl = doc.documentElement;
  const inlineSize = (htmlEl?.style?.fontSize || '').trim();
  let fixedPxValue = /^\d+(?:\.\d+)?px$/i.test(inlineSize) ? inlineSize : '';

  if (!fixedPxValue) {
    try {
      for (const sheet of Array.from(doc.styleSheets || [])) {
        let rules: CSSRuleList | undefined;
        try {
          rules = sheet.cssRules;
        } catch {
          continue;
        }
        if (!rules) {
          continue;
        }
        for (const rule of Array.from(rules)) {
          const styleRule = rule as CSSStyleRule;
          const selectorText = (styleRule.selectorText || '').trim();
          const targetsRoot = selectorText
            .split(',')
            .map((s) => s.trim().toLowerCase())
            .some((s) => s === 'html' || s === ':root');
          if (!targetsRoot) {
            continue;
          }
          const fontSize = (styleRule.style?.fontSize || '').trim();
          if (/^\d+(?:\.\d+)?px$/i.test(fontSize)) {
            fixedPxValue = fontSize;
            break;
          }
          const textMatch = (styleRule.cssText || '').match(/\bfont-size\s*:\s*(\d+(?:\.\d+)?px)/i);
          if (textMatch) {
            fixedPxValue = textMatch[1];
            break;
          }
        }
        if (fixedPxValue) {
          break;
        }
      }
    } catch {
      // Ignora folhas bloqueadas
    }
  }

  if (!fixedPxValue) {
    return [];
  }

  issueCounter.value += 1;
  return [
    {
      id: `css-root-px-${issueCounter.value}`,
      ruleId: 'font-size-fixed-px-root',
      wcagCriterion: '1.4.4 Redimensionar Texto',
      wcagLevel: 'AA',
      category: 'contrast',
      severity: 'warning',
      title: `Fonte raiz definida em unidade fixa (${fixedPxValue}) em html/:root`,
      description: `Definir font-size: ${fixedPxValue} diretamente no elemento raiz impede que o site respeite o tamanho de fonte padrão configurado pelo usuário no navegador.`,
      recommendation:
        'Use unidade relativa em html/:root (ex.: font-size: 100%; ou rem) e evite travar o tamanho base em px.',
      selector: 'html',
      snippet: `<html style="font-size: ${fixedPxValue}">`,
      elementRef: htmlEl,
    },
  ];
}

/**
 * Analisa anti-patterns de layout e tipografia CSS que quebram ordem lógica, leitura e escala de fonte.
 */
export function analyzeCssLayoutOrderRules(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  return [
    ...checkVisualOrderMismatch(win, elements, issueCounter),
    ...checkGeneratedInformativeContent(doc, win, elements, issueCounter),
    ...checkFixedPxRootFontSize(doc, issueCounter),
  ];
}

/**
 * Regra WCAG 1.4.8 (AAA opt-in) para apresentação visual de blocos de texto na web
 * (texto justificado, entrelinha apertada e largura de linha excessiva).
 */
export function checkWebVisualPresentationAaa(
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    const tag = el.tagName.toLowerCase();
    if (tag !== 'p' && tag !== 'blockquote') {
      continue;
    }
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (text.length < 80) {
      continue;
    }

    const style = getOwnerWindow(el, win).getComputedStyle(el);
    const fontSize = parseFloat(style.fontSize || '16') || 16;
    const reasons: string[] = [];

    if (style.textAlign === 'justify') {
      reasons.push('alinhamento justificado (text-align: justify)');
    }

    const lineHeightRaw = (style.lineHeight || '').trim();
    if (lineHeightRaw.endsWith('px')) {
      const lhPx = parseFloat(lineHeightRaw);
      if (!Number.isNaN(lhPx) && lhPx < fontSize * 1.48) {
        reasons.push(`entrelinha apertada (${(lhPx / fontSize).toFixed(2)}× < 1.5×)`);
      }
    } else if (/^\d+(?:\.\d+)?$/.test(lineHeightRaw)) {
      const ratio = parseFloat(lineHeightRaw);
      if (ratio < 1.48) {
        reasons.push(`entrelinha apertada (${ratio.toFixed(2)}× < 1.5×)`);
      }
    }

    const rect = el.getBoundingClientRect();
    if (rect.width > fontSize * 52) {
      reasons.push(`largura de bloco excessiva (${Math.round(rect.width)}px > ~80 caracteres)`);
    }

    if (reasons.length === 0) {
      continue;
    }

    issueCounter.value += 1;
    issues.push({
      id: `aaa-web-pres-${issueCounter.value}`,
      ruleId: 'web-visual-presentation-aaa',
      wcagCriterion: '1.4.8 Apresentação Visual',
      wcagLevel: 'AAA',
      category: 'contrast',
      severity: 'warning',
      title: `Apresentação visual fora do recomendado (1.4.8 AAA): ${reasons[0]}`,
      description: `O bloco de texto apresenta ${reasons.join('; ')}, dificultando o rastreamento ocular para pessoas com dislexia ou baixa visão.`,
      recommendation:
        'Evite text-align: justify, mantenha line-height >= 1.5 e limite a largura dos parágrafos com max-width: 75ch.',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }

  return issues;
}
