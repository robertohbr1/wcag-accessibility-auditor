import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { getExplicitRuleImpact } from '../src/analyzers/disability-impact-registry';
import { buildElementXrayReport } from '../src/analyzers/element-xray-inspector';
import { analyzeV12ImplementationQualityRules } from '../src/analyzers/implementation-quality-v12-rules';
import { buildIssueFixExample } from '../src/analyzers/remediation-guide';
import { RULE_CATALOG } from '../src/analyzers/rule-catalog';
import { analyzeSecurityFrontendRules } from '../src/analyzers/security-frontend-rules';
import { analyzeSecurityHeaders } from '../src/analyzers/security-headers-analyzer';
import { lintMarkupSource } from '../src/analyzers/source-a11y-linter-rules';
import { buildPortalHtml } from '../scripts/portal-template';
import { runExecutiveCheckup } from '../src/ui/executive-checkup-runner';
import { FocusLiveTrackerController } from '../src/ui/focus-live-tracker';
import { collectQuickNavTargets, NarratorVoiceController } from '../src/ui/narrator-controller';
import { VisualOverlayRenderer } from '../src/ui/overlay-renderer';
import { buildExecutiveCheckupBanner } from '../src/ui/panel-banners';
import type { AuditReport } from '../src/types/audit';

function createBaseReport(issues: AuditReport['issues'] = []): AuditReport {
  return {
    url: 'https://portal.exemplo.gov.br/servicos',
    pageTitle: 'Portal de Serviços',
    documentLang: 'pt-BR',
    auditedAtIso: '2026-12-29T20:00:00.000Z',
    summary: {
      totalIssues: issues.length,
      errorCount: issues.filter((i) => i.severity === 'error').length,
      warningCount: issues.filter((i) => i.severity === 'warning').length,
      keyboardIssuesCount: issues.filter((i) => i.category === 'keyboard').length,
      contrastIssuesCount: issues.filter((i) => i.category === 'contrast').length,
      screenReaderIssuesCount: issues.filter((i) => i.category === 'screen-reader').length,
      plainLanguageIssuesCount: issues.filter((i) => i.category === 'plain-language').length,
      usabilityIssuesCount: issues.filter((i) => i.category === 'usability').length,
      securityIssuesCount: issues.filter((i) => i.category === 'security').length,
      totalFocusableElements: 0,
      totalContrastChecks: 0,
      passedContrastChecks: 0,
      totalScreenReaderItems: 0,
      meetsMinimumWcagAPlusContrast: issues.every((i) => i.severity !== 'error'),
      accessibilityScore: { score: 88, grade: 'B', errorPenalty: 12, warningPenalty: 0 },
      usabilityScore: {
        score: 90,
        grade: 'A',
        issueCount: 0,
        errorCount: 0,
        warningCount: 0,
        penalty: 10,
      },
      securityScore: {
        score: 84,
        grade: 'B',
        issueCount: 0,
        errorCount: 0,
        warningCount: 0,
        penalty: 16,
      },
    },
    issues,
    keyboardStops: [],
    contrastMeasurements: [],
    screenReaderItems: [],
    manualChecklist: [],
  };
}

