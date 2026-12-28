import { hasDirectNonEmptyText } from '../analyzers/implementation-quality-shared';
import { collectAuditableElements, getOwnerWindow } from '../dom/dom-traverser';
import { isElementVisible } from '../dom/element-inspector';
import { collectClippedTextElements } from '../dom/text-clipping';
import { AUDITOR_HOST_ID, TextSpacingClipEntry } from '../types/audit';

export const TEXT_ZOOM_STYLE_ID = 'wcag-text-zoom-200-style';

interface SavedFontSize {
  value: string;
  priority: string;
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
        if (Number.isFinite(basePx) && basePx > 0 && hasDirectNonEmptyText(el)) {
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
    return collectClippedTextElements(this.doc, this.win);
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
