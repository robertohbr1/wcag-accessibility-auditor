export interface RuntimeHealthAlert {
  id: string;
  kind:
    | 'js-error'
    | 'unhandled-rejection'
    | 'resource-4xx-5xx'
    | 'broken-image'
    | 'mixed-content'
    | 'stuck-loading';
  message: string;
  source?: string;
  timestampIso: string;
}

export interface RuntimeHealthSnapshot {
  alerts: RuntimeHealthAlert[];
  jsErrorCount: number;
  resourceErrorCount: number;
  mixedContentCount: number;
}

const MAX_ALERTS = 40;

/**
 * Monitora erros de runtime no navegador (exceções JS, Promises rejeitadas, falhas HTTP 4xx/5xx
 * via `PerformanceResourceTiming`, imagens quebradas e conteúdo misto `http://` em `https://`).
 */
export class RuntimeHealthMonitor {
  private readonly doc: Document;
  private readonly win: Window;
  private readonly onChange?: (snapshot: RuntimeHealthSnapshot) => void;
  private alerts: RuntimeHealthAlert[] = [];
  private seenKeys = new Set<string>();
  private loadingFirstSeenAt = new WeakMap<Element, number>();
  private disposed = false;

  constructor(doc: Document, win: Window, onChange?: (snapshot: RuntimeHealthSnapshot) => void) {
    this.doc = doc;
    this.win = win;
    this.onChange = onChange;
    this.win.addEventListener('error', this.handleError);
    this.win.addEventListener('unhandledrejection', this.handleRejection);
  }

  private pushAlert(kind: RuntimeHealthAlert['kind'], message: string, source?: string): void {
    const key = `${kind}::${message}::${source || ''}`;
    if (this.seenKeys.has(key) || this.alerts.length >= MAX_ALERTS) {
      return;
    }
    this.seenKeys.add(key);
    this.alerts.push({
      id: `rt-${this.alerts.length + 1}`,
      kind,
      message: message.slice(0, 180),
      ...(source ? { source: source.slice(0, 160) } : {}),
      timestampIso: new Date().toISOString(),
    });
    if (!this.disposed) {
      this.onChange?.(this.getSnapshot());
    }
  }

  private readonly handleError = (event: ErrorEvent): void => {
    const msg = event.message || (event.error instanceof Error ? event.error.message : '');
    if (msg) {
      this.pushAlert('js-error', msg, event.filename);
    }
  };

  private readonly handleRejection = (event: PromiseRejectionEvent): void => {
    const reason = event.reason;
    const msg =
      reason instanceof Error
        ? reason.message
        : typeof reason === 'string'
          ? reason
          : 'Promise rejeitada';
    this.pushAlert('unhandled-rejection', msg);
  };

  /**
   * Executa varredura ativa de recursos com status HTTP >= 400, imagens quebradas e mixed content.
   */
  public scanDomAndResources(): RuntimeHealthSnapshot {
    try {
      const perf = this.win.performance;
      if (perf && typeof perf.getEntriesByType === 'function') {
        const entries = perf.getEntriesByType('resource') as Array<
          PerformanceEntry & { responseStatus?: number }
        >;
        for (const entry of entries) {
          if (typeof entry.responseStatus === 'number' && entry.responseStatus >= 400) {
            this.pushAlert(
              'resource-4xx-5xx',
              `HTTP ${entry.responseStatus} ao carregar recurso`,
              entry.name,
            );
          }
        }
      }
    } catch {
      // Ambiente sem suporte a PerformanceResourceTiming
    }

    const isHttps =
      (this.win.location?.protocol || this.doc.location?.protocol || '').toLowerCase() === 'https:';

    for (const img of Array.from(this.doc.querySelectorAll('img[src]'))) {
      const imgEl = img as HTMLImageElement;
      const src = (imgEl.getAttribute('src') || '').trim();
      if (
        imgEl.complete &&
        imgEl.naturalWidth === 0 &&
        imgEl.naturalHeight === 0 &&
        src &&
        !/^data:image\/svg\+xml/i.test(src)
      ) {
        this.pushAlert('broken-image', 'Imagem falhou ao carregar (naturalWidth = 0)', src);
      }
    }

    if (isHttps) {
      for (const el of Array.from(
        this.doc.querySelectorAll(
          'img[src^="http://"], script[src^="http://"], iframe[src^="http://"], link[href^="http://"]',
        ),
      )) {
        const attr = el.tagName.toLowerCase() === 'link' ? 'href' : 'src';
        const urlVal = el.getAttribute(attr) || '';
        this.pushAlert(
          'mixed-content',
          `Conteúdo misto HTTP em página HTTPS (<${el.tagName.toLowerCase()}>)`,
          urlVal,
        );
      }
    }

    return this.getSnapshot();
  }

