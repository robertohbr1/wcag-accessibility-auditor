import { isInsideAuditorHost } from '../dom/element-inspector';
import { getOrCreateHudStack } from './hud-stack';

export type SmokeCheckStatus = 'pending' | 'pass' | 'fail';

export interface KeyboardSmokeCheckSnapshot {
  skipLinkFirstTab: SmokeCheckStatus;
  focusVisible: SmokeCheckStatus;
  notObscuredByFixed: SmokeCheckStatus;
  noFocusLossToBody: SmokeCheckStatus;
  noKeyboardTrap: SmokeCheckStatus;
  noBlockedNavKeys: SmokeCheckStatus;
  tabPressCount: number;
  notes: string[];
}

const SMOKE_LABELS: ReadonlyArray<{
  key: keyof Pick<
    KeyboardSmokeCheckSnapshot,
    | 'skipLinkFirstTab'
    | 'focusVisible'
    | 'notObscuredByFixed'
    | 'noFocusLossToBody'
    | 'noKeyboardTrap'
    | 'noBlockedNavKeys'
  >;
  label: string;
}> = [
  { key: 'skipLinkFirstTab', label: '1º Tab revelou skip link funcional' },
  { key: 'focusVisible', label: 'Foco visível em todos os alvos' },
  { key: 'notObscuredByFixed', label: 'Nenhum foco coberto por barra fixa' },
  { key: 'noFocusLossToBody', label: 'Sem perda de foco para <body>' },
  { key: 'noKeyboardTrap', label: 'Sem armadilha de teclado' },
  { key: 'noBlockedNavKeys', label: 'Teclas de navegação (Espaço/Setas/PageDown) livres' },
];

const NAV_KEYS_SET = new Set([' ', 'ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', '/']);
const COMPOSITE_ROLE_SELECTOR =
  '[role="listbox"], [role="menu"], [role="menubar"], [role="tablist"], [role="grid"], [role="tree"], [role="slider"]';

const SKIP_TEXT_RE = /\b(pular|ir\s+para|saltar|skip|conte[uú]do|main)\b/i;

/**
 * Passeio guiado de teclado (Smoke Test passivo): observa `Tab`, `Shift+Tab`, `Escape` e `focusin`
 * marcando 5 critérios essenciais em tempo real dentro do HUD stack unificado.
 */
export class KeyboardSmokeTesterController {
  private readonly doc: Document;
  private readonly win: Window;
  private readonly shadowRoot: ShadowRoot;
  private enabled = false;
  private hudEl: HTMLElement | null = null;
  private onCloseCallback?: () => void;
  private lastPressedKey: string | null = null;
  private recentFocusTrail: Element[] = [];
  private snapshot: KeyboardSmokeCheckSnapshot = this.createInitialSnapshot();

  constructor(doc: Document, win: Window, shadowRoot: ShadowRoot, onClose?: () => void) {
    this.doc = doc;
    this.win = win;
    this.shadowRoot = shadowRoot;
    this.onCloseCallback = onClose;
  }

  private createInitialSnapshot(): KeyboardSmokeCheckSnapshot {
    return {
      skipLinkFirstTab: 'pending',
      focusVisible: 'pending',
      notObscuredByFixed: 'pending',
      noFocusLossToBody: 'pending',
      noKeyboardTrap: 'pending',
      noBlockedNavKeys: 'pending',
      tabPressCount: 0,
      notes: [],
    };
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public getSnapshot(): KeyboardSmokeCheckSnapshot {
    return { ...this.snapshot, notes: [...this.snapshot.notes] };
  }

  public setEnabled(next: boolean): void {
    if (this.enabled === next) {
      return;
    }
    this.enabled = next;
    if (next) {
      this.snapshot = this.createInitialSnapshot();
      this.recentFocusTrail = [];
      this.lastPressedKey = null;
      this.mountHud();
      this.doc.addEventListener('keydown', this.handleKeyDown, true);
      this.doc.addEventListener('keydown', this.handleNavKeyBubble, false);
      this.doc.addEventListener('focusin', this.handleFocusIn, true);
      this.doc.addEventListener('focusout', this.handleFocusOut, true);
      this.renderHud();
    } else {
      this.detachListeners();
      this.unmountHud();
    }
  }

  public formatSummaryText(): string {
    const icon = (st: SmokeCheckStatus): string =>
      st === 'pass' ? '✓' : st === 'fail' ? '✗' : '•';
    const lines = [
      `Passeio Guiado de Teclado (${this.snapshot.tabPressCount} Tab(s))`,
      ...SMOKE_LABELS.map((item) => `${icon(this.snapshot[item.key])} ${item.label}`),
    ];
    if (this.snapshot.notes.length > 0) {
      lines.push('', 'Observações:', ...this.snapshot.notes.map((n) => `- ${n}`));
    }
    return lines.join('\n');
  }

  private recordNote(note: string): void {
    if (!this.snapshot.notes.includes(note) && this.snapshot.notes.length < 8) {
      this.snapshot.notes.push(note);
    }
  }

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (!this.enabled) {
      return;
    }
    this.lastPressedKey = event.key;
    if (event.key === 'Tab') {
      this.snapshot.tabPressCount += 1;
      if (this.snapshot.noKeyboardTrap === 'pending' && this.snapshot.tabPressCount >= 5) {
        this.snapshot.noKeyboardTrap = 'pass';
      }
      this.renderHud();
    }
  };

