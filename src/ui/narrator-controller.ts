import { computeAccessibleName, computeAccessibleRole } from '../dom/accessible-name';
import { isElementVisible, isInsideAuditorHost } from '../dom/element-inspector';
import { getOrCreateHudStack } from './hud-stack';

export type ScreenReaderQuickNavKey = 'h' | 'l' | 'b' | 'd' | 'f' | 't' | 'g';

const QUICK_NAV_SELECTORS: Readonly<Record<ScreenReaderQuickNavKey, string>> = {
  h: 'h1, h2, h3, h4, h5, h6, [role="heading"]',
  l: 'a[href], [role="link"]',
  b: 'button, input[type="button"], input[type="submit"], input[type="reset"], [role="button"]',
  d: 'main, nav, header, footer, aside, [role="main"], [role="navigation"], [role="banner"], [role="contentinfo"], [role="complementary"], [role="search"], section[aria-label], section[aria-labelledby]',
  f: 'input:not([type="hidden"]), select, textarea, [role="textbox"], [role="combobox"], [role="checkbox"], [role="radio"], [role="switch"]',
  t: 'table, [role="table"], [role="grid"]',
  g: 'img, svg[role="img"], [role="img"], figure',
};

const QUICK_NAV_LABELS: Readonly<Record<ScreenReaderQuickNavKey, string>> = {
  h: 'Títulos',
  l: 'Links',
  b: 'Botões',
  d: 'Regiões',
  f: 'Campos',
  t: 'Tabelas',
  g: 'Imagens',
};

const QUICK_NAV_KEYS: ReadonlyArray<ScreenReaderQuickNavKey> = ['h', 'l', 'b', 'd', 'f', 't', 'g'];

/**
 * Coleta os alvos visíveis da página para um atalho rápido de leitor de tela (`H/L/B/D/F/T/G`),
 * ignorando elementos pertencentes ao próprio overlay do auditor.
 */
export function collectQuickNavTargets(doc: Document, key: ScreenReaderQuickNavKey): Element[] {
  const win = doc.defaultView;
  const selector = QUICK_NAV_SELECTORS[key];
  const results: Element[] = [];
  for (const el of Array.from(doc.querySelectorAll(selector))) {
    if (isInsideAuditorHost(el)) {
      continue;
    }
    if (win && !isElementVisible(el, win)) {
      continue;
    }
    results.push(el);
  }
  return results;
}

function isEditableKeyboardTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) {
    return false;
  }
  const tag = target.tagName.toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
    return true;
  }
  return (target as HTMLElement).isContentEditable === true;
}

const MAX_SPEECH_HISTORY = 6;
const SUPPORTED_RATES = [0.8, 1, 1.25, 1.5] as const;

const NATIVE_FOCUSABLE_TAGS = new Set(['A', 'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA', 'SUMMARY']);

function resolveDescribedByText(el: Element, doc: Document): string {
  const raw = el.getAttribute('aria-describedby');
  if (!raw) {
    return '';
  }
  const ownerDoc = el.ownerDocument || doc;
  const parts: string[] = [];
  for (const id of raw.split(/\s+/).filter(Boolean)) {
    const refEl = ownerDoc.getElementById(id);
    const txt = refEl?.textContent?.replace(/\s+/g, ' ').trim();
    if (txt) {
      parts.push(txt);
    }
  }
  return parts.join('. ');
}

/**
 * Formata um anúncio equivalente ao que um leitor de tela (Narrador/NVDA) verbaliza
 * para o elemento informado (função, nível de título, nome, descrição, estados e landmark).
 */
