import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { buildPortalHtml } from '../scripts/portal-template';
import { auditActiveModalOrMenu } from '../src/analyzers/active-modal-auditor';
import { parseAuditConfigJson } from '../src/analyzers/audit-config';
import { calculateAccessibilityScore, calculateSecurityScore } from '../src/analyzers/audit-score';
import { evaluateAuditGate } from '../src/analyzers/ci-gate';
import { scanFocusAndStateContrast } from '../src/analyzers/focus-state-contrast-scanner';
import { buildFormAccessibilityGallery } from '../src/analyzers/form-gallery-analyzer';
import { analyzeV11ImplementationQualityRules } from '../src/analyzers/implementation-quality-v11-rules';
import { analyzeSecurityFrontendRules } from '../src/analyzers/security-frontend-rules';
import { analyzeSecurityHeaders } from '../src/analyzers/security-headers-analyzer';
import { lintMarkupSource } from '../src/analyzers/source-a11y-linter-rules';
import { analyzeTableHeadersMap } from '../src/analyzers/table-xray-analyzer';
import type { AuditReport } from '../src/types/audit';
import { buildSuggestedLiveDraft } from '../src/ui/live-fix-draft-builder';
import { LiveRegionInspectorController } from '../src/ui/live-region-inspector';
import { detectDominantPageType } from '../src/ui/page-type-presets';
import { filterAuditIssues, groupIssuesByComponent } from '../src/ui/panel-filter-engine';
import { PanelSessionStore } from '../src/ui/panel-session-store';
import { auditReducedMotionCompliance } from '../src/ui/reduced-motion-verifier';
import { RuntimeHealthMonitor } from '../src/ui/runtime-health-monitor';
import { ViewportSimulatorController } from '../src/ui/viewport-simulator';
import { maskSensitiveValue } from '../src/utils/secret-masking';

function createDom(
  html: string,
  url = 'https://portal.gov.br/servicos?token=superSecretToken123',
): JSDOM {
  return new JSDOM(`<!doctype html><html lang="pt-BR"><head></head><body>${html}</body></html>`, {
    url,
    pretendToBeVisual: true,
  });
}

function mockVisibleRect(el: Element, width = 120, height = 40): void {
  el.getBoundingClientRect = () => ({
    x: 0,
    y: 0,
    left: 0,
    top: 0,
    width,
    height,
    right: width,
    bottom: height,
    toJSON: () => ({}),
  });
}