  private readonly handleNavKeyBubble = (event: KeyboardEvent): void => {
    if (!this.enabled || !NAV_KEYS_SET.has(event.key)) {
      return;
    }
    const target = event.target as Element | null;
    if (!target || target.nodeType !== 1 || isInsideAuditorHost(target)) {
      return;
    }
    const tag = target.tagName.toLowerCase();
    const isEditable =
      tag === 'input' ||
      tag === 'textarea' ||
      tag === 'select' ||
      (target as HTMLElement).isContentEditable ||
      target.getAttribute('contenteditable') === 'true';
    if (isEditable || target.closest(COMPOSITE_ROLE_SELECTOR)) {
      return;
    }
    if (event.defaultPrevented) {
      this.snapshot.noBlockedNavKeys = 'fail';
      this.recordNote(
        `Tecla "${event.key === ' ' ? 'Space' : event.key}" teve preventDefault() fora de widget composto.`,
      );
      this.renderHud();
      return;
    }
    if (this.snapshot.noBlockedNavKeys === 'pending') {
      this.snapshot.noBlockedNavKeys = 'pass';
      this.renderHud();
    }
  };

  private readonly handleFocusOut = (): void => {
    if (!this.enabled || this.lastPressedKey !== 'Escape') {
      return;
    }
    setTimeout(() => {
      if (!this.enabled) {
        return;
      }
      const active = this.doc.activeElement;
      if (!active || active === this.doc.body || active === this.doc.documentElement) {
        this.snapshot.noFocusLossToBody = 'fail';
        this.recordNote('Foco caiu para <body> após pressionar Escape.');
        this.renderHud();
      } else if (this.snapshot.noFocusLossToBody === 'pending') {
        this.snapshot.noFocusLossToBody = 'pass';
        this.renderHud();
      }
    }, 30);
  };

  private readonly handleFocusIn = (event: FocusEvent): void => {
    if (!this.enabled) {
      return;
    }
    const target = event.target as Element | null;
    if (!target || target.nodeType !== 1 || isInsideAuditorHost(target)) {
      return;
    }

    if (this.snapshot.tabPressCount === 1 && this.snapshot.skipLinkFirstTab === 'pending') {
      const isSkipAnchor =
        target.tagName.toLowerCase() === 'a' &&
        (target.getAttribute('href') || '').startsWith('#') &&
        (SKIP_TEXT_RE.test(target.textContent || '') || target.classList.contains('skip-link'));
      this.snapshot.skipLinkFirstTab = isSkipAnchor ? 'pass' : 'fail';
      if (!isSkipAnchor) {
        this.recordNote('O 1º Tab não focou um skip link.');
      }
    }

    const style = this.win.getComputedStyle(target);
    const hasNoOutline =
      (style.outlineStyle === 'none' || style.outlineWidth === '0px') &&
      (!style.boxShadow || style.boxShadow === 'none');
    if (hasNoOutline) {
      this.snapshot.focusVisible = 'fail';
      this.recordNote(`Sem indicador de foco visível em <${target.tagName.toLowerCase()}>.`);
    } else if (this.snapshot.focusVisible === 'pending') {
      this.snapshot.focusVisible = 'pass';
    }

    const rect = target.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0 && typeof this.doc.elementFromPoint === 'function') {
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const vw = this.win.innerWidth || 1280;
      const vh = this.win.innerHeight || 800;
      if (cx >= 0 && cx < vw && cy >= 0 && cy < vh) {
        const hit = this.doc.elementFromPoint(cx, cy);
        if (
          hit &&
          !isInsideAuditorHost(hit) &&
          hit !== target &&
          !target.contains(hit) &&
          !hit.contains(target)
        ) {
          const hitStyle = this.win.getComputedStyle(hit);
          if (hitStyle.position === 'fixed' || hitStyle.position === 'sticky') {
            this.snapshot.notObscuredByFixed = 'fail';
            this.recordNote('Elemento focado coberto por barra fixed/sticky.');
          }
        } else if (this.snapshot.notObscuredByFixed === 'pending') {
          this.snapshot.notObscuredByFixed = 'pass';
        }
      }
    }

