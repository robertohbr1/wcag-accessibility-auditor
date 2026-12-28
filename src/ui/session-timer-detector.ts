export interface DetectedSessionTimer {
  id: string;
  kind: 'timeout' | 'interval';
  delayMs: number;
  durationLabel: string;
  matchedKeyword: string;
  hasExtensionHintInDom: boolean;
  message: string;
  detectedAtIso: string;
}

export interface SessionTimerDetectorSnapshot {
  timers: DetectedSessionTimer[];
  unwarnedCount: number;
}

const MIN_SESSION_TIMER_MS = 60_000;
const SESSION_KEYWORD_RE =
  /\b(?:logout|signout|sign_out|session|sess[aã]o|expir|timeout|inativ|location\.(?:href|replace|assign)|redirect)\b/i;
const EXTEND_HINT_RE =
  /\b(?:estender|renovar|continuar conectado|manter conectado|extend session|keep alive|stay signed in)\b/i;

function formatDurationPt(ms: number): string {
  const totalSec = Math.round(ms / 1000);
  if (totalSec < 60) {
    return `${totalSec}s`;
  }
  const mins = Math.round(totalSec / 60);
  if (mins < 60) {
    return `${mins} min`;
  }
  const hours = (mins / 60).toFixed(1).replace(/\.0$/, '');
  return `${hours} h`;
}

/**
 * Monitora de forma reversível chamadas a `setTimeout` / `setInterval` longos (>= 60s)
 * cujo callback sugere logout, expiração de sessão ou redirecionamento sem aviso/extensão (WCAG 2.2.1).
 */
export class SessionTimerDetectorController {
  private readonly doc: Document;
  private readonly win: Window;
  private readonly onDetect?: (snapshot: SessionTimerDetectorSnapshot) => void;
  private originalSetTimeout: Window['setTimeout'] | null = null;
  private originalSetInterval: Window['setInterval'] | null = null;
  private installed = false;
  private timers: DetectedSessionTimer[] = [];
  private counter = 0;

  constructor(
    doc: Document,
    win: Window,
    onDetect?: (snapshot: SessionTimerDetectorSnapshot) => void,
  ) {
    this.doc = doc;
    this.win = win;
    this.onDetect = onDetect;
  }

  public isInstalled(): boolean {
    return this.installed;
  }

  public getSnapshot(): SessionTimerDetectorSnapshot {
    return {
      timers: [...this.timers],
      unwarnedCount: this.timers.filter((t) => !t.hasExtensionHintInDom).length,
    };
  }

  public clear(): void {
    this.timers = [];
    this.onDetect?.(this.getSnapshot());
  }

  private inspectTimer(kind: 'timeout' | 'interval', handler: unknown, delayMs: number): void {
    if (!Number.isFinite(delayMs) || delayMs < MIN_SESSION_TIMER_MS) {
      return;
    }
    let source = '';
    if (typeof handler === 'string') {
      source = handler;
    } else if (typeof handler === 'function') {
      try {
        source = Function.prototype.toString.call(handler);
      } catch {
        return;
      }
    }
    const match = source.match(SESSION_KEYWORD_RE);
    if (!match) {
      return;
    }
    const bodyText = this.doc.body?.textContent || '';
    const hasExtensionHintInDom = EXTEND_HINT_RE.test(bodyText);
    const durationLabel = formatDurationPt(delayMs);
    this.counter += 1;
    this.timers.push({
      id: `sess-timer-${this.counter}`,
      kind,
      delayMs,
      durationLabel,
      matchedKeyword: match[0],
      hasExtensionHintInDom,
      message: hasExtensionHintInDom
        ? `Timer de sessão detectado (${durationLabel}), com texto de extensão encontrado no DOM.`
        : `Sessão pode expirar em ${durationLabel} sem aviso/extensão visível (WCAG 2.2.1).`,
      detectedAtIso: new Date().toISOString(),
    });
    if (this.timers.length > 20) {
      this.timers = this.timers.slice(-20);
    }
    this.onDetect?.(this.getSnapshot());
  }

  public install(): void {
    if (this.installed) {
      return;
    }
    this.installed = true;
    const origTimeout = this.win.setTimeout;
    const origInterval = this.win.setInterval;
    this.originalSetTimeout = origTimeout;
    this.originalSetInterval = origInterval;

    const inspect = (kind: 'timeout' | 'interval', handler: unknown, delay: number): void =>
      this.inspectTimer(kind, handler, delay);

    this.win.setTimeout = ((handler: TimerHandler, timeout?: number, ...args: unknown[]) => {
      inspect('timeout', handler, Number(timeout ?? 0));
      return (origTimeout as (...a: unknown[]) => number).call(this.win, handler, timeout, ...args);
    }) as Window['setTimeout'];

    this.win.setInterval = ((handler: TimerHandler, timeout?: number, ...args: unknown[]) => {
      inspect('interval', handler, Number(timeout ?? 0));
      return (origInterval as (...a: unknown[]) => number).call(
        this.win,
        handler,
        timeout,
        ...args,
      );
    }) as Window['setInterval'];
  }

  public uninstall(): void {
    if (!this.installed) {
      return;
    }
    if (this.originalSetTimeout) {
      this.win.setTimeout = this.originalSetTimeout;
      this.originalSetTimeout = null;
    }
    if (this.originalSetInterval) {
      this.win.setInterval = this.originalSetInterval;
      this.originalSetInterval = null;
    }
    this.installed = false;
  }

  public dispose(): void {
    this.uninstall();
    this.timers = [];
  }
}
