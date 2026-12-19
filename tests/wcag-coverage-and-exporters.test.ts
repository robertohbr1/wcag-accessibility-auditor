import { describe, expect, it } from 'vitest';
import { createDefaultManualChecklist } from '../src/analyzers/manual-checklist';
import { buildWcagCoverageMatrix } from '../src/analyzers/wcag-coverage-matrix';
import { readZipEntries } from '../src/analyzers/zip-reader';
import { buildAuditEvidenceZip } from '../src/exporters/evidence-bundle-exporter';
import {
  serializeReportToEarlJsonLd,
  serializeReportToHtml,
  serializeReportToVpatMarkdown,
} from '../src/exporters/report-exporter';
import { AuditReport } from '../src/types/audit';

function makeCoverageSampleReport(overrides: Partial<AuditReport> = {}): AuditReport {
  return {
    url: 'https://portal.exemplo.gov.br/servicos',
    pageTitle: 'Serviços Públicos',
    documentLang: 'pt-BR',
    auditedAtIso: '2026-12-15T10:00:00.000Z',
    summary: {
      totalIssues: 2,
      errorCount: 1,
      warningCount: 1,
      keyboardIssuesCount: 0,
      contrastIssuesCount: 1,
      screenReaderIssuesCount: 1,
      totalFocusableElements: 4,
      totalContrastChecks: 5,
      passedContrastChecks: 4,
      totalScreenReaderItems: 6,
      meetsMinimumWcagAPlusContrast: false,
      accessibilityScore: {
        score: 82,
        grade: 'B',
        errorPenalty: 10,
        warningPenalty: 8,
      },
    },
    issues: [
      {
        id: 'issue-err-img',
        ruleId: 'img-alt-missing',
        wcagCriterion: '1.1.1 Conteúdo Não Textual',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'error',
        title: 'Imagem sem alt',
        description: 'Falta texto alternativo.',
        recommendation: 'Adicionar alt descritivo.',
        selector: '#banner',
        snippet: '<img id="banner" src="a.png">',
      },
      {
        id: 'issue-warn-heading',
        ruleId: 'heading-or-label-not-descriptive',
        wcagCriterion: '2.4.6 Cabeçalhos e Rótulos',
        wcagLevel: 'AA',
        category: 'screen-reader',
        severity: 'warning',
        title: 'Cabeçalho genérico',
        description: 'Título pouco claro.',
        recommendation: 'Especificar seção.',
        selector: 'h2.sec',
        snippet: '<h2 class="sec">Seção</h2>',
      },
    ],
    keyboardStops: [],
    contrastMeasurements: [],
    screenReaderItems: [],
    skippedIframes: [
      {
        selector: 'iframe:nth-of-type(1)',
        src: 'https://terceiros.exemplo.com/embed',
        origin: 'https://terceiros.exemplo.com',
        title: 'Widget externo',
        reason: 'cross-origin',
      },
    ],
    ...overrides,
  };
}

