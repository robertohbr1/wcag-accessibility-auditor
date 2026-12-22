import { beforeEach, describe, expect, it, vi } from 'vitest';
import { runRealBrowserAudit } from '../scripts/browser-audit-runner';
import { buildPortalHtml } from '../scripts/portal-template';
import { analyzeImplementationQualityRules } from '../src/analyzers/implementation-quality-rules';
import { findOverlappingSiblingElements } from '../src/analyzers/layout-overlap-detector';
import { createDefaultManualChecklist } from '../src/analyzers/manual-checklist';
import type { AuditIssue, AuditReport } from '../src/types/audit';
import { FocusLiveTrackerController } from '../src/ui/focus-live-tracker';
import { getOrCreateHudStack, HUD_STACK_CLASS } from '../src/ui/hud-stack';
import { LiveRegionInspectorController } from '../src/ui/live-region-inspector';
import { VisualOverlayRenderer } from '../src/ui/overlay-renderer';
import { buildCommandPaletteModal } from '../src/ui/panel-command-palette';
import { filterAuditIssues, normalizeSearchText } from '../src/ui/panel-filter-engine';
import { buildQuickActionBar } from '../src/ui/panel-quick-bar';
import { AuditorPanelRenderer } from '../src/ui/panel-renderer';
import { DEFAULT_OVERLAY_VISIBILITY } from '../src/ui/panel-toolbar-builder';
import { ViewportSimulatorController } from '../src/ui/viewport-simulator';

function mockBox(el: Element, left: number, top: number, width: number, height: number): void {
  Object.defineProperty(el, 'getBoundingClientRect', {
    configurable: true,
    value: () => ({
      left,
      top,
      width,
      height,
      right: left + width,
      bottom: top + height,
      x: left,
      y: top,
      toJSON: () => ({}),
    }),
  });
}

function buildSampleReport(issues: AuditIssue[]): AuditReport {
  return {
    url: 'https://portal.gov.local/v94',
    pageTitle: 'Portal v9.4',
    documentLang: 'pt-BR',
    auditedAtIso: '2026-12-21T21:00:00.000Z',
    summary: {
      totalIssues: issues.length,
      errorCount: issues.filter((i) => i.severity === 'error').length,
      warningCount: issues.filter((i) => i.severity === 'warning').length,
      keyboardIssuesCount: issues.filter((i) => i.category === 'keyboard').length,
      contrastIssuesCount: issues.filter((i) => i.category === 'contrast').length,
      screenReaderIssuesCount: issues.filter((i) => i.category === 'screen-reader').length,
      usabilityIssuesCount: issues.filter((i) => i.category === 'usability').length,
      plainLanguageIssuesCount: 0,
      totalFocusableElements: 2,
      totalContrastChecks: 1,
      passedContrastChecks: 1,
      totalScreenReaderItems: 2,
      totalPlainLanguageFindings: 0,
      meetsMinimumWcagAPlusContrast: issues.every((i) => i.severity !== 'error'),
    },
    issues,
    keyboardStops: [],
    contrastMeasurements: [],
    screenReaderItems: [],
    linearReadingFlow: [],
    manualChecklist: createDefaultManualChecklist(),
  };
}

function createPanelHost(
  extraCallbacks: Partial<ConstructorParameters<typeof AuditorPanelRenderer>[4]> = {},
) {
  const host = document.createElement('div');
  const shadow = host.attachShadow({ mode: 'open' });
  document.body.appendChild(host);
  const overlay = new VisualOverlayRenderer(document, window, shadow);
  const callbacks = {
    onRevalidate: vi.fn(),
    onClose: vi.fn(),
    onVisibilityChange: vi.fn(),
    onVisionModeChange: vi.fn(),
    onTogglePicker: vi.fn(),
    ...extraCallbacks,
  };
  const panel = new AuditorPanelRenderer(
    document,
    shadow,
    overlay,
    DEFAULT_OVERLAY_VISIBILITY,
    callbacks,
  );
  return { host, shadow, overlay, panel, callbacks };
}

