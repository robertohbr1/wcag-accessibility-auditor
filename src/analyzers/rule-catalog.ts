import { getReportI18n } from '../i18n/report-i18n';
import { ReportLocale, RuleCatalogEntry } from '../types/audit';
import { CONTRAST_AND_VISUAL_CATALOG } from './catalog/contrast-and-visual-rules';
import { FORMS_MEDIA_AND_DOCS_CATALOG } from './catalog/forms-media-and-docs-rules';
import { KEYBOARD_AND_INTERACTION_CATALOG } from './catalog/keyboard-and-interaction-rules';
import { PORTAL_DATAGRID_AND_LANGUAGE_CATALOG } from './catalog/portal-datagrid-and-language-rules';
import { SEMANTICS_AND_ARIA_CATALOG } from './catalog/semantics-and-aria-rules';
import { USABILITY_AND_V9_CATALOG } from './catalog/usability-and-v9-rules';
import { SECURITY_AND_V11_CATALOG } from './catalog/security-and-v11-rules';
import { V12_CATALOG } from './catalog/v12-rules';
import { V13_CATALOG } from './catalog/v13-rules';
import { V14_CATALOG } from './catalog/v14-rules';
import { V15_CATALOG } from './catalog/v15-rules';
import { V16_CATALOG } from './catalog/v16-rules';
import { V17_CATALOG } from './catalog/v17-rules';
import { RawRuleCatalogEntry } from './catalog/types';
import { resolveComplianceReferences } from './compliance-profiles';
import {
  formatAssistiveTechLabel,
  formatDisabilityImpactBadgeText,
} from './disability-impact-metadata';
import { resolveRuleUserImpact } from './disability-impact-registry';
import { resolveEmagRecommendation } from './emag-mapping';
import { resolveWcagReferenceUrl } from './remediation-guide';
import { resolveRuleConfidence } from './rule-confidence';

const RAW_RULE_CATALOG: ReadonlyArray<RawRuleCatalogEntry> = [
  ...KEYBOARD_AND_INTERACTION_CATALOG,
  ...CONTRAST_AND_VISUAL_CATALOG,
  ...SEMANTICS_AND_ARIA_CATALOG,
  ...FORMS_MEDIA_AND_DOCS_CATALOG,
  ...PORTAL_DATAGRID_AND_LANGUAGE_CATALOG,
  ...USABILITY_AND_V9_CATALOG,
  ...SECURITY_AND_V11_CATALOG,
  ...V12_CATALOG,
  ...V13_CATALOG,
  ...V14_CATALOG,
  ...V15_CATALOG,
  ...V16_CATALOG,
  ...V17_CATALOG,
];

/**
 * Catálogo completo de regras implementadas pelo auditor com referências WCAG 2.2, eMAG 3.1,
 * EN 301 549, RGAA 4.1 e mapeamento explícito de deficiências (Cláusula 4.2) e tecnologias assistivas.
 */
export const RULE_CATALOG: ReadonlyArray<RuleCatalogEntry> = RAW_RULE_CATALOG.map((entry) => {
  const userImpact = resolveRuleUserImpact(entry.ruleId, entry.wcagCriterion, entry.category);
  return {
    ...entry,
    confidence: resolveRuleConfidence(entry.ruleId),
    wcagUrl: resolveWcagReferenceUrl(entry.wcagCriterion),
    emagRecommendation: resolveEmagRecommendation(entry.wcagCriterion, entry.ruleId),
    ...resolveComplianceReferences(entry.wcagCriterion, entry.ruleId),
    affectedUsers: userImpact.affectedUsers,
    assistiveTechnologies: userImpact.assistiveTechnologies,
    howItAffects: userImpact.howItAffects,
  };
});

/**
 * Gera documentação Markdown tabular com todas as regras do catálogo.
 */
export function formatRuleCatalogMarkdown(
  entries: ReadonlyArray<RuleCatalogEntry> = RULE_CATALOG,
  locale: ReportLocale = 'pt-BR',
): string {
  const strings = getReportI18n(locale);
  const sanitizeCell = (raw: string): string =>
    raw.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim();
  const header = [
    `# ${strings.catalogTitle}`,
    '',
    strings.catalogSubtitle(entries.length),
    '',
    `| \`ruleId\` | ${strings.vpatColCriterion} | ${strings.vpatColLevel} | eMAG 3.1 | EN 301 549 | RGAA 4.1 | ${strings.colArea} | ${strings.colSeverity} | ${strings.colDisabilities} | ${strings.colAssistiveTech} | ${strings.colHowItAffects} | Título |`,
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
  ];

  const rows = entries.map((entry) => {
    const criterionCell = entry.wcagUrl
      ? `[${entry.wcagCriterion}](${entry.wcagUrl})`
      : entry.wcagCriterion;
    const emagCell = entry.emagRecommendation || '-';
    const enCell = entry.en301549Clause || '-';
    const rgaaCell = entry.rgaaCriterion || '-';
    const userImpact = resolveRuleUserImpact(entry.ruleId, entry.wcagCriterion, entry.category);
    const affectedList = (entry.affectedUsers ?? userImpact.affectedUsers)
      .map((u) => `${formatDisabilityImpactBadgeText(u, locale)} [${u.en301549Clause}]`)
      .join(', ');
    const techList = (entry.assistiveTechnologies ?? userImpact.assistiveTechnologies)
      .map((t) => formatAssistiveTechLabel(t, locale))
      .join(', ');
    const howItAffects = entry.howItAffects ?? userImpact.howItAffects;
    return `| \`${entry.ruleId}\` | ${criterionCell} | ${entry.wcagLevel} | ${emagCell} | ${enCell} | ${rgaaCell} | ${entry.category} | ${entry.severity} | ${sanitizeCell(affectedList)} | ${sanitizeCell(techList)} | ${sanitizeCell(howItAffects)} | ${sanitizeCell(entry.title)} |`;
  });

  return [...header, ...rows, ''].join('\n');
}

/**
 * Serializa o catálogo de regras em JSON formatado.
 */
export function serializeRuleCatalogJson(
  entries: ReadonlyArray<RuleCatalogEntry> = RULE_CATALOG,
): string {
  return JSON.stringify(entries, null, 2);
}
