import { summarizeImpactByEn301549Clause } from '../analyzers/disability-impact-registry';
import { resolveRuleConfidence } from '../analyzers/rule-confidence';
import { buildWcagCoverageMatrix } from '../analyzers/wcag-coverage-matrix';
import { createStoredZipBuffer } from '../analyzers/zip-reader';
import { AuditReport, EvidenceBundleOptions } from '../types/audit';
import { serializeReportToEarlJsonLd } from './earl-exporter';
import { serializeReportToCsv, serializeReportToJson } from './report-exporter';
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

  const manifest = {
    schemaVersion: '7.0.0',
    generatedAtIso: new Date().toISOString(),
    productName: options.productName || report.pageTitle,
    auditorName: options.auditorName || 'WCAG Accessibility Auditor v7.0.0',
    targetUrl: report.url,
    auditedAtIso: report.auditedAtIso,
    profile: exportOpts.profile,
    locale: exportOpts.locale,
    includeAAA: exportOpts.includeAAA,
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
    ...(options.extraFiles ?? {}),
  };

  return createStoredZipBuffer(entries);
}
