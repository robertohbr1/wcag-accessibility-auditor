import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { runDynamicStateAudit } from '../src/analyzers/dynamic-state-auditor';
import { analyzeExtraImplementationQualityRules } from '../src/analyzers/implementation-quality-extra-rules';
import { lintMarkupSource } from '../src/analyzers/source-a11y-linter-rules';
import { createDefaultManualChecklist } from '../src/analyzers/manual-checklist';
import { calculateAccessibilityScore, calculateUsabilityScore } from '../src/analyzers/audit-score';
import type { AuditIssue, AuditReport } from '../src/types/audit';
import { ElementPickerController } from '../src/ui/element-picker';
import { KeyboardSmokeTesterController } from '../src/ui/keyboard-smoke-tester';
import { renderErrorMinimap } from '../src/ui/overlay-minimap';
import { VisualOverlayRenderer } from '../src/ui/overlay-renderer';
import { appendPanelTopBanners, buildPanelStatusStrip } from '../src/ui/panel-chrome';
import { filterAuditIssues } from '../src/ui/panel-filter-engine';
import {
  buildBeforeAfterSessionReportHtml,
  computeLiveScoreProjection,
} from '../src/ui/panel-live-projection';
import {
  loadPanelLayoutPreferences,
  savePanelLayoutPreferences,
} from '../src/ui/panel-layout-preferences';
import { applyPersonaPreset } from '../src/ui/panel-persona';
import { AuditorPanelRenderer } from '../src/ui/panel-renderer';
import { computeSimulatorStateDiff } from '../src/ui/panel-simulator-diff';
import { DEFAULT_OVERLAY_VISIBILITY } from '../src/ui/panel-toolbar-builder';
import { RuntimeHealthMonitor } from '../src/ui/runtime-health-monitor';
import { SessionJourneyAccumulator } from '../src/ui/session-journey-accumulator';

