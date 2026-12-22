import {
  buildUniqueSelector,
  getElementBoundingBox,
  isInsideAuditorHost,
} from '../dom/element-inspector';
import { AUDITOR_HOST_ID } from '../types/audit';
import { getOrCreateHudStack } from './hud-stack';

export const MOTOR_TREMOR_STYLE_ID = 'wcag-motor-tremor-sim';

export interface MotorTremorPointerState {
  clientX: number;
  clientY: number;
  jitterX: number;
  jitterY: number;
  targetSelector: string;
  targetWidth: number;
  targetHeight: number;
  isSmallTarget: boolean;
}

/**
 * Simulador de Tremor Motor / Alcance Limitado: oculta o ponteiro padrão, renderiza um cursor
 * sintético com oscilação de ±8px ao redor do ponteiro e alerta quando o alvo sob o cursor
 * mede menos que 24×24px (WCAG 2.5.8).
 */
export class MotorTremorSimulatorController {
  private readonly doc: Document;
  private readonly win: Window;
  private readonly shadowRoot: ShadowRoot;
  private enabled = false;
  private cursorEl: HTMLElement | null = null;
  private hudEl: HTMLElement | null = null;
  private step = 0;
  private lastState: MotorTremorPointerState | null = null;

  private readonly onMouseMove = (event: MouseEvent): void => {
    if (!this.enabled) {
      return;
    }
    const target = event.target instanceof Element ? event.target : null;
    this.updatePointer(event.clientX, event.clientY, target);
  };

  constructor(doc: Document, win: Window, shadowRoot: ShadowRoot) {
    this.doc = doc;
    this.win = win;
    this.shadowRoot = shadowRoot;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public getLastPointerState(): MotorTremorPointerState | null {
    return this.lastState;
  }

  public setEnabled(enabled: boolean): void {
    if (this.enabled === enabled) {
      return;
    }
    this.enabled = enabled;
    if (!enabled) {
      this.doc.removeEventListener('mousemove', this.onMouseMove, true);
      this.doc.getElementById(MOTOR_TREMOR_STYLE_ID)?.remove();
      this.cursorEl?.remove();
      this.hudEl?.remove();
      this.cursorEl = null;
      this.hudEl = null;
      return;
    }

    const style = this.doc.createElement('style');
    style.id = MOTOR_TREMOR_STYLE_ID;
    style.textContent =
      `body > *:not(#${AUDITOR_HOST_ID}),` +
      `body > *:not(#${AUDITOR_HOST_ID}) *{cursor:none!important}`;
    (this.doc.head || this.doc.documentElement).appendChild(style);

    const cursor = this.doc.createElement('div');
    cursor.className = 'tremor-cursor';
    cursor.setAttribute('aria-hidden', 'true');
    this.cursorEl = cursor;

    const hud = this.doc.createElement('div');
    hud.className = 'tremor-hud';
    hud.setAttribute('aria-hidden', 'true');
    this.hudEl = hud;

    this.shadowRoot.appendChild(cursor);
    getOrCreateHudStack(this.doc, this.shadowRoot).appendChild(hud);
    this.doc.addEventListener('mousemove', this.onMouseMove, true);

    const vw = this.win.innerWidth || 800;
    const vh = this.win.innerHeight || 600;
    this.updatePointer(Math.round(vw / 2), Math.round(vh / 2), this.doc.body);
  }

  public updatePointer(clientX: number, clientY: number, explicitTarget: Element | null): void {
    if (!this.enabled || !this.cursorEl || !this.hudEl) {
      return;
    }
    this.step += 1;
    const jitterX = Math.round(Math.sin(this.step * 1.7) * 8);
    const jitterY = Math.round(Math.cos(this.step * 2.3) * 8);

    const drawX = Math.max(0, clientX + jitterX);
    const drawY = Math.max(0, clientY + jitterY);
    this.cursorEl.style.left = `${drawX}px`;
    this.cursorEl.style.top = `${drawY}px`;

    const validTarget =
      explicitTarget && !isInsideAuditorHost(explicitTarget) ? explicitTarget : this.doc.body;
    const box = validTarget ? getElementBoundingBox(validTarget, this.win) : null;
    const w = box ? Math.round(box.width) : 0;
    const h = box ? Math.round(box.height) : 0;
    const isInteractive = Boolean(
      validTarget &&
      validTarget.matches(
        'a[href], button, input, select, textarea, summary, [role="button"], [role="link"], [role="checkbox"], [role="radio"], [role="tab"]',
      ),
    );
    const isSmallTarget = isInteractive && (w < 24 || h < 24);
    const selector = validTarget ? buildUniqueSelector(validTarget) : 'body';

    this.lastState = {
      clientX: Math.round(clientX),
      clientY: Math.round(clientY),
      jitterX,
      jitterY,
      targetSelector: selector,
      targetWidth: w,
      targetHeight: h,
      isSmallTarget,
    };

    this.cursorEl.classList.toggle('tremor-cursor-risk', isSmallTarget);
    const sizeText = isInteractive ? ` · Alvo ${w}×${h}px` : '';
    const riskText = isSmallTarget ? ' [Risco < 24×24px!]' : '';
    this.hudEl.textContent = `🖐️ Tremor Motor (±8px): ${selector.slice(0, 32)}${sizeText}${riskText}`;
  }

  public dispose(): void {
    this.setEnabled(false);
    this.lastState = null;
  }
}
