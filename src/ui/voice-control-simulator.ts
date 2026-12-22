import { computeAccessibleName, computeAccessibleRole } from '../dom/accessible-name';
import {
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
  isInactiveUiComponent,
  isInsideAuditorHost,
} from '../dom/element-inspector';
import { VoiceControlCommandItem, VoiceControlCommandStatus } from '../types/audit';
import { getOrCreateHudStack } from './hud-stack';

const INTERACTIVE_VOICE_SELECTOR =
  'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="link"], [role="checkbox"], [role="radio"], [role="tab"], [role="switch"]';

function extractVisibleTextLabel(el: Element): string {
  const tag = el.tagName.toLowerCase();
  if (tag === 'input') {
    const input = el as HTMLInputElement;
    if (input.type === 'submit' || input.type === 'button' || input.type === 'reset') {
      return (input.value || '').replace(/\s+/g, ' ').trim();
    }
    return '';
  }
  return (el.textContent || '').replace(/\s+/g, ' ').trim();
}

function classifyVoiceCommand(
  accessibleName: string,
  visibleLabel: string,
): VoiceControlCommandStatus {
  if (!accessibleName) {
    return 'missing-name';
  }
  if (visibleLabel && visibleLabel.length >= 2) {
    const normAcc = accessibleName.toLowerCase();
    const normVis = visibleLabel.toLowerCase();
    if (!normAcc.includes(normVis)) {
      return 'name-mismatch';
    }
  }
  return 'ok';
}

/**
 * Simulador de Controle por Voz (estilo Voice Access / Voice Control):
 * numera controles interativos, gera os comandos falados equivalentes e destaca falhas
 * de nome ausente ou divergência WCAG 2.5.3 (Rótulo no Nome).
 */
export class VoiceControlSimulatorController {
  private readonly doc: Document;
  private readonly win: Window;
  private readonly shadowRoot: ShadowRoot;
  private enabled = false;
  private layerEl: HTMLElement | null = null;
  private hudEl: HTMLElement | null = null;
  private commands: VoiceControlCommandItem[] = [];

  constructor(doc: Document, win: Window, shadowRoot: ShadowRoot) {
    this.doc = doc;
    this.win = win;
    this.shadowRoot = shadowRoot;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public getCommands(): VoiceControlCommandItem[] {
    return [...this.commands];
  }

  public setEnabled(enabled: boolean): void {
    if (this.enabled === enabled) {
      return;
    }
    this.enabled = enabled;
    if (!enabled) {
      this.clearOverlay();
      this.commands = [];
      return;
    }
    this.refresh();
  }

  public syncScrollOffset(): void {
    if (!this.layerEl) {
      return;
    }
    const sx = this.win.scrollX || 0;
    const sy = this.win.scrollY || 0;
    this.layerEl.style.transform = `translate(${-sx}px, ${-sy}px)`;
  }

  public refresh(): void {
    if (!this.enabled) {
      return;
    }
    this.clearOverlay();

    const viewport = this.doc.createElement('div');
    viewport.className = 'voice-overlay-viewport';
    viewport.setAttribute('aria-hidden', 'true');

    const canvas = this.doc.createElement('div');
    canvas.className = 'voice-overlay-layer';
    this.layerEl = canvas;
    this.syncScrollOffset();

    const items: VoiceControlCommandItem[] = [];
    const candidates = Array.from(this.doc.querySelectorAll(INTERACTIVE_VOICE_SELECTOR));

    let num = 0;
    for (const el of candidates) {
      if (
        isInsideAuditorHost(el) ||
        !isElementVisible(el, this.win) ||
        isHiddenFromScreenReader(el, this.win) ||
        isInactiveUiComponent(el)
      ) {
        continue;
      }
      const box = getElementBoundingBox(el, this.win);
      if (box.width <= 0 && box.height <= 0) {
        continue;
      }

      num += 1;
      const accessibleName = computeAccessibleName(el, this.doc).replace(/\s+/g, ' ').trim();
      const visibleLabel = extractVisibleTextLabel(el);
      const role = computeAccessibleRole(el) || el.tagName.toLowerCase();
      const status = classifyVoiceCommand(accessibleName, visibleLabel);
      const isField = role === 'textbox' || role === 'combobox' || role === 'searchbox';
      const command =
        status === 'missing-name'
          ? `Clicar em #${num} (sem nome)`
          : isField
            ? `Focar "${accessibleName.slice(0, 26)}"`
            : `Clicar em "${accessibleName.slice(0, 26)}"`;

      items.push({
        number: num,
        command,
        accessibleName,
        visibleLabel,
        role,
        selector: buildUniqueSelector(el),
        status,
      });

      const badgeCls =
        status === 'missing-name'
          ? 'voice-badge voice-badge-error'
          : status === 'name-mismatch'
            ? 'voice-badge voice-badge-warn'
            : 'voice-badge';
      const badge = this.doc.createElement('div');
      badge.className = badgeCls;
      badge.textContent =
        status === 'missing-name'
          ? `#${num} · sem nome`
          : status === 'name-mismatch'
            ? `#${num} · "${accessibleName.slice(0, 18)}" ≠ "${visibleLabel.slice(0, 14)}"`
            : `#${num} · "${accessibleName.slice(0, 22)}"`;
      badge.style.left = `${box.left}px`;
      badge.style.top = `${Math.max(0, box.top - 16)}px`;
      canvas.appendChild(badge);
    }

    this.commands = items;
    viewport.appendChild(canvas);

    const missingCount = items.filter((i) => i.status === 'missing-name').length;
    const mismatchCount = items.filter((i) => i.status === 'name-mismatch').length;
    const hud = this.doc.createElement('div');
    hud.className = 'voice-hud';
    hud.setAttribute('aria-hidden', 'true');
    hud.textContent =
      `🎙️ Controle por Voz: ${items.length} comando(s) · ` +
      `${missingCount} sem nome · ${mismatchCount} divergência(s) 2.5.3`;
    this.hudEl = hud;

    this.shadowRoot.appendChild(viewport);
    getOrCreateHudStack(this.doc, this.shadowRoot).appendChild(hud);
  }

  private clearOverlay(): void {
    this.shadowRoot.querySelector('.voice-overlay-viewport')?.remove();
    this.hudEl?.remove();
    this.layerEl = null;
    this.hudEl = null;
  }

  public dispose(): void {
    this.setEnabled(false);
  }
}
