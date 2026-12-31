import { beforeEach, describe, expect, it, vi } from 'vitest';
import { analyzeV98ImplementationQualityRules } from '../src/analyzers/implementation-quality-v98-rules';
import { auditPrintMediaStyles } from '../src/analyzers/print-media-auditor';
import {
  buildMiniSparklineSvg,
  computeRouteHistoryDelta,
  recordRouteAuditHistory,
} from '../src/analyzers/route-audit-history';
import { computeAccessibleNameBreakdown } from '../src/dom/accessible-name';
import {
  formatIssueAsAiFixPrompt,
  formatShortShareSummary,
} from '../src/exporters/quick-share-exporter';
import { buildPortalHtml } from '../scripts/portal-template';
import { AuditIssue, AuditReport } from '../src/types/audit';
import { KeyboardSmokeTesterController } from '../src/ui/keyboard-smoke-tester';
import { buildSuggestedLiveDraft, hasAutoFixCandidate } from '../src/ui/live-fix-draft-builder';
import { NoCssSimulatorController } from '../src/ui/no-css-simulator';
import { VisualOverlayRenderer } from '../src/ui/overlay-renderer';
import { buildGuidedWorkflowBanner } from '../src/ui/panel-guided-workflow';
import { buildRegionHeatmapBuckets } from '../src/ui/panel-region-heatmap';
import { AuditorPanelRenderer } from '../src/ui/panel-renderer';
import { runQuickPreferenceMatrix } from '../src/ui/quick-matrix-runner';

function mockBox(el: Element, left: number, top: number, width: number, height: number): void {
  el.getBoundingClientRect = () =>
    ({
      left,
      top,
      width,
      height,
      right: left + width,
      bottom: top + height,
      x: left,
      y: top,
      toJSON: () => ({}),
    }) as DOMRect;
}

function createMemoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => Array.from(data.keys())[index] ?? null,
    removeItem: (key) => {
      data.delete(key);
    },
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

function makeReport(issues: AuditIssue[] = [], score = 80): AuditReport {
  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  return {
    url: 'https://portal.gov.local/v98',
    pageTitle: 'Portal v9.8',
    documentLang: 'pt-BR',
    auditedAtIso: '2026-12-27T16:00:00.000Z',
    summary: {
      totalIssues: issues.length,
      errorCount,
      warningCount,
      keyboardIssuesCount: issues.filter((i) => i.category === 'keyboard').length,
      contrastIssuesCount: issues.filter((i) => i.category === 'contrast').length,
      screenReaderIssuesCount: issues.filter((i) => i.category === 'screen-reader').length,
      usabilityIssuesCount: issues.filter((i) => i.category === 'usability').length,
      totalFocusableElements: 2,
      totalContrastChecks: 2,
      passedContrastChecks: 2,
      totalScreenReaderItems: 2,
      meetsMinimumWcagAPlusContrast: errorCount === 0,
      accessibilityScore: {
        score,
        grade: score >= 90 ? 'A' : score >= 80 ? 'B' : 'C',
        errorPenalty: errorCount * 10,
        warningPenalty: warningCount * 2,
      },
      usabilityScore: {
        score: 85,
        grade: 'B',
        issueCount: issues.length,
        errorCount: 0,
        warningCount: issues.length,
        penalty: 15,
      },
    },
    issues,
    keyboardStops: [],
    contrastMeasurements: [],
    screenReaderItems: [],
  };
}

