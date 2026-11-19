import { describe, expect, it } from 'vitest';
import {
  evaluateAuditGate,
  formatCiSummary,
  runAccessibilityAudit,
  serializeReportToJson,
  type AuditIssue,
  type AuditReport,
} from '../src/lib';

function makeIssue(overrides: Partial<AuditIssue>): AuditIssue {
  return {
    id: 'issue-1',
    ruleId: 'img-alt-missing',
    wcagCriterion: '1.1.1 Conteúdo Não Textual',
    wcagLevel: 'A',
    category: 'screen-reader',
    severity: 'error',
    title: 'Imagem sem alt',
    description: 'Falta alt.',
    recommendation: 'Adicione alt.',
    selector: '#img-1',
    snippet: '<img id="img-1">',
    ...overrides,
  };
}

function makeReport(issues: AuditIssue[]): AuditReport {
  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  return {
    url: 'https://intranet.empresa.local/portal',
    pageTitle: 'Portal CI',
    documentLang: 'pt-BR',
    auditedAtIso: '2026-11-19T12:00:00.000Z',
    summary: {
      totalIssues: issues.length,
      errorCount,
      warningCount,
      keyboardIssuesCount: issues.filter((i) => i.category === 'keyboard').length,
      contrastIssuesCount: issues.filter((i) => i.category === 'contrast').length,
      screenReaderIssuesCount: issues.filter((i) => i.category === 'screen-reader').length,
      totalFocusableElements: 3,
      totalContrastChecks: 2,
      passedContrastChecks: 2,
      totalScreenReaderItems: 3,
      meetsMinimumWcagAPlusContrast: errorCount === 0,
    },
    issues,
    keyboardStops: [],
    contrastMeasurements: [],
    screenReaderItems: [],
  };
}

describe('ci-gate and programmatic src/lib API', () => {
  it('evaluates maxErrors, maxWarnings, and ignoredRuleIds accurately', () => {
    const report = makeReport([
      makeIssue({ id: 'e1', ruleId: 'img-alt-missing', severity: 'error' }),
      makeIssue({ id: 'w1', ruleId: 'page-missing-h1', severity: 'warning' }),
      makeIssue({ id: 'w2', ruleId: 'redundant-title-attribute', severity: 'warning' }),
    ]);

    const failedDefault = evaluateAuditGate(report);
    expect(failedDefault.passed).toBe(false);
    expect(failedDefault.effectiveErrorCount).toBe(1);
    expect(failedDefault.effectiveWarningCount).toBe(2);

    const failedWarnings = evaluateAuditGate(report, { maxErrors: 1, maxWarnings: 1 });
    expect(failedWarnings.passed).toBe(false);
    expect(failedWarnings.reasons.some((r) => r.includes('Avisos'))).toBe(true);

    const passedWithIgnore = evaluateAuditGate(report, {
      maxErrors: 0,
      maxWarnings: 1,
      ignoredRuleIds: ['img-alt-missing', 'redundant-title-attribute'],
    });
    expect(passedWithIgnore.passed).toBe(true);
    expect(passedWithIgnore.ignoredIssuesCount).toBe(2);
    expect(passedWithIgnore.effectiveErrorCount).toBe(0);
    expect(passedWithIgnore.effectiveWarningCount).toBe(1);
  });

  it('detects regressions when failOnNewIssues is enabled against a baseline report', () => {
    const baseline = makeReport([
      makeIssue({ id: 'b1', ruleId: 'img-alt-missing', selector: '#logo' }),
    ]);
    const sameIssues = makeReport([
      makeIssue({ id: 'c1', ruleId: 'img-alt-missing', selector: '#logo' }),
    ]);
    const regressed = makeReport([
      makeIssue({ id: 'c1', ruleId: 'img-alt-missing', selector: '#logo' }),
      makeIssue({ id: 'c2', ruleId: 'button-name-missing', selector: '#save-btn' }),
    ]);

    const okResult = evaluateAuditGate(sameIssues, {
      maxErrors: 5,
      baselineReport: baseline,
      failOnNewIssues: true,
    });
    expect(okResult.passed).toBe(true);
    expect(okResult.newIssuesCount).toBe(0);

    const failResult = evaluateAuditGate(regressed, {
      maxErrors: 5,
      baselineReport: baseline,
      failOnNewIssues: true,
    });
    expect(failResult.passed).toBe(false);
    expect(failResult.newIssuesCount).toBe(1);
    expect(failResult.reasons[0]).toContain('1 novo(s)');
  });

  it('throws descriptive errors for invalid maxErrors or maxWarnings thresholds', () => {
    const report = makeReport([]);
    expect(() => evaluateAuditGate(report, { maxErrors: -1 })).toThrow(/-1.*Expected/);
    expect(() => evaluateAuditGate(report, { maxWarnings: 1.5 })).toThrow(/1\.5.*Expected/);
    expect(() => evaluateAuditGate(report, { maxErrors: Number.NaN })).toThrow(/NaN.*Expected/);
  });

  it('formats CI summary cleanly and exposes core API via src/lib', () => {
    const report = makeReport([makeIssue({ ruleId: 'img-alt-missing', severity: 'error' })]);
    const gate = evaluateAuditGate(report, { maxErrors: 0 });
    const summary = formatCiSummary(report, gate);

    expect(summary).toContain('[FAIL] Portal CI');
    expect(summary).toContain('Erros: 1 | Avisos: 0');
    expect(summary).toContain('img-alt-missing (1x)');
    expect(typeof runAccessibilityAudit).toBe('function');
    expect(typeof serializeReportToJson).toBe('function');
  });
});
