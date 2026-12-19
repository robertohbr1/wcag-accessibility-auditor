import {
  formatAssistiveTechLabel,
  formatDisabilityImpactBadgeText,
} from '../analyzers/disability-impact-metadata';
import { resolveRuleUserImpact } from '../analyzers/disability-impact-registry';
import { AuditReport } from '../types/audit';

function escapeCsvCell(raw: string): string {
  const normalized = raw.replace(/\r?\n/g, ' ');
  return `"${normalized.replace(/"/g, '""')}"`;
}

/**
 * Gera relatório CSV com BOM UTF-8 compatível com Microsoft Excel para abertura de chamados.
 */
export function serializeReportToCsv(report: AuditReport): string {
  const header = [
    'ID',
    'Categoria',
    'Criterio_WCAG',
    'Nivel',
    'Severidade',
    'Titulo',
    'Descricao',
    'Recomendacao',
    'Seletor_CSS',
    'Trecho_HTML',
    'Cor_Sugerida',
    'Exemplo_Correcao',
    'Link_WCAG',
    'eMAG',
    'EN_301_549',
    'RGAA',
    'Deficiencias_Afetadas',
    'Tecnologias_Assistivas',
    'Como_Afeta',
  ].join(';');

  const rows = report.issues.map((issue) => {
    const fixText = issue.fixExample
      ? `ANTES: ${issue.fixExample.before} | DEPOIS: ${issue.fixExample.after}`
      : '';
    const profile = resolveRuleUserImpact(issue.ruleId, issue.wcagCriterion, issue.category);
    const disabilitiesText = (issue.affectedDisabilities ?? profile.affectedUsers)
      .map((d) => `${formatDisabilityImpactBadgeText(d, 'pt-BR')} [${d.en301549Clause}]`)
      .join(' | ');
    const techText = (issue.assistiveTechnologies ?? profile.assistiveTechnologies)
      .map((t) => formatAssistiveTechLabel(t, 'pt-BR'))
      .join(' | ');
    const howText = issue.userImpactSummary ?? profile.howItAffects;
    return [
      escapeCsvCell(issue.id),
      escapeCsvCell(issue.category),
      escapeCsvCell(issue.wcagCriterion),
      escapeCsvCell(issue.wcagLevel),
      escapeCsvCell(issue.severity),
      escapeCsvCell(issue.title),
      escapeCsvCell(issue.description),
      escapeCsvCell(issue.recommendation),
      escapeCsvCell(issue.selector),
      escapeCsvCell(issue.snippet),
      escapeCsvCell(issue.suggestedColorHex || ''),
      escapeCsvCell(fixText),
      escapeCsvCell(issue.wcagUrl || ''),
      escapeCsvCell(issue.emagRecommendation || ''),
      escapeCsvCell(issue.en301549Clause || ''),
      escapeCsvCell(issue.rgaaCriterion || ''),
      escapeCsvCell(disabilitiesText),
      escapeCsvCell(techText),
      escapeCsvCell(howText),
    ].join(';');
  });

  let csvBody = [header, ...rows].join('\r\n');
  if (report.manualChecklist && report.manualChecklist.length > 0) {
    const manualHeader = [
      'Checklist_Manual_ID',
      'Criterio_WCAG',
      'Nivel',
      'Status',
      'Titulo',
      'Observacoes',
    ].join(';');
    const manualRows = report.manualChecklist.map((item) =>
      [
        escapeCsvCell(item.id),
        escapeCsvCell(item.wcagCriterion),
        escapeCsvCell(item.wcagLevel),
        escapeCsvCell(item.status),
        escapeCsvCell(item.title),
        escapeCsvCell(item.notes),
      ].join(';'),
    );
    csvBody += `\r\n\r\n${[manualHeader, ...manualRows].join('\r\n')}`;
  }

  if (report.plainLanguageFindings && report.plainLanguageFindings.length > 0) {
    const langHeader = [
      'Linguagem_ID',
      'Tipo',
      'Motivos',
      'Versao_Atual',
      'Versao_Sugerida',
      'Seletor_CSS',
    ].join(';');
    const langRows = report.plainLanguageFindings.map((item) =>
      [
        escapeCsvCell(item.id),
        escapeCsvCell(item.kind),
        escapeCsvCell(item.reasons.join(' | ')),
        escapeCsvCell(item.currentText),
        escapeCsvCell(item.suggestedText),
        escapeCsvCell(item.selector),
      ].join(';'),
    );
    csvBody += `\r\n\r\n${[langHeader, ...langRows].join('\r\n')}`;
  }

  // BOM UTF-8 (\uFEFF) garante acentuação correta ao abrir direto no Excel corporativo em PT-BR
  return `\uFEFF${csvBody}`;
}