  public getFailedResourceUrls(): Array<{ url: string; status?: number }> {
    const results: Array<{ url: string; status?: number }> = [];
    for (const alert of this.alerts) {
      if (alert.kind !== 'resource-4xx-5xx' || !alert.source) {
        continue;
      }
      const statusMatch = alert.message.match(/HTTP\s+(\d{3})/i);
      results.push({
        url: alert.source,
        ...(statusMatch ? { status: Number(statusMatch[1]) } : {}),
      });
    }
    return results;
  }

  public scanStuckLoadingIndicators(
    nowMs: number = Date.now(),
    thresholdMs: number = 15000,
  ): Array<{ selector: string; elapsedMs: number; ruleId: 'usability-stuck-loading-indicator' }> {
    const stuck: Array<{
      selector: string;
      elapsedMs: number;
      ruleId: 'usability-stuck-loading-indicator';
    }> = [];
    const selector =
      '[aria-busy="true"], .spinner, .skeleton, .loading-indicator, [role="progressbar"]';
    const hasRecentHttpError = this.alerts.some((a) => a.kind === 'resource-4xx-5xx');
    for (const el of Array.from(this.doc.querySelectorAll(selector))) {
      if (el.closest('#wcag-a11y-auditor-host')) {
        continue;
      }
      const style = this.win.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
        this.loadingFirstSeenAt.delete(el);
        continue;
      }
      const firstSeen = this.loadingFirstSeenAt.get(el);
      if (firstSeen === undefined) {
        this.loadingFirstSeenAt.set(el, nowMs);
        if (hasRecentHttpError) {
          this.pushAlert(
            'stuck-loading',
            `Indicador de carregamento visível após erro HTTP 4xx/5xx`,
            el.tagName.toLowerCase(),
          );
          stuck.push({
            selector: el.id ? `#${el.id}` : el.tagName.toLowerCase(),
            elapsedMs: 0,
            ruleId: 'usability-stuck-loading-indicator',
          });
        }
        continue;
      }
      const elapsedMs = nowMs - firstSeen;
      if (elapsedMs >= thresholdMs) {
        this.pushAlert(
          'stuck-loading',
          `Indicador de carregamento preso há ${Math.round(elapsedMs / 1000)}s`,
          el.id ? `#${el.id}` : el.tagName.toLowerCase(),
        );
        stuck.push({
          selector: el.id ? `#${el.id}` : el.tagName.toLowerCase(),
          elapsedMs,
          ruleId: 'usability-stuck-loading-indicator',
        });
      }
    }
    return stuck;
  }

  public getSnapshot(): RuntimeHealthSnapshot {
    let jsErrorCount = 0;
    let resourceErrorCount = 0;
    let mixedContentCount = 0;
    for (const alert of this.alerts) {
      if (alert.kind === 'js-error' || alert.kind === 'unhandled-rejection') {
        jsErrorCount += 1;
      } else if (alert.kind === 'mixed-content') {
        mixedContentCount += 1;
      } else {
        resourceErrorCount += 1;
      }
    }
    return {
      alerts: [...this.alerts],
      jsErrorCount,
      resourceErrorCount,
      mixedContentCount,
    };
  }

  public reset(): void {
    this.alerts = [];
    this.seenKeys.clear();
    if (!this.disposed) {
      this.onChange?.(this.getSnapshot());
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.win.removeEventListener('error', this.handleError);
    this.win.removeEventListener('unhandledrejection', this.handleRejection);
  }
}
