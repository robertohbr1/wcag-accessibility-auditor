import type { ThirdPartyPrivacyReport } from '../analyzers/third-party-privacy-analyzer';
import type { AuditReport, ManualCheckItem } from '../types/audit';
import { evaluatePageReadiness } from '../ui/panel-readiness';

/**
 * Gera um Termo de Homologação / Aceite executivo em 1 página (Markdown)
 * consolidando veredito, 3 notas (WCAG/UX/SEC), bloqueadores, checklist manual e privacidade LGPD.
 */
export function formatHomologationSignoffMarkdown(
  report: AuditReport,
  manualChecklist?: ReadonlyArray<ManualCheckItem>,
  privacy?: ThirdPartyPrivacyReport,
): string {
  const readiness = evaluatePageReadiness(report);
  const wcag = report.summary.accessibilityScore;
  const ux = report.summary.usabilityScore;
  const sec = report.summary.securityScore;
  const dateStr = (report.auditedAtIso || new Date().toISOString()).slice(0, 19).replace('T', ' ');

  const lines = [
    `# Termo de Homologação — Acessibilidade, Usabilidade e Segurança`,
    '',
    `- **Página:** ${report.pageTitle || '(sem título)'}`,
    `- **URL:** ${report.url || '(não informada)'}`,
    `- **Data da auditoria:** ${dateStr}`,
    `- **Veredito:** ${readiness.badgeText} — ${readiness.label}`,
    '',
    '## Resumo das Notas',
    '',
    '| Frente | Nota | Conceito | Erros | Avisos |',
    '| --- | ---: | :---: | ---: | ---: |',
    `| Acessibilidade (WCAG 2.2 / eMAG) | ${wcag ? `${wcag.score}/100` : 'N/A'} | ${wcag ? wcag.grade : '-'} | ${report.summary.errorCount} | ${report.summary.warningCount} |`,
    `| Usabilidade (Nielsen / ISO) | ${ux ? `${ux.score}/100` : 'N/A'} | ${ux ? ux.grade : '-'} | ${ux ? ux.errorCount : '-'} | ${ux ? ux.warningCount : '-'} |`,
    `| Segurança Frontend (OWASP / LGPD) | ${sec ? `${sec.score}/100` : 'N/A'} | ${sec ? sec.grade : '-'} | ${sec ? sec.errorCount : '-'} | ${sec ? sec.warningCount : '-'} |`,
  ];

  const blockers = report.issues.filter((i) => i.severity === 'error').slice(0, 8);
  lines.push('', '## Bloqueadores Pendentes');
  if (blockers.length === 0) {
    lines.push('', '- Nenhum erro bloqueador identificado na verificação automatizada.');
  } else {
    lines.push('');
    for (const b of blockers) {
      lines.push(`- \`${b.ruleId}\` [${b.wcagCriterion}] — ${b.title} (\`${b.selector}\`)`);
    }
  }

  const checklist = manualChecklist ?? report.manualChecklist ?? [];
  if (checklist.length > 0) {
    const passed = checklist.filter((c) => c.status === 'pass').length;
    const failed = checklist.filter((c) => c.status === 'fail').length;
    const pending = checklist.filter((c) => c.status === 'pending').length;
    lines.push(
      '',
      '## Checklist Manual',
      '',
      `- Concluídos com sucesso: **${passed}** · Falhas: **${failed}** · Pendentes: **${pending}**`,
    );
  }

  if (privacy) {
    lines.push(
      '',
      '## Privacidade & Terceiros (LGPD)',
      '',
      `- Domínios externos: **${privacy.totalExternalDomains}** · Recursos sem SRI: **${privacy.totalMissingSri}** · Pixels suspeitos (≤2×2px): **${privacy.totalTrackingPixels}**`,
      `- Banner de consentimento detectado: **${privacy.hasConsentBanner ? 'Sim' : 'Não'}**`,
      `- Cookies acessíveis via JS (somente nomes): ${privacy.accessibleCookieNames.length > 0 ? privacy.accessibleCookieNames.join(', ') : '(nenhum)'}`,
    );
  }

  lines.push(
    '',
    '---',
    '_Documento gerado localmente pelo Validador WCAG 2.2 + eMAG + Usabilidade + Segurança v16.0 (sem envio externo de dados)._',
  );
  return lines.join('\n');
}
