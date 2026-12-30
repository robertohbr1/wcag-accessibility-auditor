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
  private readonly onFocusTrailChange?: (trailElements: Element[]) => void;
  private enabled = false;
  private latestSnapshot: LiveFocusSnapshot | null = null;
  private focusTrail: Array<{ selector: string; role: string; name: string; elementRef: Element }> =
    [];
  private lastFocusedElement: Element | null = null;
  private lastScrollY = 0;
  private removalObserver: MutationObserver | null = null;
  private pendingTabTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    doc: Document,
    win: Window,
    shadowRoot: ShadowRoot,
    onFocusHighlight: (el: Element | null) => void,
    onFocusSnapshot?: (snapshot: LiveFocusSnapshot) => void,
    onFocusTrailChange?: (trailElements: Element[]) => void,
  ) {
    this.doc = doc;
    this.win = win;
    this.onFocusHighlight = onFocusHighlight;
    this.onFocusSnapshot = onFocusSnapshot;
    this.onFocusTrailChange = onFocusTrailChange;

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

  private recordFocusElement(
    element: Element,
    options?: { focusLostByDomRemoval?: boolean },
  ): void {
    const isFocusLostToBody = element === this.doc.body || element === this.doc.documentElement;
    const currentScrollY = this.win.scrollY || 0;
    const scrollDelta = Math.abs(currentScrollY - this.lastScrollY);
    const jumpThreshold = Math.max(300, Math.round((this.win.innerHeight || 800) * 0.65));
    const isScrollJump =
      this.lastFocusedElement !== null && !isFocusLostToBody && scrollDelta >= jumpThreshold;
    this.lastScrollY = currentScrollY;
    if (!isFocusLostToBody) {
      this.lastFocusedElement = element;
    }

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
      isScrollJump,
      scrollJumpPx: isScrollJump ? Math.round(scrollDelta) : undefined,
      focusLostByDomRemoval: Boolean(options?.focusLostByDomRemoval),
      elementRef: element,
    };

    this.renderHud(this.latestSnapshot);
    if (!isFocusLostToBody) {
      const last = this.focusTrail[this.focusTrail.length - 1];
      if (!last || last.elementRef !== element) {
        this.focusTrail.push({
          selector: this.latestSnapshot.selector,
          role,
          name: accessibleName,
          elementRef: element,
        });
        if (this.focusTrail.length > 5) {
          this.focusTrail.shift();
        }
        this.onFocusTrailChange?.(this.focusTrail.map((item) => item.elementRef));
      }
    }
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

    if (snapshot?.focusLostByDomRemoval) {
      const spaBadge = this.doc.createElement('span');
      spaBadge.className = 'pill pill-error';
      spaBadge.textContent = 'FOCO PERDIDO AO REMOVER ELEMENTO (SPA)';
      header.appendChild(spaBadge);
    } else if (snapshot?.isFocusLostToBody) {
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
    if (snapshot?.isScrollJump && snapshot.scrollJumpPx) {
      const jumpBadge = this.doc.createElement('span');
      jumpBadge.className = 'pill pill-warn';
      jumpBadge.textContent = `SALTO DE SCROLL (+${snapshot.scrollJumpPx}px)`;
      header.appendChild(jumpBadge);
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
    if (this.focusTrail.length > 1) {
      const trailEl = this.doc.createElement('div');
      trailEl.className = 'card-desc';
      trailEl.textContent = `Trilha (últimos ${this.focusTrail.length}): ${this.focusTrail.map((t) => t.selector).join(' → ')}`;
      this.hudEl.appendChild(trailEl);
    }
  }

  /**
   * Retorna os últimos 5 elementos focados na trilha ao vivo.
   */
  public getFocusTrail(): ReadonlyArray<{
    selector: string;
    role: string;
    name: string;
    elementRef: Element;
  }> {
    return [...this.focusTrail];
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
      this.lastScrollY = this.win.scrollY || 0;
      this.doc.addEventListener('focusin', this.handleFocusIn, true);
      this.doc.addEventListener('keydown', this.handleKeyDown, true);
      if (this.doc.body && typeof MutationObserver !== 'undefined') {
        this.removalObserver = new MutationObserver(() => {
          if (!this.enabled || !this.lastFocusedElement) {
            return;
          }
          if (!this.lastFocusedElement.isConnected) {
            const active = this.doc.activeElement;
            this.lastFocusedElement = null;
            if (!active || active === this.doc.body || active === this.doc.documentElement) {
              this.recordFocusElement(this.doc.body || this.doc.documentElement, {
                focusLostByDomRemoval: true,
              });
            }
          }
        });
        this.removalObserver.observe(this.doc.body, { childList: true, subtree: true });
      }
      const active = this.doc.activeElement;
      if (active && active !== this.doc.body && !isInsideAuditorHost(active)) {
        this.recordFocusElement(active);
      } else {
        this.renderHud(this.latestSnapshot);
      }
      return;
    }

    this.clearPendingTabCheck();
    this.removalObserver?.disconnect();
    this.removalObserver = null;
    this.lastFocusedElement = null;
    this.focusTrail = [];
    this.onFocusTrailChange?.([]);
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
