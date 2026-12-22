import { collectAuditableElements, getOwnerWindow } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
  isVisuallyClippedSrOnly,
} from '../dom/element-inspector';
import { findOverlappingSiblingElements } from '../analyzers/layout-overlap-detector';
import { AUDITOR_HOST_ID, TextSpacingClipEntry } from '../types/audit';

export const TEXT_ZOOM_STYLE_ID = 'wcag-text-zoom-200-style';

interface SavedFontSize {
  value: string;
  priority: string;
}

function hasDirectText(element: Element): boolean {
  return Array.from(element.childNodes).some(
    (node) => node.nodeType === 3 && Boolean((node.textContent || '').trim()),
  );
}

function isOverflowClipped(style: CSSStyleDeclaration): { x: boolean; y: boolean } {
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

/**
 * Simula o redimensionamento apenas de texto para 200% (WCAG 1.4.4 AA),
 * lendo os tamanhos base antes de aplicar a escala para evitar multiplicação em cascata (4×).
 */
export class TextZoomSimulatorController {
  private readonly doc: Document;
  private readonly win: Window;
  private readonly savedSizes = new Map<HTMLElement, SavedFontSize>();

  constructor(doc: Document, win: Window) {
    this.doc = doc;
    this.win = win;
  }

  public isActive(): boolean {
    return Boolean(this.doc.getElementById(TEXT_ZOOM_STYLE_ID));
  }

  /**
   * Amplia em 2× o tamanho da fonte dos elementos visíveis com texto e retorna os containers recortados.
   */
  public apply(): TextSpacingClipEntry[] {
    if (!this.isActive()) {
      const styleEl = this.doc.createElement('style');
      styleEl.id = TEXT_ZOOM_STYLE_ID;
      styleEl.textContent = `#${AUDITOR_HOST_ID}{font-size:13px!important}`;
      (this.doc.head || this.doc.documentElement).appendChild(styleEl);

      // Mede todas as fontes base antes de mutar o DOM para impedir escala acumulada em nós filhos.
      const measurements: Array<{ el: HTMLElement; basePx: number }> = [];
      for (const el of collectAuditableElements(this.doc)) {
        if (
          el.tagName === 'SCRIPT' ||
          el.tagName === 'STYLE' ||
          el.tagName === 'NOSCRIPT' ||
          !isElementVisible(el, this.win)
        ) {
          continue;
        }
        const style = getOwnerWindow(el, this.win).getComputedStyle(el);
        const basePx = parseFloat(style.fontSize);
        if (Number.isFinite(basePx) && basePx > 0 && hasDirectText(el)) {
          measurements.push({ el: el as HTMLElement, basePx });
        }
      }

      for (const { el, basePx } of measurements) {
        if (!this.savedSizes.has(el)) {
          this.savedSizes.set(el, {
            value: el.style.getPropertyValue('font-size'),
            priority: el.style.getPropertyPriority('font-size'),
          });
        }
        const doubledPx = Math.round(basePx * 2 * 10) / 10;
        el.style.setProperty('font-size', `${doubledPx}px`, 'important');
      }
    }

    return this.findClippedTextElements();
  }

  /**
   * Identifica containers com `overflow: hidden`/`clip` que passaram a recortar texto no zoom 200%.
   */
  public findClippedTextElements(): TextSpacingClipEntry[] {
    const entries: TextSpacingClipEntry[] = [];
    const seen = new Set<Element>();
    const elements = collectAuditableElements(this.doc);
    for (const el of elements) {
      if (
        !isElementVisible(el, this.win) ||
        isHiddenFromScreenReader(el, this.win) ||
        isVisuallyClippedSrOnly(el, this.win) ||
        !hasDirectText(el)
      ) {
        continue;
      }
      const style = getOwnerWindow(el, this.win).getComputedStyle(el);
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
      entries.push({
        selector: buildUniqueSelector(el),
        snippet: buildElementSnippet(el),
        textSample: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60),
        box: getElementBoundingBox(el, this.win),
        elementRef: el,
      });
    }
    for (const overlap of findOverlappingSiblingElements(elements, this.win)) {
      if (!seen.has(overlap.elementRef)) {
        seen.add(overlap.elementRef);
        entries.push(overlap);
      }
    }
    return entries;
  }

  public reset(): void {
    for (const [el, prev] of this.savedSizes.entries()) {
      if (prev.value) {
        el.style.setProperty('font-size', prev.value, prev.priority);
      } else {
        el.style.removeProperty('font-size');
      }
    }
    this.savedSizes.clear();
    this.doc.getElementById(TEXT_ZOOM_STYLE_ID)?.remove();
  }

  public dispose(): void {
    this.reset();
  }
}
