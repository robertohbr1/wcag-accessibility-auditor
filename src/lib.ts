export {
  CORE_ANALYZER_REGISTRY,
  evaluateAnalyzerSkipReason,
  measureDurationMs,
  PRIMARY_ANALYZER_RULE_IDS,
  type AnalyzerContext,
  type AnalyzerDefinition,
} from './analyzers/analyzer-registry';
export {
  buildActionPlan,
  estimateIssueScorePenalty,
  formatActionPlanAsMarkdown,
  formatEffortLabel,
  formatIssueAsMarkdownTicket,
  formatPageRegionLabel,
  formatPriorityTierLabel,
  inferIssuePageRegion,
  isTemplateShellRegion,
} from './analyzers/action-plan-builder';
export { buildBrokenAssetIssues, type FailedAssetEntry } from './analyzers/broken-asset-analyzer';
export { analyzeSecurityFrontendRules } from './analyzers/security-frontend-rules';
export {
  analyzeSecurityHeaders,
  type RawHttpHeadersMap,
} from './analyzers/security-headers-analyzer';
export { analyzeV11ImplementationQualityRules } from './analyzers/implementation-quality-v11-rules';
export {
  auditActiveModalOrMenu,
  type ActiveModalAuditReport,
  type ActiveModalCheckItem,
} from './analyzers/active-modal-auditor';
export {
  buildFormAccessibilityGallery,
  type FormGalleryEntry,
} from './analyzers/form-gallery-analyzer';
export {
  analyzeTableHeadersMap,
  type TableCellAssociation,
  type TableXrayReport,
} from './analyzers/table-xray-analyzer';
export {
  scanFocusAndStateContrast,
  type FocusStateContrastFinding,
  type FocusStateContrastScanReport,
} from './analyzers/focus-state-contrast-scanner';
export {
  auditReducedMotionCompliance,
  type ReducedMotionAuditReport,
  type ReducedMotionViolation,
} from './ui/reduced-motion-verifier';
export {
  findKnownSecretMatch,
  maskSensitiveValue,
  redactSensitiveSnippet,
  redactSetCookieHeader,
} from './utils/secret-masking';
export {
  runFormValidationAccessibilityTest,
  type FormValidationFormSummary,
  type FormValidationScenarioKind,
  type FormValidationScenarioResult,
  type FormValidationTestReport,
} from './analyzers/form-validation-tester';
export { computeResilientIssueFingerprint } from './analyzers/issue-fingerprint';
export {
  buildScreenReaderPreviewFromElement,
  inspectElementInteractiveStates,
  type ElementInteractiveStateComparison,
  type InteractiveStateSnapshot,
  type ScreenReaderPreviewEntry,
} from './ui/element-state-inspector';
export {
  evaluatePageReadiness,
  type PageReadinessStatus,
  type PageReadinessVerdict,
} from './ui/panel-readiness';
export { discoverAuditableRegions, type AuditableRegionOption } from './ui/panel-region-scope';
export {
  computeAccessibleNameBreakdown,
  type AccessibleNameBreakdown,
  type AccessibleNameSource,
} from './dom/accessible-name';
export {
  auditPrintMediaStyles,
  type PrintMediaAuditReport,
  type PrintMediaFinding,
} from './analyzers/print-media-auditor';
export {
  buildMiniSparklineSvg,
  buildRouteHistoryChartSvg,
  clearRouteAuditHistory,
  computeRouteHistoryDelta,
  loadRouteAuditHistory,
  recordRouteAuditHistory,
  type RouteAuditHistoryDelta,
  type RouteAuditHistoryEntry,
} from './analyzers/route-audit-history';
export {
  formatIssueAsAiFixPrompt,
  formatShortShareSummary,
} from './exporters/quick-share-exporter';
export { NoCssSimulatorController } from './ui/no-css-simulator';
export {
  runQuickPreferenceMatrix,
  type QuickMatrixModeId,
  type QuickMatrixModeResult,
  type QuickMatrixReport,
} from './ui/quick-matrix-runner';
export { buildRegionHeatmapBuckets, type RegionHeatmapBucket } from './ui/panel-region-heatmap';
export { analyzeV99ImplementationQualityRules } from './analyzers/implementation-quality-v99-rules';
export { analyzeUiColorOnlyDistinction } from './analyzers/ui-color-distinction-rule';
export {
  verifySkipLinksLive,
  type SkipLinkVerificationItem,
  type SkipLinkVerificationReport,
} from './analyzers/skip-link-verifier';
export {
  buildPagePaletteMatrix,
  extractPageColorPalette,
  type PagePaletteMatrixReport,
  type PaletteColorSwatch,
  type PaletteMatrixCell,
} from './analyzers/page-palette-matrix';
export {
  TEXT_EXPANSION_RTL_LABELS,
  TextExpansionRtlSimulatorController,
  type TextExpansionRtlMode,
  type TextExpansionRtlResult,
} from './ui/text-expansion-rtl-simulator';
export {
  collectPageMediaItems,
  type MediaItemKind,
  type MediaItemStatus,
  type PageMediaGalleryItem,
} from './ui/panel-media-gallery';
export {
  parseTeamConfigPreset,
  serializeTeamConfigPreset,
  type ParseTeamConfigResult,
  type TeamConfigPreset,
} from './ui/team-config-preset';
export { analyzeV10ImplementationQualityRules } from './analyzers/implementation-quality-v10-rules';
export {
  analyzeContentLanguageMismatch,
  detectDominantLanguage,
  type DominantLanguageResult,
  type SupportedContentLang,
} from './analyzers/content-language-mismatch-rule';
export {
  runTolerantFormatTest,
  type TolerantFieldKind,
  type TolerantFormatCaseResult,
  type TolerantFormatTestReport,
} from './analyzers/tolerant-format-tester';
export { buildIssueReproductionSteps } from './analyzers/reproduction-steps-builder';
export {
  analyzeSuppressionCalibration,
  type CalibrationRecommendation,
  type SuppressionCalibrationEntry,
  type SuppressionCalibrationReport,
} from './analyzers/suppression-calibrator';
export {
  SessionTimerDetectorController,
  type DetectedSessionTimer,
  type SessionTimerDetectorSnapshot,
} from './ui/session-timer-detector';
export {
  findPageTypePreset,
  PAGE_TYPE_PRESETS,
  type PageTypePresetDefinition,
  type PageTypePresetId,
} from './ui/page-type-presets';
export {
  buildAnnotatedPageMapSvg,
  exportAnnotatedPageScreenshot,
  type AnnotatedIssueMarker,
} from './ui/annotated-page-screenshot';
export {
  isOnboardingCompleted,
  markOnboardingCompleted,
  ONBOARDING_STORAGE_KEY,
  ONBOARDING_TOUR_STEPS,
  type OnboardingTourStep,
} from './ui/panel-onboarding-tour';
export {
  analyzeAmbiguousText,
  type AmbiguousTextAnalysisResult,
} from './analyzers/ambiguous-text-rules';
export { analyzePortalWidgetRules } from './analyzers/portal-widgets-rules';
export { computeApcaLc, evaluateApcaContrast, getRequiredApcaLc } from './analyzers/apca-contrast';
export {
  auditAttachmentBuffer,
  discoverAttachmentLinks,
} from './analyzers/attachment-audit-orchestrator';
export {
  mergeAuditConfig,
  parseAuditConfigJson,
  type AuditConfigFile,
} from './analyzers/audit-config';
export { runAriaApgKeyboardAudit } from './analyzers/aria-apg-keyboard-auditor';
export { runAccessibilityAudit, runAccessibilityAuditAsync } from './analyzers/audit-runner';
export {
  calculateAccessibilityScore,
  calculateUsabilityScore,
  computeAuditTrend,
} from './analyzers/audit-score';
export {
  CONTENT_EDITOR_RULE_IDS,
  getContentEditorRuleIds,
  isContentEditorRule,
} from './analyzers/content-editor-rules';
export { analyzeEmagPortalRules } from './analyzers/emag-portal-rules';
export { analyzeInteractionCost } from './analyzers/interaction-cost-analyzer';
export {
  aggregatePortfolioResults,
  computePortfolioTrend,
  parsePortfolioConfigJson,
} from './analyzers/portfolio-aggregator';
export { importScreenReaderLog } from './analyzers/screen-reader-log-importer';
export {
  calculateSusScore,
  summarizeSusAndSeq,
  SUS_QUESTIONS_PT_BR,
  type SusSeqAggregateResult,
} from './analyzers/sus-seq-calculator';
export { analyzeTextSpacingAndLiveMediaRules } from './analyzers/text-spacing-and-media-rules';
export {
  analyzeUsabilityHeuristicsRules,
  checkFormErrorSummary,
} from './analyzers/usability-heuristics-rules';
export { analyzeUsabilityNavigationRules } from './analyzers/usability-navigation-rules';
export { analyzeWcagAaaExtraRules } from './analyzers/wcag-aaa-extra-rules';
export {
  buildWcagEmSamplingPlan,
  classifyPortalPageType,
  parseSitemapXml,
  type WcagEmSamplingOptions,
} from './analyzers/wcag-em-sampler';
export { crossCheckWithAxeResults, runOptionalAxeCrossCheck } from './analyzers/axe-bridge';
export { crossCheckWithAxTree } from './analyzers/axtree-bridge';
export { auditCaptionTrack, parseCaptionTrack } from './analyzers/caption-track-validator';
export {
  evaluateAuditGate,
  formatCiSummary,
  type AccessibilityGrade,
  type AuditGateOptions,
  type AuditGateResult,
} from './analyzers/ci-gate';
export {
  analyzeChartColorBlindness,
  simulateColorBlindness,
  type ColorBlindnessSimulationType,
} from './analyzers/chart-colorblind-analyzer';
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
  analyzeCssLayoutOrderRules,
  checkWebVisualPresentationAaa,
} from './analyzers/css-layout-order-rules';
export {
  analyzeCrossPageConsistency,
  extractPageConsistencySnapshot,
} from './analyzers/cross-page-consistency-analyzer';
export { analyzeDatagridAndTableRules } from './analyzers/datagrid-and-table-rules';
export {
  analyzeDatavizAndPortalRules,
  checkVideoSignLanguageAaa,
} from './analyzers/dataviz-and-portal-rules';
export {
  auditDesignTokenContrast,
  parseDesignTokensFromCss,
  parseDesignTokensFromJson,
  type DesignTokenAuditOptions,
} from './analyzers/design-token-auditor';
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
export { analyzeKeyboardNavigation } from './analyzers/keyboard-analyzer';
export { analyzeLanguageOfPartsRules } from './analyzers/language-of-parts-rule';
export {
  buildManualChecklistStorageKey,
  buildMatrixDrivenManualChecklist,
  createDefaultManualChecklist,
  extractCriterionCodes,
  findIssuesForManualItem,
  findManualItemsForIssue,
  loadPersistedManualChecklist,
  savePersistedManualChecklist,
  summarizeManualChecklist,
  type ManualChecklistSummary,
} from './analyzers/manual-checklist';
export {
  addLocalSuppression,
  buildLocalSuppressionsStorageKey,
  findMatchingLocalSuppression,
  formatSuppressionsForA11yRc,
  loadLocalSuppressions,
  removeLocalSuppression,
  saveLocalSuppressions,
  type AddLocalSuppressionInput,
} from './analyzers/local-suppressions';
export {
  buildSessionBaselineSnapshot,
  buildSessionBaselineStorageKey,
  clearSessionBaseline,
  diffReportAgainstSessionBaseline,
  loadSessionBaseline,
  saveSessionBaseline,
} from './analyzers/session-baseline';
export {
  buildWcagCoverageMatrix,
  WCAG_CRITERIA_A_AA,
  WCAG_CRITERIA_AAA,
  type WcagCriterionDefinition,
} from './analyzers/wcag-coverage-matrix';
export {
  collectAuditableElements,
  collectAuditableElementsWithMeta,
  type CollectElementsOptions,
  type CollectElementsResult,
} from './dom/dom-traverser';
export { findObscuringFixedElement } from './analyzers/motion-reflow-rules';
export {
  analyzeMobileInputRules,
  checkMobileAndCognitiveAaaRules,
} from './analyzers/mobile-and-cognitive-rules';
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
export { NEEDS_REVIEW_RULE_IDS, resolveRuleConfidence } from './analyzers/rule-confidence';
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
  autoFixMarkupSource,
  lintMarkupSource,
  lintMultipleSources,
  serializeSourceLintToSarif,
} from './analyzers/source-a11y-linter';
export {
  captureSpaRouteSnapshot,
  evaluateSpaRouteTransition,
  SpaRouteTransitionMonitor,
} from './analyzers/spa-route-auditor';
export { deduplicateMultipageIssues } from './analyzers/template-deduplicator';
export { assertAccessibleDom, toBeAccessible } from './analyzers/test-matchers';
export { analyzeWebComponentsRules } from './analyzers/web-components-rules';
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
  buildActionableTickets,
  buildAuditEvidenceZip,
  generateAccessibilityStatementHtml,
  generateAccessibilityStatementMarkdown,
  serializePortfolioToHtmlDashboard,
  serializePortfolioTrendToHtmlDashboard,
  serializeReportToCsv,
  serializeReportToEarlJsonLd,
  serializeReportToHtml,
  serializeReportToJson,
  serializeReportToSarif,
  serializeReportToVpatMarkdown,
  serializeTicketsToAzureDevOpsCsv,
  serializeTicketsToGitLabCsv,
  serializeTicketsToJiraCsv,
  serializeToWcagEmReportToolJson,
} from './exporters/report-exporter';
export {
  getCachedBoundingClientRect,
  getCachedComputedStyle,
  LayoutSnapshotCache,
  withLayoutSnapshotCache,
} from './dom/layout-snapshot-cache';
export {
  buildEditorDiagnostics,
  buildEditorQuickFixes,
} from './integrations/editor-diagnostics-adapter';
export {
  createPlaywrightA11yHelper,
  runPlaywrightPageA11yCheck,
  type PlaywrightA11yCheckResult,
  type PlaywrightA11yOptions,
  type PlaywrightPageLike,
  type PlaywrightTestInfoLike,
} from './integrations/playwright-a11y-fixture';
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
export { LiveRegionInspectorController } from './ui/live-region-inspector';
export {
  buildSuggestedLiveDraft,
  hasAutoFixCandidate,
  isCssCodeInput,
  normalizeCssForLivePreview,
  type LiveFixDraft,
} from './ui/live-fix-draft-builder';
export { formatLiveFixesAsMarkdown, type LiveFixExportEntry } from './ui/live-fix-export';
export {
  verifySingleRuleOnElement,
  type LiveRuleVerificationResult,
} from './ui/live-rule-verifier';
export {
  buildHtmlFromQuickFieldValue,
  getQuickFieldSpecForRule,
  readQuickFieldValue,
  type QuickFieldSpec,
} from './ui/live-quick-fields';
export {
  adjustHexLightness,
  buildContrastCssRule,
  CONTRAST_TUNER_RULE_IDS,
  evaluateLiveContrastPair,
  hexToHsl,
  isContrastTunerRule,
  readElementInitialContrastState,
  suggestTunedColorForLevel,
  type ElementContrastInitialState,
  type LiveContrastMetrics,
} from './ui/live-contrast-tuner';
export {
  generatePlaywrightJourneySpec,
  KeyboardJourneyRecorderController,
  type RecordedKeyboardStep,
} from './ui/keyboard-journey-recorder';
export {
  applyLiveFixesToSourceFiles,
  formatLiveFixesAsUnifiedDiffPreview,
  generateUnifiedDiffForText,
  parseLiveFixesJson,
  serializeLiveFixesToJson,
  type LiveFixPatchBundle,
  type SourceFileEntry,
  type SourcePatchMatchEntry,
  type SourcePatchPlanResult,
} from './exporters/source-patch-exporter';
export {
  auditDiscoveredAttachmentsInBrowser,
  buildAttachmentCliHint,
  discoverPageAttachmentsAndMedia,
  type AttachmentBrowserAuditItem,
  type DiscoveredAttachmentItem,
  type DiscoveredMediaElement,
  type DiscoveredPageAttachments,
  type PageAttachmentsAuditSummary,
} from './ui/page-attachments-auditor';
export {
  LiveHtmlPreviewController,
  resolveInitialHtmlDraft,
  type ActiveHtmlEditRecord,
  type ApplyHtmlEditHandler,
  type ApplyHtmlEditOptions,
  type ApplyHtmlEditResult,
} from './ui/live-html-preview';
export {
  focusElementForScreenReader,
  formatAccessibleAnnouncement,
  NarratorVoiceController,
} from './ui/narrator-controller';
export {
  buildAnnotatedEvidenceSvgDataUrl,
  decodeEvidenceDataUrl,
  isSafeEvidenceImageDataUrl,
} from './ui/evidence-capture';
export {
  buildPageStructureSummary,
  type PageStructureSummary,
  type StructureHeadingNode,
  type StructureViewFilter,
} from './ui/panel-structure-renderer';
export { TextZoomSimulatorController } from './ui/text-zoom-simulator';
export { ScreenCurtainController } from './ui/screen-curtain';
export { VoiceControlSimulatorController } from './ui/voice-control-simulator';
export {
  buildBeforeAfterSessionReportHtml,
  computeLiveScoreProjection,
  type LiveScoreProjection,
} from './ui/panel-live-projection';
export { computeSimulatorStateDiff, type SimulatorDiffResult } from './ui/panel-simulator-diff';
export {
  SessionJourneyAccumulator,
  type JourneyScreenSnapshot,
  type JourneySummary,
} from './ui/session-journey-accumulator';
export {
  findHorizontalOverflowCulprits,
  findOverlappingSiblingElements,
} from './analyzers/layout-overlap-detector';
export { analyzeExtraImplementationQualityRules } from './analyzers/implementation-quality-extra-rules';
export { applyPersonaPreset, PANEL_PERSONAS, type PanelPersonaConfig } from './ui/panel-persona';
export { KeyboardSmokeTesterController } from './ui/keyboard-smoke-tester';
export {
  RuntimeHealthMonitor,
  type RuntimeHealthAlert,
  type RuntimeHealthSnapshot,
} from './ui/runtime-health-monitor';
export { renderErrorMinimap } from './ui/overlay-minimap';
export * from './types/audit';
