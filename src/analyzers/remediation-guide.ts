import { AuditIssue, IssueFixExample } from '../types/audit';
import { resolveComplianceReferences } from './compliance-profiles';
import { enrichIssueWithDisabilityImpact } from './disability-impact-registry';
import { resolveEmagRecommendation } from './emag-mapping';
import { KEYBOARD_INTERACTION_EXAMPLES } from './remediation/keyboard-and-interaction-examples';
import { MEDIA_PORTAL_AND_DOCS_EXAMPLES } from './remediation/media-portal-and-docs-examples';
import { SEMANTICS_AND_FORMS_EXAMPLES } from './remediation/semantics-and-forms-examples';
import { USABILITY_AND_V9_EXAMPLES } from './remediation/usability-and-v9-examples';
import { SECURITY_AND_V11_EXAMPLES } from './remediation/security-and-v11-examples';
import { V12_EXAMPLES } from './remediation/v12-examples';
import { V13_EXAMPLES } from './remediation/v13-examples';
import { V14_EXAMPLES } from './remediation/v14-examples';
import { V15_EXAMPLES } from './remediation/v15-examples';
import { V16_EXAMPLES } from './remediation/v16-examples';
import { V17_EXAMPLES } from './remediation/v17-examples';
import { FixExampleBuilder, resolveWcagReferenceUrl } from './remediation/wcag-urls';
import { resolveRuleConfidence } from './rule-confidence';

export { resolveWcagReferenceUrl };

const FIX_EXAMPLE_BUILDERS: Readonly<Record<string, FixExampleBuilder>> = {
  ...KEYBOARD_INTERACTION_EXAMPLES,
  ...SEMANTICS_AND_FORMS_EXAMPLES,
  ...MEDIA_PORTAL_AND_DOCS_EXAMPLES,
  ...USABILITY_AND_V9_EXAMPLES,
  ...SECURITY_AND_V11_EXAMPLES,
  ...V12_EXAMPLES,
  ...V13_EXAMPLES,
  ...V14_EXAMPLES,
  ...V15_EXAMPLES,
  ...V16_EXAMPLES,
  ...V17_EXAMPLES,
};

/**
 * Gera um exemplo prático Antes/Depois para o `ruleId` de uma falha ou aviso de acessibilidade.
 */
export function buildIssueFixExample(issue: AuditIssue): IssueFixExample | undefined {
  const builder = FIX_EXAMPLE_BUILDERS[issue.ruleId];
  if (!builder) {
    return undefined;
  }
  return builder(issue);
}

/**
 * Enriquece um `AuditIssue` com `wcagUrl` e `fixExample` sem sobrescrever exemplos específicos já preenchidos.
 */
export function enrichIssueWithRemediation(issue: AuditIssue): AuditIssue {
  const wcagUrl = issue.wcagUrl ?? resolveWcagReferenceUrl(issue.wcagCriterion);
  const fixExample = issue.fixExample ?? buildIssueFixExample(issue);
  const emagRecommendation =
    issue.emagRecommendation ?? resolveEmagRecommendation(issue.wcagCriterion, issue.ruleId);
  const compliance = resolveComplianceReferences(issue.wcagCriterion, issue.ruleId);
  const en301549Clause = issue.en301549Clause ?? compliance.en301549Clause;
  const rgaaCriterion = issue.rgaaCriterion ?? compliance.rgaaCriterion;
  return enrichIssueWithDisabilityImpact({
    ...issue,
    confidence: issue.confidence ?? resolveRuleConfidence(issue.ruleId),
    wcagUrl,
    fixExample,
    ...(emagRecommendation ? { emagRecommendation } : {}),
    ...(en301549Clause ? { en301549Clause } : {}),
    ...(rgaaCriterion ? { rgaaCriterion } : {}),
  });
}
