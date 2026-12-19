import {
  formatAssistiveTechLabel,
  formatDisabilityImpactBadgeText,
} from '../analyzers/disability-impact-metadata';
import { resolveRuleUserImpact } from '../analyzers/disability-impact-registry';
import { AuditReport, ReportExportOptions } from '../types/audit';
import {
  generateAccessibilityStatementHtml,
  generateAccessibilityStatementMarkdown,
} from './accessibility-statement-exporter';
import { buildAuditEvidenceZip } from './evidence-bundle-exporter';
import { serializeReportToEarlJsonLd } from './earl-exporter';
import { serializePortfolioToHtmlDashboard } from './portfolio-dashboard-exporter';
import { formatMarkdownPrSummary } from './pr-summary-exporter';
import { buildInteractiveHtmlReport } from './report-html-template';
import { serializeReportToSarif } from './sarif-exporter';
import {
  buildActionableTickets,
  serializeTicketsToAzureDevOpsCsv,
  serializeTicketsToGitLabCsv,
  serializeTicketsToJiraCsv,
} from './ticket-exporter';
import { serializeReportToVpatMarkdown } from './vpat-exporter';
import { serializeToWcagEmReportToolJson } from './wcag-em-exporter';

export {
  buildActionableTickets,
  buildAuditEvidenceZip,
  formatMarkdownPrSummary,
  generateAccessibilityStatementHtml,
  generateAccessibilityStatementMarkdown,
  serializePortfolioToHtmlDashboard,
  serializeReportToEarlJsonLd,
  serializeReportToSarif,
  serializeReportToVpatMarkdown,
  serializeTicketsToAzureDevOpsCsv,
  serializeTicketsToGitLabCsv,
  serializeTicketsToJiraCsv,
  serializeToWcagEmReportToolJson,
};

function escapeCsvCell(raw: string): string {
  const normalized = raw.replace(/\r?\n/g, ' ');
  return `"${normalized.replace(/"/g, '""')}"`;
}

/**
 * Serializa o relatório em JSON removendo referências DOM (`elementRef`) para garantir exportação limpa.
 */
export function serializeReportToJson(report: AuditReport): string {
  const cleanPayload = {
    url: report.url,
    pageTitle: report.pageTitle,
    documentLang: report.documentLang,
    auditedAtIso: report.auditedAtIso,
    summary: report.summary,
    issues: report.issues.map(({ elementRef: _ref, ...rest }) => rest),
    keyboardStops: report.keyboardStops.map(({ elementRef: _ref, ...rest }) => rest),
    contrastMeasurements: report.contrastMeasurements.map(({ elementRef: _ref, ...rest }) => rest),
    screenReaderItems: report.screenReaderItems.map(({ elementRef: _ref, ...rest }) => rest),
    ...(report.linearReadingFlow
      ? {
          linearReadingFlow: report.linearReadingFlow.map(({ elementRef: _ref, ...rest }) => rest),
        }
      : {}),
    ...(report.manualChecklist ? { manualChecklist: report.manualChecklist } : {}),
    ...(report.plainLanguageFindings
      ? {
          plainLanguageFindings: report.plainLanguageFindings.map(
            ({ elementRef: _ref, ...rest }) => rest,
          ),
        }
      : {}),
    ...(report.skippedIframes ? { skippedIframes: report.skippedIframes } : {}),
    ...(report.coverageMatrix ? { coverageMatrix: report.coverageMatrix } : {}),
    ...(report.performanceProfile ? { performanceProfile: report.performanceProfile } : {}),
    ...(report.interactionCost ? { interactionCost: report.interactionCost } : {}),
  };

  return JSON.stringify(cleanPayload, null, 2);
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

/**
 * Gera um documento HTML autocontido e imprimível com todo o diagnóstico de acessibilidade.
 */
export function serializeReportToHtml(report: AuditReport, options?: ReportExportOptions): string {
  return buildInteractiveHtmlReport(report, options);
}

/**
 * Dispara o download de um arquivo gerado localmente no navegador sem envio para servidores externos.
 */
export function triggerReportDownload(
  filename: string,
  content: string,
  mimeType: string,
  doc: Document,
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = doc.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  doc.body.appendChild(link);
  link.click();
  doc.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Dispara o download de um arquivo binário (ex.: pacote ZIP de evidências) localmente no navegador.
 */
export function triggerBinaryDownload(
  filename: string,
  bytes: Uint8Array,
  mimeType: string,
  doc: Document,
): void {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = doc.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  doc.body.appendChild(link);
  link.click();
  doc.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
