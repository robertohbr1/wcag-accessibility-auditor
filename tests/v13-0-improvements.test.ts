import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { buildApgStepChecklist } from '../src/analyzers/aria-apg-keyboard-auditor';
import { getExplicitRuleImpact } from '../src/analyzers/disability-impact-registry';
import { scanFocusAndStateContrast } from '../src/analyzers/focus-state-contrast-scanner';
import { analyzeV13ImplementationQualityRules } from '../src/analyzers/implementation-quality-v13-rules';
import { buildIssueFixExample } from '../src/analyzers/remediation-guide';
import { RULE_CATALOG } from '../src/analyzers/rule-catalog';
import { analyzeSecurityFrontendRules } from '../src/analyzers/security-frontend-rules';
import { analyzeSecurityHeaders } from '../src/analyzers/security-headers-analyzer';
import { lintMarkupSource } from '../src/analyzers/source-a11y-linter-rules';
import { formatIssueEvidenceCardMarkdown } from '../src/exporters/quick-share-exporter';
import { buildPortalHtml } from '../scripts/portal-template';
import { filterAuditIssues } from '../src/ui/panel-filter-engine';
import { renderDetailedIssuesList } from '../src/ui/panel-issue-card';
import { evaluateSimulatedHeadingOutline } from '../src/ui/panel-structure-renderer';
import { ViewportSimulatorController } from '../src/ui/viewport-simulator';
import type { AuditIssue } from '../src/types/audit';

