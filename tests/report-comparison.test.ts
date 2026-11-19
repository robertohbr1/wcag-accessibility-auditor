import { describe, expect, it } from 'vitest';
import {
  compareAuditReports,
  groupIssuesByRule,
  parseAuditReportJson,
} from '../src/exporters/report-comparison';
import { AuditIssue, AuditReport } from '../src/types/audit';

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
    recommendation: 'Adicionar alt.',
    selector: '#img-1',
    snippet: '<img id="img-1">',
    ...overrides,
  };
}

function makeReport(issues: AuditIssue[], auditedAtIso = '2026-11-18T10:00:00.000Z'): AuditReport {
  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  return {
    url: 'https://intranet.empresa.local/home',
    pageTitle: 'Intranet',
    documentLang: 'pt-BR',
    auditedAtIso,
    summary: {
      totalIssues: issues.length,
      errorCount,
      warningCount,
      keyboardIssuesCount: issues.filter((i) => i.category === 'keyboard').length,
      contrastIssuesCount: issues.filter((i) => i.category === 'contrast').length,
      screenReaderIssuesCount: issues.filter((i) => i.category === 'screen-reader').length,
      totalFocusableElements: 4,
      totalContrastChecks: 5,
      passedContrastChecks: 4,
      totalScreenReaderItems: 4,
      meetsMinimumWcagAPlusContrast: errorCount === 0,
    },
    issues,
    keyboardStops: [],
    contrastMeasurements: [],
    screenReaderItems: [],
  };
}

describe('report-comparison', () => {
  it('groups issues by ruleId and orders errors first then by occurrence count', () => {
    const issues = [
      makeIssue({ id: 'w1', ruleId: 'positive-tabindex', severity: 'warning', selector: '#a' }),
      makeIssue({ id: 'w2', ruleId: 'positive-tabindex', severity: 'warning', selector: '#b' }),
      makeIssue({ id: 'w3', ruleId: 'positive-tabindex', severity: 'warning', selector: '#c' }),
      makeIssue({ id: 'e1', ruleId: 'img-alt-missing', severity: 'error', selector: '#img1' }),
      makeIssue({ id: 'e2', ruleId: 'button-name-missing', severity: 'error', selector: '#btn1' }),
      makeIssue({ id: 'e3', ruleId: 'button-name-missing', severity: 'error', selector: '#btn2' }),
    ];

    const grouped = groupIssuesByRule(issues);
    expect(grouped.map((g) => `${g.ruleId}:${g.issues.length}`)).toEqual([
      'button-name-missing:2',
      'img-alt-missing:1',
      'positive-tabindex:3',
    ]);
  });

  it('compares baseline and current reports tracking resolved, new, persisting, and duplicate keys', () => {
    const baseline = makeReport(
      [
        makeIssue({ id: 'b1', ruleId: 'img-alt-missing', selector: '#hero' }),
        makeIssue({ id: 'b2', ruleId: 'color-contrast-minimum', selector: '.note' }),
        makeIssue({ id: 'b3', ruleId: 'color-contrast-minimum', selector: '.note' }),
      ],
      '2026-11-18T09:00:00.000Z',
    );
    const current = makeReport(
      [
        makeIssue({ id: 'c1', ruleId: 'color-contrast-minimum', selector: '.note' }),
        makeIssue({
          id: 'c2',
          ruleId: 'focus-outline-suppressed',
          severity: 'warning',
          category: 'keyboard',
          selector: '#submit',
        }),
      ],
      '2026-11-19T09:00:00.000Z',
    );

    const diff = compareAuditReports(baseline, current);
    expect(diff.resolvedIssues).toHaveLength(2);
    expect(diff.persistingIssues).toHaveLength(1);
    expect(diff.newIssues).toHaveLength(1);
    expect(diff.errorDelta).toBe(-2);
    expect(diff.warningDelta).toBe(1);
  });

  it('parses valid report JSON and throws descriptive error on invalid input', () => {
    const validJson = JSON.stringify(makeReport([]));
    const parsed = parseAuditReportJson(validJson);
    expect(parsed.url).toBe('https://intranet.empresa.local/home');

    expect(() => parseAuditReportJson('{invalid')).toThrow(/Invalid audit report JSON.*Expected/);
    expect(() => parseAuditReportJson('[]')).toThrow(/object.*Expected/);
    expect(() =>
      parseAuditReportJson(JSON.stringify({ url: 'x', auditedAtIso: 'y', summary: {} })),
    ).toThrow(/errorCount.*Expected/);
  });
});
