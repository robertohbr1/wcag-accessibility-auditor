import { buildWcagCoverageMatrix } from '../analyzers/wcag-coverage-matrix';
import { AccessibilityStatementOptions, AuditReport } from '../types/audit';
import { escapeHtml } from './report-html-template';

function resolveConformanceStatus(report: AuditReport): {
  label: string;
  details: string;
} {
  const wcagErrors = report.summary.errorCount;
  const wcagWarnings = report.summary.warningCount;
  if (wcagErrors === 0 && wcagWarnings === 0) {
    return {
      label: 'Totalmente conforme (nas verificações automatizadas)',
      details:
        'Nenhum erro ou aviso automático foi encontrado; recomenda-se validar também os itens pendentes do checklist manual.',
    };
  }
  if (wcagErrors === 0) {
    return {
      label: 'Parcialmente conforme (sem erros bloqueadores automatizados)',
      details: `Foram registrados ${wcagWarnings} aviso(s) para revisão ou melhoria contínua.`,
    };
  }
  return {
    label: 'Parcialmente conforme (com barreiras em correção)',
    details: `Foram detectados ${wcagErrors} erro(s) e ${wcagWarnings} aviso(s) automatizados com plano de correção priorizado.`,
  };
}

function collectKnownLimitations(
  report: AuditReport,
  options: AccessibilityStatementOptions,
): string[] {
  const limitations: string[] = [];

  const byRule = new Map<string, { title: string; criterion: string; count: number }>();
  for (const issue of report.issues) {
    if (
      issue.category === 'usability' ||
      issue.category === 'security' ||
      issue.severity !== 'error'
    ) {
      continue;
    }
    const existing = byRule.get(issue.ruleId);
    if (existing) {
      existing.count += 1;
    } else {
      byRule.set(issue.ruleId, {
        title: issue.title,
        criterion: issue.wcagCriterion,
        count: 1,
      });
    }
  }

  for (const item of byRule.values()) {
    limitations.push(`${item.criterion}: ${item.title} (${item.count} ocorrência(s)).`);
  }

  for (const sup of options.suppressions ?? []) {
    limitations.push(
      `Exceção governada (${sup.ruleId}${sup.selector ? ` em ${sup.selector}` : ''}): ${sup.reason}${sup.expiresAt ? ` — revisão até ${sup.expiresAt}` : ''}.`,
    );
  }

  for (const custom of options.knownLimitations ?? []) {
    if (custom.trim()) {
      limitations.push(custom.trim());
    }
  }

  return limitations;
}

/**
 * Gera um rascunho formal de Declaração de Acessibilidade em Markdown baseado na
 * LBI (Lei 13.146/2015, art. 63), eMAG 3.1 e modelo oficial da W3C WAI.
 */
export function generateAccessibilityStatementMarkdown(
  report: AuditReport,
  options: AccessibilityStatementOptions,
): string {
  const target = options.conformanceTarget ?? 'eMAG 3.1';
  const reviewDate = (options.reviewDateIso ?? report.auditedAtIso).slice(0, 10);
  const conformance = resolveConformanceStatus(report);
  const limitations = collectKnownLimitations(report, options);
  const matrix =
    report.coverageMatrix ??
    buildWcagCoverageMatrix(report, { includeAAA: target === 'WCAG 2.2 AAA' });
  const score = report.summary.accessibilityScore?.score ?? 100;
  const grade = report.summary.accessibilityScore?.grade ?? 'A';

  const lines: string[] = [
    `# Declaração de Acessibilidade — ${options.productName}`,
    '',
    `A organização **${options.organizationName}** está comprometida em garantir a acessibilidade digital de **${options.productName}** (${report.url || 'sistema web'}), em conformidade com a Lei Brasileira de Inclusão (Lei nº 13.146/2015, art. 63), o Modelo de Acessibilidade em Governo Eletrônico (**eMAG 3.1**) e as diretrizes internacionais **WCAG 2.2**.`,
    '',
    '## Situação de Conformidade',
    '',
    `- **Alvo de conformidade:** ${target}`,
    `- **Status atual:** ${conformance.label}`,
    `- **Resumo técnico:** ${conformance.details}`,
    `- **Nota automatizada:** ${score}/100 (Conceito ${grade})`,
    ...(report.summary.usabilityScore
      ? [
          `- **Indicador de Usabilidade (separado):** ${report.summary.usabilityScore.score}/100 (Conceito ${report.summary.usabilityScore.grade})`,
        ]
      : []),
    ...(report.summary.securityScore
      ? [
          `- **Indicador de Segurança Frontend (separado):** ${report.summary.securityScore.score}/100 (Conceito ${report.summary.securityScore.grade})`,
        ]
      : []),
    `- **Cobertura WCAG avaliada:** ${matrix.summary.automatedCount} automatizados, ${matrix.summary.partialCount} parciais, ${matrix.summary.manualOnlyCount} manuais, ${matrix.summary.notTestedCount} não testados automaticamente.`,
    `- **Data da última avaliação:** ${reviewDate}`,
    '',
    '## Limitações Conhecidas',
    '',
  ];

  if (limitations.length === 0) {
    lines.push('Nenhuma barreira crítica ou exceção governada registrada nesta avaliação.');
  } else {
    for (const lim of limitations) {
      lines.push(`- ${lim}`);
    }
  }

  lines.push(
    '',
    '## Plano de Correção Contínua',
    '',
    options.remediationPlan?.trim() ||
      'Os itens acima estão priorizados por impacto (EN 301 549 Cláusula 4.2) e serão tratados continuamente nas próximas entregas, priorizando falhas bloqueadoras e componentes de template global.',
    '',
    '## Feedback e Contato',
    '',
    'Caso encontre barreiras de acessibilidade ou precise de conteúdo em formato alternativo, entre em contato:',
    '',
  );

  if (options.contactEmail) lines.push(`- **E-mail:** ${options.contactEmail}`);
  if (options.contactPhone) lines.push(`- **Telefone:** ${options.contactPhone}`);
  if (options.contactUrl) lines.push(`- **Canal / Formulário:** ${options.contactUrl}`);
  if (options.feedbackChannel)
    lines.push(`- **Ouvidoria / Atendimento:** ${options.feedbackChannel}`);
  if (
    !options.contactEmail &&
    !options.contactPhone &&
    !options.contactUrl &&
    !options.feedbackChannel
  ) {
    lines.push('- **Contato:** [inserir e-mail, telefone ou link de ouvidoria da instituição]');
  }

  lines.push(
    '',
    '## Atalhos e Recursos Recomendados',
    '',
    '- Tecla `Alt + 1`: Ir para o conteúdo principal',
    '- Tecla `Alt + 2`: Ir para o menu de navegação',
    '- Tecla `Alt + 3`: Ir para a busca',
    '- Tecla `Alt + 4`: Ir para o rodapé',
    '- Esta declaração foi pré-gerada pelo WCAG Accessibility Auditor v9.0.0 e deve ser revisada pela equipe responsável antes da publicação oficial.',
    '',
  );

  return lines.join('\n');
}