    if (this.snapshot.noFocusLossToBody === 'pending' && this.snapshot.tabPressCount >= 2) {
      this.snapshot.noFocusLossToBody = 'pass';
    }

    this.recentFocusTrail.push(target);
    if (this.recentFocusTrail.length > 6) {
      this.recentFocusTrail.shift();
    }
    if (this.recentFocusTrail.length === 6) {
      const uniqueCount = new Set(this.recentFocusTrail).size;
      if (uniqueCount <= 2) {
        this.snapshot.noKeyboardTrap = 'fail';
        this.recordNote('Possível armadilha de teclado: foco alternando entre <= 2 elementos.');
      }
    }

    this.renderHud();
  };

  private mountHud(): void {
    this.unmountHud();
    const stack = getOrCreateHudStack(this.doc, this.shadowRoot);
    const hud = this.doc.createElement('div');
    hud.className = 'keyboard-smoke-hud';
    hud.setAttribute('role', 'region');
    hud.setAttribute('aria-label', 'Passeio guiado de teclado');
    stack.appendChild(hud);
    this.hudEl = hud;
  }

  private renderHud(): void {
    if (!this.hudEl) {
      return;
    }
    this.hudEl.innerHTML = '';
    const hdr = this.doc.createElement('div');
    hdr.className = 'hud-header-row';
    const title = this.doc.createElement('strong');
    title.textContent = `⌨️ Smoke Test Teclado (${this.snapshot.tabPressCount} Tab)`;
    const closeBtn = this.doc.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'copy-btn';
    closeBtn.textContent = '×';
    closeBtn.setAttribute('aria-label', 'Fechar passeio de teclado');
    closeBtn.addEventListener('click', () => {
      this.setEnabled(false);
      this.onCloseCallback?.();
    });
    hdr.append(title, closeBtn);
    this.hudEl.appendChild(hdr);

    const list = this.doc.createElement('ul');
    list.className = 'keyboard-smoke-list';
    for (const item of SMOKE_LABELS) {
      const status = this.snapshot[item.key];
      const li = this.doc.createElement('li');
      li.className = `smoke-item smoke-${status}`;
      li.textContent = `${status === 'pass' ? '✓' : status === 'fail' ? '✗' : '•'} ${item.label}`;
      list.appendChild(li);
    }
    this.hudEl.appendChild(list);

    const copyBtn = this.doc.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'copy-btn';
    copyBtn.textContent = 'Copiar resumo';
    copyBtn.addEventListener('click', () => {
      const txt = this.formatSummaryText();
      void this.win.navigator?.clipboard?.writeText?.(txt);
      copyBtn.textContent = 'Copiado!';
      setTimeout(() => {
        copyBtn.textContent = 'Copiar resumo';
      }, 1500);
    });
    this.hudEl.appendChild(copyBtn);
  }

  private unmountHud(): void {
    this.hudEl?.remove();
    this.hudEl = null;
  }

  private detachListeners(): void {
    this.doc.removeEventListener('keydown', this.handleKeyDown, true);
    this.doc.removeEventListener('keydown', this.handleNavKeyBubble, false);
    this.doc.removeEventListener('focusin', this.handleFocusIn, true);
    this.doc.removeEventListener('focusout', this.handleFocusOut, true);
  }

  public dispose(): void {
    this.enabled = false;
    this.detachListeners();
    this.unmountHud();
  }
}
