import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { analyzeV17ImplementationQualityRules } from '../src/analyzers/implementation-quality-v17-rules';
import { lintMultipleSources } from '../src/analyzers/source-a11y-linter';
import { buildIssueFixExample } from '../src/analyzers/remediation-guide';
import { RULE_CATALOG } from '../src/analyzers/rule-catalog';
import { analyzeV17SecurityFrontendRules } from '../src/analyzers/security-frontend-v17-rules';
import { analyzeSecurityHeaders } from '../src/analyzers/security-headers-analyzer';
import { AuditorPanelRenderer } from '../src/ui/panel-renderer';
import { DEFAULT_OVERLAY_VISIBILITY } from '../src/ui/panel-toolbar-builder';
import { VisualOverlayRenderer } from '../src/ui/overlay-renderer';
import type { AuditReport } from '../src/types/audit';

function makeMinimalReport(): AuditReport {
  return {
    pageUrl: 'https://portal.gov.br/',
    pageTitle: 'Portal v17',
    timestamp: '2026-12-31T20:00:00.000Z',
    wcagLevelTarget: 'AA',
    score: 85,
    usabilityScore: 80,
    securityScore: 70,
    summary: {
      totalIssues: 1,
      errorCount: 1,
      warningCount: 0,
      passedChecks: 10,
      keyboardStopCount: 3,
      contrastCheckedCount: 2,
      contrastFailedCount: 0,
    },
    issues: [
      {
        id: 'sec-1',
        ruleId: 'security-inline-credentials-in-data-attributes',
        wcagCriterion: '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
        wcagLevel: 'AA',
        category: 'security',
        severity: 'error',
        title: 'Credencial exposta',
        description: 'Valor mascarado',
        recommendation: 'Remova do HTML',
        selector: '#box',
        snippet: '<div data-api-token="[MASCARADO]">',
      },
    ],
    keyboardStops: [],
    contrastMeasurements: [],
    manualChecklist: [],
  } as unknown as AuditReport;
}

