import { AccessibilityActionPlan, AuditIssue, AuditReport } from '../types/audit';
import { evaluatePageReadiness } from '../ui/panel-readiness';

/**
 * Gera um resumo executivo curto (6–8 linhas) pronto para colar no Teams, Slack, WhatsApp ou SEI.
 */
export function formatShortShareSummary(
  report: AuditReport,
  plan?: AccessibilityActionPlan,
  passedLiveFixIds?: ReadonlySet<string>,
): string {
  const readiness = evaluatePageReadiness(report, passedLiveFixIds);
  const wcagScore = report.summary.accessibilityScore
    ? `${report.summary.accessibilityScore.score}/100 (${report.summary.accessibilityScore.grade})`
    : 'N/A';
  const uxScore = report.summary.usabilityScore
    ? `${report.summary.usabilityScore.score}/100 (${report.summary.usabilityScore.grade})`
    : 'N/A';
  const secScore = report.summary.securityScore
    ? `${report.summary.securityScore.score}/100 (${report.summary.securityScore.grade})`
    : null;

  const remainingIssues = passedLiveFixIds?.size
    ? report.issues.filter((i) => !passedLiveFixIds.has(i.id))
    : report.issues;

  const lines = [
    `Auditoria de Acessibilidade — ${report.pageTitle || 'Página sem título'}`,
    `URL: ${report.url}`,
    `Status: ${readiness.badgeText} (${readiness.label})`,
    `Notas: WCAG ${wcagScore} | UX ${uxScore}${secScore ? ` | SEC ${secScore}` : ''} | Erros: ${readiness.remainingErrors} | Avisos: ${readiness.remainingWarnings}`,
  ];

  const topItems = remainingIssues
    .slice()
    .sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'error' ? -1 : 1))
    .slice(0, 3);

  if (topItems.length > 0) {
    lines.push('Principais pontos:');
    for (const item of topItems) {
      lines.push(`- [${item.wcagCriterion}] ${item.title} (${item.selector})`);
    }
  } else {
    lines.push('Nenhum erro ou aviso pendente.');
  }

  if (plan && plan.summary.quickWinsCount > 0) {
    lines.push(
      `Ganhos rápidos: ${plan.summary.quickWinsCount} item(ns) (+${plan.summary.quickWinScoreGain} pts estimados).`,
    );
  }

  return lines.join('\n');
}

/**
 * Gera um prompt objetivo para editores com IA corrigirem uma ocorrência preservando
 * comportamento existente e semântica WAI-ARIA.
 */
export function formatIssueAsAiFixPrompt(issue: AuditIssue): string {
  const parts = [
    `Corrija o problema de acessibilidade/usabilidade abaixo preservando o comportamento, classes CSS existentes e semântica WAI-ARIA:`,
    `- Regra: ${issue.ruleId} (${issue.severity})`,
    `- Critério: ${issue.wcagCriterion} (Nível ${issue.wcagLevel})${issue.emagRecommendation ? ` | eMAG ${issue.emagRecommendation}` : ''}`,
    `- Problema: ${issue.title}`,
    `- Seletor: ${issue.selector}`,
    `- Recomendação: ${issue.recommendation}`,
  ];
  if (issue.snippet?.trim()) {
    parts.push('', 'HTML atual:', '```html', issue.snippet.trim(), '```');
  }
  if (issue.fixExample) {
    parts.push(
      '',
      'Exemplo de referência:',
      `Antes: ${issue.fixExample.before}`,
      `Depois: ${issue.fixExample.after}`,
    );
  }
  parts.push(
    '',
    'Requisitos: não introduza `any`, não remova foco visível e explique brevemente o motivo da mudança.',
  );
  return parts.join('\n');
}
