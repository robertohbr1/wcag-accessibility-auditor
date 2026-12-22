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

export const TEXT_SPACING_STYLE_ID = 'wcag-text-spacing-sim-style';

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
 * Simula as métricas mínimas de espaçamento de texto da WCAG 1.4.12 (AA) na página aberta
 * e identifica blocos cujo texto passa a ser cortado por `overflow: hidden` / `clip`.
 */
export class TextSpacingSimulatorController {
  private readonly doc: Document;
  private readonly win: Window;

  constructor(doc: Document, win: Window) {
    this.doc = doc;
    this.win = win;
  }

  /**
   * Retorna `true` enquanto a folha de estilo de simulação WCAG 1.4.12 estiver ativa.
   */
  public isActive(): boolean {
    return Boolean(this.doc.getElementById(TEXT_SPACING_STYLE_ID));
  }

  /**
   * Injeta as regras de espaçamento de texto (line-height 1.5, letter-spacing 0.12em, word-spacing 0.16em,
   * parágrafos 2em) e retorna a lista de elementos com conteúdo cortado.
   */
  public apply(): TextSpacingClipEntry[] {
    if (!this.doc.getElementById(TEXT_SPACING_STYLE_ID)) {
      const styleEl = this.doc.createElement('style');
      styleEl.id = TEXT_SPACING_STYLE_ID;
      styleEl.textContent =
        `body *:not(#${AUDITOR_HOST_ID}):not(#${AUDITOR_HOST_ID} *){` +
        'line-height:1.5!important;letter-spacing:0.12em!important;word-spacing:0.16em!important}' +
        `body p:not(#${AUDITOR_HOST_ID} *){margin-bottom:2em!important}`;
      (this.doc.head || this.doc.documentElement).appendChild(styleEl);
    }
    return this.findClippedTextElements();
  }

  /**
   * Varre a página atual buscando containers visíveis com texto recortado após o espaçamento.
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
      const clippedAxes = isOverflowClipped(style);
      if (!clippedAxes.x && !clippedAxes.y) {
        continue;
      }

      const htmlEl = el as HTMLElement;
      const clippedY =
        clippedAxes.y && htmlEl.clientHeight > 0 && htmlEl.scrollHeight > htmlEl.clientHeight + 2;
      const clippedX =
        clippedAxes.x && htmlEl.clientWidth > 0 && htmlEl.scrollWidth > htmlEl.clientWidth + 2;
      if (!clippedY && !clippedX) {
        continue;
      }

      seen.add(el);
      const textSample = (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60);
      entries.push({
        selector: buildUniqueSelector(el),
        snippet: buildElementSnippet(el),
        textSample,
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

  /**
   * Remove a folha de estilo temporária de espaçamento de texto.
   */
  public reset(): void {
    this.doc.getElementById(TEXT_SPACING_STYLE_ID)?.remove();
  }

  /**
   * Descarta recursos temporários do simulador.
   */
  public dispose(): void {
    this.reset();
  }
}
