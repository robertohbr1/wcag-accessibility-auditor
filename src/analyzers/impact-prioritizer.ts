import {
  AuditCategory,
  AuditIssue,
  DisabilityGroupImpactEntry,
  DisabilityImpactGroup,
  ImpactPrioritizationSummary,
  ImpactPriorityTier,
  PrioritizedIssueBucket,
  WcagLevel,
} from '../types/audit';
import { ALL_DISABILITY_GROUPS } from './disability-impact-metadata';
import { resolveRuleUserImpact } from './disability-impact-registry';

const QUICK_WIN_RULES = new Set<string>([
  'html-lang-missing',
  'document-title-missing',
  'img-alt-missing',
  'button-name-missing',
  'iframe-title-missing',
  'form-control-label-missing',
  'input-autocomplete-missing',
  'link-new-window-without-warning',
  'positive-tabindex',
  'focus-outline-suppressed',
  'duplicate-accesskey',
  'skip-link-broken-target',
  'abbreviation-expansion-missing-aaa',
  'mobile-input-missing-inputmode',
  'breadcrumb-missing-current-page',
  'pagination-missing-current-page',
  'datagrid-sortable-header-missing-aria-sort',
  'linked-document-missing-format-notice',
  'popover-trigger-missing-accessible-state',
  'font-size-fixed-px-root',
  'decorative-svg-missing-aria-hidden',
  'icon-font-missing-aria-hidden',
  'decorative-separator-missing-aria-hidden',
  'redundant-title-attribute',
  'form-required-indicator-missing',
  'media-track-invalid-or-empty',
  'portal-search-missing-landmark',
  'rich-text-editor-missing-semantics',
  'viewport-zoom-disabled',
  'link-name-missing',
  'role-img-name-missing',
  'heading-empty',
  'inline-lang-invalid',
  'page-missing-h1',
  'duplicate-landmark-missing-label',
  'emag-accesskey-target-missing',
  'usability-broken-internal-anchor',
  'usability-formatted-input-missing-hint',
  'usability-generic-error-message',
  'link-purpose-link-only-aaa',
]);

const HIGH_EFFORT_RULES = new Set<string>([
  'plain-language-complex-text',
  'reading-level-complex-aaa',
  'media-audio-description-missing',
  'table-complex-missing-scope',
  'focus-order-visual-jump',
  'reflow-horizontal-overflow',
  'dragging-without-alternative',
  'pointer-gesture-without-alternative',
  'inconsistent-navigation-order',
  'inconsistent-component-identification',
  'auth-cognitive-test-no-exception-aaa',
  'usability-long-form-without-steps',
  'usability-overloaded-navigation-menu',
  'usability-long-table-missing-controls',
]);

/**
 * Mapeia uma regra/critério para os grupos de pessoas com deficiência mais diretamente afetados
 * usando o registro explícito EN 301 549 4.2 (com fallback conservador apenas para regras desconhecidas).
 */
export function resolveAffectedDisabilityGroups(
  ruleId: string,
  wcagCriterion: string,
  category: AuditCategory,
): DisabilityImpactGroup[] {
  return resolveRuleUserImpact(ruleId, wcagCriterion, category).affectedUsers.map(
    (entry) => entry.group,
  );
}

function estimateEffort(ruleId: string): 'low' | 'medium' | 'high' {
  if (QUICK_WIN_RULES.has(ruleId)) {
    return 'low';
  }
  if (HIGH_EFFORT_RULES.has(ruleId)) {
    return 'high';
  }
  return 'medium';
}

function levelWeight(level: WcagLevel): number {
  if (level === 'A') {
    return 25;
  }
  if (level === 'AA') {
    return 16;
  }
  return 8;
}

function computeGroupReachWeight(entries: DisabilityGroupImpactEntry[]): number {
  let raw = 0;
  for (const entry of entries) {
    if (entry.intensity === 'blocks') {
      raw += 8;
    } else if (entry.intensity === 'hinders') {
      raw += 6;
    } else {
      raw += 3;
    }
  }
  return Math.min(20, raw);
}

function resolvePriorityTier(
  impactScore: number,
  severity: 'error' | 'warning',
  effort: 'low' | 'medium' | 'high',
): ImpactPriorityTier {
  if (effort === 'low' && severity === 'warning' && impactScore < 65) {
    return 'quick-win';
  }
  if (impactScore >= 82 && severity === 'error') {
    return 'blocker';
  }
  if (impactScore >= 68) {
    return 'critical';
  }
  if (effort === 'low') {
    return 'quick-win';
  }
  if (impactScore >= 48) {
    return 'high';
  }
  return 'moderate';
}

/**
 * Agrupa e prioriza violações de acessibilidade por impacto real (severidade × nível WCAG ×
 * grupos de usuários afetados × volume de ocorrências), destacando bloqueadores e Quick Wins.
 */
export function prioritizeAuditIssues(issues: AuditIssue[]): ImpactPrioritizationSummary {
  const byRule = new Map<string, AuditIssue[]>();
  for (const issue of issues) {
    const list = byRule.get(issue.ruleId) || [];
    list.push(issue);
    byRule.set(issue.ruleId, list);
  }

  const impactByGroup = {} as Record<DisabilityImpactGroup, number>;
  for (const grp of ALL_DISABILITY_GROUPS) {
    impactByGroup[grp] = 0;
  }

  const buckets: PrioritizedIssueBucket[] = [];

  for (const [ruleId, ruleIssues] of byRule.entries()) {
    const sample = ruleIssues[0];
    const hasError = ruleIssues.some((i) => i.severity === 'error');
    const severity = hasError ? 'error' : sample.severity;
    const profile = resolveRuleUserImpact(ruleId, sample.wcagCriterion, sample.category);
    const affectedUsers = sample.affectedDisabilities ?? profile.affectedUsers;
    const assistiveTechnologies = sample.assistiveTechnologies ?? profile.assistiveTechnologies;
    const howItAffects = sample.userImpactSummary ?? profile.howItAffects;
    const affectedGroups = affectedUsers.map((u) => u.group);

    for (const grp of affectedGroups) {
      impactByGroup[grp] = (impactByGroup[grp] || 0) + ruleIssues.length;
    }

    const severityWeight = severity === 'error' ? 40 : 18;
    const groupWeight = computeGroupReachWeight(affectedUsers);
    const volumeWeight = Math.min(15, ruleIssues.length * 3);
    const impactScore = Math.min(
      100,
      severityWeight + levelWeight(sample.wcagLevel) + groupWeight + volumeWeight,
    );
    const estimatedEffort = estimateEffort(ruleId);
    const tier = resolvePriorityTier(impactScore, severity, estimatedEffort);

    buckets.push({
      ruleId,
      title: sample.title,
      wcagCriterion: sample.wcagCriterion,
      wcagLevel: sample.wcagLevel,
      category: sample.category,
      severity,
      occurrences: ruleIssues.length,
      impactScore,
      tier,
      estimatedEffort,
      affectedGroups,
      affectedUsers,
      assistiveTechnologies,
      howItAffects,
      sampleSelectors: ruleIssues.slice(0, 3).map((i) => i.selector),
    });
  }

  buckets.sort((a, b) => b.impactScore - a.impactScore || b.occurrences - a.occurrences);

  return {
    totalIssues: issues.length,
    prioritizedBuckets: buckets,
    topBlockers: buckets.filter((b) => b.tier === 'blocker' || b.tier === 'critical').slice(0, 5),
    quickWins: buckets
      .filter((b) => b.tier === 'quick-win' || b.estimatedEffort === 'low')
      .slice(0, 5),
    impactByGroup,
  };
}
