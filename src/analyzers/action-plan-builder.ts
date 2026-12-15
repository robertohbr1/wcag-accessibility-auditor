import {
  AccessibilityActionPlan,
  ActionPlanItem,
  AuditIssue,
  AuditReport,
  ImpactPriorityTier,
  IssuePriorityMeta,
  TemplateShellRegion,
} from '../types/audit';
import { calculateAccessibilityScore } from './audit-score';
import { formatDisabilityGroupLabel } from './disability-impact-metadata';
import { resolveRuleUserImpact } from './disability-impact-registry';
import { prioritizeAuditIssues } from './impact-prioritizer';
import { resolveRuleConfidence } from './rule-confidence';

const TIER_LABELS: Record<ImpactPriorityTier, string> = {
  blocker: 'Bloqueador',
  critical: 'Crítico',
  'quick-win': 'Ganho Rápido',
  high: 'Alto',
  moderate: 'Moderado',
};

const EFFORT_LABELS: Record<'low' | 'medium' | 'high', string> = {
  low: 'Baixo (~5 min)',
  medium: 'Médio',
  high: 'Alto',
};

const REGION_LABELS: Record<TemplateShellRegion, string> = {
  header: 'Cabeçalho',
  nav: 'Menu',
  footer: 'Rodapé',
  aside: 'Lateral',
  main: 'Conteúdo',
  unknown: 'Página',
};

