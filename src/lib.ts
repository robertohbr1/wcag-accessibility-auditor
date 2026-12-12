export {
  analyzeAmbiguousText,
  type AmbiguousTextAnalysisResult,
} from './analyzers/ambiguous-text-rules';
export { computeApcaLc, evaluateApcaContrast, getRequiredApcaLc } from './analyzers/apca-contrast';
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
  type AccessibilityGrade,
  type AuditGateOptions,
  type AuditGateResult,
} from './analyzers/ci-gate';
export {
  suggestAccessibleForegroundColor,
  type ColorContrastSuggestion,
} from './analyzers/color-suggestions';
export {
  COMPLIANCE_PROFILE_LABELS,
  formatProfileReference,
  resolveComplianceReferences,
  resolveEn301549Clause,
  resolveRgaaCriterion,
} from './analyzers/compliance-profiles';
export { runCoreAccessibilityAudit } from './analyzers/core-audit-runner';
export {
  analyzeCrossPageConsistency,
  extractPageConsistencySnapshot,
} from './analyzers/cross-page-consistency-analyzer';
export {
  ALL_DISABILITY_GROUPS,
  ASSISTIVE_TECH_LABELS,
  DISABILITY_GROUP_METADATA,
  formatAssistiveTechLabel,
  formatDisabilityGroupLabel,
  formatDisabilityImpactBadgeText,
  formatIntensityLabel,
  INTENSITY_LABELS,
} from './analyzers/disability-impact-metadata';
export {
  enrichIssueWithDisabilityImpact,
  getExplicitRuleImpact,
  resolveRuleUserImpact,
  RULE_DISABILITY_IMPACT_MAP,
  summarizeImpactByEn301549Clause,
} from './analyzers/disability-impact-registry';
export {
  discoverInteractiveTriggers,
  runDynamicStateAudit,
} from './analyzers/dynamic-state-auditor';
export { auditHtmlEmail } from './analyzers/email-accessibility-analyzer';
export { EMAG_RECOMMENDATION_LABELS, resolveEmagRecommendation } from './analyzers/emag-mapping';
export {
  analyzeGenderNeutralText,
  type GenderNeutralAnalysisResult,
} from './analyzers/gender-neutral-rules';
export {
  prioritizeAuditIssues,
  resolveAffectedDisabilityGroups,
} from './analyzers/impact-prioritizer';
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
  crossCheckMultiEngines,
  normalizeLighthouseAudits,
  normalizePa11yIssues,
} from './analyzers/multi-engine-bridge';
export { auditOfficeDocumentBuffer } from './analyzers/office-document-analyzer';
export { auditPdfBuffer } from './analyzers/pdf-accessibility-analyzer';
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
  createDomScreenReaderDriver,
  createGuidepupAdapter,
  runScreenReaderJourney,
  type GuidepupLikeController,
  type ScreenReaderDriver,
} from './analyzers/screen-reader-e2e';
export {
  analyzeSensoryCharacteristics,
  type SensoryCharacteristicsResult,
} from './analyzers/sensory-characteristics-rule';
export {
  lintMarkupSource,
  lintMultipleSources,
  serializeSourceLintToSarif,
} from './analyzers/source-a11y-linter';
export {
  createUserTestingProtocol,
  formatUserTestingProtocolMarkdown,
  summarizeUserTestingSession,
} from './analyzers/user-testing-session';
export {
  captureDomVisualStateSnapshot,
  compareDomVisualSnapshots,
  comparePixelBuffers,
  VISUAL_REGRESSION_STATES,
  type PixelCompareOptions,
  type PixelCompareResult,
  type RgbaImageBuffer,
} from './analyzers/visual-regression';
export { analyzeWcagAaaRules } from './analyzers/wcag-aaa-rules';
export { analyzeTimingAndSessionRules } from './analyzers/timing-and-session-rules';
export {
  checkAccessibleAuthEnhancedAaa,
  checkProgrammaticPurposeAaa,
  checkTimeoutDataLossWarningAaa,
} from './analyzers/wcag-aaa-cognitive-rules';
export { createStoredZipBuffer, inflateRawDeflate, readZipEntries } from './analyzers/zip-reader';
export { formatMarkdownPrSummary, type PrSummaryOptions } from './exporters/pr-summary-exporter';
export {
  serializeTrendToHtmlDashboard,
  type TrendDashboardOptions,
} from './exporters/trend-dashboard-exporter';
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
export {
  getProfileColumnHeading,
  getReportI18n,
  normalizeLocale,
  type ReportI18nStrings,
} from './i18n/report-i18n';
export { runDynamicFocusTrapTest } from './ui/dynamic-focus-tester';
export { inspectElementDetails } from './ui/element-picker';
export {
  ScreenMagnifierController,
  type MagnifierTargetSummary,
  type MagnifierZoomFactor,
} from './ui/screen-magnifier';
export {
  MotorTremorSimulatorController,
  type MotorTremorPointerState,
} from './ui/motor-cognitive-simulator';
export { ScreenCurtainController } from './ui/screen-curtain';
export { VoiceControlSimulatorController } from './ui/voice-control-simulator';
export * from './types/audit';
