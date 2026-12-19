import { summarizeImpactByEn301549Clause } from '../analyzers/disability-impact-registry';
import { resolveRuleConfidence } from '../analyzers/rule-confidence';
import { buildWcagCoverageMatrix } from '../analyzers/wcag-coverage-matrix';
import { createStoredZipBuffer } from '../analyzers/zip-reader';
import { AuditReport, EvidenceBundleOptions } from '../types/audit';
import { decodeEvidenceDataUrl } from '../ui/evidence-capture';
import { generateAccessibilityStatementMarkdown } from './accessibility-statement-exporter';
import { serializeReportToCsv } from './csv-exporter';
import { serializeReportToEarlJsonLd } from './earl-exporter';
import { serializeReportToJson } from './report-basic-exporters';
import { buildInteractiveHtmlReport } from './report-html-template';
import { serializeReportToSarif } from './sarif-exporter';
import { serializeReportToVpatMarkdown } from './vpat-exporter';

/**
 * Empacota um kit completo e autocontido de evidências de conformidade (ZIP) contendo:
 * `manifest.json`, `relatorio.html`, `relatorio.json`, `relatorio.csv`, `relatorio.sarif`,
 * `vpat-2.5.md`, `relatorio.earl.jsonld`, `checklist-manual.json` e anexos opcionais.
 */
export function buildAuditEvidenceZip(
  report: AuditReport,
  options: EvidenceBundleOptions = {},
): Uint8Array {
  const exportOpts = {
    locale: options.locale ?? 'pt-BR',
    profile: options.profile ?? 'emag-3.1',
    includeAAA: Boolean(options.includeAAA),
  };

  let certainCount = 0;
  let needsReviewCount = 0;
  for (const issue of report.issues) {
    const conf = issue.confidence ?? resolveRuleConfidence(issue.ruleId);
    if (conf === 'needs-review') {
      needsReviewCount += 1;
    } else {
      certainCount += 1;
    }
  }

  const coverageMatrix =
    report.coverageMatrix ??
    buildWcagCoverageMatrix(report, {
      includeAAA: exportOpts.includeAAA,
      locale: exportOpts.locale,
    });

  const screenshotEntries: Record<string, Uint8Array> = {};
  let screenshotCount = 0;
  for (const issue of report.issues) {
    if (!issue.screenshotDataUrl) {
      continue;
    }
    const decoded = decodeEvidenceDataUrl(issue.screenshotDataUrl);
    if (!decoded) {
      continue;
    }
    const safeId =
      issue.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || `issue_${screenshotCount}`;
    screenshotEntries[`screenshots/${safeId}.${decoded.ext}`] = decoded.bytes;
    screenshotCount += 1;
  }

  const manifest = {
    schemaVersion: '9.1.0',
    generatedAtIso: new Date().toISOString(),
    productName: options.productName || report.pageTitle,
    auditorName: options.auditorName || 'WCAG Accessibility Auditor v9.1.0',
    targetUrl: report.url,
    auditedAtIso: report.auditedAtIso,
    profile: exportOpts.profile,
    locale: exportOpts.locale,
    includeAAA: exportOpts.includeAAA,
    screenshotCount,
    summary: {
      ...report.summary,
      certainIssuesCount: certainCount,
      needsReviewIssuesCount: needsReviewCount,
    },
    coverageSummary: coverageMatrix.summary,
    ...(report.skippedIframes ? { skippedIframes: report.skippedIframes } : {}),
    en301549Clause4Summary: summarizeImpactByEn301549Clause(report.issues),
  };

  const entries: Record<string, string | Uint8Array> = {
    'manifest.json': JSON.stringify(manifest, null, 2),
    'relatorio.html': buildInteractiveHtmlReport(report, exportOpts),
    'relatorio.json': serializeReportToJson(report),
    'relatorio.csv': serializeReportToCsv(report),
    'relatorio.sarif': serializeReportToSarif(report),
    'vpat-2.5.md': serializeReportToVpatMarkdown(report, options.productName, exportOpts),
    'relatorio.earl.jsonld': serializeReportToEarlJsonLd(report, exportOpts),
    'matriz-cobertura.json': JSON.stringify(coverageMatrix, null, 2),
    'checklist-manual.json': JSON.stringify(report.manualChecklist ?? [], null, 2),
    'declaracao-acessibilidade.md': generateAccessibilityStatementMarkdown(report, {
      organizationName: options.auditorName || 'Instituição Responsável',
      productName: options.productName || report.pageTitle,
      locale: exportOpts.locale,
    }),
    ...screenshotEntries,
    ...(options.extraFiles ?? {}),
  };

  return createStoredZipBuffer(entries);
}