describe('v11.0 — Segurança frontend, cabeçalhos HTTP e mascaramento', () => {
  it('masks secrets and detects all 11 DOM/runtime security rules without penalizing WCAG score', () => {
    expect(maskSensitiveValue('sk_live_1234567890abcdef')).toBe('sk_l****');
    expect(maskSensitiveValue('abc')).toBe('****');

    const fakeStripeKey = ['sk', 'live', 'abcdef1234567890xyz'].join('_');
    const dom = createDom(`
      <meta http-equiv="Content-Security-Policy" content="script-src 'unsafe-inline' *">
      <meta name="referrer" content="unsafe-url">
      <form action="http://inseguro.example.org/login">
        <input type="password" name="senha">
      </form>
      <form action="/enviar" method="post" target="_blank">
        <input type="text" name="nome">
      </form>
      <script src="http://cdn.example.org/mixed.js"></script>
      <script src="https://cdn.example.org/lib.js"></script>
      <iframe src="https://externo.example.org/widget" sandbox="allow-scripts allow-same-origin"></iframe>
      <button onclick="alert(1)">Inline</button>
      <a href="https://externo.org" referrerpolicy="unsafe-url">Ext</a>
      <input type="hidden" name="k" value="${fakeStripeKey}">
    `);
    dom.window.localStorage.setItem('auth_token', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.abc.def');

    const issues = analyzeSecurityFrontendRules(
      dom.window.document,
      dom.window as unknown as Window,
      Array.from(dom.window.document.querySelectorAll('*')),
      { value: 0 },
    );

    const ruleIds = new Set(issues.map((i) => i.ruleId));
    expect(ruleIds.has('security-insecure-form-action')).toBe(true);
    expect(ruleIds.has('security-password-in-get-form')).toBe(true);
    expect(ruleIds.has('security-third-party-script-missing-sri')).toBe(true);
    expect(ruleIds.has('security-iframe-missing-sandbox')).toBe(true);
    expect(ruleIds.has('security-inline-event-handler-csp')).toBe(true);
    expect(ruleIds.has('security-sensitive-data-in-dom-or-url')).toBe(true);
    expect(ruleIds.has('security-sensitive-data-in-web-storage')).toBe(true);
    expect(ruleIds.has('security-weak-meta-csp-or-referrer')).toBe(true);
    expect(ruleIds.has('security-form-missing-csrf-hint')).toBe(true);
    expect(ruleIds.has('security-mixed-active-content')).toBe(true);
    expect(ruleIds.has('security-unsafe-referrer-or-opener-link')).toBe(true);

    const serialized = JSON.stringify(issues.map(({ elementRef: _r, ...rest }) => rest));
    expect(serialized).not.toContain(fakeStripeKey);
    expect(serialized).not.toContain('superSecretToken123');
    expect(serialized).toContain('****');

    // Achados de segurança não penalizam a nota WCAG
    expect(calculateAccessibilityScore(issues).score).toBe(100);
    expect(calculateSecurityScore(issues).score).toBeLessThan(100);
  });

  it('audits all 7 HTTP security header rules and masks Set-Cookie values', () => {
    const issues = analyzeSecurityHeaders(
      {
        'set-cookie': 'session_id=topSecretCookieValue999; Path=/',
        'x-powered-by': 'Express',
        server: 'nginx/1.18.0',
      },
      'https://portal.gov.br/',
    );
    const ids = new Set(issues.map((i) => i.ruleId));
    expect(ids.has('security-header-csp-missing-or-weak')).toBe(true);
    expect(ids.has('security-header-hsts-missing-or-weak')).toBe(true);
    expect(ids.has('security-header-clickjacking-missing')).toBe(true);
    expect(ids.has('security-header-nosniff-missing')).toBe(true);
    expect(ids.has('security-header-referrer-or-permissions-missing')).toBe(true);
    expect(ids.has('security-header-cookie-flags-missing')).toBe(true);
    expect(ids.has('security-header-server-tech-disclosure')).toBe(true);

    const serialized = JSON.stringify(issues);
    expect(serialized).not.toContain('topSecretCookieValue999');
    expect(serialized).toContain('session_id=****');
  });

  it('parses security config options and enforces security gate independently from WCAG', () => {
    const cfg = parseAuditConfigJson(
      JSON.stringify({
        includeSecurity: true,
        minSecurityScore: 85,
        maxSecurityIssues: 0,
      }),
    );
    expect(cfg.includeSecurity).toBe(true);
    expect(cfg.minSecurityScore).toBe(85);
    expect(cfg.maxSecurityIssues).toBe(0);

    const report: AuditReport = {
      url: 'https://portal.gov.br/',
      pageTitle: 'Teste Gate',
      documentLang: 'pt-BR',
      auditedAtIso: '2026-12-29T12:00:00.000Z',
      summary: {
        totalIssues: 1,
        errorCount: 0,
        warningCount: 0,
        keyboardIssuesCount: 0,
        contrastIssuesCount: 0,
        screenReaderIssuesCount: 0,
        securityIssuesCount: 1,
        totalFocusableElements: 1,
        totalContrastChecks: 0,
        passedContrastChecks: 0,
        totalScreenReaderItems: 1,
        meetsMinimumWcagAPlusContrast: true,
        accessibilityScore: { score: 100, grade: 'A', errorPenalty: 0, warningPenalty: 0 },
      },
      issues: [
        {
          id: 'sec-1',
          ruleId: 'security-password-in-get-form',
          wcagCriterion: '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
          wcagLevel: 'AA',
          category: 'security',
          severity: 'error',
          title: 'Senha em GET',
          description: 'Exposição na URL',
          recommendation: 'Use POST',
          selector: 'form',
          snippet: '<form></form>',
        },
      ],
      keyboardStops: [],
      contrastMeasurements: [],
      screenReaderItems: [],
    };

    const defaultGate = evaluateAuditGate(report);
    expect(defaultGate.passed).toBe(true);
    expect(defaultGate.effectiveErrorCount).toBe(0);

    const strictGate = evaluateAuditGate(report, { minSecurityScore: 90, maxSecurityIssues: 0 });
    expect(strictGate.passed).toBe(false);
    expect(strictGate.budgetViolations.length).toBeGreaterThanOrEqual(2);
  });
});

describe('v11.0 — 9 regras DOM/CSS, 2 runtime e 11 linter estático', () => {
  it('detects all 9 new DOM/CSS implementation-quality rules', () => {
    const dom = createDom(
      `
      <style>.hero { height: 100vh; overflow: hidden; }</style>
      <input type="email" onpaste="return false">
      <div style="overflow: hidden;"><div id="stk" style="position: sticky; top: 0;">Header</div></div>
      <div><input id="chk" type="checkbox"><span>Aceito</span></div>
      <a href="#a" accesskey="1">A</a><a href="#b" accesskey="1">B</a>
      <img id="no-dim" src="/foto.jpg" alt="Foto">
      <input type="file" name="doc">
      <img src="http://localhost:3000/logo.png" alt="Logo">
      <div id="spa-card" data-href="/servicos">Serviços</div>
    `,
      'https://portal.gov.br/',
    );
    for (const el of Array.from(
      dom.window.document.querySelectorAll('#stk, #no-dim, a, #spa-card'),
    )) {
      mockVisibleRect(el);
    }
    const issues = analyzeV11ImplementationQualityRules(
      dom.window.document,
      dom.window as unknown as Window,
      Array.from(dom.window.document.querySelectorAll('*')),
      { value: 0 },
    );
    const ids = new Set(issues.map((i) => i.ruleId));
    expect(ids.has('usability-paste-blocked-on-input')).toBe(true);
    expect(ids.has('usability-broken-sticky-by-ancestor-overflow')).toBe(true);
    expect(ids.has('usability-checkbox-radio-label-not-clickable')).toBe(true);
    expect(ids.has('usability-duplicate-accesskey')).toBe(true);
    expect(ids.has('usability-image-missing-dimensions-cls')).toBe(true);
    expect(ids.has('usability-100vh-mobile-clipping')).toBe(true);
    expect(ids.has('usability-file-input-missing-constraints')).toBe(true);
    expect(ids.has('usability-dev-url-leaked-in-assets')).toBe(true);
    expect(ids.has('usability-spa-nav-blocks-new-tab')).toBe(true);

    const pasteInput = dom.window.document.querySelector('input[type="email"]')!;
    const draft = buildSuggestedLiveDraft(pasteInput, {
      ruleId: 'usability-paste-blocked-on-input',
      selector: 'input',
      snippet: pasteInput.outerHTML,
    });
    expect(draft.confidence).toBe('auto');
    expect(draft.draft).not.toContain('onpaste');
  });

  it('detects stuck loading indicators and ephemeral alerts disappearing too fast', () => {
    const dom = createDom(
      '<div id="spin" aria-busy="true">Carregando...</div><div id="toast" role="alert">Salvo!</div>',
    );
    const rt = new RuntimeHealthMonitor(dom.window.document, dom.window as unknown as Window);
    expect(rt.scanStuckLoadingIndicators(1000, 15000)).toHaveLength(0);
    const stuck = rt.scanStuckLoadingIndicators(17000, 15000);
    expect(stuck).toHaveLength(1);
    expect(stuck[0].ruleId).toBe('usability-stuck-loading-indicator');
    rt.dispose();

    const host = dom.window.document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    const live = new LiveRegionInspectorController(dom.window.document, shadow);
    const toast = dom.window.document.getElementById('toast')!;
    live.trackAlertAppeared(toast, 'Salvo!', 1000);
    const fastIssue = live.trackAlertRemoved(toast, 3000);
    expect(fastIssue?.ruleId).toBe('usability-ephemeral-alert-too-fast');
    live.dispose();
  });

  it('detects all 11 new static linter rules (7 security + 4 usability)', () => {
    const fakeKey = ['AKIA', 'IOSFODNN7EXAMPLE'].join('');
    const tsx = `
      const key = "${fakeKey}";
      eval("1+1");
      window.postMessage(x, "*");
      export const A = () => (
        <div>
          <div dangerouslySetInnerHTML={{ __html: html }} />
          <iframe src="https://ext.org/a" />
          <script src="https://cdn.org/a.js"></script>
          <form action="/login"><input type="password" /></form>
          <input onPaste={(e) => e.preventDefault()} />
          <a href="#a" accessKey="1">A</a><a href="#b" accessKey="1">B</a>
        </div>
      );
    `;
    const css = `.card:hover .menu { display: block; } .no-sel { user-select: none; }`;
    const tsxIds = new Set(lintMarkupSource(tsx, 'App.tsx').map((i) => i.ruleId));
    const cssIds = new Set(lintMarkupSource(css, 'app.css').map((i) => i.ruleId));
    expect(tsxIds.has('src-dangerous-html-injection')).toBe(true);
    expect(tsxIds.has('src-eval-or-dynamic-code')).toBe(true);
    expect(tsxIds.has('src-postmessage-wildcard-origin')).toBe(true);
    expect(tsxIds.has('src-hardcoded-secret-or-token')).toBe(true);
    expect(tsxIds.has('src-iframe-unsafe-sandbox')).toBe(true);
    expect(tsxIds.has('src-third-party-script-no-sri')).toBe(true);
    expect(tsxIds.has('src-password-get-form')).toBe(true);
    expect(tsxIds.has('src-paste-blocked')).toBe(true);
    expect(tsxIds.has('src-duplicate-accesskey')).toBe(true);
    expect(cssIds.has('src-hover-only-css')).toBe(true);
    expect(cssIds.has('src-user-select-none')).toBe(true);
  });
});

describe('v11.0 — Validadores práticos, simplificação de UI, portal e DevTools', () => {
  it('supports active modal auditor, form gallery, table X-ray, focus contrast, reduced motion, and mobile-keyboard viewport', () => {
    const modalDom = createDom(`
      <div id="bg" inert>Fundo</div>
      <div role="dialog" aria-label="Confirmar" aria-modal="true">
        <button id="close-btn" type="button">Fechar</button>
      </div>
    `);
    modalDom.window.document.querySelectorAll('div, button').forEach((el) => mockVisibleRect(el));
    (modalDom.window.document.getElementById('close-btn') as HTMLButtonElement).focus();

    const modalReport = auditActiveModalOrMenu(
      modalDom.window.document,
      modalDom.window as unknown as Window,
    );
    expect(modalReport.found).toBe(true);
    expect(modalReport.passedAll).toBe(true);

    const dom = createDom(`
      <style>
        .bad-focus:focus { outline-color: #eeeeee; }
      </style>
      <form>
        <label for="cpf">CPF</label>
        <input id="cpf" type="number" name="cpf">
      </form>
      <table>
        <tr><th colspan="2">Dados</th></tr>
        <tr><td>Ana</td><td>123</td></tr>
      </table>
      <table><tr><td>Órfã</td></tr></table>
      <a class="bad-focus" href="#x" aria-current="page" style="color:#cccccc;background:#ffffff;outline:2px solid #eeeeee;">Link</a>
      <div id="anim" style="animation-duration: 2s; animation-iteration-count: infinite;">Girando</div>
    `);
    dom.window.document
      .querySelectorAll('div, button, input, a')
      .forEach((el) => mockVisibleRect(el));

    const formGallery = buildFormAccessibilityGallery(
      dom.window.document,
      dom.window as unknown as Window,
    );
    expect(formGallery).toHaveLength(1);
    expect(formGallery[0].status).toBe('warning');

    const tables = analyzeTableHeadersMap(dom.window.document);
    expect(tables).toHaveLength(2);
    expect(tables[0].orphanCellCount).toBe(0);
    expect(tables[0].cells[0].headers[0].text).toBe('Dados');
    expect(tables[1].orphanCellCount).toBe(1);

    const focusScan = scanFocusAndStateContrast(
      dom.window.document,
      dom.window as unknown as Window,
    );
    expect(focusScan.failedCount).toBeGreaterThanOrEqual(1);

    const motion = auditReducedMotionCompliance(
      dom.window.document,
      dom.window as unknown as Window,
    );
    expect(motion.passed).toBe(false);

    const vp = new ViewportSimulatorController(
      dom.window.document,
      dom.window as unknown as Window,
    );
    const outcome = vp.apply('mobile-keyboard');
    expect(outcome.clientWidth).toBe(360);
    vp.dispose();
  });

  it('supports page-type auto-detection, lay search synonyms, component grouping, reviewed status, Portal explorer, and DevTools parity', () => {
    const loginDom = createDom('<form><input type="password"></form>');
    expect(detectDominantPageType(loginDom.window.document)).toBe('form-login');

    const sampleIssues: AuditReport['issues'] = [
      {
        id: '1',
        ruleId: 'security-password-in-get-form',
        wcagCriterion: '3.3.4 Prevenção de Erros',
        wcagLevel: 'AA',
        category: 'security',
        severity: 'error',
        title: 'Senha em GET',
        description: '',
        recommendation: '',
        selector: 'ul > li:nth-of-type(1) > button',
        snippet: '<button></button>',
      },
      {
        id: '2',
        ruleId: 'security-password-in-get-form',
        wcagCriterion: '3.3.4 Prevenção de Erros',
        wcagLevel: 'AA',
        category: 'security',
        severity: 'error',
        title: 'Senha em GET',
        description: '',
        recommendation: '',
        selector: 'ul > li:nth-of-type(2) > button',
        snippet: '<button></button>',
      },
    ];
    expect(
      filterAuditIssues(sampleIssues, {
        category: 'all',
        severity: 'all',
        wcagLevel: 'all',
        query: 'categoria:seguranca',
        groupByRule: false,
        mutedRuleIds: new Set(),
      }),
    ).toHaveLength(2);
    expect(
      filterAuditIssues(sampleIssues, {
        category: 'all',
        severity: 'all',
        wcagLevel: 'all',
        query: 'senha',
        groupByRule: false,
        mutedRuleIds: new Set(),
      }),
    ).toHaveLength(2);
    const compBuckets = groupIssuesByComponent(sampleIssues);
    expect(compBuckets).toHaveLength(1);
    expect(compBuckets[0].count).toBe(2);

    const store = new PanelSessionStore('https://portal.gov.br/');
    expect(store.toggleReviewedIssue('fp-1')).toBe(true);
    expect(store.isIssueReviewed('fp-1')).toBe(true);
    store.recordToolUsage('toolbar-active-modal');
    expect(store.getMostUsedTools(1)).toEqual(['toolbar-active-modal']);

    const portal = buildPortalHtml('/*b*/', 'javascript:void(0)', 'javascript:void(0)', 10, [
      {
        ruleId: 'security-password-in-get-form',
        wcagCriterion: '3.3.4',
        wcagLevel: 'AA',
        category: 'security',
        severity: 'error',
        title: 'Senha em GET',
      },
    ]);
    expect(portal).toContain('v16.0');
    expect(portal).toContain('429 regras');
    expect(portal).toContain('Explorador Pesquisável de Regras');
    expect(portal).toContain('data-sandbox-preset="security"');
    expect(portal).toContain('security-password-in-get-form');

    const devToolsHtml = readFileSync(
      resolve(process.cwd(), 'extensions/chrome-devtools/panel.html'),
      'utf8',
    );
    expect(devToolsHtml).toContain('v16.0');
    expect(devToolsHtml).toContain('429 regras');
    expect(devToolsHtml).toContain('value="security"');
    expect(devToolsHtml).toContain('btn-active-modal');
    expect(devToolsHtml).toContain('btn-form-gallery');
  });
});