function mockRect(el: Element, left: number, top: number, width: number, height: number): void {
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

function makeReport(issues: AuditIssue[], url = 'https://portal.gov.local/a'): AuditReport {
  return {
    url,
    pageTitle: 'Portal v9.5',
    documentLang: 'pt-BR',
    auditedAtIso: '2026-12-22T18:00:00.000Z',
    summary: {
      totalIssues: issues.length,
      errorCount: issues.filter((i) => i.severity === 'error').length,
      warningCount: issues.filter((i) => i.severity === 'warning').length,
      keyboardIssuesCount: issues.filter((i) => i.category === 'keyboard').length,
      contrastIssuesCount: issues.filter((i) => i.category === 'contrast').length,
      screenReaderIssuesCount: issues.filter((i) => i.category === 'screen-reader').length,
      usabilityIssuesCount: issues.filter((i) => i.category === 'usability').length,
      totalFocusableElements: 2,
      totalContrastChecks: 1,
      passedContrastChecks: 1,
      totalScreenReaderItems: 2,
      meetsMinimumWcagAPlusContrast: issues.every((i) => i.severity !== 'error'),
      accessibilityScore: calculateAccessibilityScore(issues),
      usabilityScore: calculateUsabilityScore(issues),
    },
    issues,
    keyboardStops: [],
    contrastMeasurements: [],
    screenReaderItems: [],
    linearReadingFlow: [],
    manualChecklist: createDefaultManualChecklist(),
  };
}

describe('v9.5 rules, advanced search, personas, live validation & DevTools parity', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = '';
    document.documentElement.setAttribute('lang', 'pt-BR');
  });

  it('detects the 9 new DOM/CSS implementation quality rules without false positives', () => {
    document.body.innerHTML = `
      <header id="sticky-hdr" style="position:fixed;width:100%;height:320px;">Topo</header>
      <label for="inexistente">CPF</label>
      <label for="div-alvo">Div</label><div id="div-alvo">Texto</div>
      <form id="f1" action="/salvar">
        <input id="sem-name" type="text">
        <input type="radio" name="unico" value="1">
        <form id="f2"></form>
      </form>
      <select id="vazio"></select>
      <input id="com-lista" list="lista-inexistente">
      <input id="cpf-curto" placeholder="000.000.000-00" maxlength="11">
      <div id="falso-btn" style="cursor:pointer;">Clique falso</div>
      <span id="tofu" style="font-family: sans-serif;">\uE001</span>
      <a id="blank-inseguro" href="https://externo.org" target="_blank">Externo</a>
      <div id="largo" style="width:2000px;">Largo</div>
      <label for="ok-id">OK</label><input id="ok-id" type="text">
      <a id="blank-ok" href="https://ok.org" target="_blank" rel="noopener noreferrer">OK</a>
    `;

    const sticky = document.getElementById('sticky-hdr')!;
    mockRect(sticky, 0, 0, 1280, 320);
    const largo = document.getElementById('largo')!;
    mockRect(largo, 0, 10, 2000, 30);
    Object.defineProperty(document.documentElement, 'scrollWidth', {
      configurable: true,
      value: 2000,
    });
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1280 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 });

    const all = Array.from(document.body.querySelectorAll('*'));
    const issues = analyzeExtraImplementationQualityRules(document, window, all, { value: 0 });
    const ruleIds = new Set(issues.map((i) => i.ruleId));

    expect(ruleIds.has('usability-label-for-broken')).toBe(true);
    expect(ruleIds.has('usability-nested-or-broken-form')).toBe(true);
    expect(ruleIds.has('usability-broken-select-or-datalist')).toBe(true);
    expect(ruleIds.has('usability-mask-maxlength-conflict')).toBe(true);
    expect(ruleIds.has('usability-false-affordance-pointer')).toBe(true);
    expect(ruleIds.has('usability-icon-font-unloaded-tofu')).toBe(true);
    expect(ruleIds.has('usability-sticky-header-excessive-height')).toBe(true);
    expect(ruleIds.has('usability-horizontal-overflow-culprits')).toBe(true);
    expect(ruleIds.has('usability-unsafe-blank-or-mixed-content')).toBe(true);

    expect(issues.some((i) => i.selector.includes('#ok-id'))).toBe(false);
    expect(issues.some((i) => i.selector.includes('#blank-ok'))).toBe(false);
  });

  it('detects clipped dropdown in runDynamicStateAudit and reports JS runtime errors', () => {
    document.body.innerHTML = `
      <div id="clip-parent" style="overflow:hidden;position:relative;">
        <button id="trig" type="button" aria-expanded="false" aria-controls="menu-1">Abrir</button>
        <ul id="menu-1" role="menu" hidden><li>Item</li></ul>
      </div>
    `;
    const parent = document.getElementById('clip-parent')!;
    const trig = document.getElementById('trig')!;
    const menu = document.getElementById('menu-1')!;
    mockRect(parent, 0, 0, 100, 40);
    mockRect(trig, 0, 0, 80, 30);
    mockRect(menu, 0, 30, 180, 160);
    trig.addEventListener('click', () => {
      const open = trig.getAttribute('aria-expanded') === 'true';
      trig.setAttribute('aria-expanded', String(!open));
      if (!open) {
        menu.removeAttribute('hidden');
      } else {
        menu.setAttribute('hidden', '');
      }
    });

    const result = runDynamicStateAudit(document, window);
    expect(
      result.behavioralIssues.some((i) => i.ruleId === 'usability-dropdown-or-modal-clipped'),
    ).toBe(true);
  });

  it('detects the 4 new static source linter rules', () => {
    const sample = `
      <form>
        <button>Cancelar</button>
        <button>Salvar</button>
        <form><input id="a" /></form>
        <label htmlFor="missingField">Nome</label>
        <a href="#">Ação</a>
      </form>
    `;
    const issues = lintMarkupSource(sample, 'Component.tsx');
    const ruleIds = new Set(issues.map((i) => i.ruleId));
    expect(ruleIds.has('src-button-missing-type-in-form')).toBe(true);
    expect(ruleIds.has('src-nested-form')).toBe(true);
    expect(ruleIds.has('src-dead-hash-link')).toBe(true);
    expect(ruleIds.has('src-label-for-missing-target')).toBe(true);
  });

  it('supports negation (-) and new search prefixes in filterAuditIssues', () => {
    const issues: AuditIssue[] = [
      {
        id: '1',
        ruleId: 'img-alt-missing',
        wcagCriterion: '1.1.1 Conteúdo Não Textual',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'error',
        title: 'Logo sem alt',
        description: 'Desc',
        recommendation: 'Rec',
        selector: 'header > img#logo',
        snippet: '<img id="logo">',
      },
      {
        id: '2',
        ruleId: 'color-contrast-placeholder',
        wcagCriterion: '1.4.3 Contraste',
        wcagLevel: 'AA',
        category: 'contrast',
        severity: 'warning',
        title: 'Placeholder baixo',
        description: 'Desc',
        recommendation: 'Rec',
        selector: 'footer > input#email',
        snippet: '<input id="email">',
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

    expect(filterAuditIssues(issues, { ...baseState, query: 'regiao:cabecalho' })).toHaveLength(1);
    expect(filterAuditIssues(issues, { ...baseState, query: '-regiao:rodape' })).toHaveLength(1);
    expect(filterAuditIssues(issues, { ...baseState, query: 'tipo:erro' })).toHaveLength(1);
    expect(filterAuditIssues(issues, { ...baseState, query: 'confianca:certeza' })).toHaveLength(2);
    expect(filterAuditIssues(issues, { ...baseState, query: 'seletor:footer' })).toHaveLength(1);
    expect(
      filterAuditIssues(issues, { ...baseState, scopedElementSelector: 'header > img#logo' }),
    ).toHaveLength(1);
  });

  it('persists persona & saved filter presets and removes duplicate toolbar buttons', () => {
    const store = new Map<string, string>();
    const memStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
      clear: () => store.clear(),
      key: (i: number) => Array.from(store.keys())[i] ?? null,
      get length() {
        return store.size;
      },
    } as Storage;

    savePanelLayoutPreferences(
      {
        persona: 'dev',
        savedFilterPresets: [{ id: 'sf-1', label: 'Bloqueadores', query: 'tipo:erro' }],
      },
      memStorage,
    );
    const loaded = loadPanelLayoutPreferences(memStorage);
    expect(loaded.persona).toBe('dev');
    expect(loaded.savedFilterPresets?.[0].label).toBe('Bloqueadores');
    expect(applyPersonaPreset('content').filters.contentEditorOnly).toBe(true);

    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    document.body.appendChild(host);
    const panel = new AuditorPanelRenderer(
      document,
      shadow,
      new VisualOverlayRenderer(document, window, shadow),
      DEFAULT_OVERLAY_VISIBILITY,
      {
        onRevalidate: vi.fn(),
        onClose: vi.fn(),
        onVisibilityChange: vi.fn(),
        onVisionModeChange: vi.fn(),
      },
      memStorage,
    );
    panel.render(makeReport([]));

    expect(shadow.querySelector('[data-focus-key="quick-revalidate"]')).not.toBeNull();
    expect(shadow.querySelector('[data-focus-key="toolbar-revalidate"]')).toBeNull();
    expect(shadow.querySelector('[data-focus-key="toolbar-picker"]')).toBeNull();
    expect(shadow.querySelector('[data-focus-key="toolbar-export-html"]')).toBeNull();
    expect(shadow.querySelector('[data-focus-key="persona-select"]')).not.toBeNull();
  });

  it('keeps inspectedSummary visible outside details in simple mode and supports hover HUD', () => {
    document.body.innerHTML = '<button id="alvo">Enviar</button>';
    const target = document.getElementById('alvo')!;
    mockRect(target, 20, 20, 100, 36);

    const body = document.createElement('div');
    const report = makeReport([], 'https://portal.gov.local/x');
    report.skippedIframes = [
      {
        selector: '#f1',
        origin: 'https://a.com',
        reason: 'cross-origin',
        src: 'https://a.com',
        title: 'Frame',
      },
    ];
    report.scopedSelector = '#secao';
    appendPanelTopBanners(document, body, {
      report,
      uiMode: 'simple',
      inspectedSummary: {
        selector: '#alvo',
        snippet: '<button id="alvo">Enviar</button>',
        tagName: 'button',
        accessibleName: 'Enviar',
        role: 'button',
        ariaAttributes: [],
        tabIndex: null,
        isFocusable: true,
        box: { left: 20, top: 20, width: 100, height: 36, right: 120, bottom: 56 },
        elementRef: target,
      },
      comparisonResult: null,
      comparisonError: null,
      onClearScope: vi.fn(),
      onScopeToInspected: vi.fn(),
      onFilterByInspectedElement: vi.fn(),
      onClearInspected: vi.fn(),
      onClearComparison: vi.fn(),
      onAnnounce: vi.fn(),
    });

    const details = body.querySelector('[data-session-banners="true"]');
    expect(details).not.toBeNull();
    expect(details?.querySelector('.inspector-banner')).toBeNull();
    expect(body.querySelector('.inspector-banner')).not.toBeNull();
    expect(body.querySelector('[data-focus-key="inspector-filter-element"]')).not.toBeNull();

    const hoverSpy = vi.fn();
    const picker = new ElementPickerController(document, window, () => {}, hoverSpy);
    picker.start(
      () => {},
      () => {},
    );
    target.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 30, clientY: 30 }));
    expect(hoverSpy).toHaveBeenCalledTimes(1);
    picker.stop();
  });

  it('computes live score projection, Before/After HTML, simulator diff, smoke tester, journey, minimap & runtime health', () => {
    const issueA: AuditIssue = {
      id: 'i-1',
      ruleId: 'img-alt-missing',
      wcagCriterion: '1.1.1 Conteúdo Não Textual',
      wcagLevel: 'A',
      category: 'screen-reader',
      severity: 'error',
      title: 'Sem alt',
      description: 'Desc',
      recommendation: 'Rec',
      selector: 'header img#logo',
      snippet: '<img id="logo">',
      box: { left: 10, top: 50, width: 40, height: 40, right: 50, bottom: 90 },
    };
    const issueB: AuditIssue = {
      id: 'i-2',
      ruleId: 'usability-horizontal-overflow-culprits',
      wcagCriterion: '1.4.10 Refluxo',
      wcagLevel: 'AA',
      category: 'usability',
      severity: 'warning',
      title: 'Overflow',
      description: 'Desc',
      recommendation: 'Rec',
      selector: 'main div.wide',
      snippet: '<div class="wide">',
    };
    const r1 = makeReport([issueA], 'https://portal.gov.local/p1');
    const r2 = makeReport([issueA, issueB], 'https://portal.gov.local/p2');

    const proj = computeLiveScoreProjection(r1, new Set(['i-1']));
    expect(proj.baseWcagScore).toBe(90);
    expect(proj.projectedWcagScore).toBe(100);
    expect(proj.wcagDelta).toBe(10);

    const strip = buildPanelStatusStrip(document, r1, 1, new Set(['i-1']));
    expect(strip.textContent).toContain('90 → 100 (+10)');

    const baHtml = buildBeforeAfterSessionReportHtml(
      r1,
      [
        {
          ruleId: 'img-alt-missing',
          title: 'Sem alt',
          selector: 'header img#logo',
          kind: 'replace',
          beforeHtml: '<img id="logo">',
          appliedCode: '<img id="logo" alt="Logo">',
        },
      ],
      new Set(['i-1']),
    );
    expect(baHtml).toContain('Relatório Antes × Depois');
    expect(baHtml).toContain('90 → 100');

    const simDiff = computeSimulatorStateDiff(r1, r2, 'Refluxo 320px');
    expect(simDiff.newIssues).toHaveLength(1);
    expect(simDiff.newIssues[0].id).toBe('i-2');

    const journey = new SessionJourneyAccumulator();
    journey.addScreen(r1);
    const jSum = journey.addScreen(r2);
    expect(jSum.screenCount).toBe(2);
    expect(jSum.templateClusterCount).toBe(1);
    expect(journey.serializeToHtml()).toContain('Jornada de Acessibilidade Multi-Tela');

    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    document.body.appendChild(host);
    const smoke = new KeyboardSmokeTesterController(document, window, shadow);
    smoke.setEnabled(true);
    document.body.innerHTML += '<a class="skip-link" href="#main">Pular</a>';
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    document
      .querySelector('.skip-link')!
      .dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    expect(smoke.getSnapshot().skipLinkFirstTab).toBe('pass');
    smoke.dispose();

    const topLayer = document.createElement('div');
    const rail = renderErrorMinimap(document, window, topLayer, [issueA], {
      dockPosition: 'right',
      onSelectIssue: vi.fn(),
    });
    expect(rail?.querySelectorAll('.error-minimap-dot').length).toBe(1);

    const monitor = new RuntimeHealthMonitor(document, window);
    window.dispatchEvent(new ErrorEvent('error', { message: 'Boom test error' }));
    const snap = monitor.getSnapshot();
    expect(snap.jsErrorCount).toBeGreaterThanOrEqual(1);
    monitor.dispose();
  });

  it('ships simplified DevTools panel HTML with progressive disclosure and runtime/journey bars', () => {
    const html = readFileSync(
      resolve(process.cwd(), 'extensions/chrome-devtools/panel.html'),
      'utf8',
    );
    expect(html).toContain('v12.0');
    expect(html).toContain('id="opt-persona"');
    expect(html).toContain('id="devtools-advanced-filters"');
    expect(html).toContain('id="runtime-health-bar"');
    expect(html).toContain('id="journey-bar"');
    expect(html).toContain('id="presets-dropdown"');
    expect(html).toContain('id="more-options-dropdown"');
  });

  it('keeps clickable focus titles and WCAG links in Dev (grouped) and Gestor (action-plan) personas', () => {
    document.body.innerHTML = '<main><img id="img-dev" src="/a.png"></main>';
    const imgEl = document.getElementById('img-dev')!;
    mockRect(imgEl, 10, 10, 100, 60);
    const issue: AuditIssue = {
      id: 'dev-1',
      ruleId: 'img-alt-missing',
      wcagCriterion: '1.1.1 Conteúdo Não Textual',
      wcagLevel: 'A',
      wcagUrl: 'https://www.w3.org/WAI/WCAG22/Understanding/non-text-content.html',
      category: 'screen-reader',
      severity: 'error',
      confidence: 'certain',
      title: 'Imagem sem texto alternativo',
      description: 'Falta alt.',
      recommendation: 'Adicione alt descritivo.',
      selector: '#img-dev',
      snippet: '<img id="img-dev" src="/a.png">',
      elementRef: imgEl,
      box: { left: 10, top: 10, width: 100, height: 60, right: 110, bottom: 70 },
    };
    const report = makeReport([issue]);
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    document.body.appendChild(host);
    const overlay = new VisualOverlayRenderer(document, window, shadow);
    const panel = new AuditorPanelRenderer(document, shadow, overlay, DEFAULT_OVERLAY_VISIBILITY, {
      onRevalidate: vi.fn(),
      onClose: vi.fn(),
      onVisibilityChange: vi.fn(),
      onVisionModeChange: vi.fn(),
    });
    panel.render(report);

    // Dev (grouped view)
    panel.setPersona('dev');
    const devTitleBtn = shadow.querySelector(
      '.item-card button.card-focus-btn',
    ) as HTMLButtonElement;
    expect(devTitleBtn).not.toBeNull();
    expect(devTitleBtn.textContent).toContain('Imagem sem texto alternativo');
    expect(shadow.querySelector('a.wcag-link')).not.toBeNull();

    // 1º clique marca spotlight-ring; 2º clique desmarca
    devTitleBtn.click();
    expect(shadow.querySelector('.spotlight-ring')).not.toBeNull();
    devTitleBtn.click();
    expect(shadow.querySelector('.spotlight-ring')).toBeNull();

    // Gestor (action-plan view)
    panel.setPersona('manager');
    const mgrTitleBtn = shadow.querySelector(
      '.item-card button.card-focus-btn',
    ) as HTMLButtonElement;
    expect(mgrTitleBtn).not.toBeNull();
    expect(mgrTitleBtn.textContent).toContain('Imagem sem texto alternativo');
    expect(shadow.querySelector('a.wcag-link')).not.toBeNull();
  });

  it('supports unmarking active live-fix items and toggling clean page view', () => {
    document.body.innerHTML = '<main><img id="img-clean" src="/b.png"></main>';
    const imgEl = document.getElementById('img-clean')!;
    const issue: AuditIssue = {
      id: 'clean-1',
      ruleId: 'img-alt-missing',
      wcagCriterion: '1.1.1 Conteúdo Não Textual',
      wcagLevel: 'A',
      category: 'screen-reader',
      severity: 'error',
      title: 'Imagem sem alt',
      description: 'Falta alt.',
      recommendation: 'Adicionar alt.',
      selector: '#img-clean',
      snippet: '<img id="img-clean" src="/b.png">',
      elementRef: imgEl,
      box: { left: 10, top: 10, width: 100, height: 60, right: 110, bottom: 70 },
    };
    const report = makeReport([issue]);
    const activeEdits = new Set<string>(['clean-1']);
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    document.body.appendChild(host);
    const overlay = new VisualOverlayRenderer(document, window, shadow);
    const panel = new AuditorPanelRenderer(
      document,
      shadow,
      overlay,
      {
        showKeyboardOrder: false,
        showIssueHighlights: true,
        showScreenReaderBadges: false,
      },
      {
        onRevalidate: vi.fn(),
        onClose: vi.fn(),
        onVisibilityChange: vi.fn(),
        onVisionModeChange: vi.fn(),
        onApplyHtmlEdit: (_id, el) => ({ ok: true, primaryElement: el, mode: 'html' }),
        onRestoreHtmlEdit: (id) => activeEdits.delete(id),
        isHtmlEditActive: (id) => activeEdits.has(id),
        getActiveHtmlEditsCount: () => activeEdits.size,
      },
    );
    panel.render(report);

    expect(shadow.querySelectorAll('.issue-box').length).toBe(1);
    const unmarkBtn = shadow.querySelector(
      '[data-focus-key="toggle-unmark-clean-1"]',
    ) as HTMLButtonElement;
    expect(unmarkBtn).not.toBeNull();
    expect(unmarkBtn.hidden).toBe(false);
    unmarkBtn.click();
    expect(shadow.querySelectorAll('.issue-box').length).toBe(0);
    expect(shadow.querySelector('.spotlight-ring')).toBeNull();

    // Remarcar item
    const remarkBtn = shadow.querySelector(
      '[data-focus-key="toggle-unmark-clean-1"]',
    ) as HTMLButtonElement;
    expect(remarkBtn.textContent).toContain('Destacar');
    remarkBtn.click();
    expect(shadow.querySelectorAll('.issue-box').length).toBe(1);

    // Toggle "Ver página limpa" na faixa de correções
    const cleanViewBtn = shadow.querySelector(
      '[data-focus-key="toggle-clean-page-view"]',
    ) as HTMLButtonElement;
    expect(cleanViewBtn).not.toBeNull();
    cleanViewBtn.click();
    expect(shadow.querySelectorAll('.issue-box').length).toBe(0);
    expect(shadow.querySelector('.spotlight-ring')).toBeNull();
  });
});
