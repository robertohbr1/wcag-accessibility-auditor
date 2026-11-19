import { describe, expect, it } from 'vitest';
import {
  serializeReportToCsv,
  serializeReportToHtml,
  serializeReportToJson,
} from '../src/exporters/report-exporter';
import { AuditReport } from '../src/types/audit';

function createSampleReport(): AuditReport {
  return {
    url: 'https://intranet.empresa.local/rh',
    pageTitle: 'Portal de RH <Interno>',
    documentLang: 'pt-BR',
    auditedAtIso: '2026-11-18T12:00:00.000Z',
    summary: {
      totalIssues: 1,
      errorCount: 1,
      warningCount: 0,
      keyboardIssuesCount: 0,
      contrastIssuesCount: 1,
      screenReaderIssuesCount: 0,
      totalFocusableElements: 2,
      totalContrastChecks: 1,
      passedContrastChecks: 0,
      totalScreenReaderItems: 2,
      meetsMinimumWcagAPlusContrast: false,
    },
    issues: [
      {
        id: 'contrast-1',
        ruleId: 'color-contrast-minimum',
        wcagCriterion: '1.4.3 Contraste (Mínimo)',
        wcagLevel: 'AA',
        wcagUrl: 'https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html',
        category: 'contrast',
        severity: 'error',
        title: 'Contraste insuficiente (2.50:1 — mínimo 4.5:1)',
        description: 'Texto cinza sobre branco; linha com "aspas".',
        recommendation: 'Escurecer a cor do texto.',
        suggestedColorHex: '#595959',
        fixExample: {
          before: 'color: #999999;',
          after: 'color: #595959;',
        },
        selector: '#aviso',
        snippet: '<p id="aviso">Aviso</p>',
        elementRef: document.createElement('p'),
      },
    ],
    keyboardStops: [
      {
        order: 1,
        tabIndex: 0,
        tagName: 'a',
        role: 'link',
        accessibleName: 'Início',
        selector: '#nav-home',
        snippet: '<a id="nav-home" href="/">Início</a>',
        box: { top: 10, left: 10, width: 50, height: 20, right: 60, bottom: 30 },
        hasOrderAnomaly: false,
        hasFocusIndicatorWarning: false,
        elementRef: document.createElement('a'),
      },
    ],
    contrastMeasurements: [
      {
        elementSelector: '#aviso',
        elementSnippet: '<p id="aviso">Aviso</p>',
        textSample: 'Aviso importante',
        foregroundHex: '#999999',
        backgroundHex: '#FFFFFF',
        contrastRatio: 2.85,
        requiredRatio: 4.5,
        fontSizePx: 14,
        fontWeight: 400,
        isLargeText: false,
        passed: false,
        box: { top: 40, left: 10, width: 100, height: 20, right: 110, bottom: 60 },
        elementRef: document.createElement('p'),
      },
    ],
    screenReaderItems: [
      {
        order: 1,
        category: 'link',
        role: 'link',
        accessibleName: 'Início',
        announcementPreview: 'Link: "Início"',
        selector: '#nav-home',
        snippet: '<a id="nav-home" href="/">Início</a>',
        box: { top: 10, left: 10, width: 50, height: 20, right: 60, bottom: 30 },
        hasIssue: false,
        elementRef: document.createElement('a'),
      },
    ],
  };
}

describe('report-exporter', () => {
  it('serializes report to valid JSON stripping DOM element references', () => {
    const json = serializeReportToJson(createSampleReport());
    const parsed = JSON.parse(json) as {
      issues: Array<Record<string, unknown>>;
      keyboardStops: Array<Record<string, unknown>>;
    };

    expect(parsed.issues).toHaveLength(1);
    expect(parsed.issues[0].elementRef).toBeUndefined();
    expect(parsed.keyboardStops[0].elementRef).toBeUndefined();
  });

  it('serializes report to UTF-8 BOM CSV escaping quotes properly and including remediation columns', () => {
    const csv = serializeReportToCsv(createSampleReport());
    expect(csv.startsWith('\uFEFFID;Categoria;Criterio_WCAG')).toBe(true);
    expect(csv).toContain('Cor_Sugerida;Exemplo_Correcao;Link_WCAG');
    expect(csv).toContain('""aspas""');
    expect(csv).toContain('1.4.3 Contraste (Mínimo)');
    expect(csv).toContain('#595959');
    expect(csv).toContain('https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html');
  });

  it('serializes report to self-contained interactive HTML with solutions, filters, and no 120-item truncation', () => {
    const report = createSampleReport();
    report.contrastMeasurements = Array.from({ length: 130 }, (_, idx) => ({
      elementSelector: `#item-${idx + 1}`,
      elementSnippet: `<p id="item-${idx + 1}">Texto ${idx + 1}</p>`,
      textSample: `Amostra única ${idx + 1}`,
      foregroundHex: '#999999',
      backgroundHex: '#FFFFFF',
      contrastRatio: 2.85,
      requiredRatio: 4.5,
      fontSizePx: 14,
      fontWeight: 400,
      isLargeText: false,
      passed: false,
      suggestedForegroundHex: '#595959',
      suggestedContrastRatio: 7.0,
      box: { top: 40, left: 10, width: 100, height: 20, right: 110, bottom: 60 },
      elementRef: document.createElement('p'),
    }));

    const html = serializeReportToHtml(report);
    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('Portal de RH &lt;Interno&gt;');
    expect(html).toContain('#aviso');
    expect(html).toContain('&lt;p id=&quot;aviso&quot;&gt;Aviso&lt;/p&gt;');
    expect(html).toContain('Contraste insuficiente');
    expect(html).toContain('REPROVADO (1 erro(s) e 0 aviso(s))');
    expect(html).toContain('color: #595959;');
    expect(html).toContain('https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html');
    expect(html).toContain('data-issue-sev="error"');
    expect(html).toContain('id="toggle-group-btn"');
    expect(html).toContain('id="issues-grouped-wrap"');
    expect(html).toContain('data-contrast-filter="fail"');
    expect(html).toContain('Amostra única 130');
  });
});
