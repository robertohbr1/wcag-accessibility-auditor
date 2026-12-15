import {
  CriterionCoverageKind,
  CriterionVerificationStatus,
  ManualCheckItem,
  ReportLocale,
  WcagCoverageMatrix,
  WcagCoverageSummary,
  WcagCriterionCoverageEntry,
  AuditReport,
} from '../types/audit';
import { RULE_CATALOG } from './rule-catalog';
import { resolveRuleConfidence } from './rule-confidence';
import {
  WCAG_CRITERIA_A_AA,
  WCAG_CRITERIA_AAA,
  WcagCriterionDefinition,
} from './wcag-criteria-definitions';

export { WCAG_CRITERIA_A_AA, WCAG_CRITERIA_AAA, type WcagCriterionDefinition };

const WEB_ONLY_EXCLUDED_PREFIXES = [
  'pdf-',
  'office-',
  'email-',
  'src-',
  'caption-',
  'design-token-',
];

function isWebRule(ruleId: string): boolean {
  return !WEB_ONLY_EXCLUDED_PREFIXES.some((prefix) => ruleId.startsWith(prefix));
}

function extractCodes(raw: string): string[] {
  const matches = raw.match(/\b\d+\.\d+\.\d+\b/g);
  return matches ? Array.from(new Set(matches)) : [];
}

function resolveCoverageKind(
  certainRuleIds: string[],
  heuristicRuleIds: string[],
  manualCheckIds: string[],
): CriterionCoverageKind {
  if (certainRuleIds.length > 0) {
    return 'automated';
  }
  if (heuristicRuleIds.length > 0) {
    return 'partial';
  }
  if (manualCheckIds.length > 0) {
    return 'manual';
  }
  return 'not-tested';
}

function resolveVerificationStatus(params: {
  errorCount: number;
  warningCount: number;
  manualFailedCount: number;
  manualPendingCount: number;
  manualPassedCount: number;
  manualNotApplicableCount: number;
  manualTotalCount: number;
  certainRuleIds: string[];
}): CriterionVerificationStatus {
  if (params.errorCount > 0 || params.manualFailedCount > 0) {
    return 'fail';
  }
  if (params.warningCount > 0) {
    return 'partial';
  }
  if (
    params.manualTotalCount > 0 &&
    params.manualNotApplicableCount === params.manualTotalCount &&
    params.certainRuleIds.length === 0
  ) {
    return 'not-applicable';
  }
  if (params.manualPendingCount > 0) {
    return 'manual-pending';
  }
  if (params.certainRuleIds.length > 0 || params.manualPassedCount > 0) {
    return 'pass';
  }
  return 'not-evaluated';
}

/**
 * Constrói a matriz de cobertura por critério WCAG 2.0–2.2 cruzando o catálogo de regras web,
 * nível de confiança (`certain` vs `needs-review`), achados do relatório e checklist manual.
 * Critérios sem regra automatizada determinística e sem verificação manual são classificados como
 * `not-evaluated` (nunca `pass`), evitando falsos "Suporta" em VPAT e EARL.
 */
