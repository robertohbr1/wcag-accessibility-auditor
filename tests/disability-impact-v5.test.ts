import { describe, expect, it, vi } from 'vitest';
import { runAccessibilityAudit } from '../src/analyzers/audit-runner';
import { evaluateAuditGate } from '../src/analyzers/ci-gate';
import {
  ALL_DISABILITY_GROUPS,
  formatDisabilityGroupLabel,
} from '../src/analyzers/disability-impact-metadata';
import {
  resolveRuleUserImpact,
  summarizeImpactByEn301549Clause,
} from '../src/analyzers/disability-impact-registry';
import { formatMarkdownPrSummary } from '../src/exporters/pr-summary-exporter';
import {
  serializeReportToCsv,
  serializeReportToHtml,
  serializeReportToSarif,
  serializeReportToVpatMarkdown,
} from '../src/exporters/report-exporter';
import { serializeTrendToHtmlDashboard } from '../src/exporters/trend-dashboard-exporter';
import { VisualOverlayRenderer } from '../src/ui/overlay-renderer';
import { AuditorPanelRenderer } from '../src/ui/panel-renderer';

describe('Explicit Disability Impact (EN 301 549 Clause 4.2) across audit, UI & exporters', () => {
  it('enriches AuditIssue with explicit disability groups, intensity, ATs, and howItAffects', () => {
    document.documentElement.setAttribute('lang', 'pt-BR');
    document.head.innerHTML = '<title>Teste Impacto</title>';
    document.body.innerHTML = `
      <main>
        <h1>Título</h1>
        <img id="foto" src="foto.jpg">
        <button id="btn-vazio" type="button"></button>
        <video id="vid" src="a.mp4" controls></video>
      </main>
    `;

    const report = runAccessibilityAudit(document, window);
    const imgIssue = report.issues.find((i) => i.ruleId === 'img-alt-missing');
    const btnIssue = report.issues.find((i) => i.ruleId === 'button-name-missing');
    const capIssue = report.issues.find((i) => i.ruleId === 'media-captions-missing');

    expect(imgIssue?.affectedDisabilities?.[0]).toEqual({
      group: 'blind-screen-reader',
      intensity: 'blocks',
      en301549Clause: '4.2.1',
    });
    expect(imgIssue?.assistiveTechnologies).toContain('screen-reader');
    expect(imgIssue?.userImpactSummary).toContain('NVDA');

    expect(btnIssue?.affectedDisabilities?.some((d) => d.group === 'speech-voice-control')).toBe(
      true,
    );
    expect(btnIssue?.assistiveTechnologies).toContain('voice-control');

    expect(capIssue?.affectedDisabilities?.some((d) => d.group === 'deaf-hard-of-hearing')).toBe(
      true,
    );
    expect(capIssue?.affectedDisabilities?.some((d) => d.group === 'blind-screen-reader')).toBe(
      false,
    );

    const summaries = summarizeImpactByEn301549Clause(report.issues);
    expect(summaries).toHaveLength(ALL_DISABILITY_GROUPS.length);
    expect(summaries.find((s) => s.clause === '4.2.1')?.blocksCount).toBeGreaterThanOrEqual(2);
    expect(summaries.find((s) => s.clause === '4.2.4')?.blocksCount).toBeGreaterThanOrEqual(1);
    expect(summaries.find((s) => s.clause === '4.2.6')?.blocksCount).toBeGreaterThanOrEqual(1);
  });

  it('localizes labels cleanly in pt-BR, en, and es and exposes disability filter + cards in Panel UI', () => {
    expect(formatDisabilityGroupLabel('speech-voice-control', 'en', true)).toBe('Voice / Speech');
    expect(formatDisabilityGroupLabel('limited-reach', 'es', true)).toBe('Alcance Limitado');

    document.documentElement.setAttribute('lang', 'pt-BR');
    document.head.innerHTML = '<title>Teste Painel</title>';
    document.body.innerHTML = `
      <main>
        <h1>Painel</h1>
        <img id="img1" src="a.png">
        <video id="vid1" src="v.mp4" controls></video>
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
      {
        showKeyboardOrder: false,
        showIssueHighlights: false,
        showScreenReaderBadges: false,
      },
      {
        onRevalidate: vi.fn(),
        onClose: vi.fn(),
        onVisibilityChange: vi.fn(),
        onVisionModeChange: vi.fn(),
      },
    );

    panel.render(report);
    expect(shadow.textContent).toContain('Como isso afeta:');
    expect(shadow.textContent).toContain('Tecnologias assistivas:');
    expect(shadow.querySelector('.pill-impact-blocks')).not.toBeNull();

    const disabilitySelect = shadow.querySelector(
      '[data-focus-key="filter-disability"]',
    ) as HTMLSelectElement;
    expect(disabilitySelect).not.toBeNull();
    disabilitySelect.value = 'deaf-hard-of-hearing';
    disabilitySelect.dispatchEvent(new Event('change', { bubbles: true }));

    const filteredCards = shadow.querySelectorAll('.item-card');
    expect(filteredCards.length).toBeGreaterThanOrEqual(1);
    expect(shadow.textContent).toContain('Surdez');
    expect(shadow.textContent).not.toContain('img#img1');
  });

  it('renders human disability labels, chart, filters, and Clause 4 table across HTML, VPAT, SARIF, PR, Trend, and CSV', () => {
    document.documentElement.setAttribute('lang', 'pt-BR');
    document.head.innerHTML = '<title>Portal</title>';
    document.body.innerHTML = `
      <main>
        <h1>Portal</h1>
        <img id="logo" src="logo.png">
        <button id="b-icon" type="button"></button>
      </main>
    `;
    const report = runAccessibilityAudit(document, window);
    const gate = evaluateAuditGate(report, { maxErrors: 0 });

    const html = serializeReportToHtml(report, { locale: 'pt-BR', profile: 'en-301-549' });
    expect(html).toContain('Impacto por Deficiência (EN 301 549 — Cláusula 4.2)');
    expect(html).toContain('id="issue-disability-filter"');
    expect(html).toContain('data-disabilities=');
    expect(html).toContain('Como isso afeta:');
    expect(html).not.toContain('<td>blind-screen-reader');

    const vpat = serializeReportToVpatMarkdown(report, 'Portal', {
      locale: 'pt-BR',
      profile: 'en-301-549',
    });
    expect(vpat).toContain('EN 301 549 Cláusula 4 — Declarações de Desempenho Funcional');
    expect(vpat).toContain('4.2.1 Uso sem visão');
    expect(vpat).toContain('4.2.6 Uso sem capacidade vocal');
    expect(vpat).toContain('| Não Suporta |');

    const sarif = JSON.parse(serializeReportToSarif(report)) as {
      runs: Array<{
        tool: {
          driver: {
            version: string;
            rules: Array<{ properties: { tags: string[]; affectedDisabilities: unknown[] } }>;
          };
        };
        results: Array<{
          properties: {
            affectedDisabilities: unknown[];
            assistiveTechnologies: string[];
            userImpactSummary: string;
          };
        }>;
      }>;
    };
    expect(sarif.runs[0].tool.driver.version).toBe('5.0.0');
    expect(sarif.runs[0].tool.driver.rules[0].properties.tags).toContain('en-301-549-4.2.1');
    expect(sarif.runs[0].results[0].properties.affectedDisabilities.length).toBeGreaterThan(0);
    expect(sarif.runs[0].results[0].properties.userImpactSummary.length).toBeGreaterThan(10);

    const pr = formatMarkdownPrSummary(report, gate, { locale: 'pt-BR' });
    expect(pr).toContain('Impacto por Deficiência (EN 301 549 — Cláusula 4.2)');
    expect(pr).toContain('Cegueira (Bloqueia)');

    const trendHtml = serializeTrendToHtmlDashboard([report], { locale: 'pt-BR' });
    expect(trendHtml).toContain('Cegueira (Bloqueia)');
    expect(trendHtml).not.toContain('<td>blind-screen-reader');

    const csv = serializeReportToCsv(report);
    expect(csv).toContain('Deficiencias_Afetadas;Tecnologias_Assistivas;Como_Afeta');
    expect(csv).toContain('[4.2.1]');

    const fallback = resolveRuleUserImpact('custom-external-rule', '2.3.1', 'keyboard');
    expect(fallback.affectedUsers[0].group).toBe('photosensitive-vestibular');
  });
});