describe('v9.8.0 improvements', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = '';
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1280 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 });
  });

  it('detects all 9 new DOM/CSS usability and implementation rules accurately', () => {
    document.body.innerHTML = `
      <p id="glitch">Data: Invalid Date</p>
      <p id="glitch-money">Total: R$ NaN</p>
      <input id="bad-range" type="number" min="10" max="5">
      <div id="inv-overlay" style="position:fixed;z-index:50;opacity:0;top:0;left:0;width:1280px;height:800px;"></div>
      <a id="hid-link" href="#hidden-sec">Ir</a>
      <section id="hidden-sec" style="display:none">Oculto</section>
      <div id="crowd-wrap"><button id="c1">A</button><button id="c2">B</button></div>
      <input id="email-ac" type="email" autocomplete="off">
      <iframe id="wide-iframe" width="800" height="400" src="https://example.org"></iframe>
      <a id="dl-link" href="/relatorio.pdf" download>Clique aqui</a>
      <button id="dup-id">Um</button>
      <button id="dup-id">Dois</button>
      <a id="dl-ok" href="/edital.pdf" download>Baixar edital (PDF)</a>
    `;

    for (const id of [
      'glitch',
      'glitch-money',
      'bad-range',
      'inv-overlay',
      'hid-link',
      'email-ac',
      'wide-iframe',
      'dl-link',
      'dl-ok',
    ]) {
      mockBox(
        document.getElementById(id)!,
        10,
        10,
        id === 'inv-overlay' ? 1280 : 120,
        id === 'inv-overlay' ? 800 : 30,
      );
    }
    mockBox(document.getElementById('c1')!, 10, 10, 20, 20);
    mockBox(document.getElementById('c2')!, 31, 10, 20, 20);

    const issues = analyzeV98ImplementationQualityRules(
      document,
      window,
      Array.from(document.querySelectorAll('*')),
      { value: 0 },
    );
    const ids = new Set(issues.map((i) => i.ruleId));
    expect(ids.has('usability-serialization-glitch-value')).toBe(true);
    expect(ids.has('usability-invalid-input-constraints')).toBe(true);
    expect(ids.has('usability-invisible-click-blocker-overlay')).toBe(true);
    expect(ids.has('usability-hidden-internal-anchor-target')).toBe(true);
    expect(ids.has('usability-crowded-interactive-targets')).toBe(true);
    expect(ids.has('usability-autocomplete-off-blocks-autofill')).toBe(true);
    expect(ids.has('usability-fixed-width-unresponsive-embed')).toBe(true);
    expect(ids.has('usability-download-link-missing-hint')).toBe(true);
    expect(ids.has('usability-duplicate-interactive-id')).toBe(true);

    // Sem falso positivo no download com texto claro
    expect(
      issues
        .filter((i) => i.ruleId === 'usability-download-link-missing-hint')
        .some((i) => i.selector.includes('dl-ok')),
    ).toBe(false);
  });

  it('provides 1-click autofixes for v9.8 rules', () => {
    document.body.innerHTML = `
      <input id="em" type="email" autocomplete="off">
      <iframe id="fr" width="800" src="https://example.org"></iframe>
      <button id="dup">A</button><button id="dup">B</button>
    `;
    const em = document.getElementById('em')!;
    const fr = document.getElementById('fr')!;
    const dups = document.querySelectorAll('#dup');

    expect(
      hasAutoFixCandidate({
        ruleId: 'usability-autocomplete-off-blocks-autofill',
        selector: '#em',
        snippet: em.outerHTML,
        elementRef: em,
      }),
    ).toBe(true);
    expect(
      buildSuggestedLiveDraft(em, {
        ruleId: 'usability-autocomplete-off-blocks-autofill',
        selector: '#em',
        snippet: em.outerHTML,
      }).draft,
    ).toContain('autocomplete="email"');

    expect(
      buildSuggestedLiveDraft(fr, {
        ruleId: 'usability-fixed-width-unresponsive-embed',
        selector: '#fr',
        snippet: fr.outerHTML,
      }).draft,
    ).toContain('max-width: 100%');

    expect(
      buildSuggestedLiveDraft(dups[1], {
        ruleId: 'usability-duplicate-interactive-id',
        selector: '#dup',
        snippet: dups[1].outerHTML,
      }).draft,
    ).toContain('id="dup-2"');
  });

  it('computes detailed AccName 1.2 source breakdown and WCAG 2.5.3 divergence', () => {
    document.body.innerHTML = `
      <span id="ext-lbl">Nome completo</span>
      <input id="inp1" aria-labelledby="ext-lbl">
      <button id="btn-div" aria-label="Excluir registro">Apagar</button>
      <label for="inp2">CPF</label><input id="inp2">
      <button id="btn-txt">Continuar</button>
      <button id="btn-empty"></button>
    `;
    expect(computeAccessibleNameBreakdown(document.getElementById('inp1')!, document).source).toBe(
      'aria-labelledby',
    );
    const divBrk = computeAccessibleNameBreakdown(document.getElementById('btn-div')!, document);
    expect(divBrk.source).toBe('aria-label');
    expect(divBrk.divergesFromVisibleText).toBe(true);
    expect(computeAccessibleNameBreakdown(document.getElementById('inp2')!, document).source).toBe(
      'label-for',
    );
    expect(
      computeAccessibleNameBreakdown(document.getElementById('btn-txt')!, document).source,
    ).toBe('subtree-text');
    expect(
      computeAccessibleNameBreakdown(document.getElementById('btn-empty')!, document).source,
    ).toBe('none');
  });

  it('disables and restores stylesheets and inline styles in NoCssSimulatorController', () => {
    const style = document.createElement('style');
    style.textContent = 'p { color: red; }';
    document.head.appendChild(style);
    document.body.innerHTML = `<p id="p1" style="font-size:20px">Texto</p>`;

    const sim = new NoCssSimulatorController(document);
    sim.setEnabled(true);
    expect(style.sheet?.disabled).toBe(true);
    expect(document.getElementById('p1')?.hasAttribute('style')).toBe(false);

    sim.setEnabled(false);
    expect(style.sheet?.disabled).toBe(false);
    expect(document.getElementById('p1')?.getAttribute('style')).toBe('font-size:20px');
  });

  it('audits @media print rules and detects hidden main content', () => {
    const style = document.createElement('style');
    style.textContent = '@media print { main { display: none; } }';
    document.head.appendChild(style);
    document.body.innerHTML = `<header style="position:fixed">Topo</header><main>Conteúdo</main>`;
    mockBox(document.querySelector('header')!, 0, 0, 800, 60);

    const report = auditPrintMediaStyles(document, window);
    expect(report.hasPrintStylesheet).toBe(true);
    expect(report.findings.some((f) => f.severity === 'error')).toBe(true);
  });

  it('runs quick preference matrix and isolates new issues per mode', async () => {
    const base = makeReport([]);
    const extra: AuditIssue = {
      id: 'm-1',
      ruleId: 'reflow-horizontal-overflow',
      wcagCriterion: '1.4.10',
      wcagLevel: 'AA',
      category: 'contrast',
      severity: 'error',
      title: 'Overflow',
      description: 'Desc',
      recommendation: 'Rec',
      selector: '#wide',
      snippet: '<div id="wide"></div>',
    };
    const res = await runQuickPreferenceMatrix(base, async (modeId) =>
      modeId === 'mobile-320' ? makeReport([extra]) : base,
    );
    expect(res.modes).toHaveLength(5);
    expect(res.totalNewIssues).toBe(1);
    expect(res.modes[0].newIssuesCount).toBe(1);
  });

  it('detects blocked navigation keys in KeyboardSmokeTesterController', () => {
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    document.body.appendChild(host);
    document.body.innerHTML += `<div id="plain">Texto</div>`;
    const plain = document.getElementById('plain')!;

    const blocker = (e: KeyboardEvent) => {
      if (e.key === ' ') e.preventDefault();
    };
    plain.addEventListener('keydown', blocker);

    const smoke = new KeyboardSmokeTesterController(document, window, shadow);
    smoke.setEnabled(true);
    plain.dispatchEvent(
      new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }),
    );
    expect(smoke.getSnapshot().noBlockedNavKeys).toBe('fail');
    smoke.dispose();
  });

  it('records route history, computes deltas/sparkline, exports short summary/AI prompt, builds heatmap, wizard, dark theme and portal v9.8', () => {
    const storage = createMemoryStorage();
    const issue: AuditIssue = {
      id: 'h1',
      ruleId: 'img-alt-missing',
      wcagCriterion: '1.1.1',
      wcagLevel: 'A',
      category: 'screen-reader',
      severity: 'error',
      title: 'Imagem sem alt',
      description: 'Desc',
      recommendation: 'Adicione alt',
      selector: 'header img',
      snippet: '<img src="/logo.png">',
    };
    recordRouteAuditHistory(makeReport([issue], 70), storage);
    const second = recordRouteAuditHistory(
      { ...makeReport([], 95), auditedAtIso: '2026-12-27T16:10:00.000Z' },
      storage,
    );
    const delta = computeRouteHistoryDelta(second);
    expect(delta?.wcagDelta).toBe(25);
    expect(buildMiniSparklineSvg(second)).toContain('<polyline');

    const share = formatShortShareSummary(makeReport([issue], 70));
    expect(share).toContain('WCAG 70/100');
    const prompt = formatIssueAsAiFixPrompt(issue);
    expect(prompt).toContain('img-alt-missing');

    const buckets = buildRegionHeatmapBuckets([issue]);
    expect(buckets[0]?.region).toBe('header');

    const wf = buildGuidedWorkflowBanner(
      document,
      makeReport([issue]),
      { autoDone: true, keyboardDone: false, zoomMatrixDone: false, formsStatesDone: false },
      {
        onRunKeyboardSmoke: vi.fn(),
        onRunQuickMatrix: vi.fn(),
        onRunFormsAndStates: vi.fn(),
        onExportFinalHtml: vi.fn(),
        onExportFinalZip: vi.fn(),
        onClose: vi.fn(),
      },
    );
    expect(wf.textContent).toContain('1/4 concluídos');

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
        showIssueHighlights: false,
        showScreenReaderBadges: false,
        showLandmarksAndHeadings: false,
      },
      {
        onRevalidate: vi.fn(),
        onClose: vi.fn(),
        onVisibilityChange: vi.fn(),
        onVisionModeChange: vi.fn(),
      },
      storage,
    );
    panel.render(makeReport([issue]));
    expect(shadow.querySelectorAll('[role="tab"]').length).toBe(8);
    (shadow.querySelector('[data-focus-key="panel-theme-toggle"]') as HTMLButtonElement).click();
    (shadow.querySelector('[data-focus-key="panel-theme-toggle"]') as HTMLButtonElement).click();
    expect(shadow.querySelector('.auditor-panel')?.classList.contains('panel-theme-dark')).toBe(
      true,
    );

    const portal = buildPortalHtml(
      'console.log(1)',
      'javascript:void(0)',
      'javascript:void(0)',
      18,
    );
    expect(portal).toContain('v15.0');
    expect(portal).toContain('408 regras');
    expect(portal).toContain('portal-theme-btn');
  });
});