export function formatAccessibleAnnouncement(el: Element, doc: Document): string {
  const role = computeAccessibleRole(el) || el.tagName.toLowerCase();
  const headingMatch = /^h([1-6])$/i.exec(el.tagName);
  const ariaLevel = el.getAttribute('aria-level');
  const levelHint =
    role === 'heading' ? ` nível ${headingMatch ? headingMatch[1] : ariaLevel || '?'}` : '';

  const name = computeAccessibleName(el, doc).replace(/\s+/g, ' ').trim();
  const describedBy = resolveDescribedByText(el, doc);
  const states: string[] = [];

  for (const attr of [
    'aria-expanded',
    'aria-selected',
    'aria-checked',
    'aria-pressed',
    'aria-invalid',
    'aria-current',
  ]) {
    const val = el.getAttribute(attr);
    if (val !== null && val.trim() !== '') {
      states.push(`${attr.replace('aria-', '')}: ${val.trim()}`);
    }
  }
  if (el.hasAttribute('required') || el.getAttribute('aria-required') === 'true') {
    states.push('obrigatório');
  }
  if (el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true') {
    states.push('desabilitado');
  }

  const landmark = el.closest('main, nav, header, footer, aside, [role="dialog"], dialog');
  const landmarkHint =
    landmark && landmark !== el
      ? `em ${computeAccessibleRole(landmark) || landmark.tagName.toLowerCase()}`
      : '';

  const namePart = name ? `"${name}"` : '(sem nome acessível!)';
  const descPart = describedBy ? ` · descrição: ${describedBy}` : '';
  const statePart = states.length > 0 ? ` [${states.join(', ')}]` : '';
  const regionPart = landmarkHint ? ` · ${landmarkHint}` : '';
  return `${role}${levelHint}: ${namePart}${descPart}${statePart}${regionPart}`;
}

function isNativelyFocusable(el: Element): boolean {
  if (el.hasAttribute('tabindex')) {
    return true;
  }
  if (el.tagName === 'A') {
    return el.hasAttribute('href');
  }
  return NATIVE_FOCUSABLE_TAGS.has(el.tagName);
}

/**
 * Rola até o elemento e move o foco real do navegador para ele, aplicando `tabindex="-1"`
 * temporário apenas quando não for nativamente focável e restaurando ao perder o foco.
 */