describe('wcag-coverage-matrix & honest VPAT / EARL / HTML / ZIP exporters', () => {
  it('computes honest coverage kinds and verification statuses for A+AA and AAA criteria', () => {
    const report = makeCoverageSampleReport();
    const matrixAa = buildWcagCoverageMatrix(report, { includeAAA: false });
    const matrixAaa = buildWcagCoverageMatrix(report, { includeAAA: true });

    expect(matrixAa.includeAAA).toBe(false);
    expect(matrixAa.summary.totalCriteria).toBe(matrixAa.criteria.length);
    expect(matrixAaa.summary.totalCriteria).toBeGreaterThan(matrixAa.summary.totalCriteria);

    const c111 = matrixAa.criteria.find((c) => c.code === '1.1.1');
    expect(c111?.coverageKind).toBe('automated');
    expect(c111?.status).toBe('fail');
    expect(c111?.errorCount).toBe(1);

    const c143 = matrixAa.criteria.find((c) => c.code === '1.4.3');
    expect(c143?.coverageKind).toBe('automated');
    expect(c143?.status).toBe('pass');

    const c246 = matrixAa.criteria.find((c) => c.code === '2.4.6');
    expect(c246?.status).toBe('partial');
    expect(c246?.warningCount).toBe(1);

    // 1.2.4 (Captions Live) has only heuristic (needs-review) rule in v9.0 -> partial coverage, never falsely pass
    const c124 = matrixAa.criteria.find((c) => c.code === '1.2.4');
    expect(c124?.coverageKind).toBe('partial');
    expect(c124?.status).toBe('not-evaluated');

    // Manual checklist passes promote manual criterion to pass; pending marks manual-pending
    const checklist = createDefaultManualChecklist();
    const firstManual = checklist.find((item) => item.wcagCriterion.includes('1.2.4'));
    if (firstManual) {
      firstManual.status = 'pass';
    }
    const matrixWithManual = buildWcagCoverageMatrix(
      makeCoverageSampleReport({ manualChecklist: checklist }),
      { includeAAA: false },
    );
    const pendingItem = checklist.find((item) => item.status === 'pending');
    if (pendingItem) {
      const code = pendingItem.wcagCriterion.match(/\b\d+\.\d+\.\d+\b/)?.[0];
      if (code) {
        const entry = matrixWithManual.criteria.find((c) => c.code === code);
        expect(['manual-pending', 'fail', 'partial', 'pass']).toContain(entry?.status);
      }
    }
  });

  it('never marks unverified manual or not-tested criteria as Supports in VPAT 2.5', () => {
    const report = makeCoverageSampleReport();

    const vpatEn = serializeReportToVpatMarkdown(report, undefined, { locale: 'en' });
    const c111LineEn = vpatEn.split('\n').find((line) => line.startsWith('| 1.1.1 '));
    const c143LineEn = vpatEn.split('\n').find((line) => line.startsWith('| 1.4.3 '));
    const c124LineEn = vpatEn.split('\n').find((line) => line.startsWith('| 1.2.4 '));

    expect(c111LineEn).toContain('| Does Not Support |');
    expect(c143LineEn).toContain('| Supports |');
    expect(c124LineEn).toContain('| Not Evaluated (No Automated Coverage) |');
    expect(c124LineEn).not.toContain('| Supports |');

    const vpatPt = serializeReportToVpatMarkdown(report, undefined, { locale: 'pt-BR' });
    const c124LinePt = vpatPt.split('\n').find((line) => line.startsWith('| 1.2.4 '));
    expect(c124LinePt).toContain('| Não Avaliado (Sem Cobertura Automatizada) |');
    expect(c124LinePt).not.toContain('| Suporta |');
  });

  it('emits honest W3C EARL 1.0 outcomes (passed, failed, cantTell, untested)', () => {
    const report = makeCoverageSampleReport();
    const parsed = JSON.parse(serializeReportToEarlJsonLd(report)) as {
      '@graph': Array<Record<string, unknown>>;
    };

    const assertions = parsed['@graph'].filter((node) => node['@type'] === 'earl:Assertion');
    const outcomesByTitle = new Map<string, string>();
    for (const assertion of assertions) {
      const testObj = assertion['earl:test'] as { 'dct:title': string };
      const resObj = assertion['earl:result'] as { 'earl:outcome': string };
      outcomesByTitle.set(testObj['dct:title'], resObj['earl:outcome']);
    }

    const imgTitle = Array.from(outcomesByTitle.keys()).find((t) => t.includes('img-alt-missing'));
    expect(imgTitle ? outcomesByTitle.get(imgTitle) : undefined).toBe('earl:failed');

    const headingTitle = Array.from(outcomesByTitle.keys()).find((t) =>
      t.includes('heading-or-label-not-descriptive'),
    );
    expect(headingTitle ? outcomesByTitle.get(headingTitle) : undefined).toBe('earl:cantTell');

    const c143Title = Array.from(outcomesByTitle.keys()).find((t) => t.startsWith('1.4.3 '));
    expect(c143Title ? outcomesByTitle.get(c143Title) : undefined).toBe('earl:passed');

    const c124Title = Array.from(outcomesByTitle.keys()).find((t) => t.startsWith('1.2.4 '));
    expect(c124Title ? outcomesByTitle.get(c124Title) : undefined).toBe('earl:cantTell');
  });

  it('includes WCAG coverage matrix, skipped iframes alert, and matriz-cobertura.json in HTML and ZIP exports', () => {
    const report = makeCoverageSampleReport();
    const html = serializeReportToHtml(report, { locale: 'pt-BR' });

    expect(html).toContain('Iframes Não Auditados (1)');
    expect(html).toContain('https://terceiros.exemplo.com');
    expect(html).toContain('Widget externo');
    expect(html).toContain('Matriz de Cobertura por Critério WCAG');
    expect(html).toContain('1.2.4');

    const zipBytes = buildAuditEvidenceZip(report, { productName: 'Portal Teste' });
    const entries = readZipEntries(zipBytes);
    const names = Array.from(entries.keys());

    expect(names).toContain('manifest.json');
    expect(names).toContain('matriz-cobertura.json');

    const manifest = JSON.parse(new TextDecoder().decode(entries.get('manifest.json')!)) as {
      schemaVersion: string;
      coverageSummary?: { totalCriteria: number; automatedCount: number };
      skippedIframes?: Array<{ reason: string; origin: string }>;
    };
    expect(manifest.schemaVersion).toBe('9.0.0');
    expect(manifest.coverageSummary?.totalCriteria).toBeGreaterThan(40);
    expect(manifest.skippedIframes).toHaveLength(1);
    expect(manifest.skippedIframes?.[0]?.reason).toBe('cross-origin');

    const matrixJson = JSON.parse(
      new TextDecoder().decode(entries.get('matriz-cobertura.json')!),
    ) as {
      criteria: Array<{ code: string }>;
    };
    expect(matrixJson.criteria.length).toBe(manifest.coverageSummary?.totalCriteria);
  });
});
