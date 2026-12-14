import { AUDITOR_HOST_ID, BoundingBox } from '../types/audit';
import { computeAccessibleName } from './accessible-name';
import {
  findElementByIdInRoot,
  getComposedParentElement,
  getFrameOffsetInTopWindow,
  getOwnerWindow,
  isElementNode,
  isShadowRootNode,
} from './dom-traverser';
import { getCachedBoundingClientRect, getCachedComputedStyle } from './layout-snapshot-cache';

/**
 * Verifica se um nó pertence à interface do próprio validador para evitar poluir os resultados.
 */
export function isInsideAuditorHost(node: Node | null): boolean {
  let current: Node | null = node;
  while (current !== null) {
    if (isElementNode(current) && current.id === AUDITOR_HOST_ID) {
      return true;
    }
    current = current.parentNode || (isShadowRootNode(current) ? current.host : null);
  }
  return false;
}

/**
 * Escapa identificadores para uso seguro em seletores CSS, inclusive em ambientes sem CSS.escape (ex.: jsdom).
 */
export function escapeCssIdentifier(identifier: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(identifier);
  }
  return identifier.replace(/([^a-zA-Z0-9_-])/g, '\\$1');
}

/**
 * Calcula o BoundingBox absoluto em coordenadas do documento (considerando iframes de mesma origem e scroll atual).
 */
export function getElementBoundingBox(element: Element, win: Window): BoundingBox {
  const rect = getCachedBoundingClientRect(element);
  const frameOffset = getFrameOffsetInTopWindow(element, win);
  const scrollX = win.scrollX || 0;
  const scrollY = win.scrollY || 0;
  const top = rect.top + frameOffset.y + scrollY;
  const left = rect.left + frameOffset.x + scrollX;
  return {
    top,
    left,
    width: rect.width,
    height: rect.height,
    right: left + rect.width,
    bottom: top + rect.height,
  };
}

function isHiddenInsideClosedDetails(element: Element): boolean {
  const detailsParent = element.closest('details');
  if (!detailsParent || detailsParent.hasAttribute('open')) {
    return false;
  }
  const directSummary = detailsParent.querySelector(':scope > summary');
  if (directSummary && (element === directSummary || directSummary.contains(element))) {
    return false;
  }
  return true;
}

function hasZeroRenderedLayoutInRealBrowser(element: Element, doc: Document): boolean {
  const body = doc.body;
  if (!body) {
    return false;
  }
  const bodyRect = getCachedBoundingClientRect(body);
  const hasActiveLayoutEngine = bodyRect.width > 0 || bodyRect.height > 0;
  if (!hasActiveLayoutEngine) {
    return false;
  }
  const rect = getCachedBoundingClientRect(element);
  return rect.width === 0 && rect.height === 0;
}

/**
 * Determina se um elemento é visualmente renderizado para o usuário.
 * Considera estilos computados da árvore ancestral, `<details>` fechados e dimensões renderizadas.
 */
export function isElementVisible(element: Element, win: Window): boolean {
  if (isInsideAuditorHost(element)) {
    return false;
  }
  if (element.tagName === 'INPUT' && (element as HTMLInputElement).type === 'hidden') {
    return false;
  }
  if (isHiddenInsideClosedDetails(element)) {
    return false;
  }

  const ownerWin = getOwnerWindow(element, win);
  const ownStyle = getCachedComputedStyle(element, ownerWin);
  if (ownStyle.visibility === 'hidden' || ownStyle.visibility === 'collapse') {
    return false;
  }

  let current: Element | null = element;
  while (current !== null) {
    if (current.hasAttribute('hidden') || current.hasAttribute('inert')) {
      return false;
    }
    const currentWin = getOwnerWindow(current, ownerWin);
    const style = getCachedComputedStyle(current, currentWin);
    if (style.display === 'none' || parseFloat(style.opacity) === 0) {
      return false;
    }
    current = getComposedParentElement(current);
  }

  if (
    ownStyle.display !== 'contents' &&
    hasZeroRenderedLayoutInRealBrowser(element, element.ownerDocument)
  ) {
    return false;
  }

  return true;
}

function hasTinyClipShape(style: CSSStyleDeclaration): boolean {
  const clipMatch = style.clip.match(/^rect\(([^)]+)\)$/);
  if (clipMatch) {
    const coords = clipMatch[1]
      .split(/[\s,]+/)
      .map((token) => parseFloat(token))
      .filter((num) => !Number.isNaN(num));
    if (
      coords.length === 4 &&
      Math.abs(coords[1] - coords[3]) <= 4 &&
      Math.abs(coords[2] - coords[0]) <= 4
    ) {
      return true;
    }
  }
  return /inset\((50|100)%\)|circle\(0(px|%)?\)|polygon\(0/i.test(style.clipPath || '');
}

