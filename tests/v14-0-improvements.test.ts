import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { JSDOM } from 'jsdom';
import { describe, expect, it, vi } from 'vitest';
import { evaluateWorstGradientContrast } from '../src/analyzers/color-math';
import { getExplicitRuleImpact } from '../src/analyzers/disability-impact-registry';
import { analyzeV14ImplementationQualityRules } from '../src/analyzers/implementation-quality-v14-rules';
import { buildIssueFixExample } from '../src/analyzers/remediation-guide';
import { RULE_CATALOG } from '../src/analyzers/rule-catalog';
import { analyzeSecurityFrontendRules } from '../src/analyzers/security-frontend-rules';
import { analyzeSecurityHeaders } from '../src/analyzers/security-headers-analyzer';
import { lintMarkupSource } from '../src/analyzers/source-a11y-linter-rules';
import { buildPortalHtml } from '../scripts/portal-template';
import { FocusLiveTrackerController } from '../src/ui/focus-live-tracker';
import { formatLiveFixesAsPrSummary } from '../src/ui/live-fix-export';
import { VisualOverlayRenderer } from '../src/ui/overlay-renderer';
import { renderDetailedIssuesList } from '../src/ui/panel-issue-card';
import type { AuditIssue } from '../src/types/audit';

describe('v14.0 — 19 novas regras (388 total), Accordion Exclusivo, Trilha de Foco, DOM×Visual, Gradientes Multi-Stop e Portal', () => {
  it('catalogs exactly 388 rules with 100% explicit impact and Before/After examples', () => {
    expect(RULE_CATALOG.length).toBe(449);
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

  it('renders problem cards collapsed by default in exclusive accordion mode and highlights HTML on click', () => {
    const dom = new JSDOM(
      '<!doctype html><html lang="pt-BR"><body><img id="a" src="a.png"><img id="b" src="b.png"></body></html>',
      { url: 'https://portal.exemplo.gov.br/' },
    );
    const doc = dom.window.document;
    const issues: AuditIssue[] = [
      {
        id: 'issue-1',
        ruleId: 'img-alt-missing',
        wcagCriterion: '1.1.1 Conteúdo Não Textual',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'error',
        title: 'Imagem A sem alt',
        description: 'Desc A',
        recommendation: 'Rec A',
        selector: '#a',
        snippet: '<img id="a">',
        elementRef: doc.getElementById('a')!,
      },
      {
        id: 'issue-2',
        ruleId: 'img-alt-missing',
        wcagCriterion: '1.1.1 Conteúdo Não Textual',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'error',
        title: 'Imagem B sem alt',
        description: 'Desc B',
        recommendation: 'Rec B',
        selector: '#b',
        snippet: '<img id="b">',
        elementRef: doc.getElementById('b')!,
      },
    ];
    const onFocusTarget = vi.fn();
    const container = doc.createElement('div');
    renderDetailedIssuesList(doc, container, issues, {
      onFocusTarget,
      onMuteRule: () => {},
    });

    const cards = Array.from(container.querySelectorAll('.item-card'));
    expect(cards.length).toBe(2);
    expect(cards[0].classList.contains('card-collapsed')).toBe(true);
    expect(cards[1].classList.contains('card-collapsed')).toBe(true);
    expect((cards[0].querySelector('.card-collapsible-body') as HTMLElement).hidden).toBe(true);
    expect((cards[1].querySelector('.card-collapsible-body') as HTMLElement).hidden).toBe(true);

    // Clicking card 1 opens card 1 and selects element #a
    (cards[0].querySelector('.card-focus-btn') as HTMLButtonElement).click();
    expect(onFocusTarget).toHaveBeenCalledWith(doc.getElementById('a'), undefined);
    expect(cards[0].classList.contains('card-collapsed')).toBe(false);
    expect((cards[0].querySelector('.card-collapsible-body') as HTMLElement).hidden).toBe(false);
    expect(cards[1].classList.contains('card-collapsed')).toBe(true);

    // Clicking card 2 opens card 2, closes card 1, and selects element #b
    (cards[1].querySelector('.card-focus-btn') as HTMLButtonElement).click();
    expect(onFocusTarget).toHaveBeenCalledWith(doc.getElementById('b'), undefined);
    expect(cards[0].classList.contains('card-collapsed')).toBe(true);
    expect((cards[0].querySelector('.card-collapsible-body') as HTMLElement).hidden).toBe(true);
    expect(cards[1].classList.contains('card-collapsed')).toBe(false);
    expect((cards[1].querySelector('.card-collapsible-body') as HTMLElement).hidden).toBe(false);
  });

  it('detects all 8 v14 DOM/CSS usability and ARIA rules without false positives on clean markup', () => {
    const bigBase64 = `data:image/png;base64,${'A'.repeat(31000)}`;
    const dom = new JSDOM(
      `<!doctype html><html lang="pt-BR"><body>
        <div tabindex="0">Texto sem ação</div>
        <textarea rows="3" style="resize: none;"></textarea>
        <img src="${bigBase64}" alt="Grande">
        <a href="http://externo.example.org">HTTP</a>
        <svg><use href="#icone-inexistente"></use></svg>
        <input type="email" name="email">
        <form method="post"><button type="submit">Confirmar</button></form>
        <progress value="50" max="100"></progress>
      </body></html>`,
      { url: 'https://portal.exemplo.gov.br/servicos' },
    );
    const doc = dom.window.document;
    const win = dom.window as unknown as Window;
    const issues = analyzeV14ImplementationQualityRules(
      doc,
      win,
      Array.from(doc.querySelectorAll('*')),
      { value: 0 },
    );
    const ids = new Set(issues.map((i) => i.ruleId));

    expect(ids.has('usability-tabindex-zero-on-non-interactive')).toBe(true);
    expect(ids.has('usability-textarea-resize-disabled')).toBe(true);
    expect(ids.has('usability-bloated-base64-inline-image')).toBe(true);
    expect(ids.has('usability-insecure-http-link-on-https-page')).toBe(true);
    expect(ids.has('usability-broken-svg-use-reference')).toBe(true);
    expect(ids.has('usability-missing-mobile-inputmode-or-autocapitalize')).toBe(true);
    expect(ids.has('usability-form-double-submit-risk')).toBe(true);
    expect(ids.has('a11y-progress-or-meter-missing-label')).toBe(true);

    const cleanDom = new JSDOM(
      `<!doctype html><html lang="pt-BR"><body>
        <textarea rows="3" style="resize: vertical;"></textarea>
        <a href="https://externo.example.org">HTTPS</a>
        <svg><symbol id="ok"></symbol><use href="#ok"></use></svg>
        <input type="email" name="email" autocapitalize="none" spellcheck="false">
        <progress value="50" max="100" aria-label="Envio"></progress>
      </body></html>`,
      { url: 'https://portal.exemplo.gov.br/' },
    );
    const cleanIssues = analyzeV14ImplementationQualityRules(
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
        'content-security-policy-report-only': "default-src 'self'",
        'set-cookie': 'session_id=abc; SameSite=None; Max-Age=31536000',
      },
      'https://portal.exemplo.gov.br/',
    );
    const ids = new Set(issues.map((i) => i.ruleId));
    expect(ids.has('security-header-csp-report-only-without-enforced')).toBe(true);
    expect(ids.has('security-header-cookie-samesite-none-or-excessive-age')).toBe(true);
    expect(ids.has('security-header-cross-domain-policy-missing')).toBe(true);
  });

  it('detects all 4 new v14 DOM security/privacy rules', () => {
    const dom = new JSDOM(
      `<!doctype html><html lang="pt-BR"><head>
        <link rel="preload" as="script" href="https://cdn.terceiro.org/app.js">
      </head><body>
        <form action="https://externo.example.org/coleta"><input type="password" autocomplete="current-password"></form>
        <script>
          document.domain = "exemplo.gov.br";
          const c = document.createElement("canvas");
          const fp = c.getContext("2d") && c.toDataURL();
        </script>
      </body></html>`,
      { url: 'https://portal.exemplo.gov.br/' },
    );
    const doc = dom.window.document;
    const win = dom.window as unknown as Window;
    const issues = analyzeSecurityFrontendRules(doc, win, Array.from(doc.querySelectorAll('*')), {
      value: 0,
    });
    const ids = new Set(issues.map((i) => i.ruleId));
    expect(ids.has('security-cross-origin-form-exfiltration')).toBe(true);
    expect(ids.has('security-deprecated-document-domain-or-window-name')).toBe(true);
    expect(ids.has('security-preload-script-missing-crossorigin-or-sri')).toBe(true);
    expect(ids.has('security-possible-browser-fingerprinting-script')).toBe(true);
  });

  it('detects all 4 new static linter security rules', () => {
    const code = `
      document.domain = "exemplo.gov.br";
      fetch(apiUrl, { credentials: 'include' });
      const sql = \`SELECT * FROM users WHERE id = \${userId}\`;
      const clip = navigator.clipboard.readText();
    `;
    const issues = lintMarkupSource(code, 'src/service.ts');
    const ids = new Set(issues.map((i) => i.ruleId));
    expect(ids.has('src-document-domain-or-window-name-sink')).toBe(true);
    expect(ids.has('src-fetch-credentials-include-dynamic-url')).toBe(true);
    expect(ids.has('src-template-sql-or-xpath-injection')).toBe(true);
    expect(ids.has('src-clipboard-read-without-user-gesture')).toBe(true);
  });

  it('tracks focus trail (up to 5), renders visual order mismatches, evaluates multi-stop gradients and formats PR summary', () => {
    const dom = new JSDOM(
      '<!doctype html><html lang="pt-BR"><body>' +
        [1, 2, 3, 4, 5, 6].map((n) => `<button id="b${n}">B${n}</button>`).join('') +
        '</body></html>',
    );
    const doc = dom.window.document;
    const win = dom.window as unknown as Window;
    const host = doc.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    doc.body.appendChild(host);

    const tracker = new FocusLiveTrackerController(doc, win, shadow, () => {});
    tracker.setEnabled(true);
    for (let i = 1; i <= 6; i += 1) {
      doc.getElementById(`b${i}`)!.focus();
    }
    const trail = tracker.getFocusTrail();
    expect(trail.length).toBe(5);
    expect(trail[0].selector).toBe('#b2');
    expect(trail[4].selector).toBe('#b6');
    tracker.dispose();

    const b1 = doc.getElementById('b1')!;
    b1.getBoundingClientRect = () =>
      ({
        top: 40,
        left: 20,
        right: 120,
        bottom: 70,
        width: 100,
        height: 30,
        x: 20,
        y: 40,
        toJSON: () => ({}),
      }) as DOMRect;
    const overlay = new VisualOverlayRenderer(doc, win, shadow);
    overlay.renderVisualOrderMismatches([
      { domIndex: 1, visualIndex: 2, selector: '#b1', elementRef: b1 },
    ]);
    expect(shadow.querySelectorAll('.visual-order-badge').length).toBe(1);

    const grad = evaluateWorstGradientContrast(
      { r: 255, g: 255, b: 255, a: 1 },
      'linear-gradient(90deg, #000000 0%, #e2e8f0 100%)',
      4.5,
    );
    expect(grad).not.toBeNull();
    expect(grad!.passed).toBe(false);
    expect(grad!.suggestedScrimCss).toContain('rgba(0,0,0,0.6)');

    const pr = formatLiveFixesAsPrSummary(
      [
        {
          ruleId: 'img-alt-missing',
          title: 'Imagem sem alt',
          selector: '#logo',
          kind: 'attributes',
          beforeHtml: '<img id="logo">',
          appliedCode: 'alt="Logo"',
        },
      ],
      { baseScore: 78, projectedScore: 88 },
    );
    expect(pr).toContain('78 → **88** (+10 pts)');
    expect(pr).toContain('img-alt-missing');
  });

  it('publishes v14.0, 388 regras, interactive explorer and split sandbox in Portal and DevTools 14.0', () => {
    const portal = buildPortalHtml('console.log(1)', 'javascript:void(0)');
    expect(portal).toContain('v17.0');
    expect(portal).toContain('449 regras');
    expect(portal).toContain('explorer-rule-item');
    expect(portal).toContain('sandbox-split');
    expect(portal).toContain('sandbox-restore-btn');

    const manifest = readFileSync(resolve('extensions/chrome-devtools/manifest.json'), 'utf8');
    const panelHtml = readFileSync(resolve('extensions/chrome-devtools/panel.html'), 'utf8');
    const panelJs = readFileSync(resolve('extensions/chrome-devtools/panel.js'), 'utf8');
    expect(manifest).toContain('"version": "17.0.0"');
    expect(panelHtml).toContain('v17.0');
    expect(panelHtml).toContain('449 regras');
    expect(panelJs).toContain('card-collapsible-body');
  });
});
