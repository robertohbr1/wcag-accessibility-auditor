import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isVisuallyClippedSrOnly,
} from '../dom/element-inspector';
import { AuditIssue, ContrastMeasurement, RgbaColor } from '../types/audit';
import { BackgroundImageLookup } from './background-image-sampler';
import { resolveEffectiveBackground, resolveEffectiveElementOpacity } from './background-resolver';
import {
  blendColors,
  computeContrastRatio,
  getRequiredContrastRatio,
  isLargeScaleText,
  parseFontWeightNumber,
  rgbaToHex,
  tryParseCssColor,
} from './color-math';

const INLINE_TEXT_CONTAINER_TAGS = new Set(['P', 'LI', 'TD', 'TH', 'BLOCKQUOTE', 'DD']);
const INTERACTIVE_SKIP_TAGS = new Set(['A', 'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA']);
const EXCLUDED_PROSE_ANCESTORS =
  'nav, header, footer, [role="navigation"], [role="banner"], [role="contentinfo"], [role="menu"], [role="menubar"], [role="toolbar"]';

function getDirectTextContent(element: Element): string {
  const chunks: string[] = [];
  for (const child of Array.from(element.childNodes)) {
    if (child.nodeType === 3 && child.textContent) {
      const normalized = child.textContent.replace(/\s+/g, ' ').trim();
      if (normalized) {
        chunks.push(normalized);
      }
    }
  }
  if (chunks.length > 0) {
    return chunks.join(' ');
  }

  // Botões baseados em <input type="submit|button|reset"> exibem o texto via atributo value
  if (element.tagName === 'INPUT') {
    const input = element as HTMLInputElement;
    if (input.type === 'submit' || input.type === 'button' || input.type === 'reset') {
      return (input.value || '').trim();
    }
  }

  return '';
}

function hasNonColorLinkDistinction(link: Element, parent: Element, win: Window): boolean {
  const linkStyle = win.getComputedStyle(link);
  const parentStyle = win.getComputedStyle(parent);

  const textDecoration = linkStyle.textDecorationLine || linkStyle.textDecoration || '';
  if (textDecoration.includes('underline') || textDecoration.includes('overline')) {
    return true;
  }

  const borderBottomWidth = parseFloat(linkStyle.borderBottomWidth) || 0;
  if (borderBottomWidth > 0 && linkStyle.borderBottomStyle !== 'none') {
    return true;
  }

  const linkWeight = parseFontWeightNumber(linkStyle.fontWeight);
  const parentWeight = parseFontWeightNumber(parentStyle.fontWeight);
  return Math.abs(linkWeight - parentWeight) >= 200;
}

function isInlineTextContainer(parent: Element): boolean {
  return (
    !parent.closest(EXCLUDED_PROSE_ANCESTORS) && INLINE_TEXT_CONTAINER_TAGS.has(parent.tagName)
  );
}

function collectNonLinkProseText(node: Node): string {
  if (node.nodeType === 3) {
    return node.textContent || '';
  }
  if (!(node instanceof Element) || INTERACTIVE_SKIP_TAGS.has(node.tagName)) {
    return '';
  }
  return Array.from(node.childNodes).map(collectNonLinkProseText).join(' ');
}

function checkInlineLinkColorDistinction(
  element: Element,
  win: Window,
  selector: string,
  snippet: string,
  issueCounter: { value: number },
): AuditIssue | null {
  if (element.tagName !== 'A' || !element.hasAttribute('href')) {
    return null;
  }
  const parent = element.parentElement;
  if (!parent || !isInlineTextContainer(parent)) {
    return null;
  }

  const linkText = (element.textContent || '').trim();
  const nonLinkProse = collectNonLinkProseText(parent).replace(/[\s|•/\\\-·[\]()]+/g, '');
  if (nonLinkProse.length < 15) {
    return null;
  }

  if (hasNonColorLinkDistinction(element, parent, win)) {
    return null;
  }

  const linkColor = tryParseCssColor(win.getComputedStyle(element).color);
  const parentColor = tryParseCssColor(win.getComputedStyle(parent).color);
  if (!linkColor || !parentColor) {
    return null;
  }

  const linkVsTextRatio = computeContrastRatio(linkColor, parentColor);
  if (linkVsTextRatio >= 3.0) {
    return null;
  }

  issueCounter.value += 1;
  return {
    id: `contrast-link-${issueCounter.value}`,
    ruleId: 'link-color-distinction',
    wcagCriterion: '1.4.1 Uso da Cor',
    wcagLevel: 'A',
    category: 'contrast',
    severity: 'error',
    title: 'Link em bloco de texto diferenciado apenas por cor insuficiente',
    description: `O link "${linkText.slice(0, 40)}" não possui sublinhado e tem contraste de apenas ${linkVsTextRatio.toFixed(2)}:1 em relação ao texto ao redor (mínimo exigido: 3.0:1).`,
    recommendation:
      'Adicione sublinhado (text-decoration: underline) ao link ou garanta contraste >= 3.0:1 entre a cor do link e o texto ao redor, além de indicador visual no :hover/:focus.',
    selector,
    snippet,
    box: getElementBoundingBox(element, win),
    elementRef: element,
  };
}

