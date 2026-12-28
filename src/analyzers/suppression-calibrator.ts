import type { LocalSuppressionEntry } from '../types/audit';

export type CalibrationRecommendation = 'ignore-rule' | 'review-selector' | 'keep';

export interface SuppressionCalibrationEntry {
  ruleId: string;
  count: number;
  reasons: string[];
  recommendation: CalibrationRecommendation;
  message: string;
}

export interface SuppressionCalibrationReport {
  totalSuppressions: number;
  uniqueRules: number;
  ignoreThreshold: number;
  suggestedIgnoredRuleIds: string[];
  entries: SuppressionCalibrationEntry[];
  a11yRcJson: string;
}

/**
 * Agrupa supressões locais por `ruleId`, identifica regras com alto índice de falso positivo
 * e gera um arquivo `.a11yrc.json` pronto para versionamento pela equipe.
 */
export function analyzeSuppressionCalibration(
  suppressions: LocalSuppressionEntry[],
  ignoreThreshold: number = 3,
): SuppressionCalibrationReport {
  const safeThreshold = Math.max(2, Math.floor(ignoreThreshold));
  const byRule = new Map<string, LocalSuppressionEntry[]>();

  for (const sup of suppressions) {
    const key = sup.ruleId.trim();
    if (!key) continue;
    const list = byRule.get(key);
    if (list) {
      list.push(sup);
    } else {
      byRule.set(key, [sup]);
    }
  }

  const entries: SuppressionCalibrationEntry[] = [];
  const suggestedIgnoredRuleIds: string[] = [];

  for (const [ruleId, list] of byRule.entries()) {
    const count = list.length;
    const reasons = Array.from(new Set(list.map((s) => s.reason.trim()).filter(Boolean))).slice(
      0,
      4,
    );
    let recommendation: CalibrationRecommendation = 'keep';
    let message = 'Poucos descartes: mantenha a regra ativa com supressão pontual.';
    if (count >= safeThreshold) {
      recommendation = 'ignore-rule';
      suggestedIgnoredRuleIds.push(ruleId);
      message = `Descartada ${count}× (≥ ${safeThreshold}): candidata a ignoredRuleIds ou revisão de perfil.`;
    } else if (count >= 2) {
      recommendation = 'review-selector';
      message = `Descartada ${count}×: vale documentar exceção por seletor em suppressions.`;
    }
    entries.push({ ruleId, count, reasons, recommendation, message });
  }

  entries.sort((a, b) => b.count - a.count || a.ruleId.localeCompare(b.ruleId));

  const ignoredSet = new Set(suggestedIgnoredRuleIds);
  const remainingSuppressions = suppressions
    .filter((s) => !ignoredSet.has(s.ruleId))
    .map((s) => ({
      ruleId: s.ruleId,
      ...(s.selector ? { selector: s.selector } : {}),
      reason: s.reason,
      ...(s.owner ? { owner: s.owner } : {}),
      ...(s.expiresAt ? { expiresAt: s.expiresAt } : {}),
    }));

  const a11yRcPayload = {
    ignoredRuleIds: suggestedIgnoredRuleIds.sort(),
    suppressions: remainingSuppressions,
  };

  return {
    totalSuppressions: suppressions.length,
    uniqueRules: entries.length,
    ignoreThreshold: safeThreshold,
    suggestedIgnoredRuleIds: suggestedIgnoredRuleIds.sort(),
    entries,
    a11yRcJson: JSON.stringify(a11yRcPayload, null, 2),
  };
}
