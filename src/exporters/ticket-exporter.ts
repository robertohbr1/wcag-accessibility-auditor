import { buildActionPlan } from '../analyzers/action-plan-builder';
import {
  AuditReport,
  ExportedTicketItem,
  ImpactPriorityTier,
  TemplateDeduplicationReport,
} from '../types/audit';

function csvCell(raw: string): string {
  return `"${raw.replace(/\r?\n/g, ' ').replace(/"/g, '""')}"`;
}

function mapJiraPriority(tier: ImpactPriorityTier): string {
  if (tier === 'blocker') return 'Highest';
  if (tier === 'critical') return 'High';
  if (tier === 'high' || tier === 'quick-win') return 'Medium';
  return 'Low';
}

function mapAzurePriority(tier: ImpactPriorityTier): string {
  if (tier === 'blocker') return '1';
  if (tier === 'critical') return '2';
  if (tier === 'high' || tier === 'quick-win') return '3';
  return '4';
}

/**
 * Converte achados do plano de ação em chamados acionáveis, agrupando falhas de
 * Template Global (cabeçalho, menu, rodapé, lateral) em um único chamado.
 */
export function buildActionableTickets(
  report: AuditReport,
  templateDedup?: TemplateDeduplicationReport,
): ExportedTicketItem[] {
  const plan = buildActionPlan(report);
  const templatePageCounts = new Map<string, number>();
  if (templateDedup) {
    for (const cluster of templateDedup.templateFindings) {
      const prev = templatePageCounts.get(cluster.ruleId) ?? 0;
      templatePageCounts.set(cluster.ruleId, Math.max(prev, cluster.affectedPagesCount));
    }
  }

  return plan.items.map((item, idx) => {
    const affectedPages = templatePageCounts.get(item.ruleId) ?? 1;
    const isTemplateGlobal = item.isTemplateWide || affectedPages > 1;
    const scopeText = isTemplateGlobal
      ? `Template Global (${item.regionLabel} — impacta ${affectedPages} página(s))`
      : `Página (${item.regionLabel})`;
    const selectors = item.issues
      .map((i) => i.selector)
      .filter((v, i, arr) => arr.indexOf(v) === i)
      .slice(0, 10);

    const description = [
      `Regra: ${item.ruleId} | Critério: ${item.wcagCriterion} (Nível ${item.wcagLevel})`,
      `Escopo: ${scopeText}`,
      `Ocorrências: ${item.occurrences} | Esforço: ${item.effortLabel} | Ganho estimado: +${item.estimatedScoreGain} pts`,
      `Impacto: ${item.howItAffects}`,
      `Recomendação: ${item.recommendation}`,
      ...(selectors.length > 0 ? [`Seletores: ${selectors.join(', ')}`] : []),
    ].join(' | ');

    const labels = [
      'acessibilidade',
      item.category,
      `wcag-${item.wcagLevel.toLowerCase()}`,
      ...(isTemplateGlobal ? ['template-global'] : []),
      ...(item.tier === 'quick-win' ? ['quick-win'] : []),
    ];

    return {
      key: `A11Y-${idx + 1}`,
      ruleId: item.ruleId,
      title: isTemplateGlobal ? `[Template Global] ${item.title}` : item.title,
      description,
      priority: item.tier,
      wcagCriterion: item.wcagCriterion,
      wcagLevel: item.wcagLevel,
      category: item.category,
      region: item.primaryRegion,
      isTemplateGlobal,
      affectedPagesCount: affectedPages,
      occurrences: item.occurrences,
      selectors,
      labels,
      effort: item.estimatedEffort,
      estimatedScoreGain: item.estimatedScoreGain,
    };
  });
}

/**
 * Serializa chamados acionáveis em CSV pronto para importação no Jira.
 */
export function serializeTicketsToJiraCsv(
  tickets: ExportedTicketItem[],
  projectKey = 'A11Y',
): string {
  const header = ['Summary', 'Issue Type', 'Priority', 'Description', 'Labels', 'Project Key']
    .map(csvCell)
    .join(',');
  const rows = tickets.map((t) =>
    [
      csvCell(t.title),
      csvCell('Bug'),
      csvCell(mapJiraPriority(t.priority)),
      csvCell(t.description),
      csvCell(t.labels.join(' ')),
      csvCell(projectKey),
    ].join(','),
  );
  return `\uFEFF${[header, ...rows].join('\r\n')}`;
}

/**
 * Serializa chamados acionáveis em CSV pronto para importação no Azure DevOps Boards.
 */
export function serializeTicketsToAzureDevOpsCsv(
  tickets: ExportedTicketItem[],
  areaPath = 'Portal\\Acessibilidade',
): string {
  const header = ['Work Item Type', 'Title', 'Priority', 'Area Path', 'Tags', 'Description']
    .map(csvCell)
    .join(',');
  const rows = tickets.map((t) =>
    [
      csvCell('Bug'),
      csvCell(t.title),
      csvCell(mapAzurePriority(t.priority)),
      csvCell(areaPath),
      csvCell(t.labels.join('; ')),
      csvCell(t.description),
    ].join(','),
  );
  return `\uFEFF${[header, ...rows].join('\r\n')}`;
}

/**
 * Serializa chamados acionáveis em CSV pronto para importação no GitLab Issues.
 */
export function serializeTicketsToGitLabCsv(tickets: ExportedTicketItem[]): string {
  const header = ['title', 'description', 'labels'].map(csvCell).join(',');
  const rows = tickets.map((t) =>
    [csvCell(t.title), csvCell(t.description), csvCell(t.labels.join(','))].join(','),
  );
  return `\uFEFF${[header, ...rows].join('\r\n')}`;
}
