import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { JSDOM } from 'jsdom';
import { describe, expect, it, vi } from 'vitest';
import { getExplicitRuleImpact } from '../src/analyzers/disability-impact-registry';
import { analyzeV15ImplementationQualityRules } from '../src/analyzers/implementation-quality-v15-rules';
import { buildIssueFixExample } from '../src/analyzers/remediation-guide';
import { auditReturnFocusOnClose } from '../src/analyzers/return-focus-auditor';
import { RULE_CATALOG } from '../src/analyzers/rule-catalog';
import { analyzeSecurityFrontendRules } from '../src/analyzers/security-frontend-rules';
import { analyzeSecurityHeaders } from '../src/analyzers/security-headers-analyzer';
import { lintMarkupSource } from '../src/analyzers/source-a11y-linter-rules';
import {
  analyzeThirdPartyPrivacy,
  formatThirdPartyPrivacyMarkdown,
} from '../src/analyzers/third-party-privacy-analyzer';
import { formatComponentGroupAsAiFixPrompt } from '../src/exporters/quick-share-exporter';
import { buildPortalHtml } from '../scripts/portal-template';
import { buildPanelStatusStrip } from '../src/ui/panel-chrome';
import { renderDetailedIssuesList } from '../src/ui/panel-issue-card';
import { buildQuickActionBar } from '../src/ui/panel-quick-bar';
import type { AuditIssue, AuditReport } from '../src/types/audit';