describe('v17.0 — 20 novas regras (449 total), Raio-X Segurança, Guia Rápido e AGENTS.md', () => {
  it('cataloga exatamente 449 regras únicas com impacto EN 301 549 4.2 e exemplos Antes/Depois', () => {
    expect(RULE_CATALOG.length).toBe(449);
    const ids = new Set(RULE_CATALOG.map((r) => r.ruleId));
    expect(ids.size).toBe(449);

    const v17Ids = [
      'a11y-dialog-missing-close-control',
      'a11y-aria-current-multiple-in-nav',
      'a11y-aria-describedby-excessive-length',
      'a11y-tabindex-negative-on-interactive-visible',
      'usability-time-element-missing-datetime',
      'usability-input-number-for-identifier',
      'usability-sticky-chrome-excessive-height',
      'usability-fieldset-missing-legend',
      'security-header-cookie-broad-domain',
      'security-header-csp-missing-form-action',
      'security-header-cors-allow-methods-or-headers-wildcard',
      'security-inline-svg-script-or-event-handler',
      'security-unbounded-post-text-input',
      'security-unprompted-notification-or-insecure-sw',
      'security-inline-credentials-in-data-attributes',
      'src-hardcoded-jwt-or-session-secret',
      'src-express-or-cors-unrestricted-middleware',
      'src-cookie-insecure-flags-in-source',
      'src-sql-query-concat-or-format',
      'src-dangerously-set-html-or-vhtml-unsanitized',
    ];
    for (const ruleId of v17Ids) {
      const entry = RULE_CATALOG.find((r) => r.ruleId === ruleId);
      expect(entry, `regra ausente no catálogo: ${ruleId}`).toBeDefined();
      expect(entry?.affectedUsers?.length).toBeGreaterThan(0);
      const ex = buildIssueFixExample({
        id: ruleId,
        ruleId,
        wcagCriterion: entry!.wcagCriterion,
        wcagLevel: 'AA',
        category: entry!.category,
        severity: entry!.severity,
        title: entry!.title,
        description: entry!.title,
        recommendation: entry!.recommendation,
        selector: '#exemplo',
        snippet: '',
      });
      expect(ex?.before, `exemplo before ausente: ${ruleId}`).toBeTruthy();
      expect(ex?.after, `exemplo after ausente: ${ruleId}`).toBeTruthy();
    }
  });

  it('detecta as 8 regras DOM/CSS/ARIA da v17.0', () => {
    document.body.innerHTML = `
      <dialog open style="display:block"><p>Sem botão de fechar</p></dialog>
      <nav><a href="/a" aria-current="page">A</a><a href="/b" aria-current="page">B</a></nav>
      <input aria-describedby="long-help" />
      <p id="long-help">${'texto informativo '.repeat(25)}</p>
      <button tabindex="-1">Inacessível</button>
      <time>31/12/2026</time>
      <label for="cpf-num">CPF</label><input id="cpf-num" type="number" />
      <fieldset><input type="radio" name="x" /> Opção</fieldset>
      <div id="tall-banner" style="position:fixed;width:900px;height:320px;">Banner</div>
    `;
    const tall = document.getElementById('tall-banner')!;
    Object.defineProperty(tall, 'getBoundingClientRect', {
      value: () => ({ width: 900, height: 320, top: 0, left: 0, right: 900, bottom: 320 }),
    });
    const issues = analyzeV17ImplementationQualityRules(
      document,
      window,
      Array.from(document.querySelectorAll('*')),
      { value: 0 },
    );
    const rules = new Set(issues.map((i) => i.ruleId));
    expect(rules.has('a11y-dialog-missing-close-control')).toBe(true);
    expect(rules.has('a11y-aria-current-multiple-in-nav')).toBe(true);
    expect(rules.has('a11y-aria-describedby-excessive-length')).toBe(true);
    expect(rules.has('a11y-tabindex-negative-on-interactive-visible')).toBe(true);
    expect(rules.has('usability-time-element-missing-datetime')).toBe(true);
    expect(rules.has('usability-input-number-for-identifier')).toBe(true);
    expect(rules.has('usability-sticky-chrome-excessive-height')).toBe(true);
    expect(rules.has('usability-fieldset-missing-legend')).toBe(true);
  });

  it('detecta as 3 novas regras de cabeçalhos HTTP da v17.0', () => {
    const issues = analyzeSecurityHeaders(
      {
        'set-cookie': 'sid=secreto123; Domain=.portal.gov.br; HttpOnly; Secure; SameSite=Lax',
        'content-security-policy': "default-src 'self'; upgrade-insecure-requests",
        'access-control-allow-methods': '*',
      },
      'https://portal.gov.br/login',
      { hasSensitiveForm: true },
    );
    const rules = new Set(issues.map((i) => i.ruleId));
    expect(rules.has('security-header-cookie-broad-domain')).toBe(true);
    expect(rules.has('security-header-csp-missing-form-action')).toBe(true);
    expect(rules.has('security-header-cors-allow-methods-or-headers-wildcard')).toBe(true);
  });

  it('detecta as 4 regras DOM de segurança da v17.0 mascarando segredos em data-*', () => {
    document.body.innerHTML = `
      <svg onload="alert(1)"><circle r="5" /></svg>
      <form method="post"><textarea name="comentario"></textarea></form>
      <script>Notification.requestPermission();</script>
      <div id="cfg" data-api-token="supersecretvalue123"></div>
    `;
    const issues = analyzeV17SecurityFrontendRules(
      document,
      window,
      { href: 'http://exemplo.org/', origin: 'http://exemplo.org', isHttps: false },
      { value: 0 },
    );
    const rules = new Set(issues.map((i) => i.ruleId));
    expect(rules.has('security-inline-svg-script-or-event-handler')).toBe(true);
    expect(rules.has('security-unbounded-post-text-input')).toBe(true);
    expect(rules.has('security-unprompted-notification-or-insecure-sw')).toBe(true);
    expect(rules.has('security-inline-credentials-in-data-attributes')).toBe(true);

    const tokenIssue = issues.find(
      (i) => i.ruleId === 'security-inline-credentials-in-data-attributes',
    );
    expect(tokenIssue?.snippet).not.toContain('supersecretvalue123');
    expect(tokenIssue?.snippet).toContain('MASCARADO');
  });

  it('detecta as 5 regras OWASP no linter estático da v17.0', () => {
    const code = `
      import jwt from 'jsonwebtoken';
      app.use(cors());
      app.use(express.json());
      const tok = jwt.sign({ u: 1 }, 'minha-chave-fixa-super-secreta');
      res.cookie('sid', '1', { httpOnly: false, secure: true });
      db.query("SELECT * FROM users WHERE id = " + req.query.id);
      export const View = ({ html }: { html: string }) => <div dangerouslySetInnerHTML={{ __html: html }} />;
    `;
    const report = lintMultipleSources([{ path: 'server.tsx', content: code }]);
    const rules = new Set(report.issues.map((i) => i.ruleId));
    expect(rules.has('src-hardcoded-jwt-or-session-secret')).toBe(true);
    expect(rules.has('src-express-or-cors-unrestricted-middleware')).toBe(true);
    expect(rules.has('src-cookie-insecure-flags-in-source')).toBe(true);
    expect(rules.has('src-sql-query-concat-or-format')).toBe(true);
    expect(rules.has('src-dangerously-set-html-or-vhtml-unsanitized')).toBe(true);
  });

  it('abre modais Raio-X Segurança e Guia Rápido dos Botões com hints em todos os botões', () => {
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
    );
    panel.render(makeMinimalReport());

    const guideBtn = shadow.querySelector(
      '[data-focus-key="panel-manual-guide"]',
    ) as HTMLButtonElement;
    expect(guideBtn).toBeTruthy();
    expect(guideBtn.getAttribute('data-hint')).toBeTruthy();
    guideBtn.click();
    expect(shadow.querySelector('.manual-guide-modal')).toBeTruthy();
    expect(
      shadow.querySelector('.manual-guide-modal button')?.getAttribute('data-hint'),
    ).toBeTruthy();

    panel.openSecurityXrayModal();
    const xrayModal = shadow.querySelector('.security-xray-modal');
    expect(xrayModal).toBeTruthy();
    const xrayButtons = Array.from(xrayModal!.querySelectorAll('button'));
    expect(xrayButtons.length).toBeGreaterThanOrEqual(3);
    for (const btn of xrayButtons) {
      expect(btn.getAttribute('data-hint')).toBeTruthy();
    }
  });

  it('mantém AGENTS.md com as duas regras permanentes e docs/manual-interface.html com PDF', () => {
    const agents = readFileSync(resolve(process.cwd(), 'AGENTS.md'), 'utf8');
    expect(agents).toContain('Hints obrigatórios em 100% dos botões');
    expect(agents).toContain('docs/manual-interface.html');
    expect(agents).toContain('npm run docs:manual');

    const manifest = readFileSync(
      resolve(process.cwd(), 'extensions/chrome-devtools/manifest.json'),
      'utf8',
    );
    expect(manifest).toContain('"version": "17.0.0"');
    const portal = readFileSync(resolve(process.cwd(), 'dist/index.html'), 'utf8');
    expect(portal).toContain('v17.0');
    expect(portal).toContain('449 regras');
    expect(portal).toContain('docs/manual-interface.html');
  });
});