function hasCollapsedClipOverflow(style: CSSStyleDeclaration, rect: DOMRect): boolean {
  const clipsOverflow =
    style.overflow === 'hidden' ||
    style.overflow === 'clip' ||
    style.overflowX === 'hidden' ||
    style.overflowY === 'hidden';
  if (!clipsOverflow) {
    return false;
  }

  const styledWidth = parseFloat(style.width);
  const styledHeight = parseFloat(style.height);
  const styledMaxHeight = parseFloat(style.maxHeight);
  const styledMaxWidth = parseFloat(style.maxWidth);

  if (
    (!Number.isNaN(styledWidth) && styledWidth <= 2) ||
    (!Number.isNaN(styledHeight) && styledHeight <= 2) ||
    (!Number.isNaN(styledMaxHeight) && styledMaxHeight === 0) ||
    (!Number.isNaN(styledMaxWidth) && styledMaxWidth === 0)
  ) {
    return true;
  }

  const hasRenderedRect = rect.width > 0 || rect.height > 0;
  return hasRenderedRect && (rect.width <= 2 || rect.height <= 2);
}

function isOffscreenOrClippedNode(
  element: Element,
  win: Window,
  hasActiveLayoutEngine: boolean,
): boolean {
  const style = win.getComputedStyle(element);
  const rect = element.getBoundingClientRect();

  if (hasTinyClipShape(style) || hasCollapsedClipOverflow(style, rect)) {
    return true;
  }

  const isPositionedOutOfFlow = style.position === 'absolute' || style.position === 'fixed';
  const leftVal = parseFloat(style.left);
  const topVal = parseFloat(style.top);
  const textIndentVal = parseFloat(style.textIndent);
  if (
    isPositionedOutOfFlow &&
    ((!Number.isNaN(leftVal) && leftVal <= -900) || (!Number.isNaN(topVal) && topVal <= -900))
  ) {
    return true;
  }
  if (!Number.isNaN(textIndentVal) && textIndentVal <= -900) {
    return true;
  }

  const hasElementLayout = hasActiveLayoutEngine || rect.width > 0 || rect.height > 0;
  if (!hasElementLayout) {
    return false;
  }

  if (style.position === 'fixed') {
    return rect.bottom <= 0 || rect.right <= 0;
  }

  const scrollX = win.scrollX || 0;
  const scrollY = win.scrollY || 0;
  return rect.right + scrollX <= 0 || rect.bottom + scrollY <= 0;
}

/**
 * Detecta técnicas de texto exclusivo para leitor de tela (`.sr-only`, `clip`, ou posicionado fora da tela).
 * Evita falsos positivos de contraste em skip-links ocultos até receberem foco.
 */
export function isVisuallyClippedSrOnly(element: Element, win: Window): boolean {
  const ownerWin = getOwnerWindow(element, win);
  const body = element.ownerDocument.body;
  const bodyRect = body ? body.getBoundingClientRect() : null;
  const hasActiveLayoutEngine = Boolean(bodyRect && (bodyRect.width > 0 || bodyRect.height > 0));

  let current: Element | null = element;
  while (current !== null && current.tagName !== 'BODY' && current.tagName !== 'HTML') {
    if (
      isOffscreenOrClippedNode(current, getOwnerWindow(current, ownerWin), hasActiveLayoutEngine)
    ) {
      return true;
    }
    current = getComposedParentElement(current);
  }
  return false;
}

/**
 * Determina se o elemento está oculto da árvore de acessibilidade (leitores de tela).
 */
export function isHiddenFromScreenReader(element: Element, win: Window): boolean {
  if (isInsideAuditorHost(element)) {
    return true;
  }
  const ownerWin = getOwnerWindow(element, win);
  let current: Element | null = element;
  while (current !== null) {
    if (
      current.getAttribute('aria-hidden') === 'true' ||
      current.hasAttribute('hidden') ||
      current.hasAttribute('inert')
    ) {
      return true;
    }
    const style = getOwnerWindow(current, ownerWin).getComputedStyle(current);
    if (
      style.display === 'none' ||
      style.visibility === 'hidden' ||
      style.visibility === 'collapse'
    ) {
      return true;
    }
    current = getComposedParentElement(current);
  }
  return isHiddenInsideClosedDetails(element);
}

/**
 * Indica se o componente ou algum ancestral está explicitamente desabilitado (WCAG 1.4.3 / 1.4.11).
 */