describe('v13.0 — 20 novas regras (369 total), Modo Negócio, Evidência, Reflow Diff, Hover Contrast, APG e DevTools 13.0', () => {
  it('catalogs exactly 369 rules with 100% explicit impact and Before/After examples', () => {
    expect(RULE_CATALOG.length).toBe(369);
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

  it('detects all 8 v13 DOM/CSS usability and ARIA rules without false positives on clean markup', () => {
    const bigSvgNodes = Array.from(
      { length: 310 },
      (_, i) => `<circle cx="${i}" cy="1" r="1"/>`,
    ).join('');
    const dom = new JSDOM(`<!doctype html><html lang="pt-BR"><head>
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <meta name="viewport" content="width=device-width, initial-scale=2">
      <style>
        html { scroll-behavior: smooth; }
        body { background-color: #0f172a; color: #f8fafc; }
        .no-touch { touch-action: none; }
      </style>
    </head><body>
      <details><p>Conteúdo sem summary</p></details>
      <div style="touch-action: none; width: 240px; height: 160px;">Área grande sem rolagem ou zoom</div>
      <div id="overlay" style="z-index: 999999;">Banner flutuante</div>
      <svg id="big-svg" viewBox="0 0 10 10">${bigSvgNodes}</svg>
      <div aria-roledescription="carrossel" aria-keyshortcuts="h">Slide</div>
    </body></html>`);
    const doc = dom.window.document;
    const win = dom.window as unknown as Window;
    const issues = analyzeV13ImplementationQualityRules(
      doc,
      win,
      Array.from(doc.querySelectorAll('*')),
      { value: 0 },
    );
    const ids = new Set(issues.map((i) => i.ruleId));

    expect(ids.has('usability-details-missing-summary')).toBe(true);
    expect(ids.has('usability-touch-action-blocks-scroll-or-zoom')).toBe(true);
    expect(ids.has('usability-missing-color-scheme-for-dark-theme')).toBe(true);
    expect(ids.has('usability-smooth-scroll-ignores-reduced-motion')).toBe(true);
    expect(ids.has('usability-extreme-z-index-layering')).toBe(true);
    expect(ids.has('usability-missing-charset-or-duplicate-viewport')).toBe(true);
    expect(ids.has('usability-oversized-inline-svg-bloat')).toBe(true);
    expect(ids.has('a11y-aria-roledescription-or-keyshortcuts-misuse')).toBe(true);

    // Clean markup must NOT trigger false positives
    const cleanDom = new JSDOM(`<!doctype html><html lang="pt-BR"><head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <meta name="color-scheme" content="dark light">
      <style>
        html { scroll-behavior: smooth; color-scheme: dark; }
        @media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } }
        body { background-color: #ffffff; color: #111111; }
      </style>
    </head><body>
      <details><summary>Pergunta</summary><p>Resposta</p></details>
      <div role="group" aria-roledescription="card" aria-keyshortcuts="Alt+Shift+C">Card</div>
    </body></html>`);
    const cleanIssues = analyzeV13ImplementationQualityRules(
      cleanDom.window.document,
      cleanDom.window as unknown as Window,
      Array.from(cleanDom.window.document.querySelectorAll('*')),
      { value: 0 },
    );
    expect(cleanIssues.length).toBe(0);
  });

  it('detects all 3 new HTTP security header rules', () => {
    const issues = analyzeSecurityHeaders(
      {
        'set-cookie': 'session_id=abc123; Secure; HttpOnly; SameSite=Lax',
        'content-security-policy': "default-src 'self'",
        'permissions-policy': 'camera=*, geolocation=(*)',
      },
      'https://portal.exemplo.gov.br/',
    );
    const ids = new Set(issues.map((i) => i.ruleId));
    expect(ids.has('security-header-cookie-missing-host-prefix')).toBe(true);
    expect(ids.has('security-header-csp-missing-hardening-directives')).toBe(true);
    expect(ids.has('security-header-permissions-policy-wildcard')).toBe(true);
  });

  it('detects all 5 new v13 DOM security/privacy rules', () => {
    const dom = new JSDOM(
      `<!doctype html><html lang="pt-BR"><body>
        <iframe src="https://ext.org/cam" allow="camera *; microphone *"></iframe>
        <img src="http://cdn.exemplo.org/foto.jpg" alt="Foto">
        <input type="file" accept=".html,.svg,.pdf">
        <input type="text" name="otp_code" placeholder="Código 2FA">
        <a href="data:text/html,<script>alert(1)</script>">Abrir</a>
        <iframe src="blob:https://portal.exemplo.gov.br/123"></iframe>
      </body></html>`,
      { url: 'https://portal.exemplo.gov.br/seguranca' },
    );
    const doc = dom.window.document;
    const win = dom.window as unknown as Window;
    const issues = analyzeSecurityFrontendRules(doc, win, Array.from(doc.querySelectorAll('*')), {
      value: 0,
    });
    const ids = new Set(issues.map((i) => i.ruleId));
    expect(ids.has('security-iframe-excessive-allow-permissions')).toBe(true);
    expect(ids.has('security-mixed-passive-content')).toBe(true);
    expect(ids.has('security-unsafe-file-upload-accept')).toBe(true);
    expect(ids.has('security-otp-input-missing-safeguards')).toBe(true);
    expect(ids.has('security-dangerous-data-or-blob-url')).toBe(true);
  });

  it('detects all 4 new static linter security rules', () => {
    const code = `
      window.addEventListener("message", (e) => { console.log(e.data); });
      const s = document.createElement("script"); s.src = params.get("plugin");
      const token = Math.random().toString(36).slice(2);
      localStorage.setItem("auth_token", token);
      document.cookie = "session_id=xyz";
    `;
    const issues = lintMarkupSource(code, 'src/widget.ts');
    const ids = new Set(issues.map((i) => i.ruleId));
    expect(ids.has('src-postmessage-missing-origin-check')).toBe(true);
    expect(ids.has('src-dynamic-script-or-iframe-injection')).toBe(true);
    expect(ids.has('src-insecure-random-for-security-token')).toBe(true);
    expect(ids.has('src-storage-or-cookie-sensitive-write')).toBe(true);
  });

  it('computes reflow summary, hover/active/selection contrast, APG checklist and H1-H6 outline simulation', () => {
    const dom = new JSDOM(`<!doctype html><html lang="pt-BR"><head>
      <style>
        body { background-color: #ffffff; }
        a:hover { color: #e2e8f0; background-color: #ffffff; }
        button:active { color: #cbd5e1; background-color: #f8fafc; }
        ::selection { color: #94a3b8; background-color: #cbd5e1; }
      </style>
    </head><body><button id="b1" type="button">OK</button></body></html>`);
    const doc = dom.window.document;
    const win = dom.window as unknown as Window;

    const sim = new ViewportSimulatorController(doc, win);
    const out = sim.apply('mobile-320');
    expect(out.reflowSummary).toContain('Reflow');
    sim.dispose();

    const contrast = scanFocusAndStateContrast(doc, win);
    const states = new Set(contrast.findings.map((f) => f.state));
    expect(states.has('hover')).toBe(true);
    expect(states.has('active')).toBe(true);
    expect(states.has('selection')).toBe(true);

    const apgChecklist = buildApgStepChecklist({
      testedWidgetsCount: 1,
      passed: false,
      issues: [],
      widgets: [
        {
          kind: 'tablist',
          selector: '#tabs',
          label: 'Abas',
          passed: false,
          note: 'Home/End não move',
        },
      ],
    });
    expect(apgChecklist.length).toBe(1);
    expect(apgChecklist[0].steps.length).toBe(3);

    const invalidOutline = evaluateSimulatedHeadingOutline([
      { selector: 'h1', text: 'Título', level: 1 },
      { selector: 'h4', text: 'Sub', level: 4 },
    ]);
    expect(invalidOutline.valid).toBe(false);
    expect(invalidOutline.skippedCount).toBe(1);

    const validOutline = evaluateSimulatedHeadingOutline([
      { selector: 'h1', text: 'Título', level: 1 },
      { selector: 'h2', text: 'Sub', level: 2 },
    ]);
    expect(validOutline.valid).toBe(true);
  });

  it('supports Evidence Card Markdown, onlyAutoFixable filter, and Business Mode cards', () => {
    const dom = new JSDOM(
      '<!doctype html><html lang="pt-BR"><body><img id="logo" src="x.png"></body></html>',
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
      description: 'Imagem informativa sem alternativa textual.',
      recommendation: 'Adicione alt descritivo.',
      selector: '#logo',
      snippet: '<img id="logo" src="x.png">',
      elementRef: doc.getElementById('logo')!,
      userImpactSummary: 'Pessoas cegas não entendem a imagem.',
      fixExample: { before: '<img src="x.png">', after: '<img src="x.png" alt="Logo">' },
    };

    const md = formatIssueEvidenceCardMarkdown(issue, 'https://portal.exemplo.gov.br');
    expect(md).toContain('### [ERRO] Imagem sem alt');
    expect(md).toContain('Impacto humano:');
    expect(md).toContain('Como reproduzir (30s):');

    const filtered = filterAuditIssues([issue], {
      category: 'all',
      severity: 'all',
      wcagLevel: 'all',
      query: '',
      groupByRule: false,
      onlyAutoFixable: true,
      mutedRuleIds: new Set(),
    });
    expect(filtered.length).toBe(1);

    const container = doc.createElement('div');
    renderDetailedIssuesList(doc, container, [issue], {
      businessMode: true,
      onFocusTarget: () => {},
      onMuteRule: () => {},
    });
    expect(container.querySelector('.business-mode-card')).not.toBeNull();
    expect(container.querySelector('.business-impact-box')?.textContent).toContain(
      'Impacto para o cidadão',
    );
    expect(container.textContent).toContain('Evidência');
  });

  it('publishes v13.0, 369 regras, converter/diff MD in Portal and parity in DevTools 13.0', () => {
    const portal = buildPortalHtml('console.log(1)', 'javascript:void(0)');
    expect(portal).toContain('v13.0');
    expect(portal).toContain('369 regras');
    expect(portal).toContain('portal-convert-section');
    expect(portal).toContain('portal-compare-category');
    expect(portal).toContain('portal-compare-copy-md-btn');

    const manifest = readFileSync(resolve('extensions/chrome-devtools/manifest.json'), 'utf8');
    const panelHtml = readFileSync(resolve('extensions/chrome-devtools/panel.html'), 'utf8');
    const panelJs = readFileSync(resolve('extensions/chrome-devtools/panel.js'), 'utf8');
    expect(manifest).toContain('"version": "13.0.0"');
    expect(panelHtml).toContain('v13.0');
    expect(panelHtml).toContain('369 regras');
    expect(panelHtml).not.toContain('btn-business-mode');
    expect(panelHtml).toContain('btn-only-autofix');
    expect(panelJs).toContain("classList.toggle('business-mode', isManager)");
    expect(panelJs).toContain('Evidência');
  });
});
