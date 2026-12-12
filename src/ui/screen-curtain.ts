import { computeAccessibleName, computeAccessibleRole } from '../dom/accessible-name';
import { isInsideAuditorHost } from '../dom/element-inspector';

function formatElementSpeech(el: Element, doc: Document): string {
  const role = computeAccessibleRole(el) || el.tagName.toLowerCase();
  const name = computeAccessibleName(el, doc).replace(/\s+/g, ' ').trim();
  const states: string[] = [];

  for (const attr of [
    'aria-expanded',
    'aria-selected',
    'aria-checked',
    'aria-pressed',
    'aria-invalid',
  ]) {
    const val = el.getAttribute(attr);
    if (val !== null) {
      states.push(`${attr.replace('aria-', '')}: ${val}`);
    }
  }
  if (el.hasAttribute('required') || el.getAttribute('aria-required') === 'true') {
    states.push('obrigatório');
  }

  const landmark = el.closest('main, nav, header, footer, aside, [role="dialog"], dialog');
  const landmarkHint = landmark
    ? `em ${computeAccessibleRole(landmark) || landmark.tagName.toLowerCase()}`
    : '';

  const namePart = name ? `"${name}"` : '(sem nome acessível!)';
  const statePart = states.length > 0 ? ` [${states.join(', ')}]` : '';
  const regionPart = landmarkHint ? ` · ${landmarkHint}` : '';
  return `${role}: ${namePart}${statePart}${regionPart}`;
}

/**
 * Simulador de Cortina de Tela (Screen Curtain): oculta visualmente a página auditada
 * enquanto mantém o painel do validador visível e exibe em tempo real o que o leitor
 * de tela anunciaria ao navegar pelo teclado (`Tab`).
 */
export class ScreenCurtainController {
  private readonly doc: Document;
  private readonly shadowRoot: ShadowRoot;
  private enabled = false;
  private maskEl: HTMLElement | null = null;
  private hudEl: HTMLElement | null = null;
  private latestAnnouncement = '';

  private readonly onFocusIn = (event: FocusEvent): void => {
    if (!this.enabled) {
      return;
    }
    const target = event.target instanceof Element ? event.target : this.doc.activeElement;
    if (!target || isInsideAuditorHost(target)) {
      return;
    }
    this.updateAnnouncement(formatElementSpeech(target, this.doc));
  };

  constructor(doc: Document, _win: Window, shadowRoot: ShadowRoot) {
    this.doc = doc;
    this.shadowRoot = shadowRoot;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public getLatestAnnouncement(): string {
    return this.latestAnnouncement;
  }

  public setEnabled(enabled: boolean): void {
    if (this.enabled === enabled) {
      return;
    }
    this.enabled = enabled;
    if (!enabled) {
      this.doc.removeEventListener('focusin', this.onFocusIn, true);
      this.maskEl?.remove();
      this.hudEl?.remove();
      this.maskEl = null;
      this.hudEl = null;
      return;
    }

    const mask = this.doc.createElement('div');
    mask.className = 'screen-curtain-mask';
    mask.setAttribute('aria-hidden', 'true');
    this.maskEl = mask;

    const hud = this.doc.createElement('div');
    hud.className = 'screen-curtain-hud';
    hud.setAttribute('aria-hidden', 'true');
    this.hudEl = hud;

    this.shadowRoot.appendChild(mask);
    this.shadowRoot.appendChild(hud);
    this.doc.addEventListener('focusin', this.onFocusIn, true);

    const active = this.doc.activeElement;
    const initial =
      active && !isInsideAuditorHost(active) && active !== this.doc.body
        ? formatElementSpeech(active, this.doc)
        : 'Cortina de Tela ativa — pressione Tab para testar a página apenas pelo anúncio de leitor de tela.';
    this.updateAnnouncement(initial);
  }

  private updateAnnouncement(text: string): void {
    this.latestAnnouncement = text;
    if (this.hudEl) {
      this.hudEl.textContent = `🦯 Leitura Simulada: ${text}`;
    }
  }

  public dispose(): void {
    this.setEnabled(false);
    this.latestAnnouncement = '';
  }
}
