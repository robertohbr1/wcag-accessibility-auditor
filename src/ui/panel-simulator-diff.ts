import type { AuditIssue, AuditReport } from '../types/audit';

export interface SimulatorDiffResult {
  simulatorLabel: string;
  auditedAtIso: string;
  baselineIssueCount: number;
  simulatedIssueCount: number;
  newIssues: AuditIssue[];
  newIssueIds: Set<string>;
}

function makeFingerprint(issue: AuditIssue): string {
  return `${issue.ruleId}::${issue.selector}`;
}

/**
 * Compara o relatório sob um simulador ativo (ex.: Refluxo 320px, Texto 200%, Espaçamento 1.4.12)
 * contra o estado original da página, isolando apenas os problemas novos introduzidos pelo simulador.
 */
export function computeSimulatorStateDiff(
  baseline: AuditReport,
  simulated: AuditReport,
  simulatorLabel: string,
): SimulatorDiffResult {
  const baselineCounts = new Map<string, number>();
  for (const issue of baseline.issues) {
    const fp = makeFingerprint(issue);
    baselineCounts.set(fp, (baselineCounts.get(fp) ?? 0) + 1);
  }

  const newIssues: AuditIssue[] = [];
  const newIssueIds = new Set<string>();
  const remainingBaseline = new Map(baselineCounts);

  for (const issue of simulated.issues) {
    const fp = makeFingerprint(issue);
    const available = remainingBaseline.get(fp) ?? 0;
    if (available > 0) {
      remainingBaseline.set(fp, available - 1);
      continue;
    }
    newIssues.push(issue);
    newIssueIds.add(issue.id);
  }

  return {
    simulatorLabel,
    auditedAtIso: simulated.auditedAtIso,
    baselineIssueCount: baseline.issues.length,
    simulatedIssueCount: simulated.issues.length,
    newIssues,
    newIssueIds,
  };
}
