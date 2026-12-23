export const COLOR_PREVIEW_STYLE_ID = 'wcag-color-preview-style';

interface ActivePreviewRecord {
  element: Element;
  ruleId: string;
  restore: () => void;
  reapply: () => void;
}

/**
 * Controla a pré-visualização temporária de cores sugeridas diretamente nos elementos
 * da página auditada (texto, borda, ícone SVG ou `::placeholder`) sem alterar o CSS original.
 */
export class LiveColorPreviewController {
  private readonly doc: Document;
  private readonly activeByElement = new WeakMap<Element, Map<string, ActivePreviewRecord>>();
  private readonly activeList = new Set<ActivePreviewRecord>();
  private readonly placeholderRules = new Map<string, string>();
  private placeholderCounter = 0;
  private suspendedForComparison = false;

  constructor(doc: Document) {
    this.doc = doc;
  }

  private syncPlaceholderStyleTag(): void {
    const existing = this.doc.getElementById(COLOR_PREVIEW_STYLE_ID);
    if (this.placeholderRules.size === 0) {
      existing?.remove();
      return;
    }

    const cssRules = Array.from(this.placeholderRules.entries())
      .map(
        ([token, hex]) =>
          `[data-wcag-ph-preview="${token}"]::placeholder{color:${hex}!important;opacity:1!important}`,
      )
      .join('');

    const styleEl = existing || this.doc.createElement('style');
    styleEl.id = COLOR_PREVIEW_STYLE_ID;
    styleEl.textContent = cssRules;
    if (!existing) {
      (this.doc.head || this.doc.documentElement).appendChild(styleEl);
    }
  }

  private applyRecord(element: Element, ruleId: string, suggestedHex: string): ActivePreviewRecord {
    if (ruleId === 'color-contrast-placeholder') {
      this.placeholderCounter += 1;
      const token = String(this.placeholderCounter);
      const prevToken = element.getAttribute('data-wcag-ph-preview');
      const reapply = (): void => {
        element.setAttribute('data-wcag-ph-preview', token);
        this.placeholderRules.set(token, suggestedHex);
        this.syncPlaceholderStyleTag();
      };
      reapply();

      return {
        element,
        ruleId,
        restore: () => {
          this.placeholderRules.delete(token);
          if (prevToken !== null) {
            element.setAttribute('data-wcag-ph-preview', prevToken);
          } else {
            element.removeAttribute('data-wcag-ph-preview');
          }
          this.syncPlaceholderStyleTag();
        },
        reapply,
      };
    }

    const styled = element as HTMLElement | SVGElement;
    const cssProp =
      ruleId === 'non-text-contrast-border'
        ? 'border-color'
        : ruleId === 'non-text-contrast-icon'
          ? 'fill'
          : 'color';
    const prevVal = styled.style.getPropertyValue(cssProp);
    const prevPriority = styled.style.getPropertyPriority(cssProp);
    const reapply = (): void => {
      styled.style.setProperty(cssProp, suggestedHex, 'important');
    };
    reapply();

    return {
      element,
      ruleId,
      restore: () => {
        if (prevVal) {
          styled.style.setProperty(cssProp, prevVal, prevPriority);
        } else {
          styled.style.removeProperty(cssProp);
        }
      },
      reapply,
    };
  }

  /**
   * Indica se há uma prévia de cor ativa no elemento para a regra especificada.
   */
  public isPreviewActive(element: Element | undefined, ruleId: string): boolean {
    if (!element) {
      return false;
    }
    return Boolean(this.activeByElement.get(element)?.has(ruleId));
  }

  /**
   * Alterna a aplicação da cor sugerida no elemento e retorna `true` se ficou ativa ou `false` se restaurada.
   */
  public togglePreview(element: Element, ruleId: string, suggestedHex: string): boolean {
    if (this.suspendedForComparison) {
      this.resumeSuspendedPreviews();
    }
    const mapForEl = this.activeByElement.get(element) || new Map<string, ActivePreviewRecord>();
    const existing = mapForEl.get(ruleId);
    if (existing) {
      existing.restore();
      mapForEl.delete(ruleId);
      this.activeList.delete(existing);
      return false;
    }

    const record = this.applyRecord(element, ruleId, suggestedHex);
    mapForEl.set(ruleId, record);
    this.activeByElement.set(element, mapForEl);
    this.activeList.add(record);
    return true;
  }

  /**
   * Suspende temporariamente as prévias de cor para comparação visual Antes × Depois.
   */
  public suspendAllForComparison(): void {
    if (this.suspendedForComparison || this.activeList.size === 0) {
      return;
    }
    for (const record of this.activeList) {
      record.restore();
    }
    this.suspendedForComparison = true;
  }

  /**
   * Reaplica as prévias de cor suspensas por `suspendAllForComparison()`.
   */
  public resumeSuspendedPreviews(): void {
    if (!this.suspendedForComparison) {
      return;
    }
    for (const record of this.activeList) {
      record.reapply();
    }
    this.suspendedForComparison = false;
  }

  /**
   * Restaura todas as cores originalmente aplicadas aos elementos da página.
   */
  public restoreAll(): void {
    this.suspendedForComparison = false;
    for (const record of Array.from(this.activeList)) {
      record.restore();
      this.activeByElement.get(record.element)?.delete(record.ruleId);
      this.activeList.delete(record);
    }
    this.placeholderRules.clear();
    this.syncPlaceholderStyleTag();
  }

  /**
   * Restaura estilos e descarta a tag `<style>` auxiliar.
   */
  public dispose(): void {
    this.restoreAll();
  }
}
