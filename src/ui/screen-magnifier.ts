import { computeAccessibleName, computeAccessibleRole } from '../dom/accessible-name';
import {
  buildUniqueSelector,
  getElementBoundingBox,
  isInsideAuditorHost,
} from '../dom/element-inspector';

export type MagnifierZoomFactor = 2 | 3 | 4;

export interface MagnifierTargetSummary {
  zoomFactor: MagnifierZoomFactor;
  x: number;
  y: number;
  selector: string;
  role: string;
  accessibleName: string;
  nearestAlertDistancePx: number | null;
}

/**
 * Simulador de Lupa de Tela (Screen Magnifier — 2×, 3×, 4×) no Shadow DOM.
 * Acompanha mouse e foco de teclado (`focusin`) para evidenciar visão em túnel e distância
 * entre controles ativos e mensagens de erro ou status.
 */
export class ScreenMagnifierController {
  private readonly doc: Document;
  private readonly win: Window;
  private readonly shadowRoot: ShadowRoot;
  private enabled = false;
  private zoomFactor: MagnifierZoomFactor = 2;
  private lensEl: HTMLElement | null = null;
  private lastSummary: MagnifierTargetSummary | null = null;

  private readonly onMouseMove = (event: MouseEvent): void => {
    if (!this.enabled) {
      return;
    }
    const target = event.target instanceof Element ? event.target : null;
    this.updateAtPoint(event.clientX, event.clientY, target);
  };

  private readonly onFocusIn = (event: FocusEvent): void => {
    if (!this.enabled) {
      return;
    }
    const target = event.target instanceof Element ? event.target : this.doc.activeElement;
    if (!target || isInsideAuditorHost(target)) {
      return;
    }
    const box = getElementBoundingBox(target, this.win);
    const cx = Math.max(0, box.left - (this.win.scrollX || 0) + box.width / 2);
    const cy = Math.max(0, box.top - (this.win.scrollY || 0) + box.height / 2);
    this.updateAtPoint(cx, cy, target);
  };

  constructor(doc: Document, win: Window, shadowRoot: ShadowRoot) {
    this.doc = doc;
    this.win = win;
    this.shadowRoot = shadowRoot;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public getZoomFactor(): MagnifierZoomFactor {
    return this.zoomFactor;
  }

  public getLastTargetSummary(): MagnifierTargetSummary | null {
    return this.lastSummary;
  }

  public setZoomFactor(factor: MagnifierZoomFactor): void {
    this.zoomFactor = factor;
    if (this.lastSummary && this.enabled) {
      this.updateAtPoint(this.lastSummary.x, this.lastSummary.y, null);
    }
  }

  public setEnabled(enabled: boolean): void {
    if (this.enabled === enabled) {
      return;
    }
    this.enabled = enabled;
    if (!enabled) {
      this.doc.removeEventListener('mousemove', this.onMouseMove, true);
      this.doc.removeEventListener('focusin', this.onFocusIn, true);
      this.lensEl?.remove();
      this.lensEl = null;
      return;
    }

    this.ensureLensElement();
    this.doc.addEventListener('mousemove', this.onMouseMove, true);
    this.doc.addEventListener('focusin', this.onFocusIn, true);
    const vw = this.win.innerWidth || 800;
    const vh = this.win.innerHeight || 600;
    this.updateAtPoint(Math.round(vw / 2), Math.round(vh / 2), this.doc.activeElement);
  }

  private ensureLensElement(): HTMLElement {
    if (this.lensEl) {
      return this.lensEl;
    }
    const lens = this.doc.createElement('div');
    lens.className = 'magnifier-lens';
    lens.setAttribute('aria-hidden', 'true');
    this.shadowRoot.appendChild(lens);
    this.lensEl = lens;
    return lens;
  }

  private computeNearestAlertDistance(x: number, y: number): number | null {
    const candidates = Array.from(
      this.doc.querySelectorAll('[role="alert"], [role="status"], [aria-live], .error, .toast'),
    );
    let minDistance: number | null = null;
    for (const el of candidates) {
      if (isInsideAuditorHost(el)) {
        continue;
      }
      const box = getElementBoundingBox(el, this.win);
      if (box.width === 0 && box.height === 0) {
        continue;
      }
      const ex = box.left - (this.win.scrollX || 0) + box.width / 2;
      const ey = box.top - (this.win.scrollY || 0) + box.height / 2;
      const dist = Math.round(Math.hypot(ex - x, ey - y));
      if (minDistance === null || dist < minDistance) {
        minDistance = dist;
      }
    }
    return minDistance;
  }

  private updateAtPoint(clientX: number, clientY: number, explicitTarget: Element | null): void {
    const lens = this.ensureLensElement();
    const target =
      explicitTarget && !isInsideAuditorHost(explicitTarget)
        ? explicitTarget
        : this.doc.body || this.doc.documentElement;
    const selector = target ? buildUniqueSelector(target) : 'body';
    const role = target
      ? computeAccessibleRole(target) || target.tagName.toLowerCase()
      : 'document';
    const accessibleName = target ? computeAccessibleName(target, this.doc) : '';
    const nearestAlertDistancePx = this.computeNearestAlertDistance(clientX, clientY);

    this.lastSummary = {
      zoomFactor: this.zoomFactor,
      x: Math.round(clientX),
      y: Math.round(clientY),
      selector,
      role,
      accessibleName,
      nearestAlertDistancePx,
    };

    const lensSize = 220;
    const vw = this.win.innerWidth || 1024;
    const vh = this.win.innerHeight || 768;
    const left = Math.max(8, Math.min(vw - lensSize - 8, clientX - lensSize / 2));
    const top = Math.max(8, Math.min(vh - lensSize - 8, clientY - lensSize / 2));

    lens.style.left = `${left}px`;
    lens.style.top = `${top}px`;
    lens.style.width = `${lensSize}px`;
    lens.style.height = `${lensSize}px`;

    const distText =
      nearestAlertDistancePx !== null ? ` · Alerta próximo: ${nearestAlertDistancePx}px` : '';
    const previewLabel = accessibleName
      ? `"${accessibleName.slice(0, 32)}"`
      : selector.slice(0, 32);

    lens.innerHTML = '';
    const badge = this.doc.createElement('div');
    badge.className = 'magnifier-hud';
    badge.textContent = `Lupa ${this.zoomFactor}× (${Math.round(clientX)}, ${Math.round(clientY)}) · ${role}: ${previewLabel}${distText}`;
    lens.appendChild(badge);
  }

  public dispose(): void {
    this.setEnabled(false);
    this.lastSummary = null;
  }
}
