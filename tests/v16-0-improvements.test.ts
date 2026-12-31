import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { JSDOM } from 'jsdom';
import { describe, expect, it, vi } from 'vitest';
import { getExplicitRuleImpact } from '../src/analyzers/disability-impact-registry';
import { testHoverDismissibleContent } from '../src/analyzers/hover-content-tester';
import { analyzeV16ImplementationQualityRules } from '../src/analyzers/implementation-quality-v16-rules';
import { buildIssueFixExample } from '../src/analyzers/remediation-guide';
import { RULE_CATALOG } from '../src/analyzers/rule-catalog';
import { analyzeSecurityFrontendRules } from '../src/analyzers/security-frontend-rules';
import { analyzeSecurityHeaders } from '../src/analyzers/security-headers-analyzer';
import { lintMarkupSource } from '../src/analyzers/source-a11y-linter-rules';
import { generateSecurityHeadersRecipe } from '../src/exporters/security-headers-recipe';
import { formatHomologationSignoffMarkdown } from '../src/exporters/signoff-report-exporter';
import { buildPortalHtml } from '../scripts/portal-template';
import { buildPanelStatusStrip } from '../src/ui/panel-chrome';
import type { AuditReport } from '../src/types/audit';

describe('v16.0 — 21 novas regras (429 total), Auto-Diff Clicável, Hover 1.4.13, Receita Headers, Termo de Homologação e OWASP Top 10', () => {
  it('catalogs exactly 429 unique rules with 100% EN 301 549 4.2 impact and Before/After examples', () => {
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

  it('detects all 8 v16 DOM/CSS accessibility, usability and implementation rules without false positives on clean markup', () => {
    const dom = new JSDOM(
      `<!doctype html><html lang="pt-BR"><head></head><body>
        <form><input name="captcha" type="text"></form>
        <section aria-live="assertive"><p>Conteúdo longo</p></section>
        <button>Notificações<span class="badge">99</span></button>
        <p><abbr>LGPD</abbr></p>
        <div style="overflow:hidden;padding:0"><button>Salvar</button></div>
        <div class="spinner"></div>
        <input list="lista-inexistente">
        <select><option value="x">Opção</option><option value="x">Opção</option></select>
        <!-- TODO: remover depois -->
        <script>debugger;</script>
      </body></html>`,
      { url: 'https://portal.exemplo.gov.br/' },
    );
    const doc = dom.window.document;
    const win = dom.window as unknown as Window;
    const issues = analyzeV16ImplementationQualityRules(
      doc,
      win,
      Array.from(doc.querySelectorAll('*')),
      { value: 0 },
    );
    const ruleIds = new Set(issues.map((i) => i.ruleId));
    expect(ruleIds.has('a11y-captcha-missing-accessible-alternative')).toBe(true);
    expect(ruleIds.has('a11y-aria-live-assertive-abuse')).toBe(true);
    expect(ruleIds.has('a11y-accessible-name-polluted-by-badge')).toBe(true);
    expect(ruleIds.has('a11y-math-or-abbr-missing-description')).toBe(true);
    expect(ruleIds.has('usability-focus-ring-clipped-by-overflow')).toBe(true);
    expect(ruleIds.has('usability-skeleton-or-spinner-not-announced')).toBe(true);
    expect(ruleIds.has('usability-duplicate-select-options-or-broken-datalist')).toBe(true);
    expect(ruleIds.has('usability-debug-artifacts-in-production')).toBe(true);

    const cleanDom = new JSDOM(
      `<!doctype html><html lang="pt-BR"><head></head><body>
        <form data-captcha-alternative="true"><input name="captcha" type="text"><span>Alternativa em áudio</span></form>
        <button aria-label="Notificações, 99 não lidas">Notificações<span class="badge" aria-hidden="true">99</span></button>
        <p><abbr title="Lei Geral de Proteção de Dados">LGPD</abbr></p>
        <div style="overflow:hidden;padding:8px"><button>Salvar</button></div>
        <div class="spinner" role="status" aria-busy="true">Carregando...</div>
        <datalist id="ok-list"><option value="A"></option></datalist>
        <input list="ok-list">
        <select><option value="1">Um</option><option value="2">Dois</option></select>
      </body></html>`,
      { url: 'https://portal.exemplo.gov.br/' },
    );
    const cleanIssues = analyzeV16ImplementationQualityRules(
      cleanDom.window.document,
      cleanDom.window as unknown as Window,
      Array.from(cleanDom.window.document.querySelectorAll('*')),
      { value: 0 },
    );
    expect(cleanIssues.length).toBe(0);
  });

  it('detects all 3 v16 HTTP security header rules', () => {
    const issues = analyzeSecurityHeaders(
      {
        'content-security-policy': "default-src 'self'",
        'access-control-allow-origin': 'null',
        'x-xss-protection': '1',
      },
      'https://portal.exemplo.gov.br/',
    );
    const ruleIds = new Set(issues.map((i) => i.ruleId));
    expect(ruleIds.has('security-header-csp-missing-upgrade-insecure-requests')).toBe(true);
    expect(ruleIds.has('security-header-cors-null-origin')).toBe(true);
    expect(ruleIds.has('security-header-deprecated-xss-protection-or-hpkp')).toBe(true);
  });

  it('detects all 5 v16 DOM/supply-chain security rules and redacts sensitive comments', () => {
    const dom = new JSDOM(
      `<!doctype html><html lang="pt-BR"><head>
        <script src="https://unpkg.com/axios@latest/dist/axios.min.js"></script>
        <script src="https://api.externo.org/dados?callback=cb"></script>
        <script type="module" src="https://cdn.externo.org/app.mjs"></script>
        <script>navigator.geolocation.getCurrentPosition(() => {});</script>
      </head><body>
        <!-- homolog.interno password=SegredoSuperForte123 -->
      </body></html>`,
      { url: 'https://portal.exemplo.gov.br/' },
    );
    const issues = analyzeSecurityFrontendRules(
      dom.window.document,
      dom.window as unknown as Window,
      Array.from(dom.window.document.querySelectorAll('*')),
      { value: 0 },
    );
    const ruleIds = new Set(issues.map((i) => i.ruleId));
    expect(ruleIds.has('security-unpinned-cdn-latest-version')).toBe(true);
    expect(ruleIds.has('security-jsonp-callback-injection-risk')).toBe(true);
    expect(ruleIds.has('security-exposed-html-comments-internals')).toBe(true);
    expect(ruleIds.has('security-webrtc-or-geolocation-auto-invoke')).toBe(true);
    expect(ruleIds.has('security-external-module-script-without-crossorigin')).toBe(true);

    const commentIssue = issues.find(
      (i) => i.ruleId === 'security-exposed-html-comments-internals',
    )!;
    expect(commentIssue.snippet).not.toContain('SegredoSuperForte123');
  });

  it('detects all 5 v16 OWASP Top 10 static linter rules', () => {
    const sample = `
      db.users.find(req.body);
      libxmljs.parseXml(xml, { noent: true });
      ejs.render(req.query.tpl, data);
      const parsed = yaml.load(input);
      crypto.createHash('md5').update(senha);
    `;
    const issues = lintMarkupSource(sample, 'api.ts');
    const ruleIds = new Set(issues.map((i) => i.ruleId));
    expect(ruleIds.has('src-nosql-operator-injection')).toBe(true);
    expect(ruleIds.has('src-xxe-xml-parser-unsafe')).toBe(true);
    expect(ruleIds.has('src-ssti-template-injection')).toBe(true);
    expect(ruleIds.has('src-insecure-deserialization-or-vm-run')).toBe(true);
    expect(ruleIds.has('src-weak-crypto-hash-or-cipher')).toBe(true);
  });

  it('tests hover/Escape dismissible content, generates headers recipes, signoff markdown and auto-diff pill', () => {
    const dom = new JSDOM(
      `<!doctype html><html lang="pt-BR"><body>
        <button id="t-ok" aria-describedby="tip-ok">Info OK</button>
        <div id="tip-ok" role="tooltip" style="display:none">Ajuda OK</div>
        <button id="t-bad" aria-describedby="tip-bad">Info Ruim</button>
        <div id="tip-bad" role="tooltip" style="display:none">Ajuda Ruim</div>
      </body></html>`,
      { url: 'https://portal.exemplo.gov.br/' },
    );
    const doc = dom.window.document;
    const win = dom.window as unknown as Window;
    const tOk = doc.getElementById('t-ok')!;
    const tipOk = doc.getElementById('tip-ok')!;
    const tBad = doc.getElementById('t-bad')!;
    const tipBad = doc.getElementById('tip-bad')!;
    tOk.addEventListener('mouseenter', () => {
      tipOk.style.display = 'block';
    });
    tOk.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') tipOk.style.display = 'none';
    });
    tBad.addEventListener('mouseenter', () => {
      tipBad.style.display = 'block';
    });

    const hoverRes = testHoverDismissibleContent(doc, win);
    expect(hoverRes.testedCount).toBe(2);
    expect(hoverRes.passedCount).toBe(1);
    expect(hoverRes.failedCount).toBe(1);

    expect(generateSecurityHeadersRecipe([], 'nginx')).toContain(
      'add_header Content-Security-Policy',
    );
    expect(generateSecurityHeadersRecipe([], 'apache')).toContain('Header always set');
    expect(generateSecurityHeadersRecipe([], 'express')).toContain('res.setHeader');
    expect(generateSecurityHeadersRecipe([], 'nextjs')).toContain('async headers()');

    const report: AuditReport = {
      url: 'https://portal.exemplo.gov.br/',
      pageTitle: 'Portal Público',
      documentLang: 'pt-BR',
      auditedAtIso: '2026-12-31T18:00:00.000Z',
      summary: {
        totalIssues: 0,
        errorCount: 0,
        warningCount: 0,
        keyboardIssuesCount: 0,
        contrastIssuesCount: 0,
        screenReaderIssuesCount: 0,
        totalFocusableElements: 2,
        totalContrastChecks: 1,
        passedContrastChecks: 1,
        totalScreenReaderItems: 2,
        meetsMinimumWcagAPlusContrast: true,
        accessibilityScore: { score: 100, grade: 'A', errorPenalty: 0, warningPenalty: 0 },
        usabilityScore: {
          score: 100,
          grade: 'A',
          penalty: 0,
          issueCount: 0,
          errorCount: 0,
          warningCount: 0,
        },
        securityScore: {
          score: 100,
          grade: 'A',
          penalty: 0,
          issueCount: 0,
          errorCount: 0,
          warningCount: 0,
        },
      },
      issues: [],
      keyboardStops: [],
      contrastMeasurements: [],
      screenReaderItems: [],
      manualChecklist: [
        {
          id: 'm1',
          wcagCriterion: '1.1.1',
          wcagLevel: 'A',
          title: 'Teste',
          guidance: 'OK',
          status: 'pass',
          notes: '',
        },
      ],
    };
    const signoff = formatHomologationSignoffMarkdown(report, report.manualChecklist);
    expect(signoff).toContain('Termo de Homologação');
    expect(signoff).toContain('100/100');
    expect(signoff).toContain('Concluídos com sucesso: **1**');

    const onToggleOnlyNew = vi.fn();
    const strip = buildPanelStatusStrip(doc, report, 0, undefined, undefined, {
      sessionDiff: {
        hasBaseline: true,
        newIssueIds: ['a'],
        knownIssueIds: [],
        resolvedCount: 2,
      },
      onlyNewActive: false,
      onToggleOnlyNew,
    });
    const pill = strip.querySelector('[data-session-diff-pill="true"]') as HTMLButtonElement;
    expect(pill.textContent).toContain('1 novo(s)');
    expect(pill.textContent).toContain('2 corrigido(s)');
    pill.click();
    expect(onToggleOnlyNew).toHaveBeenCalled();
  });

  it('publishes v16.0, 429 regras, symptom search in Portal and parity in DevTools 16.0.0', () => {
    const portal = buildPortalHtml('console.log(1)', 'javascript:void(0)');
    expect(portal).toContain('v16.0');
    expect(portal).toContain('429 regras');
    expect(portal).toContain('symptomAliases');

    const manifest = readFileSync(resolve('extensions/chrome-devtools/manifest.json'), 'utf8');
    const panelHtml = readFileSync(resolve('extensions/chrome-devtools/panel.html'), 'utf8');
    expect(manifest).toContain('"version": "16.0.0"');
    expect(panelHtml).toContain('v16.0');
    expect(panelHtml).toContain('429 regras');
    expect(panelHtml).toContain('btn-headers-recipe');
    expect(panelHtml).toContain('btn-export-signoff');
  });
});
