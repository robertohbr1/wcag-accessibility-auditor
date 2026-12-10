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
export { calculateAccessibilityScore, computeAuditTrend } from './analyzers/audit-score';
export { crossCheckWithAxeResults, runOptionalAxeCrossCheck } from './analyzers/axe-bridge';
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
export { runCoreAccessibilityAudit } from './analyzers/core-audit-runner';
export { EMAG_RECOMMENDATION_LABELS, resolveEmagRecommendation } from './analyzers/emag-mapping';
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
  formatRuleCatalogMarkdown,
  RULE_CATALOG,
  serializeRuleCatalogJson,
} from './analyzers/rule-catalog';
export {
  analyzeSensoryCharacteristics,
  type SensoryCharacteristicsResult,
} from './analyzers/sensory-characteristics-rule';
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
  serializeReportToVpatMarkdown,
} from './exporters/report-exporter';
export { runDynamicFocusTrapTest } from './ui/dynamic-focus-tester';
export { inspectElementDetails } from './ui/element-picker';
export * from './types/audit';
