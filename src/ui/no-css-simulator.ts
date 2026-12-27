import { isInsideAuditorHost } from '../dom/element-inspector';

interface SavedInlineStyle {
  element: Element;
  styleValue: string;
}

/**
 * Simulador "Sem CSS" (WCAG 1.3.2 / eMAG 1.1): desabilita temporariamente folhas de estilo
 * e estilos inline da página auditada (preservando o Shadow DOM do auditor) e restaura tudo intacto.
 */
export class NoCssSimulatorController {
  private readonly doc: Document;
  private enabled = false;
  private disabledSheets: StyleSheet[] = [];
  private savedInlineStyles: SavedInlineStyle[] = [];

  constructor(doc: Document) {
    this.doc = doc;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(next: boolean): void {
    if (this.enabled === next) {
      return;
    }
    this.enabled = next;
    if (next) {
      this.disabledSheets = [];
      this.savedInlineStyles = [];

      for (const sheet of Array.from(this.doc.styleSheets || [])) {
        if (!sheet.disabled) {
          try {
            sheet.disabled = true;
            this.disabledSheets.push(sheet);
          } catch {
            // Folha protegida pelo navegador
          }
        }
      }

      for (const el of Array.from(this.doc.querySelectorAll('[style]'))) {
        if (isInsideAuditorHost(el)) {
          continue;
        }
        const raw = el.getAttribute('style');
        if (raw !== null) {
          this.savedInlineStyles.push({ element: el, styleValue: raw });
          el.removeAttribute('style');
        }
      }
      return;
    }

    for (const sheet of this.disabledSheets) {
      try {
        sheet.disabled = false;
      } catch {
        // Ignora caso a folha tenha sido removida do DOM
      }
    }
    this.disabledSheets = [];

    for (const saved of this.savedInlineStyles) {
      try {
        saved.element.setAttribute('style', saved.styleValue);
      } catch {
        // Ignora nó desconectado
      }
    }
    this.savedInlineStyles = [];
  }

  public dispose(): void {
    this.setEnabled(false);
  }
}
