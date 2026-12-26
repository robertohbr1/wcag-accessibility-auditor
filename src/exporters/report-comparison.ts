import { computeResilientIssueFingerprint } from '../analyzers/issue-fingerprint';
import { AuditComparisonResult, AuditIssue, AuditReport, GroupedIssueBucket } from '../types/audit';

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Agrupa ocorrências pelo mesmo `ruleId`, mantendo erros antes de avisos e ordenando
 * da regra mais recorrente para a menos recorrente.
 */
export function groupIssuesByRule(issues: AuditIssue[]): GroupedIssueBucket[] {
  const buckets = new Map<string, GroupedIssueBucket>();

  for (const issue of issues) {
    const existing = buckets.get(issue.ruleId);
    if (!existing) {
      buckets.set(issue.ruleId, {
        ruleId: issue.ruleId,
        wcagCriterion: issue.wcagCriterion,
        wcagLevel: issue.wcagLevel,
        wcagUrl: issue.wcagUrl,
        emagRecommendation: issue.emagRecommendation,
        en301549Clause: issue.en301549Clause,
        rgaaCriterion: issue.rgaaCriterion,
        category: issue.category,
        severity: issue.severity,
        title: issue.title,
        recommendation: issue.recommendation,
        affectedDisabilities: issue.affectedDisabilities,
        assistiveTechnologies: issue.assistiveTechnologies,
        userImpactSummary: issue.userImpactSummary,
        issues: [issue],
      });
      continue;
    }

    existing.issues.push(issue);
    if (issue.severity === 'error') {
      existing.severity = 'error';
    }
    if (!existing.wcagUrl && issue.wcagUrl) {
      existing.wcagUrl = issue.wcagUrl;
    }
  }

  return Array.from(buckets.values()).sort((a, b) => {
    if (a.severity !== b.severity) {
      return a.severity === 'error' ? -1 : 1;
    }
    return b.issues.length - a.issues.length;
  });
}

function indexIssuesByStableKey(issues: AuditIssue[]): Map<string, AuditIssue> {
  const occurrenceCounts = new Map<string, number>();
  const indexed = new Map<string, AuditIssue>();

  for (const issue of issues) {
    const baseKey = `${issue.ruleId}::${issue.selector}`;
    const count = occurrenceCounts.get(baseKey) || 0;
    occurrenceCounts.set(baseKey, count + 1);
    indexed.set(`${baseKey}::${count}`, issue);
  }

  return indexed;
}

/**
 * Compara um relatório base (anterior) com o relatório atual para identificar problemas
 * resolvidos, novos e persistentes, além dos deltas de erros e avisos.
 */
export function compareAuditReports(
  baseline: AuditReport,
  current: AuditReport,
): AuditComparisonResult {
  const baselineIndexed = indexIssuesByStableKey(baseline.issues);
  const currentIndexed = indexIssuesByStableKey(current.issues);

  const resolvedIssues: AuditIssue[] = [];
  const newIssues: AuditIssue[] = [];
  const persistingIssues: AuditIssue[] = [];

  const unmatchedBase: AuditIssue[] = [];
  const unmatchedCurr: AuditIssue[] = [];

  for (const [key, baseIssue] of baselineIndexed.entries()) {
    if (!currentIndexed.has(key)) {
      unmatchedBase.push(baseIssue);
    }
  }

  for (const [key, currIssue] of currentIndexed.entries()) {
    if (baselineIndexed.has(key)) {
      persistingIssues.push(currIssue);
    } else {
      unmatchedCurr.push(currIssue);
    }
  }

  // Fallback resiliente por assinatura semântica para evitar falsos "novos/resolvidos" em SPAs
  const baseByFingerprint = new Map<string, AuditIssue[]>();
  for (const baseIssue of unmatchedBase) {
    const fp = baseIssue.fingerprint || computeResilientIssueFingerprint(baseIssue);
    const list = baseByFingerprint.get(fp) ?? [];
    list.push(baseIssue);
    baseByFingerprint.set(fp, list);
  }

  const matchedBaseRefs = new Set<AuditIssue>();
  for (const currIssue of unmatchedCurr) {
    const fp = currIssue.fingerprint || computeResilientIssueFingerprint(currIssue);
    const candidates = baseByFingerprint.get(fp);
    if (candidates && candidates.length > 0) {
      const paired = candidates.shift()!;
      matchedBaseRefs.add(paired);
      persistingIssues.push(currIssue);
    } else {
      newIssues.push(currIssue);
    }
  }

  for (const baseIssue of unmatchedBase) {
    if (!matchedBaseRefs.has(baseIssue)) {
      resolvedIssues.push(baseIssue);
    }
  }

  return {
    baselineAuditedAtIso: baseline.auditedAtIso,
    currentAuditedAtIso: current.auditedAtIso,
    baselineUrl: baseline.url,
    currentUrl: current.url,
    resolvedIssues,
    newIssues,
    persistingIssues,
    errorDelta: current.summary.errorCount - baseline.summary.errorCount,
    warningDelta: current.summary.warningCount - baseline.summary.warningCount,
  };
}

/**
 * Faz o parsing e valida a estrutura mínima de um relatório JSON exportado pelo validador.
 */
export function parseAuditReportJson(rawJson: string): AuditReport {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(
      `Invalid audit report JSON (${msg}). Expected a valid JSON string exported by the WCAG auditor.`,
    );
  }

  if (!isPlainObject(parsed)) {
    throw new Error(
      `Invalid audit report JSON root type "${typeof parsed}". Expected an AuditReport object with url, auditedAtIso, summary, and issues.`,
    );
  }

  if (typeof parsed.url !== 'string' || typeof parsed.auditedAtIso !== 'string') {
    throw new Error(
      `Invalid audit report metadata (url=${String(parsed.url)}, auditedAtIso=${String(parsed.auditedAtIso)}). Expected string url and auditedAtIso.`,
    );
  }

  if (!isPlainObject(parsed.summary)) {
    throw new Error(
      `Invalid audit report summary "${String(parsed.summary)}". Expected summary object with numeric errorCount and warningCount.`,
    );
  }

  const { errorCount, warningCount } = parsed.summary;
  if (
    typeof errorCount !== 'number' ||
    !Number.isFinite(errorCount) ||
    typeof warningCount !== 'number' ||
    !Number.isFinite(warningCount)
  ) {
    throw new Error(
      `Invalid audit report summary counts (errorCount=${String(errorCount)}, warningCount=${String(warningCount)}). Expected finite numbers.`,
    );
  }

  if (!Array.isArray(parsed.issues)) {
    throw new Error(
      `Invalid audit report issues field "${typeof parsed.issues}". Expected an array of AuditIssue objects.`,
    );
  }

  return parsed as unknown as AuditReport;
}