describe('v12.0 — 22 novas regras (349 total), UX, Segurança, Atalhos SR, Heatmap 2.5.8 e Portal/DevTools', () => {
  it('catalogs exactly 388 rules with 100% explicit impact and Before/After examples', () => {
    expect(RULE_CATALOG.length).toBe(429);
    const ids = new Set<string>();
    for (const entry of RULE_CATALOG) {
      expect(ids.has(entry.ruleId)).toBe(false);
      ids.add(entry.ruleId);
      expect(getExplicitRuleImpact(entry.ruleId)).toBeDefined();
      const example = buildIssueFixExample({
        id: `t-${entry.ruleId}`,
        ruleId: entry.ruleId,
        wcagCriterion: entry.wcagCriterion,
        wcagLevel: entry.wcagLevel === 'AAA' ? 'AA' : entry.wcagLevel,
        category: entry.category,
        severity: entry.severity,
        title: entry.title,
        description: entry.title,
        recommendation: entry.recommendation,
        selector: '#el',
        snippet: '<div></div>',
      });
      expect(example).toBeDefined();
    }
  });

  it('detects all 8 v12 DOM/CSS usability and cognitive rules without false positives on clean markup', () => {
    const wall = Array.from({ length: 130 }, (_, idx) => `palavra${idx}`).join(' ');
    const inputs = Array.from(
      { length: 8 },
      (_, idx) => `<input type="text" name="campo_${idx}" id="campo_${idx}">`,
    ).join('');
    const dom = new JSDOM(`<!doctype html><html lang="pt-BR"><head>
      <style>
        @font-face { font-family: 'SemDisplay'; src: url(a.woff2); }
        .btn { color: var(--cor-inexistente); }
        .ok { color: var(--cor-definida); }
        :root { --cor-definida: #111; }
      </style>
    </head><body>
      <img id="hero" src="hero.jpg" loading="lazy" alt="Banner" width="400" height="200">
      <div id="outer-scroll" style="overflow-y:auto;height:200px;">
        <div id="inner-scroll" style="overflow-y:auto;height:100px;">Conteúdo</div>
      </div>
      <label for="data-nasc">Data de nascimento</label>
      <input id="data-nasc" type="text" name="data_nascimento">
      <p>Prazo: 04/05/2026</p>
      <form id="long-form">${inputs}</form>
      <p id="wall">${wall}</p>
    </body></html>`);
    const doc = dom.window.document;
    const win = dom.window as unknown as Window;
    const hero = doc.getElementById('hero')!;
    hero.getBoundingClientRect = () =>
      ({
        top: 10,
        left: 0,
        right: 400,
        bottom: 210,
        width: 400,
        height: 200,
        x: 0,
        y: 10,
        toJSON: () => ({}),
      }) as DOMRect;
    const inner = doc.getElementById('inner-scroll')!;
    Object.defineProperty(inner, 'scrollHeight', { value: 300, configurable: true });
    Object.defineProperty(inner, 'clientHeight', { value: 100, configurable: true });

    const allEls = Array.from(doc.querySelectorAll('*'));
    const issues = analyzeV12ImplementationQualityRules(doc, win, allEls, { value: 0 });
    const ruleIds = new Set(issues.map((i) => i.ruleId));

    expect(ruleIds.has('usability-undefined-css-custom-property')).toBe(true);
    expect(ruleIds.has('usability-font-display-missing-foit')).toBe(true);
    expect(ruleIds.has('usability-lazy-image-above-the-fold')).toBe(true);
    expect(ruleIds.has('usability-nested-scroll-container-trap')).toBe(true);
    expect(ruleIds.has('usability-ambiguous-date-or-currency-format')).toBe(true);
    expect(ruleIds.has('usability-long-form-without-draft-or-leave-guard')).toBe(true);
    expect(ruleIds.has('usability-wall-of-text-cognitive')).toBe(true);
    // Clean DOM depth check with few nodes must NOT trigger
    expect(ruleIds.has('usability-excessive-dom-size-or-depth')).toBe(false);

    // Excessive depth (>32 levels) MUST trigger
    let nested = doc.createElement('div');
    const rootNested = nested;
    for (let i = 0; i < 36; i += 1) {
      const child = doc.createElement('div');
      nested.appendChild(child);
      nested = child;
    }
    doc.body.appendChild(rootNested);
    const deepIssues = analyzeV12ImplementationQualityRules(
      doc,
      win,
      Array.from(doc.querySelectorAll('*')),
      { value: 0 },
    );
    expect(deepIssues.some((i) => i.ruleId === 'usability-excessive-dom-size-or-depth')).toBe(true);

    // Clean markup must NOT trigger false positives
    const cleanDom = new JSDOM(`<!doctype html><html lang="pt-BR"><head>
      <style>:root{--ok:#111;} @font-face{font-family:'OK';src:url(a.woff2);font-display:swap;} p{color:var(--ok);}</style>
    </head><body>
      <img src="hero.jpg" loading="eager" alt="Banner" width="400" height="200">
      <label for="d">Data (DD/MM/AAAA)</label><input id="d" type="text" name="data" placeholder="DD/MM/AAAA">
      <p>Texto curto e objetivo.</p>
    </body></html>`);
    const cleanIssues = analyzeV12ImplementationQualityRules(
      cleanDom.window.document,
      cleanDom.window as unknown as Window,
      Array.from(cleanDom.window.document.querySelectorAll('*')),
      { value: 0 },
    );
    expect(cleanIssues.length).toBe(0);
  });

  it('detects all 4 new HTTP security header rules', () => {
    const issues = analyzeSecurityHeaders(
      {
        'access-control-allow-origin': '*',
        'access-control-allow-credentials': 'true',
        'cache-control': 'public, max-age=3600',
        sourcemap: 'app.js.map',
      },
      'https://portal.exemplo.gov.br/login',
      { hasSensitiveForm: true },
    );
    const ids = new Set(issues.map((i) => i.ruleId));
    expect(ids.has('security-header-cors-wildcard-credentials')).toBe(true);
    expect(ids.has('security-header-sensitive-cache-control')).toBe(true);
    expect(ids.has('security-header-coop-corp-missing')).toBe(true);
    expect(ids.has('security-exposed-sourcemap')).toBe(true);
  });

  it('detects all 5 v12 DOM security/privacy rules + inline sourcemap and masks PII', () => {
    const rawCpf = '123.456.789-01';
    const rawEmail = 'maria.silva@exemplo.gov.br';
    const dom = new JSDOM(
      `<!doctype html><html lang="pt-BR"><head>
        <title>Consulta ${rawEmail}</title>
        <base href="http://externo.example.org/">
      </head><body>
        <a href="/login?next=https://phishing.example.org/">Entrar</a>
        <form><input type="password" autocomplete="current-password"></form>
        <script src="https://tracker.externo.org/pixel.js"></script>
        <script>
          const ws = new WebSocket("ws://api.externo.org/socket");
          ${'//#'} sourceMappingURL=app.bundle.js.map
        </script>
        <input id="location" type="text">
      </body></html>`,
      { url: `https://portal.exemplo.gov.br/perfil?cpf=${rawCpf}&next=https://evil.example.org` },
    );
    const doc = dom.window.document;
    const win = dom.window as unknown as Window;
    const issues = analyzeSecurityFrontendRules(doc, win, Array.from(doc.querySelectorAll('*')), {
      value: 0,
    });
    const ids = new Set(issues.map((i) => i.ruleId));

    expect(ids.has('security-open-redirect-url-param')).toBe(true);
    expect(ids.has('security-pii-in-url-or-title')).toBe(true);
    expect(ids.has('security-third-party-script-on-sensitive-page')).toBe(true);
    expect(ids.has('security-insecure-websocket-ws')).toBe(true);
    expect(ids.has('security-dom-clobbering-or-unsafe-base')).toBe(true);
    expect(ids.has('security-exposed-sourcemap')).toBe(true);

    // Ensure raw PII never leaks into any snippet or description
    for (const issue of issues) {
      expect(issue.snippet).not.toContain(rawCpf);
      expect(issue.description).not.toContain(rawCpf);
      expect(issue.snippet).not.toContain(rawEmail);
      expect(issue.description).not.toContain(rawEmail);
    }
  });

  it('detects all 5 new static linter security rules', () => {
    const sample = `
      obj["__proto__"] = payload;
      window.location.href = params.get("next");
      el.setAttribute("href", "javascript:alert(1)");
      const evil = /(a+)+$/;
      const sock = new WebSocket("ws://api.externo.org/live");
    `;
    const issues = lintMarkupSource(sample, 'src/component.ts');
    const ids = new Set(issues.map((i) => i.ruleId));
    expect(ids.has('src-prototype-pollution-sink')).toBe(true);
    expect(ids.has('src-open-redirect-location')).toBe(true);
    expect(ids.has('src-unsafe-url-protocol')).toBe(true);
    expect(ids.has('src-unsafe-regex-redos')).toBe(true);
    expect(ids.has('src-insecure-websocket')).toBe(true);
  });

  it('supports screen reader quick navigation shortcuts (H/L/B/D/F/T/G)', () => {
    const dom = new JSDOM(`<!doctype html><html lang="pt-BR"><body>
      <main>
        <h1>Título Principal</h1>
        <h2>Subtítulo</h2>
        <a href="#ok">Link OK</a>
        <button type="button">Salvar</button>
        <input type="text" aria-label="Nome">
        <table><tr><th>Col</th></tr><tr><td>Val</td></tr></table>
        <img src="x.png" alt="Logo">
      </main>
    </body></html>`);
    const doc = dom.window.document;
    const win = dom.window as unknown as Window;
    const host = doc.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    doc.body.appendChild(host);

    expect(collectQuickNavTargets(doc, 'h').length).toBe(2);
    expect(collectQuickNavTargets(doc, 'l').length).toBe(1);
    expect(collectQuickNavTargets(doc, 'b').length).toBe(1);
    expect(collectQuickNavTargets(doc, 'd').length).toBe(1);
    expect(collectQuickNavTargets(doc, 'f').length).toBe(1);
    expect(collectQuickNavTargets(doc, 't').length).toBe(1);
    expect(collectQuickNavTargets(doc, 'g').length).toBe(1);

    const narrator = new NarratorVoiceController(doc, win, shadow);
    const first = narrator.jumpByShortcutKey('h');
    expect(first.found).toBe(true);
    expect(first.index).toBe(0);
    expect(first.total).toBe(2);
    const second = narrator.jumpByShortcutKey('h');
    expect(second.index).toBe(1);
    const prev = narrator.jumpByShortcutKey('h', true);
    expect(prev.index).toBe(0);
    narrator.dispose();
  });

  it('renders 3-tier target area heatmap and spacing warning line for adjacent <24px targets', () => {
    const dom = new JSDOM('<!doctype html><html lang="pt-BR"><body></body></html>');
    const doc = dom.window.document;
    const win = dom.window as unknown as Window;
    const host = doc.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    doc.body.appendChild(host);

    const renderer = new VisualOverlayRenderer(doc, win, shadow);
    const report = createBaseReport();
    report.keyboardStops = [
      {
        order: 1,
        selector: '#s1',
        tagName: 'button',
        role: 'button',
        accessibleName: '1',
        tabIndex: 0,
        snippet: '<button id="s1">1</button>',
        hasFocusIndicatorWarning: false,
        hasOrderAnomaly: false,
        box: { left: 10, top: 10, right: 26, bottom: 26, width: 16, height: 16 },
      },
      {
        order: 2,
        selector: '#s2',
        tagName: 'button',
        role: 'button',
        accessibleName: '2',
        tabIndex: 0,
        snippet: '<button id="s2">2</button>',
        hasFocusIndicatorWarning: false,
        hasOrderAnomaly: false,
        box: { left: 22, top: 10, right: 38, bottom: 26, width: 16, height: 16 },
      },
      {
        order: 3,
        selector: '#aa',
        tagName: 'button',
        role: 'button',
        accessibleName: 'AA',
        tabIndex: 0,
        snippet: '<button id="aa">AA</button>',
        hasFocusIndicatorWarning: false,
        hasOrderAnomaly: false,
        box: { left: 100, top: 10, right: 132, bottom: 42, width: 32, height: 32 },
      },
      {
        order: 4,
        selector: '#aaa',
        tagName: 'button',
        role: 'button',
        accessibleName: 'AAA',
        tabIndex: 0,
        snippet: '<button id="aaa">AAA</button>',
        hasFocusIndicatorWarning: false,
        hasOrderAnomaly: false,
        box: { left: 200, top: 10, right: 248, bottom: 58, width: 48, height: 48 },
      },
    ];
    renderer.render(report, {
      showKeyboardOrder: false,
      showIssueHighlights: false,
      showScreenReaderBadges: false,
      showLandmarksAndHeadings: false,
      showTargetAreas: true,
    });
    expect(shadow.querySelectorAll('.target-area-small').length).toBe(2);
    expect(shadow.querySelectorAll('.target-area-aa').length).toBe(1);
    expect(shadow.querySelectorAll('.target-area-ok').length).toBe(1);
    expect(shadow.querySelectorAll('.target-spacing-label').length).toBe(1);
  });

  it('detects SPA focus loss by DOM removal and sudden scroll jumps in FocusLiveTrackerController', async () => {
    const dom = new JSDOM(
      '<!doctype html><html lang="pt-BR"><body><button id="tmp">Fechar</button><button id="next">Outro</button></body></html>',
    );
    const doc = dom.window.document;
    const win = dom.window as unknown as Window;
    let currentScrollY = 0;
    Object.defineProperty(win, 'scrollY', { get: () => currentScrollY, configurable: true });
    const host = doc.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    doc.body.appendChild(host);

    const tracker = new FocusLiveTrackerController(doc, win, shadow, () => {});
    tracker.setEnabled(true);

    const tmpBtn = doc.getElementById('tmp')!;
    tmpBtn.focus();

    // Simulate sudden scroll jump on next focus
    currentScrollY = 650;
    const nextBtn = doc.getElementById('next')!;
    nextBtn.focus();
    expect(tracker.getLatestSnapshot()?.isScrollJump).toBe(true);
    expect(tracker.getLatestSnapshot()?.scrollJumpPx).toBe(650);

    // Simulate DOM removal of focused node in SPA
    nextBtn.remove();
    await new Promise((resolveFn) => setTimeout(resolveFn, 0));
    expect(tracker.getLatestSnapshot()?.focusLostByDomRemoval).toBe(true);
    tracker.dispose();
  });

  it('builds consolidated Element X-Ray and Executive Checkup 1-Click reports & banner', () => {
    const dom = new JSDOM(
      '<!doctype html><html lang="pt-BR"><body><a id="lnk" href="https://ext.org" target="_blank" style="color:#000;background:#fff;">Abrir</a></body></html>',
    );
    const doc = dom.window.document;
    const win = dom.window as unknown as Window;
    const lnk = doc.getElementById('lnk')!;
    lnk.getBoundingClientRect = () =>
      ({
        top: 0,
        left: 0,
        right: 20,
        bottom: 20,
        width: 20,
        height: 20,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect;
    const report = createBaseReport([
      {
        id: 'sec-1',
        ruleId: 'security-unsafe-referrer-or-opener-link',
        wcagCriterion: '2.4.4 Finalidade do Link',
        wcagLevel: 'A',
        category: 'security',
        severity: 'error',
        title: 'Link sem rel=noopener',
        description: 'Exposição window.opener',
        recommendation: 'Adicione rel="noopener"',
        selector: '#lnk',
        snippet: '<a href="https://ext.org" target="_blank">',
        elementRef: lnk,
      },
    ]);

    const xray = buildElementXrayReport(lnk, doc, win, report);
    expect(xray.touchStatus).toBe('fail-aa');
    expect(xray.matchedIssues.length).toBe(1);
    expect(xray.securityNotes.length).toBeGreaterThan(0);

    const checkup = runExecutiveCheckup(doc, win, report);
    expect(checkup.topBlockers.length).toBe(1);
    const banner = buildExecutiveCheckupBanner(
      doc,
      checkup,
      () => {},
      () => {},
    );
    expect(banner.textContent).toContain('Checkup Executivo');
    expect(banner.textContent).toContain('WCAG 88 (B)');
    expect(banner.textContent).toContain('SEG 84 (B)');
  });

  it('publishes v12.0, 349 regras, tabs, JSON comparator and sandbox share link in Portal and parity in DevTools', () => {
    const portal = buildPortalHtml('console.log(1)', 'javascript:void(0)');
    expect(portal).toContain('v16.0');
    expect(portal).toContain('429 regras');
    expect(portal).toContain('role="tablist"');
    expect(portal).toContain('portal-compare-section');
    expect(portal).toContain('sandbox-share-btn');

    const manifest = readFileSync(resolve('extensions/chrome-devtools/manifest.json'), 'utf8');
    const panelHtml = readFileSync(resolve('extensions/chrome-devtools/panel.html'), 'utf8');
    const panelJs = readFileSync(resolve('extensions/chrome-devtools/panel.js'), 'utf8');
    expect(manifest).toContain('"version": "16.0.0"');
    expect(panelHtml).toContain('v16.0');
    expect(panelHtml).toContain('429 regras');
    expect(panelHtml).toContain('btn-executive-checkup');
    expect(panelHtml).toContain('btn-table-xray');
    expect(panelHtml).toContain('btn-focus-contrast');
    expect(panelHtml).toContain('btn-group-component');
    expect(panelHtml).toContain('btn-hide-reviewed');
    expect(panelJs).toContain('Revisado');
  });
});