/**
 * Gera versão HTML acessível e pronta para publicação da Declaração de Acessibilidade.
 */
export function generateAccessibilityStatementHtml(
  report: AuditReport,
  options: AccessibilityStatementOptions,
): string {
  const target = options.conformanceTarget ?? 'eMAG 3.1';
  const reviewDate = (options.reviewDateIso ?? report.auditedAtIso).slice(0, 10);
  const conformance = resolveConformanceStatus(report);
  const limitations = collectKnownLimitations(report, options);
  const score = report.summary.accessibilityScore?.score ?? 100;
  const grade = report.summary.accessibilityScore?.grade ?? 'A';

  const limitationsHtml =
    limitations.length === 0
      ? '<p>Nenhuma barreira crítica ou exceção governada registrada nesta avaliação.</p>'
      : `<ul>${limitations.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul>`;

  const contactItems: string[] = [];
  if (options.contactEmail) {
    contactItems.push(
      `<li><strong>E-mail:</strong> <a href="mailto:${escapeHtml(options.contactEmail)}">${escapeHtml(options.contactEmail)}</a></li>`,
    );
  }
  if (options.contactPhone) {
    contactItems.push(`<li><strong>Telefone:</strong> ${escapeHtml(options.contactPhone)}</li>`);
  }
  if (options.contactUrl) {
    contactItems.push(
      `<li><strong>Canal / Formulário:</strong> <a href="${escapeHtml(options.contactUrl)}">${escapeHtml(options.contactUrl)}</a></li>`,
    );
  }
  if (options.feedbackChannel) {
    contactItems.push(
      `<li><strong>Ouvidoria:</strong> ${escapeHtml(options.feedbackChannel)}</li>`,
    );
  }
  if (contactItems.length === 0) {
    contactItems.push('<li><strong>Contato:</strong> [inserir canal oficial da instituição]</li>');
  }

  return (
    `<!DOCTYPE html><html lang="${escapeHtml(options.locale ?? 'pt-BR')}"><head><meta charset="UTF-8">` +
    `<meta name="viewport" content="width=device-width,initial-scale=1">` +
    `<title>Declaração de Acessibilidade — ${escapeHtml(options.productName)}</title>` +
    `<style>` +
    `body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;line-height:1.6;color:#0f172a;background:#f8fafc;margin:0;padding:24px}` +
    `main{max-width:860px;margin:0 auto;background:#fff;padding:32px;border-radius:10px;border:1px solid #cbd5e1}` +
    `h1,h2{color:#0f172a}h2{border-bottom:2px solid #e2e8f0;padding-bottom:6px;margin-top:28px}` +
    `.status-box{background:#f1f5f9;border-left:4px solid #1d4ed8;padding:14px 16px;border-radius:6px}` +
    `</style></head><body><main>` +
    `<h1>Declaração de Acessibilidade — ${escapeHtml(options.productName)}</h1>` +
    `<p>A organização <strong>${escapeHtml(options.organizationName)}</strong> mantém compromisso com a acessibilidade digital de <strong>${escapeHtml(options.productName)}</strong>, em conformidade com a Lei Brasileira de Inclusão (Lei nº 13.146/2015, art. 63), o <strong>eMAG 3.1</strong> e a <strong>WCAG 2.2</strong>.</p>` +
    `<div class="status-box"><p><strong>Alvo:</strong> ${escapeHtml(target)} · <strong>Status:</strong> ${escapeHtml(conformance.label)}</p><p><strong>Nota automatizada:</strong> ${score}/100 (${escapeHtml(grade)}) · <strong>Última avaliação:</strong> ${escapeHtml(reviewDate)}</p></div>` +
    `<h2>Limitações Conhecidas</h2>${limitationsHtml}` +
    `<h2>Plano de Correção Contínua</h2><p>${escapeHtml(options.remediationPlan?.trim() || 'Os itens identificados são priorizados por impacto (EN 301 549 Cláusula 4.2) e tratados continuamente nas próximas versões.')}</p>` +
    `<h2>Feedback e Contato</h2><ul>${contactItems.join('')}</ul>` +
    `</main></body></html>`
  );
}
