import { collectClippedTextElements } from '../dom/text-clipping';
import { AUDITOR_HOST_ID, TextSpacingClipEntry } from '../types/audit';

export const TEXT_SPACING_STYLE_ID = 'wcag-text-spacing-sim-style';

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
    return collectClippedTextElements(this.doc, this.win);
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
