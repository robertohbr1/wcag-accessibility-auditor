import { describe, expect, it, vi } from 'vitest';
import { parseCliArgs } from '../scripts/audit-cli';
import { runAccessibilityAudit } from '../src/analyzers/audit-runner';
import {
  aggregatePortfolioResults,
  parsePortfolioConfigJson,
} from '../src/analyzers/portfolio-aggregator';
import { buildWcagEmSamplingPlan, parseSitemapXml } from '../src/analyzers/wcag-em-sampler';
import { serializePortfolioToHtmlDashboard } from '../src/exporters/portfolio-dashboard-exporter';
import {
  buildActionableTickets,
  serializeTicketsToAzureDevOpsCsv,
  serializeTicketsToGitLabCsv,
  serializeTicketsToJiraCsv,
} from '../src/exporters/ticket-exporter';
import { serializeToWcagEmReportToolJson } from '../src/exporters/wcag-em-exporter';
import { VisualOverlayRenderer } from '../src/ui/overlay-renderer';
import { AuditorPanelRenderer } from '../src/ui/panel-renderer';

describe('v9.0 P3: WCAG-EM/sitemap, Portfolio, Jira/Azure/GitLab tickets, CLI & Content Editor Mode', () => {
  it('parses sitemap XML, builds structured+random WCAG-EM sample, and exports WCAG-EM JSON-LD', () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
      <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
        <url><loc>https://portal.gov.br/</loc></url>
        <url><loc>https://portal.gov.br/acessibilidade</loc></url>
        <url><loc>https://portal.gov.br/login</loc></url>
        <url><loc>https://portal.gov.br/busca</loc></url>
        <url><loc>https://portal.gov.br/noticias/edital-1</loc></url>
        <url><loc>https://portal.gov.br/contato</loc></url>
        <url><loc>https://externo.com/ignorar</loc></url>
      </urlset>`;
    const urls = parseSitemapXml(xml, 'https://portal.gov.br');
    expect(urls).toHaveLength(6);

    const plan = buildWcagEmSamplingPlan('https://portal.gov.br/', urls, {
      sitemapUrl: 'https://portal.gov.br/sitemap.xml',
      randomSampleSize: 1,
      seed: 7,
    });
    expect(plan.structuredSample.some((p) => p.pageType === 'home')).toBe(true);
    expect(plan.structuredSample.some((p) => p.pageType === 'login')).toBe(true);
    expect(plan.structuredSample.some((p) => p.pageType === 'search')).toBe(true);
    expect(plan.structuredSample.some((p) => p.pageType === 'accessibility')).toBe(true);

    document.documentElement.setAttribute('lang', 'pt-BR');
    document.head.innerHTML = '<title>Home</title>';
    document.body.innerHTML = '<main><h1>Portal</h1></main>';
    const report = runAccessibilityAudit(document, window);
    const wcagEmJson = JSON.parse(
      serializeToWcagEmReportToolJson(report, plan, { commissioner: 'Prefeitura' }),
    );
    expect(wcagEmJson['@context']).toBe('https://www.w3.org/TR/WCAG-EM/');
    expect(wcagEmJson.selectSample.structuredSample.length).toBeGreaterThanOrEqual(4);
  });

  it('aggregates portfolio rankings by unit/secretaria and renders HTML dashboard', () => {
    const cfg = parsePortfolioConfigJson(
      JSON.stringify({
        title: 'Portfólio Estadual',
        sites: [
          { id: 's1', name: 'Portal Saúde', unit: 'SES', reportPath: './saude.json', owner: 'Ana' },
          { id: 's2', name: 'Portal Fazenda', unit: 'SEFAZ', url: 'https://fazenda.gov.br' },
        ],
      }),
    );
    expect(cfg.sites).toHaveLength(2);

    const portfolio = aggregatePortfolioResults(cfg.title, [
      {
        id: 's1',
        name: 'Portal Saúde',
        unit: 'SES',
        url: 'https://saude.gov.br',
        owner: 'Ana',
        score: 94,
        grade: 'A',
        usabilityScore: 90,
        errorCount: 0,
        warningCount: 3,
        usabilityIssuesCount: 1,
        auditedAtIso: '2026-12-19T10:00:00.000Z',
      },
      {
        id: 's2',
        name: 'Portal Fazenda',
        unit: 'SEFAZ',
        url: 'https://fazenda.gov.br',
        score: 68,
        grade: 'C',
        usabilityScore: 76,
        errorCount: 3,
        warningCount: 1,
        usabilityIssuesCount: 4,
        auditedAtIso: '2026-12-19T10:00:00.000Z',
      },
    ]);

    expect(portfolio.unitRankings[0].unit).toBe('SES');
    expect(portfolio.averageScore).toBe(81);
    const html = serializePortfolioToHtmlDashboard(portfolio);
    expect(html).toContain('Ranking por Unidade / Secretaria');
    expect(html).toContain('Portal Saúde');
    expect(html).toContain('Ana');
  });

  it('exports Jira, Azure DevOps and GitLab CSV tickets grouping Template Global issues', () => {
    document.documentElement.setAttribute('lang', 'pt-BR');
    document.head.innerHTML = '<title>Template</title>';
    document.body.innerHTML = `
      <header><img id="logo" src="logo.png"></header>
      <main><h1>Home</h1><button id="empty-btn" type="button"></button></main>
    `;
    const report = runAccessibilityAudit(document, window);
    const tickets = buildActionableTickets(report, {
      totalRawIssues: 5,
      uniqueTemplateClustersCount: 1,
      deduplicatedTemplateOccurrences: 4,
      pageSpecificIssuesCount: 1,
      deduplicationSavingsPercent: 60,
      templateFindings: [
        {
          key: 'k1',
          ruleId: 'img-alt-missing',
          title: 'Imagem sem alt',
          severity: 'error',
          wcagCriterion: '1.1.1',
          region: 'header',
          normalizedSelector: 'header #logo',
          affectedPagesCount: 8,
          affectedUrls: ['https://portal.local/'],
          impactStatement: '8 páginas',
        },
      ],
      pageSpecificFindings: [],
    });

    const logoTicket = tickets.find((t) => t.ruleId === 'img-alt-missing');
    expect(logoTicket?.isTemplateGlobal).toBe(true);
    expect(logoTicket?.affectedPagesCount).toBe(8);
    expect(logoTicket?.title).toContain('[Template Global]');

    expect(serializeTicketsToJiraCsv(tickets, 'GOV')).toContain('"GOV"');
    expect(serializeTicketsToAzureDevOpsCsv(tickets, 'Portal\\A11y')).toContain('"Portal\\A11y"');
    expect(serializeTicketsToGitLabCsv(tickets)).toContain('template-global');
  });

  it('parses statement and portfolio CLI commands and supports Content Editor Mode in AuditorPanelRenderer', () => {
    const stmt = parseCliArgs([
      'statement',
      './relatorio.json',
      '--org',
      'Prefeitura',
      '--product',
      'Portal',
      '--out-md',
      './decl.md',
    ]);
    expect(stmt.mode).toBe('statement');

    const pf = parseCliArgs([
      'portfolio',
      './portfolio.json',
      '--min-score',
      '80',
      '--out-html',
      './pf.html',
    ]);
    expect(pf.mode).toBe('portfolio');

    document.documentElement.setAttribute('lang', 'pt-BR');
    document.head.innerHTML = '<meta charset="utf-8"><title>CMS</title>';
    document.body.innerHTML = `
      <main>
        <h1>Notícia</h1>
        <img id="foto" src="foto.jpg" width="100" height="80">
        <div role="button" id="code-issue">Ação técnica</div>
      </main>
    `;
    const report = runAccessibilityAudit(document, window);

    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    document.body.appendChild(host);
    const overlay = new VisualOverlayRenderer(document, window, shadow);
    const panel = new AuditorPanelRenderer(
      document,
      shadow,
      overlay,
      { showKeyboardOrder: false, showIssueHighlights: false, showScreenReaderBadges: false },
      {
        onRevalidate: vi.fn(),
        onClose: vi.fn(),
        onVisibilityChange: vi.fn(),
        onVisionModeChange: vi.fn(),
      },
    );
    panel.render(report);

    expect(shadow.querySelector('[data-focus-key="filter-cat-usability"]')).not.toBeNull();
    const editorBtn = shadow.querySelector(
      '[data-focus-key="filter-content-editor"]',
    ) as HTMLButtonElement | null;
    expect(editorBtn).not.toBeNull();
    editorBtn!.click();

    const cardsText = shadow.textContent || '';
    expect(cardsText).toContain('1/2 · 1 filtro(s)');
    expect(cardsText).toContain('Imagem <img> sem atributo alt');
    expect(cardsText).not.toContain('Ação técnica');
    host.remove();
  });
});
