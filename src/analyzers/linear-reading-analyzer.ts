import { computeAccessibleName, computeAccessibleRole } from '../dom/accessible-name';
import { getComposedParentElement } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
  resolveAuthorAccessibleName,
} from '../dom/element-inspector';
import { LinearReadingKind, LinearReadingNode } from '../types/audit';
import { hasIconFontClass } from './decorative-and-redundancy-rules';

const SKIP_TEXT_TAGS = new Set(['script', 'style', 'noscript', 'template']);
const LANDMARK_ROLES = new Set([
  'main',
  'navigation',
  'banner',
  'contentinfo',
  'complementary',
  'region',
  'search',
  'form',
]);
const INTERACTIVE_ROLES = new Set([
  'link',
  'button',
  'textbox',
  'searchbox',
  'combobox',
  'listbox',
  'checkbox',
  'radio',
  'slider',
  'spinbutton',
  'switch',
  'menuitem',
  'tab',
]);
const ANNOUNCED_TEXT_ANCESTORS =
  'a[href], button, h1, h2, h3, h4, h5, h6, [role="button"], [role="link"], select';

function hasStrictAriaHiddenAncestor(element: Element): boolean {
  let cursor = getComposedParentElement(element);
  while (cursor !== null) {
    if (cursor.getAttribute('aria-hidden') === 'true') {
      return true;
    }
    cursor = getComposedParentElement(cursor);
  }
  return false;
}

function summarizeAriaHiddenContent(element: Element): string {
  const directText = (element.textContent || '').replace(/\s+/g, ' ').trim();
  if (directText) {
    return directText.slice(0, 120);
  }

  const imgAlts = Array.from(element.querySelectorAll('img[alt]'))
    .map((img) => (img.getAttribute('alt') || '').trim())
    .filter(Boolean);
  if (imgAlts.length > 0) {
    return imgAlts.join(' ').slice(0, 120);
  }

  const tag = element.tagName.toLowerCase();
  if (
    tag === 'svg' ||
    tag === 'i' ||
    hasIconFontClass(element) ||
    element.querySelector('svg, i')
  ) {
    return '[Ícone/SVG visual]';
  }
  return '';
}

function getDirectNormalizedText(element: Element): string {
  const chunks: string[] = [];
  for (const child of Array.from(element.childNodes)) {
    if (child.nodeType === 3 && child.textContent) {
      const text = child.textContent.replace(/\s+/g, ' ').trim();
      if (text) {
        chunks.push(text);
      }
    }
  }
  return chunks.join(' ');
}

function classifySpokenKind(element: Element, role: string): LinearReadingKind | null {
  const tag = element.tagName.toLowerCase();
  if (role === 'heading') {
    return 'heading';
  }
  if (role === 'img' || tag === 'img') {
    return 'image';
  }
  if (INTERACTIVE_ROLES.has(role)) {
    return 'interactive';
  }
  return null;
}

/**
 * Constrói o fluxo linear sequencial da página diferenciando o que é anunciado
 * pelos leitores de tela (`spoken`) e o que está visualmente visível mas silenciado (`aria-hidden`).
 */
export function buildLinearReadingFlow(
  doc: Document,
  win: Window,
  elements: Element[],
): LinearReadingNode[] {
  const nodes: LinearReadingNode[] = [];

  for (const element of elements) {
    const tag = element.tagName.toLowerCase();
    if (SKIP_TEXT_TAGS.has(tag)) {
      continue;
    }

    if (element.getAttribute('aria-hidden') === 'true') {
      if (hasStrictAriaHiddenAncestor(element) || !isElementVisible(element, win)) {
        continue;
      }
      const hiddenText = summarizeAriaHiddenContent(element);
      if (!hiddenText) {
        continue;
      }
      nodes.push({
        order: nodes.length + 1,
        status: 'aria-hidden',
        kind: 'decorative',
        text: hiddenText,
        role: computeAccessibleRole(element),
        selector: buildUniqueSelector(element),
        snippet: buildElementSnippet(element),
        box: getElementBoundingBox(element, win),
        elementRef: element,
      });
      continue;
    }

    if (isHiddenFromScreenReader(element, win) || !isElementVisible(element, win)) {
      continue;
    }

    const role = computeAccessibleRole(element);
    if (role === 'presentation' || role === 'none') {
      continue;
    }

    const ownerDoc = element.ownerDocument || doc;
    const spokenKind = classifySpokenKind(element, role);
    if (spokenKind) {
      const name = computeAccessibleName(element, ownerDoc);
      nodes.push({
        order: nodes.length + 1,
        status: 'spoken',
        kind: spokenKind,
        text: name || '(sem nome acessível)',
        role,
        selector: buildUniqueSelector(element),
        snippet: buildElementSnippet(element),
        box: getElementBoundingBox(element, win),
        elementRef: element,
      });
      continue;
    }

    if (LANDMARK_ROLES.has(role)) {
      const landmarkName = resolveAuthorAccessibleName(element, ownerDoc);
      if (landmarkName) {
        nodes.push({
          order: nodes.length + 1,
          status: 'spoken',
          kind: 'landmark',
          text: landmarkName,
          role,
          selector: buildUniqueSelector(element),
          snippet: buildElementSnippet(element),
          box: getElementBoundingBox(element, win),
          elementRef: element,
        });
      }
    }

    if (element.closest(ANNOUNCED_TEXT_ANCESTORS)) {
      continue;
    }

    const directText = getDirectNormalizedText(element);
    if (!directText) {
      continue;
    }

    nodes.push({
      order: nodes.length + 1,
      status: 'spoken',
      kind: 'text',
      text: directText.slice(0, 160),
      role,
      selector: buildUniqueSelector(element),
      snippet: buildElementSnippet(element),
      box: getElementBoundingBox(element, win),
      elementRef: element,
    });
  }

  return nodes;
}