describe('v15.0 — 20 novas regras (408 total), Badges/J-K no Accordion, Semáforos Clicáveis, Baseline 1-Clique, Retorno de Foco, LGPD e Supply Chain', () => {
  it('catalogs exactly 408 rules with unique IDs, explicit EN 301 549 4.2 impact and Before/After examples', () => {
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

  it('detects all 7 v15 DOM/CSS usability, Top Layer and ARIA rules without false positives on clean markup', () => {
    const dom = new JSDOM(
      `<!doctype html><html lang="pt-BR"><head>
        <style>
          .hero { font-size: 4vw; }
          input { color: #222222; }
          input::placeholder { opacity: 1; color: #222222; }
        </style>
      </head><body>
        <main><p>Fundo</p></main>
        <button popovertarget="pop-inexistente">Abrir menu</button>
        <dialog open aria-modal="true"><p>Modal estático</p></dialog>
        <table style="display: block;"><tr><td>Valor</td></tr></table>
        <form><button>Cancelar</button></form>
        <a href="#secao-que-nao-existe">Ir para seção</a>
        <div id="a" aria-owns="b"></div>
        <div id="b" aria-owns="a"></div>
      </body></html>`,
      { url: 'https://portal.exemplo.gov.br/' },
    );
    const doc = dom.window.document;
    const win = dom.window as unknown as Window;
    const issues = analyzeV15ImplementationQualityRules(
      doc,
      win,
      Array.from(doc.querySelectorAll('*')),
      { value: 0 },
    );
    const ruleIds = new Set(issues.map((i) => i.ruleId));
    expect(ruleIds.has('a11y-popover-or-dialog-top-layer-misuse')).toBe(true);
    expect(ruleIds.has('a11y-responsive-table-role-lost')).toBe(true);
    expect(ruleIds.has('usability-nested-form-or-button-missing-type')).toBe(true);
    expect(ruleIds.has('usability-viewport-unit-font-lock')).toBe(true);
    expect(ruleIds.has('usability-placeholder-indistinguishable-from-value')).toBe(true);
    expect(ruleIds.has('usability-broken-internal-anchor-link')).toBe(true);
    expect(ruleIds.has('a11y-aria-owns-invalid-or-circular')).toBe(true);

    const cleanDom = new JSDOM(
      `<!doctype html><html lang="pt-BR"><head>
        <style>.hero { font-size: clamp(1rem, 3vw, 2.5rem); } input::placeholder { color: #595959; }</style>
      </head><body>
        <main id="conteudo">
          <button popovertarget="pop-ok">Abrir</button>
          <div id="pop-ok" popover>OK</div>
          <table role="table" style="display: block;"><tr role="row"><td role="cell">OK</td></tr></table>
          <form><button type="button">Cancelar</button></form>
          <a href="#conteudo">Conteúdo</a>
          <div id="x" aria-owns="y"></div><div id="y"></div>
        </main>
      </body></html>`,
      { url: 'https://portal.exemplo.gov.br/' },
    );
    const cleanIssues = analyzeV15ImplementationQualityRules(
      cleanDom.window.document,
      cleanDom.window as unknown as Window,
      Array.from(cleanDom.window.document.querySelectorAll('*')),
      { value: 0 },
    );
    expect(cleanIssues.length).toBe(0);
  });

  it('detects all 3 v15 HTTP security header rules', () => {
    const issues = analyzeSecurityHeaders(
      {
        'content-security-policy':
          "default-src 'self'; script-src 'self' https://cdnjs.cloudflare.com data:",
        'x-debug-token': 'dbg-1234',
        'x-runtime': '0.032',
        'access-control-allow-origin': 'https://app.exemplo.gov.br',
      },
      'https://portal.exemplo.gov.br/logout',
    );
    const ruleIds = new Set(issues.map((i) => i.ruleId));
    expect(ruleIds.has('security-header-csp-script-bypass-allowlist')).toBe(true);
    expect(ruleIds.has('security-header-debug-or-internal-disclosure')).toBe(true);
    expect(ruleIds.has('security-header-clear-site-data-or-vary-origin')).toBe(true);
  });

  it('detects all 5 v15 DOM/runtime security rules and masks OAuth tokens in URL hash', () => {
    const rawSecret = 'eyJhbGciOiJIUzI1NiJ9.supersecretvalue123';
    const dom = new JSDOM(
      `<!doctype html><html lang="pt-BR"><head>
        <meta http-equiv="refresh" content="0;url=http://externo.exemplo.org/phish">
        <script src="/lib/jquery-1.12.4.min.js"></script>
        <script>if (top !== self) { top.location = self.location; }</script>
      </head><body>
        <form>
          <input type="password" name="nova_senha">
          <input type="text" name="cvv">
        </form>
      </body></html>`,
      { url: `https://portal.exemplo.gov.br/callback#access_token=${rawSecret}` },
    );
    const issues = analyzeSecurityFrontendRules(
      dom.window.document,
      dom.window as unknown as Window,
      Array.from(dom.window.document.querySelectorAll('*')),
      { value: 0 },
    );
    const ruleIds = new Set(issues.map((i) => i.ruleId));
    expect(ruleIds.has('security-vulnerable-js-library-version')).toBe(true);
    expect(ruleIds.has('security-oauth-token-in-url-hash')).toBe(true);
    expect(ruleIds.has('security-insecure-meta-refresh-redirect')).toBe(true);
    expect(ruleIds.has('security-weak-js-frame-busting')).toBe(true);
    expect(ruleIds.has('security-sensitive-field-autocomplete-misconfig')).toBe(true);

    const oauthIssue = issues.find((i) => i.ruleId === 'security-oauth-token-in-url-hash')!;
    expect(oauthIssue.snippet).not.toContain(rawSecret);
    expect(oauthIssue.description).not.toContain(rawSecret);
  });

  it('detects all 5 v15 critical static security linter rules', () => {
    const sample = `
      fetch(\`https://proxy/\${req.query.url}\`);
      fs.readFile(path.join('/data', req.params.file));
      exec(\`ls \${userDir}\`);
      const payload = jwt.decode(token); if (payload.role === 'admin') { allow(); }
      process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
    `;
    const issues = lintMarkupSource(sample, 'server.ts');
    const ruleIds = new Set(issues.map((i) => i.ruleId));
    expect(ruleIds.has('src-ssrf-dynamic-fetch-url')).toBe(true);
    expect(ruleIds.has('src-path-traversal-fs-join')).toBe(true);
    expect(ruleIds.has('src-command-injection-exec')).toBe(true);
    expect(ruleIds.has('src-jwt-decode-without-verify')).toBe(true);
    expect(ruleIds.has('src-insecure-tls-reject-unauthorized')).toBe(true);
  });

  it('audits return-focus on Escape and collects third-party privacy map without exposing cookie values', () => {
    const dom = new JSDOM(
      `<!doctype html><html lang="pt-BR"><head>
        <script src="https://cdn.terceiro.org/widget.js"></script>
        <link rel="stylesheet" href="https://fonts.terceiro.org/a.css">
      </head><body>
        <button id="good-btn" aria-haspopup="dialog" aria-expanded="false" aria-controls="m1">Abrir OK</button>
        <button id="bad-btn" aria-haspopup="dialog" aria-expanded="false" aria-controls="m2">Abrir Ruim</button>
        <img src="https://track.terceiro.org/pixel.gif" width="1" height="1" alt="">
      </body></html>`,
      { url: 'https://portal.exemplo.gov.br/' },
    );
    const doc = dom.window.document;
    const win = dom.window as unknown as Window;
    const goodBtn = doc.getElementById('good-btn')!;
    const badBtn = doc.getElementById('bad-btn')!;

    goodBtn.addEventListener('click', () => goodBtn.setAttribute('aria-expanded', 'true'));
    goodBtn.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') goodBtn.focus();
    });
    badBtn.addEventListener('click', () => {
      badBtn.setAttribute('aria-expanded', 'true');
      badBtn.blur();
    });

    const focusReport = auditReturnFocusOnClose(doc, win);
    expect(focusReport.testedCount).toBe(2);
    expect(focusReport.passedCount).toBe(1);
    expect(focusReport.failedCount).toBe(1);

    doc.cookie = 'pref_tema=segredo123valor';
    const privacy = analyzeThirdPartyPrivacy(doc, win);
    expect(privacy.totalExternalDomains).toBe(3);
    expect(privacy.totalMissingSri).toBe(2);
    expect(privacy.totalTrackingPixels).toBe(1);
    expect(privacy.accessibleCookieNames).toContain('pref_tema');
    const md = formatThirdPartyPrivacyMarkdown(privacy);
    expect(md).toContain('cdn.terceiro.org');
    expect(md).toContain('pref_tema');
    expect(md).not.toContain('segredo123valor');
  });

  it('renders mini-badges in collapsed accordion cards, clickable score chips, baseline/viewport quick pills and component AI prompt', () => {
    const dom = new JSDOM(
      '<!doctype html><html lang="pt-BR"><body><img id="img1" src="x.png"></body></html>',
      { url: 'https://portal.exemplo.gov.br/' },
    );
    const doc = dom.window.document;
    const issue: AuditIssue = {
      id: 'i1',
      ruleId: 'img-alt-missing',
      wcagCriterion: '1.1.1 Conteúdo Não Textual',
      wcagLevel: 'A',
      category: 'screen-reader',
      severity: 'error',
      title: 'Imagem sem alt',
      description: 'Desc',
      recommendation: 'Adicionar alt',
      selector: '#img1',
      snippet: '<img id="img1" src="x.png">',
      elementRef: doc.getElementById('img1')!,
    };

    const listEl = doc.createElement('div');
    renderDetailedIssuesList(doc, listEl, [issue], {
      onFocusTarget: () => {},
      onMuteRule: () => {},
      isIssueReviewed: () => true,
    });
    const badges = listEl.querySelector('.card-title-badges');
    expect(badges?.textContent).toContain('🔴');
    expect(badges?.textContent).toContain('✓');

    const prompt = formatComponentGroupAsAiFixPrompt('Header', [issue]);
    expect(prompt).toContain('Header');
    expect(prompt).toContain('img-alt-missing');

    const onFilterScoreDomain = vi.fn();
    const fakeReport: AuditReport = {
      url: 'https://portal.exemplo.gov.br/',
      pageTitle: 'Portal',
      documentLang: 'pt-BR',
      auditedAtIso: '2026-12-31T12:00:00.000Z',
      summary: {
        totalIssues: 1,
        errorCount: 1,
        warningCount: 0,
        keyboardIssuesCount: 0,
        contrastIssuesCount: 0,
        screenReaderIssuesCount: 1,
        plainLanguageIssuesCount: 0,
        totalFocusableElements: 0,
        totalContrastChecks: 0,
        passedContrastChecks: 0,
        totalScreenReaderItems: 1,
        meetsMinimumWcagAPlusContrast: false,
        accessibilityScore: { score: 80, grade: 'B', errorPenalty: 20, warningPenalty: 0 },
        usabilityScore: {
          score: 90,
          grade: 'A',
          penalty: 10,
          issueCount: 1,
          errorCount: 0,
          warningCount: 1,
        },
        securityScore: {
          score: 75,
          grade: 'C',
          penalty: 25,
          issueCount: 1,
          errorCount: 1,
          warningCount: 0,
        },
      },
      issues: [issue],
      keyboardStops: [],
      contrastMeasurements: [],
      screenReaderItems: [],
      manualChecklist: [],
    };
    const strip = buildPanelStatusStrip(doc, fakeReport, 0, undefined, undefined, {
      activeDomain: 'security',
      onFilterScoreDomain,
    });
    (strip.querySelector('[data-score-domain="security"]') as HTMLButtonElement).click();
    expect(onFilterScoreDomain).toHaveBeenCalledWith('security');

    const onToggleBaseline = vi.fn();
    const onToggleOnlyInViewport = vi.fn();
    const qbar = buildQuickActionBar(doc, {
      pickerActive: false,
      onRevalidate: () => {},
      onTogglePicker: () => {},
      onExport: () => {},
      onApplyPreset: () => {},
      onResetSimulators: () => {},
      onOpenCommandPalette: () => {},
      hasBaseline: false,
      onToggleBaseline,
      inViewportCount: 3,
      onlyInViewportActive: false,
      onToggleOnlyInViewport,
    });
    (qbar.querySelector('[data-focus-key="quick-baseline-toggle"]') as HTMLButtonElement).click();
    (qbar.querySelector('[data-focus-key="quick-viewport-filter"]') as HTMLButtonElement).click();
    expect(onToggleBaseline).toHaveBeenCalled();
    expect(onToggleOnlyInViewport).toHaveBeenCalled();
    expect(qbar.textContent).toContain('Na tela (3)');
  });

  it('publishes v15.0 and 408 regras across Portal and DevTools 15.0.0', () => {
    const portal = buildPortalHtml('console.log(1)', 'javascript:void(0)');
    expect(portal).toContain('v16.0');
    expect(portal).toContain('429 regras');

    const manifest = readFileSync(resolve('extensions/chrome-devtools/manifest.json'), 'utf8');
    const panelHtml = readFileSync(resolve('extensions/chrome-devtools/panel.html'), 'utf8');
    const panelJs = readFileSync(resolve('extensions/chrome-devtools/panel.js'), 'utf8');
    expect(manifest).toContain('"version": "16.0.0"');
    expect(panelHtml).toContain('v16.0');
    expect(panelHtml).toContain('429 regras');
    expect(panelHtml).toContain('btn-quick-baseline');
    expect(panelHtml).toContain('btn-third-party-privacy');
    expect(panelJs).toContain('card-title-badges');
  });
});
