import { compareAuditReports, groupIssuesByRule } from '../exporters/report-comparison';
import { getReportI18n } from '../i18n/report-i18n';
import {
  AccessibilityScoreSummary,
  AuditCategory,
  AuditIssue,
  AuditReport,
  ReportLocale,
  WcagLevel,
} from '../types/audit';
import { calculateAccessibilityScore } from './audit-score';

export type AccessibilityGrade = AccessibilityScoreSummary['grade'];

export interface AuditGateOptions {
  maxErrors?: number;
  maxWarnings?: number;
  minScore?: number;
  minGrade?: AccessibilityGrade;
  maxByCategory?: Partial<Record<AuditCategory, number>>;
  maxByRule?: Record<string, number>;
  maxByLevel?: Partial<Record<WcagLevel, number>>;
  ignoredRuleIds?: string[];
  excludedSelectors?: string[];
  baselineReport?: AuditReport;
  failOnNewIssues?: boolean;
  failOnlyOnNewIssues?: boolean;
}

export interface AuditGateResult {
  passed: boolean;
  effectiveErrorCount: number;
  effectiveWarningCount: number;
  ignoredIssuesCount: number;
  newIssuesCount: number;
  score: number;
  grade: AccessibilityGrade;
  budgetViolations: string[];
  reasons: string[];
  filteredIssues: AuditIssue[];
}

const GRADE_RANK: Readonly<Record<AccessibilityGrade, number>> = {
  A: 5,
  B: 4,
  C: 3,
  D: 2,
  F: 1,
};

function validateNonNegativeInt(value: number, fieldName: string): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`Invalid ${fieldName} "${value}". Expected a non-negative integer.`);
  }
}

function validateScoreThreshold(value: number): void {
  if (typeof value !== 'number' || Number.isNaN(value) || value < 0 || value > 100) {
    throw new Error(`Invalid minScore "${value}". Expected a number between 0 and 100.`);
  }
}

function validateGradeThreshold(value: string): AccessibilityGrade {
  if (value !== 'A' && value !== 'B' && value !== 'C' && value !== 'D' && value !== 'F') {
    throw new Error(`Invalid minGrade "${value}". Expected one of A, B, C, D, or F.`);
  }
  return value;
}

function evaluateBudgetMap(
  counts: Map<string, number>,
  limits: Record<string, number | undefined> | undefined,
  labelPrefix: string,
): string[] {
  if (!limits) {
    return [];
  }
  const violations: string[] = [];
  for (const [key, limit] of Object.entries(limits)) {
    if (limit === undefined) {
      continue;
    }
    validateNonNegativeInt(limit, `${labelPrefix}.${key}`);
    const actual = counts.get(key) || 0;
    if (actual > limit) {
      violations.push(
        `Orçamento ${labelPrefix} "${key}" excedido: ${actual} encontrado(s) > limite ${limit}.`,
      );
    }
  }
  return violations;
}