export function focusElementForScreenReader(el: Element): () => void {
  const htmlEl = el as HTMLElement;
  if (typeof htmlEl.scrollIntoView === 'function') {
    htmlEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  const addedTempTabIndex = !isNativelyFocusable(el);
  if (addedTempTabIndex) {
    htmlEl.setAttribute('tabindex', '-1');
  }

  let cleaned = false;
  const cleanup = (): void => {
    if (cleaned) {
      return;
    }
    cleaned = true;
    htmlEl.removeEventListener('blur', cleanup);
    if (addedTempTabIndex) {
      htmlEl.removeAttribute('tabindex');
    }
  };

  if (addedTempTabIndex) {
    htmlEl.addEventListener('blur', cleanup, { once: true });
  }

  if (typeof htmlEl.focus === 'function') {
    try {
      htmlEl.focus({ preventScroll: true });
    } catch {
      htmlEl.focus();
    }
  }

  return cleanup;
}

interface SpeechWinLike {
  speechSynthesis?: SpeechSynthesis;
  SpeechSynthesisUtterance?: typeof SpeechSynthesisUtterance;
}

/**
 * Controla o Narrador Integrado (Web Speech API `pt-BR` + Speech Viewer estilo NVDA/Narrador)
 * e o fluxo de handoff com foco posicionado para o Narrador real do Windows (`Win + Ctrl + Enter`).
 */
export class NarratorVoiceController {
  private readonly doc: Document;
  private readonly win: Window;
  private readonly onHighlight?: (el: Element | null) => void;
  private enabled = false;
  private rate = 1;
  private selectedVoiceName = '';
  private readingQueue: Element[] = [];
  private currentIndex = -1;
  private history: string[] = [];
  private latestAnnouncement = '';
  private isContinuousReading = false;
  private isProgrammaticFocus = false;
  private activeFocusCleanup: (() => void) | null = null;
  private liveObserver: MutationObserver | null = null;

  private readonly hudEl: HTMLElement;
  private readonly currentEl: HTMLElement;
  private readonly historyEl: HTMLUListElement;
  private readonly quickNavBarEl: HTMLElement;
  private readonly playPauseBtn: HTMLButtonElement;
  private readonly rateSelect: HTMLSelectElement;
  private readonly voiceSelect: HTMLSelectElement;
  private readonly handoffEl: HTMLElement;
  private readonly handoffTextEl: HTMLElement;
  private readonly handoffRestoreBtn: HTMLButtonElement;
  private handoffRestoreCallback: (() => void) | null = null;
  private readonly quickNavIndices = new Map<ScreenReaderQuickNavKey, number>();

  private readonly onQuickNavKeyDown = (event: KeyboardEvent): void => {
    if (!this.enabled || event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    if (isEditableKeyboardTarget(event.target)) {
      return;
    }
    const lower = event.key.toLowerCase();
    if (!QUICK_NAV_KEYS.includes(lower as ScreenReaderQuickNavKey)) {
      return;
    }
    event.preventDefault();
    this.jumpByShortcutKey(lower as ScreenReaderQuickNavKey, event.shiftKey);
  };

  private readonly onFocusIn = (event: FocusEvent): void => {
    if (!this.enabled || this.isContinuousReading || this.isProgrammaticFocus) {
      return;
    }
    const target = event.target instanceof Element ? event.target : this.doc.activeElement;
    if (!target || isInsideAuditorHost(target)) {
      return;
    }
    const idx = this.readingQueue.indexOf(target);
    if (idx >= 0) {
      this.currentIndex = idx;
    }
    this.announceElement(target, false);
  };

  constructor(
    doc: Document,
    win: Window,
    shadowRoot: ShadowRoot,
    onHighlight?: (el: Element | null) => void,
  ) {
    this.doc = doc;
    this.win = win;
    this.onHighlight = onHighlight;

    this.hudEl = doc.createElement('section');
    this.hudEl.className = 'narrator-hud';
    this.hudEl.setAttribute('aria-label', 'Narrador integrado e visualizador de fala');
    this.hudEl.hidden = true;

    const header = doc.createElement('div');
    header.className = 'narrator-hud-header';
    const title = doc.createElement('strong');
    title.textContent = '🔊 Narrador (Speech Viewer)';
    const closeBtn = doc.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'copy-btn';
    closeBtn.textContent = '×';
    closeBtn.setAttribute('aria-label', 'Fechar narrador');
    closeBtn.addEventListener('click', () => this.disable());
    header.append(title, closeBtn);

    const controls = doc.createElement('div');
    controls.className = 'narrator-hud-controls';

    const prevBtn = doc.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'copy-btn';
    prevBtn.textContent = '⏮ Anterior';
    prevBtn.addEventListener('click', () => this.stepPrevious());

    this.playPauseBtn = doc.createElement('button');
    this.playPauseBtn.type = 'button';
    this.playPauseBtn.className = 'copy-btn';
    this.playPauseBtn.textContent = '▶ Ler daqui';
    this.playPauseBtn.addEventListener('click', () => {
      if (this.isContinuousReading) {
        this.stopSpeech();
      } else {
        this.startContinuousReading();
      }
    });

    const nextBtn = doc.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'copy-btn';
    nextBtn.textContent = '⏭ Próximo';
    nextBtn.addEventListener('click', () => this.stepNext());

    const stopBtn = doc.createElement('button');
    stopBtn.type = 'button';
    stopBtn.className = 'copy-btn';
    stopBtn.textContent = '⏹ Parar';
    stopBtn.addEventListener('click', () => this.stopSpeech());

    this.rateSelect = doc.createElement('select');
    this.rateSelect.className = 'vision-select';
    this.rateSelect.setAttribute('aria-label', 'Velocidade da voz');
    for (const rateOption of SUPPORTED_RATES) {
      const opt = doc.createElement('option');
      opt.value = String(rateOption);
      opt.textContent = `${rateOption}×`;
      opt.selected = rateOption === this.rate;
      this.rateSelect.appendChild(opt);
    }
    this.rateSelect.addEventListener('change', () => {
      this.setRate(Number(this.rateSelect.value));
    });

    this.voiceSelect = doc.createElement('select');
    this.voiceSelect.className = 'vision-select';
    this.voiceSelect.setAttribute('aria-label', 'Voz do narrador');
    this.voiceSelect.addEventListener('change', () => {
      this.selectedVoiceName = this.voiceSelect.value;
    });

    controls.append(
      prevBtn,
      this.playPauseBtn,
      nextBtn,
      stopBtn,
      this.rateSelect,
      this.voiceSelect,
    );

    this.quickNavBarEl = doc.createElement('div');
    this.quickNavBarEl.className = 'narrator-quick-nav';
    this.quickNavBarEl.setAttribute('role', 'group');
    this.quickNavBarEl.setAttribute(
      'aria-label',
      'Atalhos rápidos de leitor de tela (H/L/B/D/F/T/G)',
    );

    this.currentEl = doc.createElement('div');
    this.currentEl.className = 'narrator-current';
    this.currentEl.setAttribute('aria-live', 'off');
    this.currentEl.textContent = 'Aguardando foco ou clique em "Ouvir"...';

    this.historyEl = doc.createElement('ul');
    this.historyEl.className = 'narrator-history';
    this.hudEl.append(header, controls, this.quickNavBarEl, this.currentEl, this.historyEl);
    const hudStack = getOrCreateHudStack(doc, shadowRoot);
    hudStack.appendChild(this.hudEl);

    this.handoffEl = doc.createElement('div');
    this.handoffEl.className = 'windows-narrator-handoff-hud';
    this.handoffEl.setAttribute('role', 'status');
    this.handoffEl.setAttribute('aria-live', 'polite');
    this.handoffEl.hidden = true;
    this.handoffTextEl = doc.createElement('span');
    this.handoffRestoreBtn = doc.createElement('button');
    this.handoffRestoreBtn.type = 'button';
    this.handoffRestoreBtn.className = 'copy-btn';
    this.handoffRestoreBtn.textContent = 'Restaurar painel';
    this.handoffRestoreBtn.addEventListener('click', () => {
      const cb = this.handoffRestoreCallback;
      this.dismissWindowsHandoff();
      cb?.();
    });
    const handoffCloseBtn = doc.createElement('button');
    handoffCloseBtn.type = 'button';
    handoffCloseBtn.className = 'copy-btn';
    handoffCloseBtn.textContent = '×';
    handoffCloseBtn.setAttribute('aria-label', 'Fechar aviso do Narrador do Windows');
    handoffCloseBtn.addEventListener('click', () => this.dismissWindowsHandoff());
    this.handoffEl.append(this.handoffTextEl, this.handoffRestoreBtn, handoffCloseBtn);
    hudStack.appendChild(this.handoffEl);

    this.populateVoices();
  }

  private getSpeechWin(): SpeechWinLike {
    return this.win as unknown as SpeechWinLike;
  }

  private populateVoices(): void {
    const synth = this.getSpeechWin().speechSynthesis;
    this.voiceSelect.innerHTML = '';
    const defaultOpt = this.doc.createElement('option');
    defaultOpt.value = '';
    defaultOpt.textContent = 'Voz padrão (pt-BR)';
    this.voiceSelect.appendChild(defaultOpt);

    if (!synth || typeof synth.getVoices !== 'function') {
      return;
    }
    const voices = synth.getVoices();
    const sorted = [...voices].sort((a, b) => {
      const aPt = a.lang.toLowerCase().startsWith('pt') ? 0 : 1;
      const bPt = b.lang.toLowerCase().startsWith('pt') ? 0 : 1;
      return aPt - bPt || a.name.localeCompare(b.name);
    });
    for (const voice of sorted) {
      const opt = this.doc.createElement('option');
      opt.value = voice.name;
      opt.textContent = `${voice.name} (${voice.lang})`;
      opt.selected = voice.name === this.selectedVoiceName;
      this.voiceSelect.appendChild(opt);
    }
  }

  private startLiveRegionObserver(): void {
    this.stopLiveRegionObserver();
    if (typeof MutationObserver === 'undefined' || !this.doc.body) {
      return;
    }
    this.liveObserver = new MutationObserver((mutations) => {
      if (!this.enabled) {
        return;
      }
      for (const mutation of mutations) {
        const targetEl =
          mutation.target.nodeType === 1
            ? (mutation.target as Element)
            : mutation.target.parentElement;
        if (!targetEl || isInsideAuditorHost(targetEl)) {
          continue;
        }
        const liveEl = targetEl.closest('[aria-live], [role="alert"], [role="status"]');
        if (!liveEl || isInsideAuditorHost(liveEl)) {
          continue;
        }
        const text = liveEl.textContent?.replace(/\s+/g, ' ').trim();
        if (text) {
          this.recordAnnouncement(`[live] ${text}`, true);
        }
      }
    });
    this.liveObserver.observe(this.doc.body, {
      childList: true,
      characterData: true,
      subtree: true,
    });
  }

  private stopLiveRegionObserver(): void {
    this.liveObserver?.disconnect();
    this.liveObserver = null;
  }

  private syncPlayButton(): void {
    this.playPauseBtn.textContent = this.isContinuousReading ? '⏸ Pausar' : '▶ Ler daqui';
    this.playPauseBtn.setAttribute('aria-pressed', String(this.isContinuousReading));
  }

  private recordAnnouncement(text: string, speak: boolean): void {
    this.latestAnnouncement = text;
    this.history.unshift(text);
    if (this.history.length > MAX_SPEECH_HISTORY) {
      this.history.length = MAX_SPEECH_HISTORY;
    }
    this.currentEl.textContent = text;
    this.currentEl.classList.toggle('narrator-alert', text.includes('(sem nome acessível!)'));

    this.historyEl.innerHTML = '';
    for (const item of this.history.slice(1)) {
      const li = this.doc.createElement('li');
      li.textContent = item;
      this.historyEl.appendChild(li);
    }

    if (speak) {
      this.speakText(text, false);
    }
  }

  private speakText(text: string, advanceOnEnd: boolean): void {
    const speechWin = this.getSpeechWin();
    const synth = speechWin.speechSynthesis;
    const Utterance =
      speechWin.SpeechSynthesisUtterance ??
      (typeof SpeechSynthesisUtterance !== 'undefined' ? SpeechSynthesisUtterance : undefined);
    if (!synth || typeof synth.speak !== 'function' || !Utterance) {
      if (advanceOnEnd) {
        this.isContinuousReading = false;
        this.syncPlayButton();
      }
      return;
    }
    if (typeof synth.cancel === 'function') {
      synth.cancel();
    }
    const utter = new Utterance(text);
    utter.lang = 'pt-BR';
    utter.rate = this.rate;
    if (this.selectedVoiceName && typeof synth.getVoices === 'function') {
      const found = synth.getVoices().find((v) => v.name === this.selectedVoiceName);
      if (found) {
        utter.voice = found;
      }
    }
    if (advanceOnEnd) {
      utter.onend = () => {
        if (!this.enabled || !this.isContinuousReading) {
          return;
        }
        if (this.currentIndex + 1 < this.readingQueue.length) {
          this.currentIndex += 1;
          this.announceElement(this.readingQueue[this.currentIndex], true, true);
        } else {
          this.isContinuousReading = false;
          this.syncPlayButton();
        }
      };
    }
    synth.speak(utter);
  }

  private announceElement(el: Element, shouldFocus: boolean, advanceOnEnd = false): void {
    if (shouldFocus) {
      this.activeFocusCleanup?.();
      this.isProgrammaticFocus = true;
      try {
        this.activeFocusCleanup = focusElementForScreenReader(el);
      } finally {
        this.isProgrammaticFocus = false;
      }
    }
    this.onHighlight?.(el);
    const announcement = formatAccessibleAnnouncement(el, this.doc);
    this.recordAnnouncement(announcement, false);
    this.speakText(announcement, advanceOnEnd);
  }

  private startContinuousReading(): void {
    if (this.readingQueue.length === 0) {
      return;
    }
    if (this.currentIndex < 0 || this.currentIndex >= this.readingQueue.length) {
      this.currentIndex = 0;
    }
    this.isContinuousReading = true;
    this.syncPlayButton();
    this.announceElement(this.readingQueue[this.currentIndex], true, true);
  }

  private renderQuickNavBar(): void {
    this.quickNavBarEl.innerHTML = '';
    for (const key of QUICK_NAV_KEYS) {
      const count = collectQuickNavTargets(this.doc, key).length;
      const chip = this.doc.createElement('button');
      chip.type = 'button';
      chip.className = 'copy-btn narrator-quick-chip';
      chip.textContent = `${key.toUpperCase()} ${QUICK_NAV_LABELS[key]} (${count})`;
      chip.setAttribute(
        'aria-label',
        `Ir para próximo item de ${QUICK_NAV_LABELS[key]} (atalho ${key.toUpperCase()}, Shift+${key.toUpperCase()} para anterior)`,
      );
      chip.addEventListener('click', (event) => {
        this.jumpByShortcutKey(key, event.shiftKey);
      });
      this.quickNavBarEl.appendChild(chip);
    }
  }

  private enable(): void {
    if (!this.enabled) {
      this.enabled = true;
      this.doc.addEventListener('focusin', this.onFocusIn, true);
      this.doc.addEventListener('keydown', this.onQuickNavKeyDown, true);
      this.startLiveRegionObserver();
    }
    this.populateVoices();
    this.renderQuickNavBar();
    this.hudEl.hidden = false;
  }

  private disable(): void {
    this.enabled = false;
    this.isContinuousReading = false;
    this.syncPlayButton();
    this.stopSpeech();
    this.stopLiveRegionObserver();
    this.doc.removeEventListener('focusin', this.onFocusIn, true);
    this.doc.removeEventListener('keydown', this.onQuickNavKeyDown, true);
    this.activeFocusCleanup?.();
    this.activeFocusCleanup = null;
    this.hudEl.hidden = true;
    this.onHighlight?.(null);
  }

  /**
   * Simula navegação rápida de leitores de tela (NVDA/JAWS/VoiceOver) pelas teclas
   * `H` (títulos), `L` (links), `B` (botões), `D` (regiões), `F` (campos), `T` (tabelas) e `G` (imagens).
   */
  public jumpByShortcutKey(
    key: ScreenReaderQuickNavKey,
    backwards: boolean = false,
  ): { found: boolean; index: number; total: number; announcement: string } {
    this.enable();
    this.isContinuousReading = false;
    this.syncPlayButton();
    const targets = collectQuickNavTargets(this.doc, key);
    const upperKey = key.toUpperCase();
    const label = QUICK_NAV_LABELS[key];
    if (targets.length === 0) {
      const msg = `[Atalho ${upperKey}] Nenhum item de ${label.toLowerCase()} encontrado.`;
      this.recordAnnouncement(msg, false);
      this.speakText(msg, false);
      return { found: false, index: -1, total: 0, announcement: msg };
    }

    const prevIdx = this.quickNavIndices.get(key) ?? -1;
    const nextIdx = backwards
      ? prevIdx <= 0
        ? targets.length - 1
        : prevIdx - 1
      : (prevIdx + 1) % targets.length;
    this.quickNavIndices.set(key, nextIdx);

    const el = targets[nextIdx];
    this.activeFocusCleanup?.();
    this.isProgrammaticFocus = true;
    try {
      this.activeFocusCleanup = focusElementForScreenReader(el);
    } finally {
      this.isProgrammaticFocus = false;
    }
    this.onHighlight?.(el);
    const summary = formatAccessibleAnnouncement(el, this.doc);
    const announcement = `[Atalho ${upperKey} ${nextIdx + 1}/${targets.length}] ${summary}`;
    this.recordAnnouncement(announcement, false);
    this.speakText(announcement, false);
    return { found: true, index: nextIdx, total: targets.length, announcement };
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public getLatestAnnouncement(): string {
    return this.latestAnnouncement;
  }

  public getHistory(): string[] {
    return [...this.history];
  }

  public setRate(rate: number): void {
    this.rate = Number.isFinite(rate) && rate >= 0.5 && rate <= 2.5 ? rate : 1;
    this.rateSelect.value = String(this.rate);
  }

  /**
   * Atualiza a fila de elementos do fluxo linear usada pelos controles Anterior/Próximo/Ler daqui.
   */
  public setLinearElements(elements: Element[]): void {
    this.readingQueue = elements.filter((el) => el.isConnected && !isInsideAuditorHost(el));
    if (this.currentIndex >= this.readingQueue.length) {
      this.currentIndex = this.readingQueue.length - 1;
    }
  }

  /**
   * Alterna o Narrador Integrado, começando opcionalmente pelo elemento selecionado.
   */
  public toggle(startElement?: Element): boolean {
    if (this.enabled) {
      this.disable();
      return false;
    }
    this.enable();
    const candidate =
      startElement ??
      (this.doc.activeElement && !isInsideAuditorHost(this.doc.activeElement)
        ? this.doc.activeElement
        : this.readingQueue[0]);
    if (candidate) {
      this.speakFromElement(candidate);
    }
    return true;
  }

  /**
   * Liga o Narrador (se desligado), foca o elemento selecionado e lê seu anúncio imediatamente.
   */
  public speakFromElement(el: Element): void {
    this.enable();
    this.isContinuousReading = false;
    this.syncPlayButton();
    const idx = this.readingQueue.indexOf(el);
    if (idx >= 0) {
      this.currentIndex = idx;
    } else if (el.isConnected && !isInsideAuditorHost(el)) {
      this.readingQueue.unshift(el);
      this.currentIndex = 0;
    }
    this.announceElement(el, true, false);
  }

  public stepNext(): void {
    if (this.readingQueue.length === 0) {
      return;
    }
    this.enable();
    this.isContinuousReading = false;
    this.syncPlayButton();
    this.currentIndex = Math.min(this.readingQueue.length - 1, this.currentIndex + 1);
    this.announceElement(this.readingQueue[this.currentIndex], true, false);
  }

  public stepPrevious(): void {
    if (this.readingQueue.length === 0) {
      return;
    }
    this.enable();
    this.isContinuousReading = false;
    this.syncPlayButton();
    this.currentIndex = Math.max(0, this.currentIndex - 1);
    this.announceElement(this.readingQueue[this.currentIndex], true, false);
  }

  public stopSpeech(): void {
    this.isContinuousReading = false;
    this.syncPlayButton();
    const synth = this.getSpeechWin().speechSynthesis;
    if (synth && typeof synth.cancel === 'function') {
      synth.cancel();
    }
  }

  /**
   * Posiciona o foco real no elemento selecionado, minimiza o painel do auditor e orienta
   * o usuário a pressionar `Win + Ctrl + Enter` para iniciar o Narrador nativo do Windows ali.
   */
  public prepareForWindowsNarrator(
    el: Element,
    onMinimizePanel: () => void,
    onRestorePanel: () => void,
  ): void {
    this.activeFocusCleanup?.();
    this.activeFocusCleanup = focusElementForScreenReader(el);
    this.onHighlight?.(el);
    this.handoffRestoreCallback = onRestorePanel;
    const summary = formatAccessibleAnnouncement(el, this.doc);
    this.handoffTextEl.textContent =
      `Elemento focado para o Narrador do Windows — pressione Win + Ctrl + Enter para ligar/desligar ` +
      `(CapsLock + Setas para navegar). Atual: ${summary}`;
    this.handoffEl.hidden = false;
    onMinimizePanel();
  }

  public dismissWindowsHandoff(): void {
    this.handoffEl.hidden = true;
    this.handoffRestoreCallback = null;
  }

  public dispose(): void {
    this.disable();
    this.dismissWindowsHandoff();
    this.hudEl.remove();
    this.handoffEl.remove();
  }
}
