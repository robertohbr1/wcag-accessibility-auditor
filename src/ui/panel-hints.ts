import { HintDisplayMode } from '../types/audit';
import { PANEL_HINTS, PanelHintEntry, PanelHintKey } from './panel-hints-data';

export { PANEL_HINTS, type PanelHintEntry, type PanelHintKey };

/**
 * Anexa hint padronizado ao elemento via `data-hint` e `data-hint-title` sem duplicar `title` nativo.
 */
export function applyControlHint(el: HTMLElement, key: PanelHintKey): void {
  const entry = PANEL_HINTS[key];
  el.setAttribute('data-hint-title', entry.title);
  el.setAttribute('data-hint', entry.description);
}

/**
 * Anexa texto dinâmico de hint ao elemento via `data-hint` e `data-hint-title` opcional.
 */
export function applyRawHint(el: HTMLElement, description: string, title?: string): void {
  el.setAttribute('data-hint', description);
  if (title) {
    el.setAttribute('data-hint-title', title);
  } else {
    el.removeAttribute('data-hint-title');
  }
}

export const HINT_MODE_STORAGE_KEY = 'wcag-auditor-hint-mode';
export const HINT_AUTO_HIDE_MS = 3000;

export const HINT_DISPLAY_MODE_LABELS: Readonly<Record<HintDisplayMode, string>> = {
  'auto-3s': 'Hints (3s)',
  off: 'Sem Hints',
  sticky: 'Hints Fixos',
};

function isValidHintDisplayMode(value: unknown): value is HintDisplayMode {
  return value === 'off' || value === 'auto-3s' || value === 'sticky';
}

/**
 * Carrega a preferência de exibição dos hints (`auto-3s` padrão, `off` ou `sticky`) de forma segura.
 */
export function loadPersistedHintMode(storage?: Storage): HintDisplayMode {
  try {
    const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    const saved = target?.getItem(HINT_MODE_STORAGE_KEY);
    return isValidHintDisplayMode(saved) ? saved : 'auto-3s';
  } catch {
    return 'auto-3s';
  }
}

/**
 * Persiste a preferência de exibição dos hints (`off`, `auto-3s` ou `sticky`) sem falhar em ambientes restritos.
 */
export function savePersistedHintMode(mode: HintDisplayMode, storage?: Storage): void {
  try {
    const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    target?.setItem(HINT_MODE_STORAGE_KEY, mode);
  } catch {
    // Ambiente sem suporte ou acesso restrito a localStorage
  }
}

const TOOLTIP_ID = 'wcag-panel-hint-tooltip';
const HIDE_DELAY_MS = 120;

/**
 * Controlador de tooltip acessível (WCAG 1.4.13: visível em hover/foco, hoverable e dispensável com Esc)
 * dentro do Shadow DOM do painel, com suporte a desligar (`off`), 3s (`auto-3s`) ou fixo (`sticky`).
 */
export class PanelHintTooltipController {
  private readonly doc: Document;
  private readonly panelEl: HTMLElement;
  private readonly tooltipEl: HTMLDivElement;
  private readonly titleEl: HTMLDivElement;
  private readonly bodyEl: HTMLDivElement;
  private mode: HintDisplayMode;
  private activeTrigger: HTMLElement | null = null;
  private previousDescribedBy: string | null = null;
  private hoveredTrigger: HTMLElement | null = null;
  private focusedTrigger: HTMLElement | null = null;
  private isPointerOverTooltip = false;
  private hideTimer: ReturnType<typeof setTimeout> | null = null;
  private autoHideTimer: ReturnType<typeof setTimeout> | null = null;
  private suppressFocusDepth = 0;

  constructor(doc: Document, panelEl: HTMLElement, initialMode: HintDisplayMode = 'auto-3s') {
    this.doc = doc;
    this.panelEl = panelEl;
    this.mode = initialMode;

    this.tooltipEl = doc.createElement('div');
    this.tooltipEl.id = TOOLTIP_ID;
    this.tooltipEl.className = 'hint-tooltip';
    this.tooltipEl.setAttribute('role', 'tooltip');
    this.tooltipEl.hidden = true;

    this.titleEl = doc.createElement('div');
    this.titleEl.className = 'hint-tooltip-title';
    this.bodyEl = doc.createElement('div');
    this.bodyEl.className = 'hint-tooltip-body';
    this.tooltipEl.append(this.titleEl, this.bodyEl);
    this.panelEl.appendChild(this.tooltipEl);

    this.bindEvents();
  }

