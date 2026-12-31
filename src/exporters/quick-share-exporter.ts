import { buildIssueReproductionSteps } from '../analyzers/reproduction-steps-builder';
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

/**
 * Gera um cartão completo de evidência em Markdown pronto para Jira, GitHub Issues,
 * GLPI, Redmine ou SEI, contendo impacto humano, passos de reprodução e exemplo Antes/Depois.
 */
export function formatIssueEvidenceCardMarkdown(issue: AuditIssue, pageUrl?: string): string {
  const steps = buildIssueReproductionSteps(issue);
  const lines = [
    `### [${issue.severity === 'error' ? 'ERRO' : 'AVISO'}] ${issue.title}`,
    '',
    `- **Regra:** \`${issue.ruleId}\` · **Categoria:** \`${issue.category}\``,
    `- **Critério:** ${issue.wcagCriterion} (Nível ${issue.wcagLevel})${issue.emagRecommendation ? ` · eMAG ${issue.emagRecommendation}` : ''}${issue.en301549Clause ? ` · EN 301 549 ${issue.en301549Clause}` : ''}`,
    ...(pageUrl ? [`- **URL:** ${pageUrl}`] : []),
    `- **Seletor:** \`${issue.selector}\``,
    '',
    `**Descrição:** ${issue.description}`,
    `**Recomendação:** ${issue.recommendation}`,
  ];
  if (issue.userImpactSummary) {
    lines.push('', `**Impacto humano:** ${issue.userImpactSummary}`);
  }
  if (steps.length > 0) {
    lines.push('', '**Como reproduzir (30s):**', ...steps.map((s, idx) => `${idx + 1}. ${s}`));
  }
  if (issue.snippet?.trim()) {
    lines.push('', '**Trecho capturado:**', '```html', issue.snippet.trim(), '```');
  }
  if (issue.fixExample) {
    lines.push(
      '',
      '**Antes:**',
      '```html',
      issue.fixExample.before,
      '```',
      '**Depois:**',
      '```html',
      issue.fixExample.after,
      '```',
    );
  }
  return lines.join('\n');
}

/**
 * Gera um único prompt consolidado para corrigir todos os problemas encontrados
 * em um padrão estrutural de componente (visão "Por componente").
 */
export function formatComponentGroupAsAiFixPrompt(
  componentPattern: string,
  issues: ReadonlyArray<AuditIssue>,
): string {
  const uniqueRules = Array.from(new Set(issues.map((i) => i.ruleId)));
  const lines = [
    `Corrija de forma consolidada o componente "${componentPattern}" resolvendo as ${issues.length} ocorrência(s) listadas abaixo (${uniqueRules.length} regra(s)):`,
    '',
  ];
  for (const issue of issues.slice(0, 15)) {
    lines.push(
      `- [${issue.severity.toUpperCase()}] ${issue.ruleId} (${issue.wcagCriterion}): ${issue.title}`,
      `  Seletor: \`${issue.selector}\` | Ação: ${issue.recommendation}`,
    );
    if (issue.snippet?.trim()) {
      lines.push(`  HTML: \`${issue.snippet.trim().slice(0, 140)}\``);
    }
  }
  if (issues.length > 15) {
    lines.push(`- (+${issues.length - 15} ocorrência(s) adicional(is) no mesmo componente)`);
  }
  lines.push(
    '',
    'Requisitos: aplique a correção na origem compartilhada do componente, preserve foco visível e semântica WAI-ARIA, sem introduzir `any`.',
  );
  return lines.join('\n');
}
