import { findOverlappingSiblingElements } from '../analyzers/layout-overlap-detector';
import { TextSpacingClipEntry } from '../types/audit';
import { collectAuditableElements, getOwnerWindow } from './dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
  isVisuallyClippedSrOnly,
} from './element-inspector';

/**
 * Indica se o estilo computado recorta transbordamento horizontal (`x`) ou vertical (`y`).
 */
export function isOverflowClipped(style: CSSStyleDeclaration): { x: boolean; y: boolean } {
  const clipY =
    style.overflow === 'hidden' ||
    style.overflow === 'clip' ||
    style.overflowY === 'hidden' ||
    style.overflowY === 'clip';
  const clipX =
    style.overflow === 'hidden' ||
    style.overflow === 'clip' ||
    style.overflowX === 'hidden' ||
    style.overflowX === 'clip';
  return { x: clipX, y: clipY };
}

function hasDirectText(element: Element): boolean {
  return Array.from(element.childNodes).some(
    (node) => node.nodeType === 3 && Boolean((node.textContent || '').trim()),
  );
}

/**
 * Varre a página buscando containers visíveis com texto recortado por `overflow: hidden`/`clip`
 * e elementos irmãos sobrepostos visualmente.
 */
export function collectClippedTextElements(doc: Document, win: Window): TextSpacingClipEntry[] {
  const entries: TextSpacingClipEntry[] = [];
  const seen = new Set<Element>();
  const elements = collectAuditableElements(doc);
  for (const el of elements) {
    if (
      !isElementVisible(el, win) ||
      isHiddenFromScreenReader(el, win) ||
      isVisuallyClippedSrOnly(el, win) ||
      !hasDirectText(el)
    ) {
      continue;
    }

    const style = getOwnerWindow(el, win).getComputedStyle(el);
    const axes = isOverflowClipped(style);
    if (!axes.x && !axes.y) {
      continue;
    }

    const htmlEl = el as HTMLElement;
    const clippedY =
      axes.y && htmlEl.clientHeight > 0 && htmlEl.scrollHeight > htmlEl.clientHeight + 2;
    const clippedX =
      axes.x && htmlEl.clientWidth > 0 && htmlEl.scrollWidth > htmlEl.clientWidth + 2;
    if (!clippedY && !clippedX) {
      continue;
    }

    seen.add(el);
    const textSample = (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    entries.push({
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      textSample,
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }
  for (const overlap of findOverlappingSiblingElements(elements, win)) {
    if (!seen.has(overlap.elementRef)) {
      seen.add(overlap.elementRef);
      entries.push(overlap);
    }
  }
  return entries;
}