  private bindEvents(): void {
    this.panelEl.addEventListener('mouseover', (event) => {
      const target = this.findHintTrigger(event.target);
      if (target) {
        this.hoveredTrigger = target;
        this.cancelScheduledHide();
        this.showForTrigger(target);
      }
    });

    this.panelEl.addEventListener('mouseout', (event) => {
      const target = this.findHintTrigger(event.target);
      if (!target) {
        return;
      }
      const nextTarget = event.relatedTarget as Node | null;
      if (nextTarget && (target.contains(nextTarget) || this.tooltipEl.contains(nextTarget))) {
        return;
      }
      if (this.hoveredTrigger === target) {
        this.hoveredTrigger = null;
      }
      this.scheduleHideIfInactive();
    });

    this.panelEl.addEventListener('focusin', (event) => {
      if (this.suppressFocusDepth > 0) {
        return;
      }
      const target = this.findHintTrigger(event.target);
      if (target) {
        this.focusedTrigger = target;
        this.cancelScheduledHide();
        this.showForTrigger(target);
      }
    });

    this.panelEl.addEventListener('focusout', (event) => {
      const target = this.findHintTrigger(event.target);
      if (target && this.focusedTrigger === target) {
        this.focusedTrigger = null;
      }
      const nextTarget = event.relatedTarget as Node | null;
      if (nextTarget && this.tooltipEl.contains(nextTarget)) {
        return;
      }
      this.scheduleHideIfInactive();
    });

    this.tooltipEl.addEventListener('mouseenter', () => {
      this.isPointerOverTooltip = true;
      this.cancelScheduledHide();
      this.cancelAutoHide();
    });

    this.tooltipEl.addEventListener('mouseleave', () => {
      this.isPointerOverTooltip = false;
      this.scheduleHideIfInactive();
      if (!this.tooltipEl.hidden && (this.hoveredTrigger || this.focusedTrigger)) {
        this.scheduleAutoHide();
      }
    });

    this.panelEl.addEventListener('click', (event) => {
      if (event.target instanceof Node && this.tooltipEl.contains(event.target)) {
        return;
      }
      if (this.findHintTrigger(event.target) && !this.tooltipEl.hidden) {
        this.hide();
      }
    });
  }

  public getMode(): HintDisplayMode {
    return this.mode;
  }

  public setMode(mode: HintDisplayMode): void {
    this.mode = mode;
    if (mode === 'off') {
      this.hide();
      return;
    }
    if (mode === 'sticky') {
      this.cancelAutoHide();
      return;
    }
    if (!this.tooltipEl.hidden && !this.isPointerOverTooltip) {
      this.scheduleAutoHide();
    }
  }

  private cancelAutoHide(): void {
    if (this.autoHideTimer !== null) {
      clearTimeout(this.autoHideTimer);
      this.autoHideTimer = null;
    }
  }

  private scheduleAutoHide(): void {
    this.cancelAutoHide();
    if (this.mode !== 'auto-3s') {
      return;
    }
    this.autoHideTimer = setTimeout(() => {
      this.autoHideTimer = null;
      if (this.mode === 'auto-3s' && !this.isPointerOverTooltip) {
        this.hide();
      }
    }, HINT_AUTO_HIDE_MS);
  }

  private findHintTrigger(rawTarget: EventTarget | null): HTMLElement | null {
    if (!rawTarget || !(rawTarget instanceof Element)) {
      return null;
    }
    const found = rawTarget.closest('[data-hint]');
    return found instanceof HTMLElement ? found : null;
  }

  private cancelScheduledHide(): void {
    if (this.hideTimer !== null) {
      clearTimeout(this.hideTimer);
      this.hideTimer = null;
    }
  }