export function isInactiveUiComponent(element: Element): boolean {
  if (element.hasAttribute('disabled') || element.closest('[aria-disabled="true"]')) {
    return true;
  }
  const disabledFieldset = element.closest('fieldset[disabled]');
  if (!disabledFieldset) {
    return false;
  }
  const firstLegend = disabledFieldset.querySelector(':scope > legend');
  return !(firstLegend && firstLegend.contains(element));
}

/**
 * Resolve o nome acessível fornecido explicitamente pelo autor (`aria-labelledby`, `aria-label` ou `title`),
 * sem herdar texto de filhos internos (usado em landmarks, iframes, grupos e diálogos).
 */
export function resolveAuthorAccessibleName(element: Element, doc: Document): string {
  const rawLabelledBy = (element.getAttribute('aria-labelledby') || '').trim();
  if (rawLabelledBy) {
    const parts = rawLabelledBy
      .split(/\s+/)
      .filter(Boolean)
      .map((id) => findElementByIdInRoot(element, id, doc))
      .filter((el): el is HTMLElement => el !== null)
      .map((el) => computeAccessibleName(el, el.ownerDocument || doc))
      .filter(Boolean);
    if (parts.length > 0) {
      return parts.join(' ').replace(/\s+/g, ' ').trim();
    }
  }

  const ariaLabel = (element.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim();
  if (ariaLabel) {
    return ariaLabel;
  }

  return (element.getAttribute('title') || '').replace(/\s+/g, ' ').trim();
}

function buildLocalSelector(element: Element, root: Node): string {
  if (element.id && 'querySelectorAll' in root) {
    const idSelector = `#${escapeCssIdentifier(element.id)}`;
    if ((root as Document | ShadowRoot).querySelectorAll(idSelector).length === 1) {
      return idSelector;
    }
  }

  const segments: string[] = [];
  let current: Element | null = element;
  while (current !== null && current.nodeType === 1 && current.tagName !== 'HTML') {
    const tag = current.tagName.toLowerCase();
    if (current.id && segments.length > 0) {
      segments.unshift(`#${escapeCssIdentifier(current.id)}`);
      break;
    }
    const parentContainer: Element | ShadowRoot | null =
      current.parentElement || (isShadowRootNode(current.parentNode) ? current.parentNode : null);
    if (!parentContainer) {
      segments.unshift(tag);
      break;
    }
    const sameTagSiblings = Array.from(parentContainer.children).filter(
      (sibling) => sibling.tagName === current?.tagName,
    );
    const nthIndex = sameTagSiblings.indexOf(current) + 1;
    const segment = sameTagSiblings.length > 1 ? `${tag}:nth-of-type(${nthIndex})` : tag;
    segments.unshift(segment);
    current = current.parentElement;
  }

  return segments.join(' > ') || element.tagName.toLowerCase();
}

/**
 * Gera um seletor CSS único e legível (suportando limites `>>>` de Shadow DOM e `>>` de iframe).
 */
export function buildUniqueSelector(element: Element): string {
  const root = element.getRootNode();
  const localSelector = buildLocalSelector(element, root);

  if (isShadowRootNode(root)) {
    return `${buildUniqueSelector(root.host)} >>> ${localSelector}`;
  }

  try {
    const frameEl = element.ownerDocument?.defaultView?.frameElement;
    if (frameEl) {
      return `${buildUniqueSelector(frameEl)} >> ${localSelector}`;
    }
  } catch {
    // frameElement cross-origin não acessível
  }

  return localSelector;
}

/**
 * Monta um trecho HTML resumido e seguro do elemento para exibição em relatórios.
 */
export function buildElementSnippet(element: Element): string {
  const tag = element.tagName.toLowerCase();
  const priorityAttrs = [
    'id',
    'class',
    'role',
    'href',
    'type',
    'name',
    'aria-label',
    'alt',
    'tabindex',
  ];
  const renderedAttrs: string[] = [];

  for (const attrName of priorityAttrs) {
    const val = element.getAttribute(attrName);
    if (val === null) {
      continue;
    }
    const clippedVal = val.length > 40 ? `${val.slice(0, 37)}...` : val;
    renderedAttrs.push(`${attrName}="${clippedVal}"`);
  }

  const attrsStr = renderedAttrs.length > 0 ? ` ${renderedAttrs.join(' ')}` : '';
  const textContent = (element.textContent || '').replace(/\s+/g, ' ').trim();
  const clippedText = textContent.length > 50 ? `${textContent.slice(0, 47)}...` : textContent;

  if (!clippedText) {
    return `<${tag}${attrsStr}>`;
  }
  return `<${tag}${attrsStr}>${clippedText}</${tag}>`;
}
