export {
  analyzeAmbiguousText,
  type AmbiguousTextAnalysisResult,
} from './analyzers/ambiguous-text-rules';
export {
  mergeAuditConfig,
  parseAuditConfigJson,
  type AuditConfigFile,
} from './analyzers/audit-config';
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
  analyzeGenderNeutralText,
  type GenderNeutralAnalysisResult,
} from './analyzers/gender-neutral-rules';
export {
  buildManualChecklistStorageKey,
  createDefaultManualChecklist,
  loadPersistedManualChecklist,
  savePersistedManualChecklist,
  summarizeManualChecklist,
  type ManualChecklistSummary,
} from './analyzers/manual-checklist';
export { findObscuringFixedElement } from './analyzers/motion-reflow-rules';
export {
  analyzePlainLanguage,
  type PlainLanguageAuditResult,
} from './analyzers/plain-language-analyzer';
export { computePortugueseFleschScore } from './analyzers/plain-language-lexicon';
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
  serializeReportToSarif,
} from './exporters/report-exporter';
export { inspectElementDetails } from './ui/element-picker';
export * from './types/audit';
