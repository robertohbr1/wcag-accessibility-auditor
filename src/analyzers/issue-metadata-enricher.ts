import type { AuditIssue } from '../types/audit';
import { resolveComplianceReferences } from './compliance-profiles';
import { enrichIssueWithDisabilityImpact } from './disability-impact-registry';
import { resolveEmagRecommendation } from './emag-mapping';
import { resolveRuleConfidence } from './rule-confidence';

/**
 * Enriquece um `AuditIssue` com metadados normativos leves (confiança, eMAG 3.1,
 * EN 301 549, RGAA 4.1 e impacto por deficiência), sem importar os exemplos Antes/Depois
 * completos para preservar o tree-shaking do core e do Bundle UI Lite.
 */
export function enrichIssueBaseMetadata(issue: AuditIssue): AuditIssue {
  const emagRecommendation =
    issue.emagRecommendation ?? resolveEmagRecommendation(issue.wcagCriterion, issue.ruleId);
  const compliance = resolveComplianceReferences(issue.wcagCriterion, issue.ruleId);
  const en301549Clause = issue.en301549Clause ?? compliance.en301549Clause;
  const rgaaCriterion = issue.rgaaCriterion ?? compliance.rgaaCriterion;
  return enrichIssueWithDisabilityImpact({
    ...issue,
    confidence: issue.confidence ?? resolveRuleConfidence(issue.ruleId),
    ...(emagRecommendation ? { emagRecommendation } : {}),
    ...(en301549Clause ? { en301549Clause } : {}),
    ...(rgaaCriterion ? { rgaaCriterion } : {}),
  });
}