  private scheduleHideIfInactive(): void {
    this.cancelScheduledHide();
    if (!this.hoveredTrigger && !this.focusedTrigger && !this.isPointerOverTooltip) {
      this.hideTimer = setTimeout(() => {
        if (!this.hoveredTrigger && !this.focusedTrigger && !this.isPointerOverTooltip) {
          this.hide();
        }
      }, HIDE_DELAY_MS);
    }
  }

  private restoreTriggerAria(): void {
    if (!this.activeTrigger) {
      return;
    }
    if (this.previousDescribedBy) {
      this.activeTrigger.setAttribute('aria-describedby', this.previousDescribedBy);
    } else {
      this.activeTrigger.removeAttribute('aria-describedby');
    }
    this.activeTrigger = null;
    this.previousDescribedBy = null;
  }

  private showForTrigger(trigger: HTMLElement): void {
    if (this.mode === 'off') {
      return;
    }
    const description = trigger.getAttribute('data-hint');
    if (!description) {
      return;
    }
    const title = trigger.getAttribute('data-hint-title') || '';

    if (this.activeTrigger && this.activeTrigger !== trigger) {
      this.restoreTriggerAria();
    }

    if (this.activeTrigger !== trigger) {
      const existingDescribedBy = trigger.getAttribute('aria-describedby');
      this.previousDescribedBy = existingDescribedBy;
      const tokens = existingDescribedBy
        ? existingDescribedBy.split(/\s+/).filter((t) => t && t !== TOOLTIP_ID)
        : [];
      tokens.push(TOOLTIP_ID);
      trigger.setAttribute('aria-describedby', tokens.join(' '));
      this.activeTrigger = trigger;
    }

    this.titleEl.textContent = title;
    this.titleEl.hidden = title.length === 0;
    this.bodyEl.textContent = description;
    this.tooltipEl.hidden = false;
    this.positionTooltip(trigger);
    if (this.mode === 'auto-3s') {
      this.scheduleAutoHide();
    } else {
      this.cancelAutoHide();
    }
  }

  private positionTooltip(trigger: HTMLElement): void {
    const panelRect = this.panelEl.getBoundingClientRect();
    const triggerRect = trigger.getBoundingClientRect();
    if (panelRect.width <= 0 || panelRect.height <= 0) {
      this.tooltipEl.style.top = '48px';
      this.tooltipEl.style.left = '12px';
      return;
    }

    const tooltipRect = this.tooltipEl.getBoundingClientRect();
    const estWidth = tooltipRect.width > 0 ? tooltipRect.width : 260;
    const estHeight = tooltipRect.height > 0 ? tooltipRect.height : 72;

    const padding = 8;
    const relLeft = triggerRect.left - panelRect.left;
    const maxLeft = Math.max(padding, panelRect.width - estWidth - padding);
    const clampedLeft = Math.min(Math.max(padding, relLeft), maxLeft);

    const belowTop = triggerRect.bottom - panelRect.top + 6;
    const aboveTop = triggerRect.top - panelRect.top - estHeight - 6;
    const fitsBelow = belowTop + estHeight <= panelRect.height - padding;
    const top = fitsBelow || aboveTop < padding ? Math.max(padding, belowTop) : aboveTop;

    this.tooltipEl.style.left = `${Math.round(clampedLeft)}px`;
    this.tooltipEl.style.top = `${Math.round(top)}px`;
  }

  public hide(): void {
    this.cancelScheduledHide();
    this.cancelAutoHide();
    this.hoveredTrigger = null;
    this.focusedTrigger = null;
    this.isPointerOverTooltip = false;
    this.restoreTriggerAria();
    this.tooltipEl.hidden = true;
    if (this.tooltipEl.parentNode !== this.panelEl) {
      this.panelEl.appendChild(this.tooltipEl);
    }
  }

  public dismiss(): boolean {
    if (this.tooltipEl.hidden) {
      return false;
    }
    this.hide();
    return true;
  }

  public runWithFocusSuppressed(fn: () => void): void {
    this.suppressFocusDepth += 1;
    try {
      fn();
    } finally {
      this.suppressFocusDepth -= 1;
    }
  }

  public getDocument(): Document {
    return this.doc;
  }
}
