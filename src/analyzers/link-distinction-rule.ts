import { getOwnerWindow, isElementNode } from '../dom/dom-traverser';
import { getElementBoundingBox } from '../dom/element-inspector';
import { AuditIssue } from '../types/audit';
import { computeContrastRatio, parseFontWeightNumber, tryParseCssColor } from './color-math';

const INLINE_TEXT_CONTAINER_TAGS = new Set(['P', 'LI', 'TD', 'TH', 'BLOCKQUOTE', 'DD']);
const INTERACTIVE_SKIP_TAGS = new Set(['A', 'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA']);
const EXCLUDED_PROSE_ANCESTORS =
  'nav, header, footer, [role="navigation"], [role="banner"], [role="contentinfo"], [role="menu"], [role="menubar"], [role="toolbar"]';

function hasNonColorLinkDistinction(link: Element, parent: Element, win: Window): boolean {
  const linkStyle = getOwnerWindow(link, win).getComputedStyle(link);
  const parentStyle = getOwnerWindow(parent, win).getComputedStyle(parent);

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
  if (!isElementNode(node) || INTERACTIVE_SKIP_TAGS.has(node.tagName)) {
    return '';
  }
  return Array.from(node.childNodes).map(collectNonLinkProseText).join(' ');
}

/**
 * Indica se o elemento é um link `<a>` inserido dentro de um bloco de texto corrido (prosa).
 */
export function isInlineProseLink(element: Element): boolean {
  if (element.tagName.toLowerCase() !== 'a' || !element.hasAttribute('href')) {
    return false;
  }
  const parent = element.parentElement;
  if (!parent || !isInlineTextContainer(parent)) {
    return false;
  }
  const nonLinkProse = collectNonLinkProseText(parent).replace(/[\s|•/\\\-·[\]()]+/g, '');
  return nonLinkProse.length >= 15;
}

/**
 * Verifica WCAG 1.4.1 (Uso da Cor - Nível A): sinaliza links dentro de blocos de texto corrido
 * sem distinção visual não cromática (sublinhado, borda ou peso) e com contraste < 3.0:1 frente ao texto ao redor.
 */
export function checkInlineLinkColorDistinction(
  element: Element,
  win: Window,
  selector: string,
  snippet: string,
  issueCounter: { value: number },
): AuditIssue | null {
  if (!isInlineProseLink(element)) {
    return null;
  }
  const parent = element.parentElement;
  if (!parent) {
    return null;
  }

  const linkText = (element.textContent || '').trim();
  if (hasNonColorLinkDistinction(element, parent, win)) {
    return null;
  }

  const linkColor = tryParseCssColor(getOwnerWindow(element, win).getComputedStyle(element).color);
  const parentColor = tryParseCssColor(getOwnerWindow(parent, win).getComputedStyle(parent).color);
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
