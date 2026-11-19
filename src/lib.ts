export { runAccessibilityAudit, runAccessibilityAuditAsync } from './analyzers/audit-runner';
export {
  evaluateAuditGate,
  formatCiSummary,
  type AuditGateOptions,
  type AuditGateResult,
} from './analyzers/ci-gate';
export {
  suggestAccessibleForegroundColor,
  type ColorContrastSuggestion,
} from './analyzers/color-suggestions';
export {
  createDefaultManualChecklist,
  summarizeManualChecklist,
  type ManualChecklistSummary,
} from './analyzers/manual-checklist';
export {
  buildIssueFixExample,
  enrichIssueWithRemediation,
  resolveWcagReferenceUrl,
} from './analyzers/remediation-guide';
export {
  compareAuditReports,
  groupIssuesByRule,
  parseAuditReportJson,
} from './exporters/report-comparison';
export {
  serializeReportToCsv,
  serializeReportToHtml,
  serializeReportToJson,
} from './exporters/report-exporter';
export * from './types/audit';
