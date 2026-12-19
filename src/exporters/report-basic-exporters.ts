import { AuditReport } from '../types/audit';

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
