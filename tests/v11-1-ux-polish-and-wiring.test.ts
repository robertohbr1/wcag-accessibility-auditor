import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { buildPortalHtml } from '../scripts/portal-template';
import { crawlSiteUrls } from '../scripts/url-crawler';
import type { AuditReport } from '../src/types/audit';
import { AuditorPanelRenderer } from '../src/ui/panel-renderer';
import { DEFAULT_OVERLAY_VISIBILITY } from '../src/ui/panel-toolbar-builder';

function createPanelHarness(bodyHtml: string): {
  dom: JSDOM;
  shadow: ShadowRoot;
  panel: AuditorPanelRenderer;
} {
  const dom = new JSDOM(
    `<!doctype html><html lang="pt-BR"><head></head><body>${bodyHtml}</body></html>`,
    {
      url: 'https://portal.gov.br/v111',
      pretendToBeVisual: true,
    },
  );
  const host = dom.window.document.createElement('div');
  const shadow = host.attachShadow({ mode: 'open' });
  dom.window.document.body.appendChild(host);
  const dummyOverlay = {
    setDockPosition: () => {},
    render: () => {},
    clearSpotlight: () => {},
    scrollElementIntoViewClean: () => {},
    focusElement: () => {},
    highlightHoverElement: () => {},
    highlightHoverBox: () => {},
  };
  const panel = new AuditorPanelRenderer(
    dom.window.document,
    shadow,
    dummyOverlay as never,
    { ...DEFAULT_OVERLAY_VISIBILITY },
    {
      onRevalidate: () => {},
      onClose: () => {},
      onVisibilityChange: () => {},
      onVisionModeChange: () => {},
    },
  );
  return { dom, shadow, panel };
}

function makeSampleReport(): AuditReport {
  return {
    url: 'https://portal.gov.br/v111',
    pageTitle: 'Portal v11.1',
    documentLang: 'pt-BR',
    auditedAtIso: '2026-12-29T19:00:00.000Z',
    summary: {
      totalIssues: 2,
      errorCount: 2,
      warningCount: 0,
      keyboardIssuesCount: 0,
      contrastIssuesCount: 0,
      screenReaderIssuesCount: 2,
      securityIssuesCount: 0,
      totalFocusableElements: 2,
      totalContrastChecks: 0,
      passedContrastChecks: 0,
      totalScreenReaderItems: 2,
      meetsMinimumWcagAPlusContrast: false,
      accessibilityScore: { score: 80, grade: 'B', errorPenalty: 20, warningPenalty: 0 },
      securityScore: {
        score: 100,
        grade: 'A',
        issueCount: 0,
        errorCount: 0,
        warningCount: 0,
        penalty: 0,
      },
    },
    issues: [
      {
        id: 'i1',
        ruleId: 'button-name-missing',
        wcagCriterion: '4.1.2 Nome, Função, Valor',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'error',
        title: 'Botão sem nome acessível',
        description: 'Falta rótulo.',
        recommendation: 'Adicione texto.',
        selector: 'ul > li:nth-of-type(1) > button.acao',
        snippet: '<button class="acao"></button>',
      },
      {
        id: 'i2',
        ruleId: 'button-name-missing',
        wcagCriterion: '4.1.2 Nome, Função, Valor',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'error',
        title: 'Botão sem nome acessível',
        description: 'Falta rótulo.',
        recommendation: 'Adicione texto.',
        selector: 'ul > li:nth-of-type(2) > button.acao',
        snippet: '<button class="acao" data-testid="row-2"></button>',
      },
    ],
    keyboardStops: [],
    contrastMeasurements: [],
    screenReaderItems: [],
  };
}

