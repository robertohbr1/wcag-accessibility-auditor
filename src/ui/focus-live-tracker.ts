import { findObscuringFixedElement } from '../analyzers/motion-reflow-rules';
import { computeAccessibleName, computeAccessibleRole } from '../dom/accessible-name';
import { buildUniqueSelector, isInsideAuditorHost } from '../dom/element-inspector';
import { LiveFocusSnapshot } from '../types/audit';
import { getOrCreateHudStack } from './hud-stack';

const TRACKED_ARIA_STATES = [
  'aria-expanded',
  'aria-checked',
  'aria-selected',
  'aria-pressed',
  'aria-invalid',
  'aria-disabled',
  'aria-current',
];

function collectElementStates(element: Element): string[] {
  const states: string[] = [];
  for (const attr of TRACKED_ARIA_STATES) {
    const val = element.getAttribute(attr);
    if (val !== null && val.trim() !== '') {
      states.push(`${attr}=${val.trim()}`);
    }
  }
  return states;
}

/**
 * Rastreador de foco ao vivo que acompanha `Tab` / `focusin` na página auditada,
 * exibindo nome acessível, função, estados ARIA e alertas de foco perdido ou encoberto (WCAG 2.4.11).
 */
export class FocusLiveTrackerController {
  private readonly doc: Document;
  private readonly win: Window;
  private readonly hudEl: HTMLElement;
  private readonly onFocusHighlight: (el: Element | null) => void;
  private readonly onFocusSnapshot?: (snapshot: LiveFocusSnapshot) => void;
  private enabled = false;
  private latestSnapshot: LiveFocusSnapshot | null = null;
  private pendingTabTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    doc: Document,
    win: Window,
    shadowRoot: ShadowRoot,
    onFocusHighlight: (el: Element | null) => void,
    onFocusSnapshot?: (snapshot: LiveFocusSnapshot) => void,
  ) {
    this.doc = doc;
    this.win = win;
    this.onFocusHighlight = onFocusHighlight;
    this.onFocusSnapshot = onFocusSnapshot;

    this.hudEl = doc.createElement('div');
    this.hudEl.className = 'focus-live-hud';
    this.hudEl.setAttribute('role', 'status');
    this.hudEl.setAttribute('aria-live', 'polite');
    this.hudEl.hidden = true;
    getOrCreateHudStack(doc, shadowRoot).appendChild(this.hudEl);
  }

  private readonly handleFocusIn = (event: FocusEvent): void => {
    if (!this.enabled) {
      return;
    }
    this.clearPendingTabCheck();
    const target = event.target as Node | null;
    if (!target || target.nodeType !== 1) {
      return;
    }
    const element = target as Element;
    if (isInsideAuditorHost(element)) {
      return;
    }
    this.recordFocusElement(element);
  };

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (!this.enabled || event.key !== 'Tab') {
      return;
    }
    this.clearPendingTabCheck();
    this.pendingTabTimer = setTimeout(() => {
      if (!this.enabled) {
        return;
      }
      const active = this.doc.activeElement;
      if (active === this.doc.body || active === this.doc.documentElement) {
        this.recordFocusElement(active);
      }
    }, 0);
  };

  private clearPendingTabCheck(): void {
    if (this.pendingTabTimer !== undefined) {
      clearTimeout(this.pendingTabTimer);
      this.pendingTabTimer = undefined;
    }
  }

  private recordFocusElement(element: Element): void {
    const isFocusLostToBody = element === this.doc.body || element === this.doc.documentElement;
    const ownerDoc = element.ownerDocument || this.doc;
    const role = isFocusLostToBody ? 'document' : computeAccessibleRole(element);
    const accessibleName = isFocusLostToBody
      ? '(foco perdido no documento)'
      : computeAccessibleName(element, ownerDoc) || '(sem nome acessível)';
    const states = collectElementStates(element);
    const blocker = isFocusLostToBody ? null : findObscuringFixedElement(element, this.win);
    let suggestedScrollMarginCss: string | undefined;
    if (blocker) {
      const blockerRect = blocker.getBoundingClientRect();
      const viewportH = this.win.innerHeight || this.doc.documentElement?.clientHeight || 800;
      if (blockerRect.top <= viewportH / 2) {
        const marginPx = Math.max(8, Math.ceil(blockerRect.bottom + 8));
        suggestedScrollMarginCss = `scroll-margin-top: ${marginPx}px;`;
      } else {
        const marginPx = Math.max(8, Math.ceil(viewportH - blockerRect.top + 8));
        suggestedScrollMarginCss = `scroll-margin-bottom: ${marginPx}px;`;
      }
    }

    this.latestSnapshot = {
      selector: isFocusLostToBody ? element.tagName.toLowerCase() : buildUniqueSelector(element),
      tagName: element.tagName.toLowerCase(),
      role,
      accessibleName,
      states,
      isObscuredByFixed: Boolean(blocker),
      obscuredBySelector: blocker ? buildUniqueSelector(blocker) : undefined,
      suggestedScrollMarginCss,
      isFocusLostToBody,
      elementRef: element,
    };

    this.renderHud(this.latestSnapshot);
    this.onFocusHighlight(isFocusLostToBody ? null : element);
    this.onFocusSnapshot?.(this.latestSnapshot);
  }

  private renderHud(snapshot: LiveFocusSnapshot | null): void {
    this.hudEl.innerHTML = '';
    if (!this.enabled) {
      this.hudEl.hidden = true;
      return;
    }
    this.hudEl.hidden = false;

    const header = this.doc.createElement('div');
    header.className = 'focus-hud-header';
    const title = this.doc.createElement('strong');
    title.textContent = 'Rastreador de Foco (Tab ao vivo)';
    header.appendChild(title);

    if (snapshot?.isFocusLostToBody) {
      const lostBadge = this.doc.createElement('span');
      lostBadge.className = 'pill pill-error';
      lostBadge.textContent = 'FOCO PERDIDO NO BODY';
      header.appendChild(lostBadge);
    } else if (snapshot?.isObscuredByFixed) {
      const obsBadge = this.doc.createElement('span');
      obsBadge.className = 'pill pill-error';
      obsBadge.textContent = 'OBSCURECIDO (2.4.11)';
      header.appendChild(obsBadge);
    }
    this.hudEl.appendChild(header);

    const body = this.doc.createElement('div');
    body.className = 'focus-hud-body';
    if (!snapshot) {
      body.textContent = 'Pressione Tab na página para inspecionar o elemento focado.';
    } else {
      const statesText = snapshot.states.length > 0 ? ` · ${snapshot.states.join(' ')}` : '';
      const obscuredNote = snapshot.obscuredBySelector
        ? ` · Coberto por ${snapshot.obscuredBySelector}`
        : '';
      const marginNote = snapshot.suggestedScrollMarginCss
        ? ` · Sugestão: ${snapshot.suggestedScrollMarginCss}`
        : '';
      body.textContent = `<${snapshot.tagName}> role=${snapshot.role} · "${snapshot.accessibleName}"${statesText}${obscuredNote}${marginNote} (${snapshot.selector})`;
    }
    this.hudEl.appendChild(body);
  }

  /**
   * Indica se o rastreador de foco ao vivo está ativo.
   */
  public isEnabled(): boolean {
    return this.enabled;
  }

  /**
   * Retorna o último snapshot capturado de foco ao vivo.
   */
  public getLatestSnapshot(): LiveFocusSnapshot | null {
    return this.latestSnapshot;
  }

  /**
   * Ativa ou desativa a captura de eventos de foco em tempo real.
   */
  public setEnabled(enabled: boolean): void {
    if (this.enabled === enabled) {
      return;
    }
    this.enabled = enabled;
    if (enabled) {
      this.doc.addEventListener('focusin', this.handleFocusIn, true);
      this.doc.addEventListener('keydown', this.handleKeyDown, true);
      const active = this.doc.activeElement;
      if (active && active !== this.doc.body && !isInsideAuditorHost(active)) {
        this.recordFocusElement(active);
      } else {
        this.renderHud(this.latestSnapshot);
      }
      return;
    }

    this.clearPendingTabCheck();
    this.doc.removeEventListener('focusin', this.handleFocusIn, true);
    this.doc.removeEventListener('keydown', this.handleKeyDown, true);
    this.onFocusHighlight(null);
    this.renderHud(null);
  }

  /**
   * Remove listeners e descarta o HUD flutuante do Shadow DOM.
   */
  public dispose(): void {
    this.setEnabled(false);
    this.hudEl.remove();
  }
}
