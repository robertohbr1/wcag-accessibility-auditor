import { describe, expect, it } from 'vitest';
import { parseAuditConfigJson } from '../src/analyzers/audit-config';
import { evaluateAuditGate, formatCiSummary } from '../src/analyzers/ci-gate';
import { resolveComplianceReferences } from '../src/analyzers/compliance-profiles';
import { formatMarkdownPrSummary } from '../src/exporters/pr-summary-exporter';
import {
  serializeReportToCsv,
  serializeReportToHtml,
  serializeReportToSarif,
  serializeReportToVpatMarkdown,
} from '../src/exporters/report-exporter';
import { AuditIssue, AuditReport } from '../src/types/audit';

function makeIssue(overrides: Partial<AuditIssue>): AuditIssue {
  const criterion = overrides.wcagCriterion ?? '1.1.1 Conteúdo Não Textual';
  const ruleId = overrides.ruleId ?? 'img-alt-missing';
  const refs = resolveComplianceReferences(criterion, ruleId);
  return {
    id: 'i-1',
    ruleId,
    wcagCriterion: criterion,
    wcagLevel: 'A',
    emagRecommendation: '3.6 Fornecer alternativa em texto para as imagens do sítio',
    ...refs,
    category: 'screen-reader',
    severity: 'error',
    title: 'Imagem sem alt',
    description: 'Falta alt.',
    recommendation: 'Adicione alt.',
    selector: '#img',
    snippet: '<img id="img">',
    ...overrides,
  };
}

function makeReport(issues: AuditIssue[]): AuditReport {
  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  return {
    url: 'https://portal.gov.local/',
    pageTitle: 'Portal CI v3',
    documentLang: 'pt-BR',
    auditedAtIso: '2026-12-11T10:00:00.000Z',
    summary: {
      totalIssues: issues.length,
      errorCount,
      warningCount,
      keyboardIssuesCount: issues.filter((i) => i.category === 'keyboard').length,
      contrastIssuesCount: issues.filter((i) => i.category === 'contrast').length,
      screenReaderIssuesCount: issues.filter((i) => i.category === 'screen-reader').length,
      totalFocusableElements: 4,
      totalContrastChecks: 4,
      passedContrastChecks: 3,
      totalScreenReaderItems: 4,
      meetsMinimumWcagAPlusContrast: errorCount === 0,
    },
    issues,
    keyboardStops: [],
    contrastMeasurements: [],
    screenReaderItems: [],
  };
}