describe('v11.1 — Banners visuais, agrupamento por componente, revisado, favoritas, sandbox e crawler headers', () => {
  it('renders dedicated banners for active modal, focus contrast, and reduced motion', () => {
    const { shadow, panel } = createPanelHarness(`
      <div role="dialog" aria-label="Excluir"><button type="button">Fechar</button></div>
    `);
    panel.render(makeSampleReport());

    panel.runActiveModalAudit();
    expect(shadow.querySelector('.active-modal-banner')).not.toBeNull();
    expect(shadow.querySelectorAll('.active-modal-check-row').length).toBe(5);

    panel.runFocusContrastScan();
    expect(shadow.querySelector('.focus-contrast-banner')).not.toBeNull();

    panel.setReducedMotionResult({
      checkedCount: 1,
      passed: false,
      violations: [
        {
          selector: '#spinner',
          animationDuration: '1s',
          transitionDuration: '0s',
          reason: 'Animação infinita permaneceu ativa.',
        },
      ],
    });
    expect(shadow.querySelector('.reduced-motion-banner')?.textContent).toContain('#spinner');
  });

  it('supports component grouping, reviewed toggle with hide-reviewed filter, and favorite tools strip', () => {
    const { shadow, panel } = createPanelHarness('<button type="button">OK</button>');
    panel.render(makeSampleReport());

    // Registra uso da ferramenta para aparecer em "⭐ Mais usadas"
    const modalBtn = shadow.querySelector(
      '[data-focus-key="toolbar-active-modal"]',
    ) as HTMLButtonElement;
    expect(modalBtn).not.toBeNull();
    modalBtn.click();
    panel.render(makeSampleReport());
    expect(shadow.querySelector('.favorite-tools-strip')?.textContent).toContain('Mais usadas');
    expect(shadow.querySelector('[data-fav-tool-key="toolbar-active-modal"]')).not.toBeNull();

    // Agrupar por componente
    const compBtn = shadow.querySelector(
      '[data-focus-key="filter-group-component"]',
    ) as HTMLButtonElement;
    expect(compBtn).not.toBeNull();
    compBtn.click();
    expect(shadow.querySelectorAll('.component-group-card')).toHaveLength(1);
    expect(shadow.querySelector('.component-group-card')?.textContent).toContain('2 ocorrência(s)');

    // Voltar para lista detalhada e marcar como revisado + ocultar revisados
    (
      shadow.querySelector('[data-focus-key="filter-group-component"]') as HTMLButtonElement
    ).click();
    const revBtn = shadow.querySelector('[data-focus-key="card-reviewed-i1"]') as HTMLButtonElement;
    expect(revBtn).not.toBeNull();
    revBtn.click();
    expect(shadow.querySelector('[data-focus-key="filter-hide-reviewed"]')?.textContent).toContain(
      'Ocultar revisados (1)',
    );
    (shadow.querySelector('[data-focus-key="filter-hide-reviewed"]') as HTMLButtonElement).click();
    expect(shadow.querySelectorAll('.item-card')).toHaveLength(1);
  });

  it('audits HTTP security headers in crawlSiteUrls without penalizing page WCAG score', async () => {
    const report = await crawlSiteUrls('https://portal.gov.br/', {
      maxPages: 1,
      maxDepth: 0,
      fetcher: async () => ({
        statusCode: 200,
        html: '<!doctype html><html lang="pt-BR"><head><title>Home</title></head><body><main><h1>Olá</h1></main></body></html>',
        headers: {
          server: 'nginx/1.18.0',
          'x-powered-by': 'Express',
        },
      }),
    });
    expect(report.pages).toHaveLength(1);
    const pageReport = report.pages[0].report;
    const secIds = new Set(pageReport.issues.map((i) => i.ruleId));
    expect(secIds.has('security-header-csp-missing-or-weak')).toBe(true);
    expect(secIds.has('security-header-hsts-missing-or-weak')).toBe(true);
    expect(secIds.has('security-header-server-tech-disclosure')).toBe(true);
    expect(pageReport.summary.securityScore?.score).toBeLessThan(100);
    expect(report.pages[0].errorCount).toBe(0);
    expect(report.pages[0].score).toBe(100);
  });

  it('publishes v11.1 and real sandbox scoping hooks in Portal template', () => {
    const portal = buildPortalHtml('/*b*/', 'javascript:void(0)');
    expect(portal).toContain('v12.0');
    expect(portal).toContain('setScopeElement');
    expect(portal).toContain('__wcagInitialScopeElement');
  });
});
