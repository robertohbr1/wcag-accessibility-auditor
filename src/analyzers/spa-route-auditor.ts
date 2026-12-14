import {
  buildElementSnippet,
  buildUniqueSelector,
  isInsideAuditorHost,
} from '../dom/element-inspector';
import { AuditIssue, SpaRouteSnapshot, SpaRouteTransitionResult } from '../types/audit';
import { enrichIssueWithRemediation } from './remediation-guide';

function readLiveRegionsText(doc: Document): string {
  const regions = Array.from(doc.querySelectorAll('[aria-live], [role="status"], [role="alert"]'))
    .filter((el) => !isInsideAuditorHost(el))
    .map((el) => (el.textContent || '').replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  return regions.join(' | ');
}

function readPrimaryHeading(doc: Document): string {
  const h1 = doc.querySelector('main h1, h1, [role="heading"][aria-level="1"]');
  if (h1 && !isInsideAuditorHost(h1)) {
    return (h1.textContent || '').replace(/\s+/g, ' ').trim();
  }
  return '';
}

function resolvePathnameAndSearch(url: string): string {
  try {
    const parsed = new URL(url, 'https://local.spa');
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return url;
  }
}

/**
 * Captura um retrato da rota SPA atual (URL, `<title>`, foco ativo, H1 e regiões vivas).
 */
export function captureSpaRouteSnapshot(doc: Document, win: Window): SpaRouteSnapshot {
  const url = win.location?.href || doc.URL || '';
  const active = doc.activeElement;
  const activeSelector =
    active && active !== doc.body && active !== doc.documentElement
      ? buildUniqueSelector(active)
      : active?.tagName.toLowerCase() || 'body';

  return {
    url,
    pathnameAndSearch: resolvePathnameAndSearch(url),
    title: (doc.title || '').trim(),
    activeSelector,
    headingText: readPrimaryHeading(doc),
    liveRegionText: readLiveRegionsText(doc),
  };
}

/**
 * Avalia se uma transição de rota SPA atualizou o título do documento (`2.4.2`) e gerenciou o foco/anúncio (`2.4.3`).
 */
export function evaluateSpaRouteTransition(
  before: SpaRouteSnapshot,
  after: SpaRouteSnapshot,
  doc: Document,
): SpaRouteTransitionResult {
  const issues: AuditIssue[] = [];
  const routePathChanged =
    after.pathnameAndSearch !== before.pathnameAndSearch || after.url !== before.url;
  if (!routePathChanged) {
    return {
      fromUrl: before.url,
      toUrl: after.url,
      titleUpdated: true,
      focusManaged: true,
      issues: [],
    };
  }

  const titleSame = after.title === before.title;
  const contentChanged =
    after.pathnameAndSearch !== before.pathnameAndSearch &&
    (after.headingText !== before.headingText || Boolean(after.headingText));
  const titleUpdated = !(titleSame && contentChanged);

  if (!titleUpdated) {
    const titleTarget = doc.querySelector('h1') || doc.head || doc.body || doc.documentElement;
    issues.push(
      enrichIssueWithRemediation({
        id: `spa-title-${Date.now()}`,
        ruleId: 'spa-route-title-not-updated',
        wcagCriterion: '2.4.2 Página com Título',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'warning',
        title: `Transição SPA (${after.pathnameAndSearch}) manteve o mesmo <title> ("${after.title || 'vazio'}")`,
        description:
          'Ao mudar de rota na SPA, o título do documento permaneceu igual, impedindo que usuários de leitor de tela confirmem a nova página pelo histórico ou aba.',
        recommendation:
          'Atualize document.title em cada mudança de rota com o nome da nova tela seguido do nome do portal/sistema.',
        selector: titleTarget ? buildUniqueSelector(titleTarget) : 'head > title',
        snippet: `<title>${after.title}</title>`,
      }),
    );
  }

  const active = doc.activeElement;
  const focusDroppedToBody =
    !active || active === doc.body || active === doc.documentElement || !active.isConnected;
  const liveAnnounced =
    Boolean(after.liveRegionText) && after.liveRegionText !== before.liveRegionText;
  const focusManaged = !focusDroppedToBody || liveAnnounced;

  if (!focusManaged) {
    const mainOrH1 = doc.querySelector('main h1, h1, main') || doc.body || doc.documentElement;
    issues.push(
      enrichIssueWithRemediation({
        id: `spa-focus-${Date.now()}`,
        ruleId: 'spa-route-focus-not-managed',
        wcagCriterion: '2.4.3 Ordem do Foco',
        wcagLevel: 'A',
        category: 'keyboard',
        severity: 'error',
        title: `Transição de rota SPA (${after.pathnameAndSearch}) perdeu o foco no <body> sem anúncio`,
        description:
          'Após navegar para a nova rota da SPA, o foco voltou ao <body> e nenhuma região aria-live anunciou a nova tela.',
        recommendation:
          'Mova o foco para o novo <h1>/<main tabindex="-1"> ao concluir a navegação ou anuncie o título da rota em uma região aria-live="polite".',
        selector: mainOrH1 ? buildUniqueSelector(mainOrH1) : 'body',
        snippet: mainOrH1 ? buildElementSnippet(mainOrH1) : '<body>',
        ...(mainOrH1 ? { elementRef: mainOrH1 } : {}),
      }),
    );
  }

  return {
    fromUrl: before.url,
    toUrl: after.url,
    titleUpdated,
    focusManaged,
    issues,
  };
}

/**
 * Monitora transições de rota em aplicações SPA (`pushState`, `replaceState`, `popstate`, `hashchange`)
 * para detectar falta de atualização de `<title>` e perda de foco ao navegar.
 */
export class SpaRouteTransitionMonitor {
  private readonly doc: Document;
  private readonly win: Window;
  private readonly onTransition: (result: SpaRouteTransitionResult) => void;
  private readonly settleDelayMs: number;
  private enabled = false;
  private lastSnapshot: SpaRouteSnapshot;
  private settleTimer: ReturnType<typeof setTimeout> | undefined;
  private origPushState: History['pushState'] | null = null;
  private origReplaceState: History['replaceState'] | null = null;

  constructor(
    doc: Document,
    win: Window,
    onTransition: (result: SpaRouteTransitionResult) => void,
    settleDelayMs = 120,
  ) {
    this.doc = doc;
    this.win = win;
    this.onTransition = onTransition;
    this.settleDelayMs = settleDelayMs;
    this.lastSnapshot = captureSpaRouteSnapshot(doc, win);
  }

  private readonly handleRouteEvent = (): void => {
    if (!this.enabled) {
      return;
    }
    const before = this.lastSnapshot;
    if (this.settleTimer !== undefined) {
      clearTimeout(this.settleTimer);
    }
    this.settleTimer = setTimeout(() => {
      this.settleTimer = undefined;
      if (!this.enabled) {
        return;
      }
      const after = captureSpaRouteSnapshot(this.doc, this.win);
      this.lastSnapshot = after;
      const result = evaluateSpaRouteTransition(before, after, this.doc);
      if (result.fromUrl !== result.toUrl) {
        this.onTransition(result);
      }
    }, this.settleDelayMs);
  };

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(enabled: boolean): void {
    if (this.enabled === enabled) {
      return;
    }
    this.enabled = enabled;

    if (!enabled) {
      if (this.settleTimer !== undefined) {
        clearTimeout(this.settleTimer);
        this.settleTimer = undefined;
      }
      if (this.win.history && this.origPushState) {
        this.win.history.pushState = this.origPushState;
        this.origPushState = null;
      }
      if (this.win.history && this.origReplaceState) {
        this.win.history.replaceState = this.origReplaceState;
        this.origReplaceState = null;
      }
      this.win.removeEventListener('popstate', this.handleRouteEvent);
      this.win.removeEventListener('hashchange', this.handleRouteEvent);
      return;
    }

    this.lastSnapshot = captureSpaRouteSnapshot(this.doc, this.win);
    if (this.win.history) {
      const historyObj = this.win.history;
      this.origPushState = historyObj.pushState.bind(historyObj);
      this.origReplaceState = historyObj.replaceState.bind(historyObj);
      const notify = this.handleRouteEvent;
      const origPush = this.origPushState;
      const origReplace = this.origReplaceState;
      historyObj.pushState = function patchedPushState(...args: Parameters<History['pushState']>) {
        origPush(...args);
        notify();
      };
      historyObj.replaceState = function patchedReplaceState(
        ...args: Parameters<History['replaceState']>
      ) {
        origReplace(...args);
        notify();
      };
    }
    this.win.addEventListener('popstate', this.handleRouteEvent);
    this.win.addEventListener('hashchange', this.handleRouteEvent);
  }

  public dispose(): void {
    this.setEnabled(false);
  }
}