export function buildWcagCoverageMatrix(
  report: AuditReport,
  options?: { includeAAA?: boolean; locale?: ReportLocale },
): WcagCoverageMatrix {
  const includeAAA =
    Boolean(options?.includeAAA) || report.issues.some((i) => i.wcagLevel === 'AAA');
  const locale: ReportLocale = options?.locale ?? 'pt-BR';

  const rulesByCode = new Map<string, { certain: string[]; heuristic: string[] }>();
  for (const entry of RULE_CATALOG) {
    if (!isWebRule(entry.ruleId)) {
      continue;
    }
    const conf = entry.confidence ?? resolveRuleConfidence(entry.ruleId);
    for (const code of extractCodes(entry.wcagCriterion)) {
      const bucket = rulesByCode.get(code) ?? { certain: [], heuristic: [] };
      if (conf === 'needs-review') {
        bucket.heuristic.push(entry.ruleId);
      } else {
        bucket.certain.push(entry.ruleId);
      }
      rulesByCode.set(code, bucket);
    }
  }

  const manualItems = report.manualChecklist || [];
  const manualByCode = new Map<string, ManualCheckItem[]>();
  for (const item of manualItems) {
    for (const code of extractCodes(item.wcagCriterion)) {
      const list = manualByCode.get(code) ?? [];
      list.push(item);
      manualByCode.set(code, list);
    }
  }

  const issuesByCode = new Map<string, { errors: number; warnings: number }>();
  for (const issue of report.issues) {
    for (const code of extractCodes(issue.wcagCriterion)) {
      const counts = issuesByCode.get(code) ?? { errors: 0, warnings: 0 };
      if (issue.severity === 'error') {
        counts.errors += 1;
      } else {
        counts.warnings += 1;
      }
      issuesByCode.set(code, counts);
    }
  }

  const definitions = includeAAA
    ? [...WCAG_CRITERIA_A_AA, ...WCAG_CRITERIA_AAA]
    : [...WCAG_CRITERIA_A_AA];

  const criteria: WcagCriterionCoverageEntry[] = [];
  const summary: WcagCoverageSummary = {
    totalCriteria: definitions.length,
    automatedCount: 0,
    partialCount: 0,
    manualOnlyCount: 0,
    notTestedCount: 0,
    passedCount: 0,
    failedCount: 0,
    manualPendingCount: 0,
    notEvaluatedCount: 0,
    notApplicableCount: 0,
  };

  for (const def of definitions) {
    const ruleBucket = rulesByCode.get(def.code) ?? { certain: [], heuristic: [] };
    const certainRuleIds = Array.from(new Set(ruleBucket.certain));
    const heuristicRuleIds = Array.from(new Set(ruleBucket.heuristic));
    const automatedRuleIds = [...certainRuleIds, ...heuristicRuleIds];

    const matchingManual = manualByCode.get(def.code) ?? [];
    const manualCheckIds = matchingManual.map((m) => m.id);
    const manualPassedCount = matchingManual.filter((m) => m.status === 'pass').length;
    const manualFailedCount = matchingManual.filter((m) => m.status === 'fail').length;
    const manualPendingCount = matchingManual.filter((m) => m.status === 'pending').length;
    const manualNotApplicableCount = matchingManual.filter(
      (m) => m.status === 'not-applicable',
    ).length;

    const issueCounts = issuesByCode.get(def.code) ?? { errors: 0, warnings: 0 };
    const coverageKind = resolveCoverageKind(certainRuleIds, heuristicRuleIds, manualCheckIds);
    const status = resolveVerificationStatus({
      errorCount: issueCounts.errors,
      warningCount: issueCounts.warnings,
      manualFailedCount,
      manualPendingCount,
      manualPassedCount,
      manualNotApplicableCount,
      manualTotalCount: matchingManual.length,
      certainRuleIds,
    });

    if (coverageKind === 'automated') summary.automatedCount += 1;
    else if (coverageKind === 'partial') summary.partialCount += 1;
    else if (coverageKind === 'manual') summary.manualOnlyCount += 1;
    else summary.notTestedCount += 1;

    if (status === 'pass') summary.passedCount += 1;
    else if (status === 'fail') summary.failedCount += 1;
    else if (status === 'manual-pending') summary.manualPendingCount += 1;
    else if (status === 'not-applicable') summary.notApplicableCount += 1;
    else if (status === 'not-evaluated') summary.notEvaluatedCount += 1;

    criteria.push({
      code: def.code,
      level: def.level,
      name: def.names[locale] || def.names['pt-BR'],
      coverageKind,
      status,
      automatedRuleIds,
      certainRuleIds,
      heuristicRuleIds,
      manualCheckIds,
      errorCount: issueCounts.errors,
      warningCount: issueCounts.warnings,
      manualPassedCount,
      manualFailedCount,
      manualPendingCount,
      manualNotApplicableCount,
    });
  }

  return { includeAAA, summary, criteria };
}