describe('CI budgets, baseline-only gate, compliance profiles & i18n exporters', () => {
  it('enforces minScore, minGrade, maxByCategory, maxByRule, and maxByLevel budgets', () => {
    const report = makeReport([
      makeIssue({
        id: 'e1',
        ruleId: 'img-alt-missing',
        category: 'screen-reader',
        wcagLevel: 'A',
        severity: 'error',
      }),
      makeIssue({
        id: 'w1',
        ruleId: 'target-size-minimum',
        category: 'keyboard',
        wcagLevel: 'AA',
        severity: 'warning',
        wcagCriterion: '2.5.8 Tamanho do Alvo (Mínimo)',
      }),
      makeIssue({
        id: 'w2',
        ruleId: 'target-size-minimum',
        category: 'keyboard',
        wcagLevel: 'AA',
        severity: 'warning',
        selector: '#b2',
        wcagCriterion: '2.5.8 Tamanho do Alvo (Mínimo)',
      }),
    ]);

    const gate = evaluateAuditGate(report, {
      maxErrors: 5,
      minScore: 95,
      minGrade: 'A',
      maxByCategory: { keyboard: 1 },
      maxByRule: { 'target-size-minimum': 1 },
      maxByLevel: { AA: 1 },
    });

    expect(gate.passed).toBe(false);
    expect(gate.score).toBe(86);
    expect(gate.grade).toBe('B');
    expect(gate.budgetViolations).toHaveLength(5);
  });

  it('supports failOnlyOnNewIssues (baseline-only) ignoring legacy errors while failing on new regressions', () => {
    const legacy = makeIssue({ id: 'old-1', ruleId: 'img-alt-missing', selector: '#legacy-logo' });
    const baseline = makeReport([legacy]);
    const sameCurrent = makeReport([legacy]);
    const regressedCurrent = makeReport([
      legacy,
      makeIssue({ id: 'new-1', ruleId: 'button-name-missing', selector: '#new-btn' }),
    ]);

    const passLegacy = evaluateAuditGate(sameCurrent, {
      maxErrors: 0,
      baselineReport: baseline,
      failOnlyOnNewIssues: true,
    });
    expect(passLegacy.passed).toBe(true);
    expect(passLegacy.effectiveErrorCount).toBe(1);
    expect(passLegacy.newIssuesCount).toBe(0);

    const failNew = evaluateAuditGate(regressedCurrent, {
      maxErrors: 0,
      baselineReport: baseline,
      failOnlyOnNewIssues: true,
    });
    expect(failNew.passed).toBe(false);
    expect(failNew.newIssuesCount).toBe(1);
  });

  it('parses extended .a11yrc.json fields with strict validation', () => {
    const cfg = parseAuditConfigJson(
      JSON.stringify({
        maxErrors: 0,
        minScore: 85,
        minGrade: 'B',
        maxByCategory: { contrast: 0 },
        maxByRule: { 'page-missing-h1': 1 },
        maxByLevel: { A: 0 },
        failOnlyOnNewIssues: true,
        includeAAA: true,
        locale: 'en',
        profile: 'en-301-549',
      }),
    );

    expect(cfg.minScore).toBe(85);
    expect(cfg.minGrade).toBe('B');
    expect(cfg.maxByCategory).toEqual({ contrast: 0 });
    expect(cfg.locale).toBe('en');
    expect(cfg.profile).toBe('en-301-549');
    expect(cfg.includeAAA).toBe(true);
  });

  it('exports localized HTML, VPAT (with AAA & EN 301 549/RGAA), CSV, SARIF, CI summary, and PR Markdown summary in en and es', () => {
    const report = makeReport([
      makeIssue({
        id: 'aaa-1',
        ruleId: 'contrast-enhanced-aaa',
        wcagCriterion: '1.4.6 Contraste (Aprimorado)',
        wcagLevel: 'AAA',
        severity: 'warning',
        category: 'contrast',
      }),
    ]);
    const gate = evaluateAuditGate(report, { maxErrors: 0 });

    const htmlEn = serializeReportToHtml(report, { locale: 'en', profile: 'en-301-549' });
    expect(htmlEn).toContain('<html lang="en">');
    expect(htmlEn).toContain('Accessibility Validation Report');
    expect(htmlEn).toContain('EN 301 549 9.1.4.6');

    const vpatEs = serializeReportToVpatMarkdown(report, 'Portal ES', {
      locale: 'es',
      profile: 'rgaa-4.1',
      includeAAA: true,
    });
    expect(vpatEs).toContain('Informe de Conformidad de Accesibilidad (VPAT 2.5 / ACR)');
    expect(vpatEs).toContain('| RGAA 4.1 |');
    expect(vpatEs).toContain('Criterios Selectivos WCAG 2.2 Nivel AAA');
    expect(vpatEs).toContain('RGAA 3.2+');

    const csv = serializeReportToCsv(report);
    expect(csv).toContain(';EN_301_549;RGAA');
    expect(csv).toContain('EN 301 549 9.1.4.6');

    const sarif = JSON.parse(serializeReportToSarif(report)) as {
      runs: Array<{
        tool: { driver: { version: string } };
        results: Array<{ properties: { en301549Clause?: string; rgaaCriterion?: string } }>;
      }>;
    };
    expect(sarif.runs[0].tool.driver.version).toBe('5.0.0');
    expect(sarif.runs[0].results[0].properties.en301549Clause).toContain('9.1.4.6');
    expect(sarif.runs[0].results[0].properties.rgaaCriterion).toContain('RGAA');

    const ciEn = formatCiSummary(report, gate, 'en');
    expect(ciEn).toContain('Errors: 0 | Warnings: 1');

    const prEn = formatMarkdownPrSummary(report, gate, {
      locale: 'en',
      profile: 'en-301-549',
      baselineReport: makeReport([]),
    });
    expect(prEn).toContain('Automated Accessibility Audit — PASSED');
    expect(prEn).toContain('Baseline comparison: 1 new, 0 resolved.');
  });
});