export interface ContrastAuditResult {
  issues: AuditIssue[];
  measurements: ContrastMeasurement[];
}

/**
 * Audita o contraste de todos os textos visíveis conforme o tamanho/peso da fonte (WCAG 1.4.3)
 * e verifica distinção visual de links em blocos de texto (WCAG 1.4.1 Nível A).
 */
export function analyzePageContrast(
  doc: Document,
  win: Window,
  imageLookup?: BackgroundImageLookup,
): ContrastAuditResult {
  const issues: AuditIssue[] = [];
  const measurements: ContrastMeasurement[] = [];
  const issueCounter = { value: 0 };

  const allElements = Array.from(doc.body ? doc.body.querySelectorAll('*') : []);

  for (const element of allElements) {
    if (!isElementVisible(element, win) || isVisuallyClippedSrOnly(element, win)) {
      continue;
    }

    const textSample = getDirectTextContent(element);
    if (!textSample) {
      continue;
    }

    const style = win.getComputedStyle(element);
    const rawFg = tryParseCssColor(style.color);
    if (!rawFg) {
      continue;
    }

    const fontSizePx = parseFloat(style.fontSize) || 16;
    const fontWeight = parseFontWeightNumber(style.fontWeight);
    const largeText = isLargeScaleText(fontSizePx, fontWeight);
    const requiredRatio = getRequiredContrastRatio(fontSizePx, fontWeight);

    const bgResolution = resolveEffectiveBackground(element, win, imageLookup);
    const effectiveOpacity = resolveEffectiveElementOpacity(element, win);
    const effectiveFg: RgbaColor = {
      ...rawFg,
      a: rawFg.a * effectiveOpacity,
    };

    const ratio = computeContrastRatio(effectiveFg, bgResolution.color);
    const roundedRatio = Math.round(ratio * 100) / 100;
    const passed = ratio >= requiredRatio;
    const needsManualReview = !passed && bgResolution.hasUnreadableBackgroundImage;

    const selector = buildUniqueSelector(element);
    const snippet = buildElementSnippet(element);
    const box = getElementBoundingBox(element, win);

    const foregroundHex = rgbaToHex(blendColors(effectiveFg, bgResolution.color));
    const backgroundHex = rgbaToHex(bgResolution.color);

    measurements.push({
      elementSelector: selector,
      elementSnippet: snippet,
      textSample: textSample.slice(0, 60),
      foregroundHex,
      backgroundHex,
      contrastRatio: roundedRatio,
      requiredRatio,
      fontSizePx: Math.round(fontSizePx * 10) / 10,
      fontWeight,
      isLargeText: largeText,
      passed,
      needsManualReview,
      box,
      elementRef: element,
    });

    if (needsManualReview) {
      issueCounter.value += 1;
      issues.push({
        id: `contrast-${issueCounter.value}`,
        ruleId: 'color-contrast-image-manual',
        wcagCriterion: '1.4.3 Contraste (Mínimo)',
        wcagLevel: 'AA',
        category: 'contrast',
        severity: 'warning',
        title: 'Verificação manual de contraste (imagem de fundo)',
        description: `O fundo usa imagem CSS cujos pixels não puderam ser lidos no navegador (ex.: bloqueio CORS). Texto ${foregroundHex} (${fontSizePx.toFixed(1)}px, mínimo ${requiredRatio.toFixed(1)}:1). Amostra: "${textSample.slice(0, 50)}".`,
        recommendation: `Confirme visualmente se o contraste sobre a imagem de fundo atinge pelo menos ${requiredRatio.toFixed(1)}:1.`,
        selector,
        snippet,
        box,
        elementRef: element,
      });
    } else if (!passed) {
      issueCounter.value += 1;
      const textScaleLabel = largeText
        ? `Texto grande (${fontSizePx.toFixed(1)}px, peso ${fontWeight})`
        : `Texto normal (${fontSizePx.toFixed(1)}px, peso ${fontWeight})`;

      issues.push({
        id: `contrast-${issueCounter.value}`,
        ruleId: 'color-contrast-minimum',
        wcagCriterion: '1.4.3 Contraste (Mínimo)',
        wcagLevel: 'AA',
        category: 'contrast',
        severity: bgResolution.hasBackgroundImage ? 'warning' : 'error',
        title: `Contraste insuficiente (${roundedRatio.toFixed(2)}:1 — mínimo ${requiredRatio.toFixed(1)}:1)`,
        description: `${textScaleLabel} com cor ${foregroundHex} sobre fundo ${backgroundHex}${bgResolution.hasBackgroundImage ? ' (com imagem/gradiente de fundo)' : ''}. Amostra: "${textSample.slice(0, 50)}".`,
        recommendation: `Ajuste a cor do texto (${foregroundHex}) ou do fundo (${backgroundHex}) para atingir pelo menos ${requiredRatio.toFixed(1)}:1.`,
        selector,
        snippet,
        box,
        elementRef: element,
      });
    }

    const linkDistinctionIssue = checkInlineLinkColorDistinction(
      element,
      win,
      selector,
      snippet,
      issueCounter,
    );
    if (linkDistinctionIssue) {
      issues.push(linkDistinctionIssue);
    }
  }

  return { issues, measurements };
}
