import { AuditReport, ReportExportOptions } from '../types/audit';
import {
  generateAccessibilityStatementHtml,
  generateAccessibilityStatementMarkdown,
} from './accessibility-statement-exporter';
import { serializeReportToCsv } from './csv-exporter';
import { serializeReportToEarlJsonLd } from './earl-exporter';
import { buildAuditEvidenceZip } from './evidence-bundle-exporter';
import {
  serializePortfolioToHtmlDashboard,
  serializePortfolioTrendToHtmlDashboard,
} from './portfolio-dashboard-exporter';
import { formatMarkdownPrSummary } from './pr-summary-exporter';
import {
  serializeReportToJson,
  triggerBinaryDownload,
  triggerReportDownload,
} from './report-basic-exporters';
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
  serializePortfolioTrendToHtmlDashboard,
  serializeReportToCsv,
  serializeReportToEarlJsonLd,
  serializeReportToJson,
  serializeReportToSarif,
  serializeReportToVpatMarkdown,
  serializeTicketsToAzureDevOpsCsv,
  serializeTicketsToGitLabCsv,
  serializeTicketsToJiraCsv,
  serializeToWcagEmReportToolJson,
  triggerBinaryDownload,
  triggerReportDownload,
};

/**
 * Gera um documento HTML autocontido e imprimível com todo o diagnóstico de acessibilidade.
 */
export function serializeReportToHtml(report: AuditReport, options?: ReportExportOptions): string {
  return buildInteractiveHtmlReport(report, options);
}