/**
 * Avalia um relatório contra limiares de CI/CD (`maxErrors`, `maxWarnings`, orçamento por nota/categoria/regra/nível e baseline).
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
  if (options.minScore !== undefined) {
    validateScoreThreshold(options.minScore);
  }
  const normalizedMinGrade =
    options.minGrade !== undefined ? validateGradeThreshold(options.minGrade) : undefined;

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
  const countsByCategory = new Map<string, number>();
  const countsByRule = new Map<string, number>();
  const countsByLevel = new Map<string, number>();

  for (const issue of filteredIssues) {
    if (issue.severity === 'error') {
      effectiveErrorCount += 1;
    } else {
      effectiveWarningCount += 1;
    }
    countsByCategory.set(issue.category, (countsByCategory.get(issue.category) || 0) + 1);
    countsByRule.set(issue.ruleId, (countsByRule.get(issue.ruleId) || 0) + 1);
    countsByLevel.set(issue.wcagLevel, (countsByLevel.get(issue.wcagLevel) || 0) + 1);
  }

  const effectiveScoreSummary = calculateAccessibilityScore(filteredIssues);

  let newIssuesCount = 0;
  let newErrorCount = 0;
  let newWarningCount = 0;
  if (options.baselineReport) {
    const filteredBaseline: AuditReport = {
      ...options.baselineReport,
      issues: options.baselineReport.issues.filter(isIssueIncluded),
    };
    const filteredCurrent: AuditReport = {
      ...report,
      issues: filteredIssues,
    };
    const diff = compareAuditReports(filteredBaseline, filteredCurrent);
    newIssuesCount = diff.newIssues.length;
    for (const issue of diff.newIssues) {
      if (issue.severity === 'error') {
        newErrorCount += 1;
      } else {
        newWarningCount += 1;
      }
    }
  }

  const reasons: string[] = [];
  const budgetViolations: string[] = [];
  const baselineOnly = Boolean(options.failOnlyOnNewIssues && options.baselineReport);

  if (baselineOnly) {
    if (newErrorCount > maxErrors) {
      reasons.push(
        `Novos erros em relação ao baseline (${newErrorCount}) excedem o limite permitido (${maxErrors}).`,
      );
    }
    if (options.maxWarnings !== undefined && newWarningCount > options.maxWarnings) {
      reasons.push(
        `Novos avisos em relação ao baseline (${newWarningCount}) excedem o limite permitido (${options.maxWarnings}).`,
      );
    }
    if (options.failOnNewIssues && newIssuesCount > 0) {
      reasons.push(
        `Foram detectados ${newIssuesCount} novo(s) problema(s) em relação ao relatório base.`,
      );
    }
  } else {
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
  }

  if (options.minScore !== undefined && effectiveScoreSummary.score < options.minScore) {
    const msg = `Pontuação efetiva (${effectiveScoreSummary.score}/100) está abaixo do orçamento mínimo (${options.minScore}/100).`;
    budgetViolations.push(msg);
    reasons.push(msg);
  }
  if (
    normalizedMinGrade !== undefined &&
    GRADE_RANK[effectiveScoreSummary.grade] < GRADE_RANK[normalizedMinGrade]
  ) {
    const msg = `Conceito efetivo (${effectiveScoreSummary.grade}) está abaixo do mínimo exigido (${normalizedMinGrade}).`;
    budgetViolations.push(msg);
    reasons.push(msg);
  }

  const mapViolations = [
    ...evaluateBudgetMap(countsByCategory, options.maxByCategory, 'categoria'),
    ...evaluateBudgetMap(countsByRule, options.maxByRule, 'regra'),
    ...evaluateBudgetMap(countsByLevel, options.maxByLevel, 'nível'),
  ];
  budgetViolations.push(...mapViolations);
  reasons.push(...mapViolations);

  return {
    passed: reasons.length === 0,
    effectiveErrorCount,
    effectiveWarningCount,
    ignoredIssuesCount,
    newIssuesCount,
    score: effectiveScoreSummary.score,
    grade: effectiveScoreSummary.grade,
    budgetViolations,
    reasons,
    filteredIssues,
  };
}

/**
 * Formata um resumo legível de auditoria para logs de CI/CD e terminais.
 */
export function formatCiSummary(
  report: AuditReport,
  gate: AuditGateResult,
  locale: ReportLocale = 'pt-BR',
): string {
  const strings = getReportI18n(locale);
  const statusTag = gate.passed ? '[PASS]' : '[FAIL]';
  const lines = [
    `${statusTag} ${report.pageTitle} (${report.url || 'sem URL'})`,
    `${strings.ciErrors}: ${gate.effectiveErrorCount} | ${strings.ciWarnings}: ${gate.effectiveWarningCount} | ${strings.ciIgnored}: ${gate.ignoredIssuesCount} | ${strings.ciNew}: ${gate.newIssuesCount} | ${strings.ciScore}: ${gate.score}/100 (${gate.grade})`,
  ];

  for (const reason of gate.reasons) {
    lines.push(`${strings.ciReason}: ${reason}`);
  }

  const topBuckets = groupIssuesByRule(gate.filteredIssues).slice(0, 10);
  if (topBuckets.length > 0) {
    lines.push(strings.ciTopRules);
    for (const bucket of topBuckets) {
      lines.push(
        `  - [${bucket.severity.toUpperCase()}] ${bucket.ruleId} (${bucket.issues.length}x): ${bucket.title}`,
      );
    }
  }

  return lines.join('\n');
}