function inferRegionFromSelector(selector: string): TemplateShellRegion {
  const s = selector.toLowerCase();
  if (/(?:^|>|\s)(?:header|#header|\.site-header|\.cabecalho|\.topo)\b/.test(s)) {
    return 'header';
  }
  if (/(?:^|>|\s)(?:nav|#nav|\.navbar|\.menu-principal|\[role="navigation"\])/.test(s)) {
    return 'nav';
  }
  if (/(?:^|>|\s)(?:footer|#footer|\.site-footer|\.rodape)\b/.test(s)) {
    return 'footer';
  }
  if (/(?:^|>|\s)(?:aside|#sidebar|\.sidebar)\b/.test(s)) {
    return 'aside';
  }
  if (/(?:^|>|\s)(?:main|#main|#conteudo)\b/.test(s)) {
    return 'main';
  }
  return 'unknown';
}

/**
 * Infere a região estrutural da página onde o problema ocorre (`header`, `nav`, `footer`, `aside`, `main` ou `unknown`).
 */
export function inferIssuePageRegion(selector: string, elementRef?: Element): TemplateShellRegion {
  if (elementRef && typeof elementRef.closest === 'function') {
    if (elementRef.closest('header, [role="banner"]')) {
      return 'header';
    }
    if (elementRef.closest('nav, [role="navigation"]')) {
      return 'nav';
    }
    if (elementRef.closest('footer, [role="contentinfo"]')) {
      return 'footer';
    }
    if (elementRef.closest('aside, [role="complementary"]')) {
      return 'aside';
    }
    if (elementRef.closest('main, [role="main"]')) {
      return 'main';
    }
  }
  return inferRegionFromSelector(selector);
}

/**
 * Retorna `true` quando a região pertence ao shell/template global replicado entre páginas.
 */
export function isTemplateShellRegion(region: TemplateShellRegion): boolean {
  return region === 'header' || region === 'nav' || region === 'footer' || region === 'aside';
}

/**
 * Formata o rótulo legível da região da página em português.
 */
export function formatPageRegionLabel(region: TemplateShellRegion): string {
  return REGION_LABELS[region] || 'Página';
}

/**
 * Formata o rótulo legível do nível de prioridade de triagem.
 */
export function formatPriorityTierLabel(tier: ImpactPriorityTier): string {
  return TIER_LABELS[tier] || 'Moderado';
}

/**
 * Formata o rótulo legível do esforço estimado de correção.
 */
export function formatEffortLabel(effort: 'low' | 'medium' | 'high'): string {
  return EFFORT_LABELS[effort] || 'Médio';
}

/**
 * Retorna a penalidade unitária de uma ocorrência na nota de acessibilidade (10 para erro, 2 para aviso).
 */
export function estimateIssueScorePenalty(issue: AuditIssue): number {
  return issue.severity === 'error' ? 10 : 2;
}

function pickPrimaryRegion(regions: TemplateShellRegion[]): TemplateShellRegion {
  const counts = new Map<TemplateShellRegion, number>();
  for (const r of regions) {
    counts.set(r, (counts.get(r) || 0) + 1);
  }
  let best: TemplateShellRegion = 'unknown';
  let bestCount = -1;
  for (const [region, count] of counts.entries()) {
    if (count > bestCount || (count === bestCount && isTemplateShellRegion(region))) {
      best = region;
      bestCount = count;
    }
  }
  return best;
}

/**
 * Constrói o plano de ação estruturado por impacto, esforço, ganho estimado na nota e região do portal/intranet.
 */
export function buildActionPlan(report: AuditReport): AccessibilityActionPlan {
  const scoreSummary =
    report.summary.accessibilityScore ?? calculateAccessibilityScore(report.issues);
  const prioritized = prioritizeAuditIssues(report.issues);
  const issuesByRule = new Map<string, AuditIssue[]>();
  for (const issue of report.issues) {
    const list = issuesByRule.get(issue.ruleId) || [];
    list.push(issue);
    issuesByRule.set(issue.ruleId, list);
  }

  const issueMetaById: Record<string, IssuePriorityMeta> = {};
  const items: ActionPlanItem[] = [];

  let blockersCount = 0;
  let criticalCount = 0;
  let quickWinsCount = 0;
  let templateIssuesCount = 0;
  let pageIssuesCount = 0;
  let certainCount = 0;
  let needsReviewCount = 0;
  let quickWinScoreGain = 0;
  let urgentScoreGain = 0;

  for (const bucket of prioritized.prioritizedBuckets) {
    const ruleIssues = issuesByRule.get(bucket.ruleId) || [];
    const bucketGain = ruleIssues.reduce((acc, item) => acc + estimateIssueScorePenalty(item), 0);
    const regions = ruleIssues.map((item) => inferIssuePageRegion(item.selector, item.elementRef));
    const primaryRegion = pickPrimaryRegion(regions);
    const anyTemplate = regions.some((r) => isTemplateShellRegion(r));
    const sample = ruleIssues[0];
    const confidence = sample?.confidence ?? resolveRuleConfidence(bucket.ruleId);
    const tierLabel = formatPriorityTierLabel(bucket.tier);
    const effortLabel = formatEffortLabel(bucket.estimatedEffort);

    if (bucket.tier === 'blocker') {
      blockersCount += ruleIssues.length;
    } else if (bucket.tier === 'critical') {
      criticalCount += ruleIssues.length;
    }
    if (bucket.tier === 'quick-win' || bucket.estimatedEffort === 'low') {
      quickWinsCount += ruleIssues.length;
      quickWinScoreGain += bucketGain;
    }
    if (bucket.tier === 'blocker' || bucket.tier === 'critical') {
      urgentScoreGain += bucketGain;
    }

    ruleIssues.forEach((item, idx) => {
      const region = regions[idx] ?? primaryRegion;
      const isTemplateWide = isTemplateShellRegion(region);
      const itemConfidence = item.confidence ?? resolveRuleConfidence(item.ruleId);
      if (isTemplateWide) {
        templateIssuesCount += 1;
      } else {
        pageIssuesCount += 1;
      }
      if (itemConfidence === 'needs-review') {
        needsReviewCount += 1;
      } else {
        certainCount += 1;
      }
      issueMetaById[item.id] = {
        tier: bucket.tier,
        tierLabel,
        effort: bucket.estimatedEffort,
        effortLabel,
        impactScore: bucket.impactScore,
        estimatedScoreGain: bucketGain,
        region,
        regionLabel: formatPageRegionLabel(region),
        isTemplateWide,
        confidence: itemConfidence,
      };
    });

    items.push({
      ...bucket,
      tierLabel,
      effortLabel,
      estimatedScoreGain: bucketGain,
      primaryRegion,
      regionLabel: formatPageRegionLabel(primaryRegion),
      isTemplateWide: anyTemplate,
      confidence,
      recommendation: sample?.recommendation || '',
      ...(sample?.fixExample ? { fixExample: sample.fixExample } : {}),
      issues: ruleIssues,
    });
  }

  const maxRecoverablePoints = Math.max(0, 100 - scoreSummary.score);
  const cappedUrgentGain = Math.min(maxRecoverablePoints, urgentScoreGain);
  const cappedQuickGain = Math.min(maxRecoverablePoints, quickWinScoreGain);

  return {
    summary: {
      totalIssues: report.issues.length,
      currentScore: scoreSummary.score,
      currentGrade: scoreSummary.grade,
      blockersCount,
      criticalCount,
      urgentCount: blockersCount + criticalCount,
      quickWinsCount,
      templateIssuesCount,
      pageIssuesCount,
      certainCount,
      needsReviewCount,
      quickWinScoreGain: cappedQuickGain,
      urgentScoreGain: cappedUrgentGain,
      projectedScoreAfterUrgent: Math.min(100, scoreSummary.score + cappedUrgentGain),
      projectedScoreAfterQuickWins: Math.min(100, scoreSummary.score + cappedQuickGain),
    },
    items,
    issueMetaById,
  };
}

/**
 * Formata uma ocorrência individual em Markdown pronto para abertura de chamado (Jira, GitHub, Azure DevOps ou SEI).
 */
export function formatIssueAsMarkdownTicket(issue: AuditIssue, meta?: IssuePriorityMeta): string {
  const profile = resolveRuleUserImpact(issue.ruleId, issue.wcagCriterion, issue.category);
  const disabilities = (issue.affectedDisabilities ?? profile.affectedUsers)
    .map((entry) => `${formatDisabilityGroupLabel(entry.group, 'pt-BR')} [${entry.en301549Clause}]`)
    .join(', ');
  const howItAffects = issue.userImpactSummary ?? profile.howItAffects;
  const regionLine = meta
    ? meta.isTemplateWide
      ? `${meta.regionLabel} (Template global — corrigir uma vez resolve várias páginas)`
      : meta.regionLabel
    : formatPageRegionLabel(inferIssuePageRegion(issue.selector, issue.elementRef));

  const lines = [
    `### [Acessibilidade] ${issue.title}`,
    '',
    `- **Regra:** \`${issue.ruleId}\` | **Critério:** ${issue.wcagCriterion} (Nível ${issue.wcagLevel})`,
    ...(issue.emagRecommendation ? [`- **eMAG 3.1:** ${issue.emagRecommendation}`] : []),
    ...(meta
      ? [
          `- **Prioridade:** ${meta.tierLabel} (Impacto ${meta.impactScore}/100) | **Esforço:** ${meta.effortLabel}`,
        ]
      : []),
    `- **Região:** ${regionLine}`,
    `- **Quem é afetado:** ${disabilities}`,
    `- **Como afeta:** ${howItAffects}`,
    `- **O que alterar:** ${issue.recommendation}`,
    `- **Seletor CSS:** \`${issue.selector}\``,
    ...(issue.suggestedColorHex
      ? [`- **Cor acessível sugerida:** \`${issue.suggestedColorHex}\``]
      : []),
  ];

  if (issue.snippet) {
    lines.push('', '**Trecho atual:**', '```html', issue.snippet, '```');
  }
  if (issue.fixExample) {
    lines.push(
      '',
      '**Antes / Depois sugerido:**',
      '```html',
      `<!-- Antes -->\n${issue.fixExample.before}\n\n<!-- Depois -->\n${issue.fixExample.after}`,
      '```',
    );
  }
  return lines.join('\n');
}

/**
 * Gera um plano de ação completo em Markdown ordenado por impacto real para triagem da equipe.
 */
export function formatActionPlanAsMarkdown(
  report: AuditReport,
  existingPlan?: AccessibilityActionPlan,
): string {
  const plan = existingPlan ?? buildActionPlan(report);
  const { summary, items } = plan;

  const lines = [
    `# Plano de Ação de Acessibilidade — ${report.pageTitle}`,
    '',
    `- **URL:** ${report.url || '(documento local)'}`,
    `- **Data:** ${report.auditedAtIso}`,
    `- **Nota atual:** ${summary.currentScore}/100 (Conceito ${summary.currentGrade}) — ${report.summary.errorCount} erro(s), ${report.summary.warningCount} aviso(s)`,
    `- **Urgentes (Bloqueadores/Críticos):** ${summary.urgentCount} ocorrência(s) (+${summary.urgentScoreGain} pts -> nota projetada ${summary.projectedScoreAfterUrgent}/100)`,
    `- **Ganhos Rápidos (baixo esforço):** ${summary.quickWinsCount} ocorrência(s) (+${summary.quickWinScoreGain} pts -> nota projetada ${summary.projectedScoreAfterQuickWins}/100)`,
    `- **Template Global (Cabeçalho/Menu/Rodapé/Lateral):** ${summary.templateIssuesCount} ocorrência(s) vs. **Conteúdo:** ${summary.pageIssuesCount} ocorrência(s)`,
    '',
  ];

  if (items.length === 0) {
    lines.push('Nenhuma ocorrência automática pendente nesta página.');
    return lines.join('\n');
  }

  lines.push('## Tarefas priorizadas por impacto', '');

  items.forEach((item, index) => {
    const scopeLabel = item.isTemplateWide
      ? `${item.regionLabel} (Template Global)`
      : item.regionLabel;
    lines.push(
      `- [ ] **${index + 1}. [${item.tierLabel}] ${item.title}** (\`${item.ruleId}\`) — ${item.occurrences}× | Esforço: ${item.effortLabel} | +${item.estimatedScoreGain} pts | Região: ${scopeLabel}`,
    );
    lines.push(`  - **Critério:** ${item.wcagCriterion} (${item.wcagLevel})`);
    lines.push(`  - **Impacto:** ${item.howItAffects}`);
    lines.push(`  - **Como corrigir:** ${item.recommendation}`);
    if (item.sampleSelectors.length > 0) {
      lines.push(`  - **Onde:** ${item.sampleSelectors.map((s) => `\`${s}\``).join(', ')}`);
    }
    if (item.fixExample) {
      lines.push(`  - **Exemplo:** \`${item.fixExample.after.replace(/\s+/g, ' ')}\``);
    }
    lines.push('');
  });

  return lines.join('\n');
}
