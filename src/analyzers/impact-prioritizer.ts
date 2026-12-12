import {
  AuditCategory,
  AuditIssue,
  DisabilityImpactGroup,
  ImpactPrioritizationSummary,
  ImpactPriorityTier,
  PrioritizedIssueBucket,
  WcagLevel,
} from '../types/audit';

const ALL_DISABILITY_GROUPS: ReadonlyArray<DisabilityImpactGroup> = [
  'blind-screen-reader',
  'low-vision',
  'color-blind',
  'keyboard-motor',
  'deaf-hard-of-hearing',
  'cognitive-dyslexia',
  'photosensitive-vestibular',
];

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
]);

/**
 * Mapeia uma regra/critério para os grupos de pessoas com deficiência mais diretamente afetados.
 */
export function resolveAffectedDisabilityGroups(
  ruleId: string,
  wcagCriterion: string,
  category: AuditCategory,
): DisabilityImpactGroup[] {
  const groups = new Set<DisabilityImpactGroup>();
  const code = wcagCriterion.match(/\b(\d+\.\d+\.\d+)\b/)?.[1] || '';

  if (
    code === '2.3.1' ||
    code === '2.3.3' ||
    code === '2.2.2' ||
    ruleId.includes('flash') ||
    ruleId.includes('motion')
  ) {
    groups.add('photosensitive-vestibular');
  }
  if (code.startsWith('1.2.') || ruleId.includes('media-') || ruleId.includes('track')) {
    groups.add('deaf-hard-of-hearing');
    groups.add('blind-screen-reader');
  }
  if (code === '1.4.1' || ruleId.includes('color') || ruleId.includes('contrast')) {
    groups.add('low-vision');
    groups.add('color-blind');
  }
  if (
    code === '1.4.4' ||
    code === '1.4.10' ||
    code === '1.4.12' ||
    code === '1.4.6' ||
    ruleId.includes('reflow') ||
    ruleId.includes('clip')
  ) {
    groups.add('low-vision');
    groups.add('cognitive-dyslexia');
  }

  if (category === 'keyboard') {
    groups.add('keyboard-motor');
    if (
      code === '2.1.2' ||
      code === '2.4.1' ||
      code === '2.4.3' ||
      code === '2.4.7' ||
      code === '2.4.11'
    ) {
      groups.add('blind-screen-reader');
      groups.add('low-vision');
    }
  } else if (category === 'screen-reader') {
    groups.add('blind-screen-reader');
    if (
      code === '3.3.1' ||
      code === '3.3.2' ||
      code === '3.3.3' ||
      code === '3.3.4' ||
      code === '3.3.7' ||
      code === '3.3.8'
    ) {
      groups.add('cognitive-dyslexia');
      groups.add('keyboard-motor');
    }
  } else if (category === 'plain-language') {
    groups.add('cognitive-dyslexia');
    groups.add('blind-screen-reader');
  } else if (category === 'contrast') {
    groups.add('low-vision');
  }

  if (groups.size === 0) {
    groups.add('blind-screen-reader');
  }

  return Array.from(groups);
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

  const impactByGroup: Record<DisabilityImpactGroup, number> = {
    'blind-screen-reader': 0,
    'low-vision': 0,
    'color-blind': 0,
    'keyboard-motor': 0,
    'deaf-hard-of-hearing': 0,
    'cognitive-dyslexia': 0,
    'photosensitive-vestibular': 0,
  };

  const buckets: PrioritizedIssueBucket[] = [];

  for (const [ruleId, ruleIssues] of byRule.entries()) {
    const sample = ruleIssues[0];
    const hasError = ruleIssues.some((i) => i.severity === 'error');
    const severity = hasError ? 'error' : sample.severity;
    const affectedGroups = resolveAffectedDisabilityGroups(
      ruleId,
      sample.wcagCriterion,
      sample.category,
    );

    for (const grp of affectedGroups) {
      impactByGroup[grp] += ruleIssues.length;
    }

    const severityWeight = severity === 'error' ? 40 : 18;
    const groupWeight = Math.min(20, affectedGroups.length * 7);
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
      sampleSelectors: ruleIssues.slice(0, 3).map((i) => i.selector),
    });
  }

  buckets.sort((a, b) => b.impactScore - a.impactScore || b.occurrences - a.occurrences);

  for (const grp of ALL_DISABILITY_GROUPS) {
    impactByGroup[grp] = impactByGroup[grp] || 0;
  }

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