describe('v9.4 bug fixes, UX improvements, and implementation quality rules', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = '';
    document.documentElement.setAttribute('lang', 'pt-BR');
  });

  it('keeps all portal demo-section blocks as flat siblings and includes copy-loader feedback', () => {
    const html = buildPortalHtml('console.log(1)', 'javascript:void(0)', 'javascript:void(0)', 100);
    expect(html).toContain('v9.5');
    expect(html).toContain('id="copy-loader-feedback"');
    const parsed = new DOMParser().parseFromString(html, 'text/html');
    const demoZone = parsed.querySelector('.demo-zone')!;
    const allSections = Array.from(demoZone.querySelectorAll('.demo-section'));
    const directSections = Array.from(demoZone.children).filter((el) =>
      el.classList.contains('demo-section'),
    );
    expect(allSections.length).toBe(6);
    expect(directSections.length).toBe(allSections.length);
  });

  it('verifies rules during batch auto-fix and quickFixIssue (popover flow)', () => {
    document.body.innerHTML = '<main><img id="a" src="/a.png"><img id="b" src="/b.png"></main>';
    const imgA = document.getElementById('a')!;
    const imgB = document.getElementById('b')!;
    const report = buildSampleReport([
      {
        id: 'i-a',
        ruleId: 'img-alt-missing',
        wcagCriterion: '1.1.1 Conteúdo Não Textual',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'error',
        title: 'Imagem A sem alt',
        description: 'Falta alt.',
        recommendation: 'Adicionar alt.',
        selector: '#a',
        snippet: '<img id="a" src="/a.png">',
        elementRef: imgA,
      },
      {
        id: 'i-b',
        ruleId: 'img-alt-missing',
        wcagCriterion: '1.1.1 Conteúdo Não Textual',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'error',
        title: 'Imagem B sem alt',
        description: 'Falta alt.',
        recommendation: 'Adicionar alt.',
        selector: '#b',
        snippet: '<img id="b" src="/b.png">',
        elementRef: imgB,
      },
    ]);

    const activeEdits = new Set<string>();
    const { shadow, panel } = createPanelHost({
      onApplyHtmlEdit: (id, el) => {
        activeEdits.add(id);
        el.setAttribute('alt', 'Descrição');
        return { ok: true, primaryElement: el, mode: 'html' };
      },
      onRestoreHtmlEdit: (id) => {
        activeEdits.delete(id);
      },
      isHtmlEditActive: (id) => activeEdits.has(id),
      getActiveHtmlEditsCount: () => activeEdits.size,
      onVerifyRuleOnElement: () => ({
        ruleId: 'img-alt-missing',
        passed: true,
        remainingCount: 0,
        checkedAtMs: Date.now(),
        message: 'OK',
      }),
    });
    panel.render(report);

    const applyAllBtn = shadow.querySelector(
      '[data-focus-key="apply-all-live-fixes"]',
    ) as HTMLButtonElement;
    expect(applyAllBtn).not.toBeNull();
    applyAllBtn.click();

    expect(shadow.querySelector('.live-passed-strip-badge')?.textContent).toContain('2 corrigido');
    expect(shadow.querySelector('.pill-live-progress')?.textContent).toContain('2/2 validado');

    // Desfazer via quickFixIssue (usado pelo popover na página) limpa contagem ao vivo
    panel.quickFixIssue(report.issues[0]);
    expect(shadow.querySelector('.live-passed-strip-badge')?.textContent).toContain('1 corrigido');
  });

  it('mounts HUDs inside unified stack and repositions with panel dockPosition', () => {
    const { shadow, panel } = createPanelHost();
    const stack = getOrCreateHudStack(document, shadow);
    const focusTracker = new FocusLiveTrackerController(document, window, shadow, () => {});
    const liveInspector = new LiveRegionInspectorController(document, shadow);
    focusTracker.setEnabled(true);
    liveInspector.setEnabled(true);

    expect(shadow.querySelectorAll(`.${HUD_STACK_CLASS}`).length).toBe(1);
    expect(stack.querySelector('.focus-live-hud')).not.toBeNull();
    expect(stack.querySelector('.live-region-hud')).not.toBeNull();

    panel.setDockPosition('left');
    expect(stack.classList.contains('dock-left')).toBe(true);
    panel.setDockPosition('bottom');
    expect(stack.classList.contains('dock-bottom')).toBe(true);

    focusTracker.dispose();
    liveInspector.dispose();
  });

  it('renders overlay popover in top viewport layer, filters boxes, and closes with Escape', () => {
    document.body.innerHTML = '<button id="b1">Um</button><button id="b2">Dois</button>';
    const b1 = document.getElementById('b1')!;
    const b2 = document.getElementById('b2')!;
    const issue1: AuditIssue = {
      id: 'ov-1',
      ruleId: 'img-alt-missing',
      wcagCriterion: '1.1.1 Conteúdo Não Textual',
      wcagLevel: 'A',
      category: 'screen-reader',
      severity: 'error',
      title: 'Erro 1',
      description: 'Desc',
      recommendation: 'Corrigir',
      selector: '#b1',
      snippet: '<button id="b1">Um</button>',
      box: { left: 10, top: 10, width: 60, height: 30, right: 70, bottom: 40 },
      elementRef: b1,
    };
    const issue2: AuditIssue = {
      ...issue1,
      id: 'ov-2',
      selector: '#b2',
      title: 'Erro 2',
      elementRef: b2,
    };
    const report = buildSampleReport([issue1, issue2]);

    const { shadow, overlay } = createPanelHost();
    overlay.render(
      report,
      { ...DEFAULT_OVERLAY_VISIBILITY, showIssueHighlights: true },
      { filteredIssues: [issue1], passedIssueIds: new Set(['ov-1']) },
    );

    expect(shadow.querySelectorAll('.issue-tag').length).toBe(1);
    expect(shadow.querySelector('.issue-box-passed')).not.toBeNull();

    const tagBtn = shadow.querySelector('.issue-tag') as HTMLButtonElement;
    tagBtn.click();
    const popoverViewport = shadow.querySelector('.overlay-popover-viewport')!;
    expect(popoverViewport.querySelector('.overlay-popover')).not.toBeNull();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(popoverViewport.querySelector('.overlay-popover')).toBeNull();
  });

  it('keeps quick dropdowns mutually exclusive and makes command palette combobox-accessible', () => {
    const bar = buildQuickActionBar(document, {
      pickerActive: false,
      onRevalidate: vi.fn(),
      onTogglePicker: vi.fn(),
      onExport: vi.fn(),
      onApplyPreset: vi.fn(),
      onResetSimulators: vi.fn(),
      onOpenCommandPalette: vi.fn(),
    });
    document.body.appendChild(bar);
    const exportMenu = bar.querySelector('.quick-export-menu') as HTMLDetailsElement;
    const presetMenu = bar.querySelector('.quick-presets-menu') as HTMLDetailsElement;
    exportMenu.open = true;
    exportMenu.dispatchEvent(new Event('toggle'));
    presetMenu.open = true;
    presetMenu.dispatchEvent(new Event('toggle'));
    expect(exportMenu.open).toBe(false);
    expect(presetMenu.open).toBe(true);

    const modal = buildCommandPaletteModal(
      document,
      [
        { id: 'c1', label: 'Primeiro', group: 'A', keywords: 'um', run: vi.fn() },
        { id: 'c2', label: 'Segundo', group: 'A', keywords: 'dois', run: vi.fn() },
      ],
      vi.fn(),
    );
    const input = modal.querySelector('.command-palette-input') as HTMLInputElement;
    expect(input.getAttribute('role')).toBe('combobox');
    expect(input.getAttribute('aria-controls')).toBe('wcag-cmd-listbox');
    expect(input.getAttribute('aria-activedescendant')).toBe('wcag-cmd-opt-0');
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    expect(input.getAttribute('aria-activedescendant')).toBe('wcag-cmd-opt-1');
  });

  it('supports accent-insensitive token/prefix search and viewport filtering', () => {
    expect(normalizeSearchText('Botão de Ação Rápida')).toBe('botao de acao rapida');
    document.body.innerHTML = '<img id="in-view" src="/a.png"><img id="off-view" src="/b.png">';
    const inView = document.getElementById('in-view')!;
    const offView = document.getElementById('off-view')!;
    mockBox(inView, 10, 20, 80, 40);
    mockBox(offView, 10, 2500, 80, 40);

    const issues: AuditIssue[] = [
      {
        id: 's-1',
        ruleId: 'img-alt-missing',
        wcagCriterion: '1.1.1 Conteúdo Não Textual',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'error',
        title: 'Botão com rótulo ausente',
        description: 'Descrição teste',
        recommendation: 'Ajustar',
        selector: '#in-view',
        snippet: '<img id="in-view" src="/a.png">',
        elementRef: inView,
      },
      {
        id: 's-2',
        ruleId: 'color-contrast-minimum',
        wcagCriterion: '1.4.3 Contraste (Mínimo)',
        wcagLevel: 'AA',
        category: 'contrast',
        severity: 'error',
        title: 'Contraste baixo no rodapé',
        description: 'Descrição contraste',
        recommendation: 'Ajustar cor',
        selector: '#off-view',
        snippet: '<p id="off-view">Texto</p>',
        suggestedColorHex: '#333333',
        elementRef: offView,
      },
    ];

    const baseState = {
      category: 'all' as const,
      severity: 'all' as const,
      wcagLevel: 'all' as const,
      query: '',
      groupByRule: false,
      mutedRuleIds: new Set<string>(),
    };

    expect(
      filterAuditIssues(issues, { ...baseState, query: 'botao rotulo' }).map((i) => i.id),
    ).toEqual(['s-1']);
    expect(
      filterAuditIssues(issues, { ...baseState, query: 'wcag:1.4.3 nivel:AA' }).map((i) => i.id),
    ).toEqual(['s-2']);
    expect(
      filterAuditIssues(issues, { ...baseState, query: 'autofix:sim' }).map((i) => i.id),
    ).toEqual(['s-1']);
    expect(
      filterAuditIssues(issues, { ...baseState, query: 'autofix:nao' }).map((i) => i.id),
    ).toEqual(['s-2']);
    expect(
      filterAuditIssues(issues, { ...baseState, onlyInViewport: true }).map((i) => i.id),
    ).toEqual(['s-1']);
  });

  it('suggests scroll-margin-top when focused element is obscured by a fixed header', () => {
    document.body.innerHTML =
      '<header id="hdr" style="position:fixed;top:0;left:0;width:100%;height:60px;z-index:10">Topo</header>' +
      '<button id="btn">Alvo</button>';
    const hdr = document.getElementById('hdr')!;
    const btn = document.getElementById('btn')!;
    mockBox(hdr, 0, 0, 1280, 60);
    mockBox(btn, 20, 10, 100, 40);

    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    document.body.appendChild(host);
    const tracker = new FocusLiveTrackerController(document, window, shadow, () => {});
    tracker.setEnabled(true);
    btn.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    const snap = tracker.getLatestSnapshot();
    expect(snap?.isObscuredByFixed).toBe(true);
    expect(snap?.suggestedScrollMarginCss).toBe('scroll-margin-top: 68px;');
    tracker.dispose();
  });

  it('detects all 7 new implementation quality & usability rules accurately', () => {
    document.body.innerHTML = `
      <form id="f">
        <button id="cancel-no-type">Cancelar</button>
        <button id="submit-disabled" type="submit" disabled>Salvar</button>
      </form>
      <a id="dead-link" href="#">Ação morta</a>
      <button id="pe-none" type="button" style="pointer-events: none;">Bloqueado</button>
      <span id="trunc" style="display:inline-block;overflow:hidden;text-overflow:ellipsis;width:50px;height:20px;">Texto muito comprido sem tooltip</span>
      <img id="broken-img" src="/missing.png" alt="Logo quebrada">
      <div id="overlap-box">
        <p id="p1">Linha 1</p>
        <p id="p2">Linha 2</p>
      </div>
    `;

    const trunc = document.getElementById('trunc')!;
    Object.defineProperty(trunc, 'clientWidth', { configurable: true, value: 50 });
    Object.defineProperty(trunc, 'scrollWidth', { configurable: true, value: 180 });
    Object.defineProperty(trunc, 'clientHeight', { configurable: true, value: 20 });
    Object.defineProperty(trunc, 'scrollHeight', { configurable: true, value: 20 });

    const brokenImg = document.getElementById('broken-img') as HTMLImageElement;
    mockBox(brokenImg, 0, 0, 100, 60);
    Object.defineProperty(brokenImg, 'complete', { configurable: true, value: true });
    Object.defineProperty(brokenImg, 'naturalWidth', { configurable: true, value: 0 });
    Object.defineProperty(brokenImg, 'naturalHeight', { configurable: true, value: 0 });

    const p1 = document.getElementById('p1')!;
    const p2 = document.getElementById('p2')!;
    mockBox(p1, 0, 100, 120, 30);
    mockBox(p2, 0, 105, 120, 30);

    expect(findOverlappingSiblingElements([p1, p2], window).length).toBe(1);

    const elements = Array.from(document.body.querySelectorAll('*'));
    const issues = analyzeImplementationQualityRules(document, window, elements, { value: 0 });
    const ruleIds = new Set(issues.map((i) => i.ruleId));

    expect(ruleIds.has('usability-button-missing-type-in-form')).toBe(true);
    expect(ruleIds.has('usability-disabled-submit-without-explanation')).toBe(true);
    expect(ruleIds.has('usability-dead-hash-link')).toBe(true);
    expect(ruleIds.has('usability-interactive-control-obscured')).toBe(true);
    expect(ruleIds.has('usability-truncated-text-no-tooltip')).toBe(true);
    expect(ruleIds.has('usability-broken-or-distorted-image')).toBe(true);
    expect(ruleIds.has('usability-sibling-visual-overlap')).toBe(true);
  });

  it('reports overflow culprits in ViewportSimulatorController and runtimeDiagnostics in browser runner', async () => {
    document.body.innerHTML = '<div id="wide">Muito largo</div>';
    const wide = document.getElementById('wide')!;
    mockBox(wide, 0, 0, 500, 40);
    const vp = new ViewportSimulatorController(document, window);
    const outcome = vp.apply('mobile-320');
    expect(outcome.overflowDetected).toBe(true);
    expect(outcome.overflowCulprits.map((c) => c.selector)).toContain('#wide');
    vp.dispose();

    const fakeReport = buildSampleReport([]);
    const result = await runRealBrowserAudit('https://example.local', {
      adapter: {
        engine: 'playwright',
        openPage: async () => ({
          goto: async () => {},
          setViewportSize: async () => {},
          addScriptTag: async () => {},
          addStyleTag: async () => {},
          evaluate: async <T>() => fakeReport as unknown as T,
          pressKey: async () => {},
          getRuntimeDiagnostics: () => ({
            consoleErrors: ['Boom console'],
            pageErrors: ['TypeError: x is undefined'],
            failedRequests: [{ url: 'https://example.local/api', status: 500, method: 'GET' }],
          }),
          screenshot: async () => new Uint8Array(),
          close: async () => {},
        }),
      },
    });
    expect(result.runtimeDiagnostics?.consoleErrors).toEqual(['Boom console']);
    expect(result.runtimeDiagnostics?.pageErrors).toEqual(['TypeError: x is undefined']);
    expect(result.runtimeDiagnostics?.failedRequests[0]?.status).toBe(500);
  });
});
