import { compareAuditReports, groupIssuesByRule } from '../exporters/report-comparison';
import { AuditIssue, AuditReport } from '../types/audit';

export interface AuditGateOptions {
  maxErrors?: number;
  maxWarnings?: number;
  ignoredRuleIds?: string[];
  excludedSelectors?: string[];
  baselineReport?: AuditReport;
  failOnNewIssues?: boolean;
}

export interface AuditGateResult {
  passed: boolean;
  effectiveErrorCount: number;
  effectiveWarningCount: number;
  ignoredIssuesCount: number;
  newIssuesCount: number;
  reasons: string[];
  filteredIssues: AuditIssue[];
}

function validateNonNegativeInt(value: number, fieldName: string): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`Invalid ${fieldName} "${value}". Expected a non-negative integer.`);
  }
}

/**
 * Avalia um relatório contra limiares de CI/CD (`maxErrors`, `maxWarnings`, regras ignoradas e regressões).
 */
export function evaluateAuditGate(
  report: AuditReport,
  options: AuditGateOptions = {},
): AuditGateResult {
  const maxErrors = options.maxErrors ?? 0;
  validateNonNegativeInt(maxErrors, 'maxErrors');

  if (options.maxWarnings !== undefined) {
    validateNonNegativeInt(options.maxWarnings, 'maxWarnings');
  }

  const ignoredRules = new Set(
    (options.ignoredRuleIds || []).map((rule) => rule.trim()).filter(Boolean),
  );
  const excludedSelectors = (options.excludedSelectors || [])
    .map((sel) => sel.trim())
    .filter(Boolean);

  const isIssueIncluded = (issue: AuditIssue): boolean => {
    if (ignoredRules.has(issue.ruleId)) {
      return false;
    }
    return !excludedSelectors.some((sel) => issue.selector === sel || issue.selector.includes(sel));
  };

  const filteredIssues = report.issues.filter(isIssueIncluded);
  const ignoredIssuesCount = report.issues.length - filteredIssues.length;

  let effectiveErrorCount = 0;
  let effectiveWarningCount = 0;
  for (const issue of filteredIssues) {
    if (issue.severity === 'error') {
      effectiveErrorCount += 1;
    } else {
      effectiveWarningCount += 1;
    }
  }

  let newIssuesCount = 0;
  if (options.baselineReport) {
    const filteredBaseline: AuditReport = {
      ...options.baselineReport,
      issues: options.baselineReport.issues.filter(isIssueIncluded),
    };
    const filteredCurrent: AuditReport = {
      ...report,
      issues: filteredIssues,
    };
    newIssuesCount = compareAuditReports(filteredBaseline, filteredCurrent).newIssues.length;
  }

  const reasons: string[] = [];
  if (effectiveErrorCount > maxErrors) {
    reasons.push(
      `Erros efetivos (${effectiveErrorCount}) excedem o limite permitido (${maxErrors}).`,
    );
  }
  if (options.maxWarnings !== undefined && effectiveWarningCount > options.maxWarnings) {
    reasons.push(
      `Avisos efetivos (${effectiveWarningCount}) excedem o limite permitido (${options.maxWarnings}).`,
    );
  }
  if (options.failOnNewIssues && options.baselineReport && newIssuesCount > 0) {
    reasons.push(
      `Foram detectados ${newIssuesCount} novo(s) problema(s) em relação ao relatório base.`,
    );
  }

  return {
    passed: reasons.length === 0,
    effectiveErrorCount,
    effectiveWarningCount,
    ignoredIssuesCount,
    newIssuesCount,
    reasons,
    filteredIssues,
  };
}

/**
 * Formata um resumo legível de auditoria para logs de CI/CD e terminais.
 */
export function formatCiSummary(report: AuditReport, gate: AuditGateResult): string {
  const statusTag = gate.passed ? '[PASS]' : '[FAIL]';
  const lines = [
    `${statusTag} ${report.pageTitle} (${report.url || 'sem URL'})`,
    `Erros: ${gate.effectiveErrorCount} | Avisos: ${gate.effectiveWarningCount} | Ignorados: ${gate.ignoredIssuesCount} | Novos: ${gate.newIssuesCount}`,
  ];

  for (const reason of gate.reasons) {
    lines.push(`Motivo: ${reason}`);
  }

  const topBuckets = groupIssuesByRule(gate.filteredIssues).slice(0, 10);
  if (topBuckets.length > 0) {
    lines.push('Principais regras encontradas:');
    for (const bucket of topBuckets) {
      lines.push(
        `  - [${bucket.severity.toUpperCase()}] ${bucket.ruleId} (${bucket.issues.length}x): ${bucket.title}`,
      );
    }
  }

  return lines.join('\n');
}
