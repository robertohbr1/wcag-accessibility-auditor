/**
 * ID único do container raiz injetado pelo validador na página auditada.
 * Todos os analisadores ignoram elementos descendentes deste ID para evitar autoauditoria.
 */
export const AUDITOR_HOST_ID = 'wcag-a11y-auditor-host';

export type WcagLevel = 'A' | 'AA' | 'AAA';

export type ReportLocale = 'pt-BR' | 'en' | 'es';

export type ComplianceProfileId =
  'wcag22-aa' | 'wcag22-aaa' | 'emag-3.1' | 'en-301-549' | 'rgaa-4.1';

export type AuditCategory =
  'keyboard' | 'contrast' | 'screen-reader' | 'plain-language' | 'usability' | 'security';

export type IssueSeverity = 'error' | 'warning';

export interface RgbaColor {
  r: number;
  g: number;
  b: number;
  a: number;
}

export interface BoundingBox {
  top: number;
  left: number;
  width: number;
  height: number;
  right: number;
  bottom: number;
}

export interface IssueFixExample {
  before: string;
  after: string;
}

export interface ContrastMeasurement {
  elementSelector: string;
  elementSnippet: string;
  textSample: string;
  foregroundHex: string;
  backgroundHex: string;
  contrastRatio: number;
  requiredRatio: number;
  fontSizePx: number;
  fontWeight: number;
  isLargeText: boolean;
  passed: boolean;
  needsManualReview?: boolean;
  apcaLc?: number;
  apcaRequiredLc?: number;
  apcaPassed?: boolean;
  suggestedForegroundHex?: string;
  suggestedContrastRatio?: number;
  sourceType?: 'text' | 'placeholder';
  box: BoundingBox;
  elementRef?: Element;
}

export interface KeyboardStopItem {
  order: number;
  tabIndex: number;
  tagName: string;
  role: string;
  accessibleName: string;
  selector: string;
  snippet: string;
  box: BoundingBox;
  hasOrderAnomaly: boolean;
  anomalyReason?: string;
  hasFocusIndicatorWarning: boolean;
  elementRef?: Element;
}

export type ScreenReaderCategory =
  'landmark' | 'heading' | 'link' | 'button' | 'form-control' | 'image' | 'table';

export interface ScreenReaderItem {
  order: number;
  category: ScreenReaderCategory;
  role: string;
  headingLevel?: number;
  accessibleName: string;
  announcementPreview: string;
  selector: string;
  snippet: string;
  box: BoundingBox;
  hasIssue: boolean;
  elementRef?: Element;
}

export interface AuditIssue {
  id: string;
  ruleId: string;
  wcagCriterion: string;
  wcagLevel: WcagLevel;
  wcagUrl?: string;
  emagRecommendation?: string;
  en301549Clause?: string;
  rgaaCriterion?: string;
  category: AuditCategory;
  severity: IssueSeverity;
  confidence?: import('./governance-and-enterprise').IssueConfidence;
  title: string;
  description: string;
  recommendation: string;
  fixExample?: IssueFixExample;
  suggestedColorHex?: string;
  screenshotDataUrl?: string;
  selector: string;
  fingerprint?: string;
  snippet: string;
  box?: BoundingBox;
  elementRef?: Element;
  affectedDisabilities?: import('./disability-impact').DisabilityGroupImpactEntry[];
  assistiveTechnologies?: import('./disability-impact').AssistiveTechnologyId[];
  userImpactSummary?: string;
}

export interface GroupedIssueBucket {
  ruleId: string;
  wcagCriterion: string;
  wcagLevel: WcagLevel;
  wcagUrl?: string;
  emagRecommendation?: string;
  en301549Clause?: string;
  rgaaCriterion?: string;
  category: AuditCategory;
  severity: IssueSeverity;
  title: string;
  recommendation: string;
  affectedDisabilities?: import('./disability-impact').DisabilityGroupImpactEntry[];
  assistiveTechnologies?: import('./disability-impact').AssistiveTechnologyId[];
  userImpactSummary?: string;
  issues: AuditIssue[];
}

export interface AuditComparisonResult {
  baselineAuditedAtIso: string;
  currentAuditedAtIso: string;
  baselineUrl: string;
  currentUrl: string;
  resolvedIssues: AuditIssue[];
  newIssues: AuditIssue[];
  persistingIssues: AuditIssue[];
  errorDelta: number;
  warningDelta: number;
}

export interface AccessibilityScoreSummary {
  score: number;
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  errorPenalty: number;
  warningPenalty: number;
}

export interface AuditSummary {
  totalIssues: number;
  errorCount: number;
  warningCount: number;
  keyboardIssuesCount: number;
  contrastIssuesCount: number;
  screenReaderIssuesCount: number;
  plainLanguageIssuesCount?: number;
  usabilityIssuesCount?: number;
  securityIssuesCount?: number;
  totalFocusableElements: number;
  totalContrastChecks: number;
  passedContrastChecks: number;
  totalScreenReaderItems: number;
  totalPlainLanguageFindings?: number;
  meetsMinimumWcagAPlusContrast: boolean;
  accessibilityScore?: AccessibilityScoreSummary;
  usabilityScore?: import('./usability-and-governance').UsabilityScoreSummary;
  securityScore?: import('./usability-and-governance').SecurityScoreSummary;
}

export type PlainLanguageFindingKind = 'plain-language' | 'gender-neutral' | 'ambiguous-text';

export interface PlainLanguageFinding {
  id: string;
  kind: PlainLanguageFindingKind;
  ruleId: string;
  title: string;
  reasons: string[];
  currentText: string;
  suggestedText: string;
  readabilityScore?: number;
  selector: string;
  snippet: string;
  box: BoundingBox;
  elementRef?: Element;
}

export type LinearReadingStatus = 'spoken' | 'aria-hidden';

export type LinearReadingKind =
  'landmark' | 'heading' | 'text' | 'interactive' | 'image' | 'decorative';

export interface LinearReadingNode {
  order: number;
  status: LinearReadingStatus;
  kind: LinearReadingKind;
  text: string;
  role: string;
  selector: string;
  snippet: string;
  box: BoundingBox;
  elementRef?: Element;
}

export type ManualCheckStatus = 'pending' | 'pass' | 'fail' | 'not-applicable';

export interface ManualCheckItem {
  id: string;
  wcagCriterion: string;
  wcagLevel: WcagLevel;
  title: string;
  guidance: string;
  status: ManualCheckStatus;
  notes: string;
  steps?: string[];
  testedAtIso?: string;
  testerName?: string;
  evidenceNote?: string;
}

export type VisionSimulationMode =
  | 'none'
  | 'protanopia'
  | 'deuteranopia'
  | 'tritanopia'
  | 'achromatopsia'
  | 'low-vision-blur'
  | 'low-contrast'
  | 'forced-colors'
  | 'dark-mode'
  | 'high-contrast'
  | 'prefers-contrast-more'
  | 'prefers-contrast-less'
  | 'tunnel-vision'
  | 'dyslexia';

export type ViewportSimulationMode =
  'none' | 'zoom-200' | 'zoom-400' | 'mobile-320' | 'mobile-keyboard';

export type PanelDockPosition = 'right' | 'left' | 'bottom';

export interface AuditRunOptions {
  scopeRoot?: Element;
  excludedSelectors?: string[];
  ignoredRuleIds?: string[];
  onlyCategories?: AuditCategory[];
  onlyRuleIds?: string[];
  fastMode?: boolean;
  includePlainLanguage?: boolean;
  includeUsability?: boolean;
  includeSecurity?: boolean;
  interactionTargetSelector?: string;
  includeAAA?: boolean;
  profile?: ComplianceProfileId;
}

export interface ReportExportOptions {
  locale?: ReportLocale;
  profile?: ComplianceProfileId;
  includeAAA?: boolean;
}

export interface InspectedElementSummary {
  selector: string;
  snippet: string;
  tagName: string;
  accessibleName: string;
  accessibleNameBreakdown?: import('../dom/accessible-name').AccessibleNameBreakdown;
  role: string;
  ariaAttributes: Array<{ name: string; value: string }>;
  tabIndex: number | null;
  isFocusable: boolean;
  box: BoundingBox;
  contrastRatio?: number;
  requiredRatio?: number;
  apcaLc?: number;
  apcaRequiredLc?: number;
  foregroundHex?: string;
  backgroundHex?: string;
  elementRef: Element;
}

export interface TextSpacingClipEntry {
  selector: string;
  snippet: string;
  textSample: string;
  box: BoundingBox;
  elementRef: Element;
}

export interface LiveFocusSnapshot {
  selector: string;
  tagName: string;
  role: string;
  accessibleName: string;
  states: string[];
  isObscuredByFixed: boolean;
  obscuredBySelector?: string;
  suggestedScrollMarginCss?: string;
  isFocusLostToBody: boolean;
  isScrollJump?: boolean;
  scrollJumpPx?: number;
  focusLostByDomRemoval?: boolean;
  elementRef: Element;
}

export interface AuditReport {
  url: string;
  pageTitle: string;
  documentLang: string;
  auditedAtIso: string;
  scopedSelector?: string;
  summary: AuditSummary;
  issues: AuditIssue[];
  keyboardStops: KeyboardStopItem[];
  contrastMeasurements: ContrastMeasurement[];
  screenReaderItems: ScreenReaderItem[];
  linearReadingFlow?: LinearReadingNode[];
  manualChecklist?: ManualCheckItem[];
  plainLanguageFindings?: PlainLanguageFinding[];
  skippedIframes?: import('./triage-and-coverage').SkippedIframeInfo[];
  coverageMatrix?: import('./triage-and-coverage').WcagCoverageMatrix;
  performanceProfile?: import('./triage-and-coverage').AuditPerformanceProfile;
  interactionCost?: import('./usability-and-governance').InteractionCostMetrics;
}

export interface OverlayVisibilityState {
  showKeyboardOrder: boolean;
  showIssueHighlights: boolean;
  showScreenReaderBadges: boolean;
  showLandmarksAndHeadings?: boolean;
  showTargetAreas?: boolean;
}

export interface DynamicFocusAuditResult {
  testedStopsCount: number;
  trappedSelectors: string[];
  lostFocusSteps: number;
  passed: boolean;
  summaryMessage: string;
}

export interface RuleCatalogEntry {
  ruleId: string;
  wcagCriterion: string;
  wcagLevel: WcagLevel;
  wcagUrl?: string;
  emagRecommendation?: string;
  en301549Clause?: string;
  rgaaCriterion?: string;
  category: AuditCategory;
  severity: IssueSeverity;
  confidence?: import('./governance-and-enterprise').IssueConfidence;
  title: string;
  recommendation: string;
  affectedUsers?: import('./disability-impact').DisabilityGroupImpactEntry[];
  assistiveTechnologies?: import('./disability-impact').AssistiveTechnologyId[];
  howItAffects?: string;
}

export interface AuditTrendPoint {
  auditedAtIso: string;
  url: string;
  score: number;
  grade: AccessibilityScoreSummary['grade'];
  errorCount: number;
  warningCount: number;
}

export interface AuditTrendSummary {
  points: AuditTrendPoint[];
  scoreDelta: number;
  errorDelta: number;
  warningDelta: number;
  direction: 'improving' | 'stable' | 'regressing';
}

export interface AxeViolationLike {
  id: string;
  impact?: 'minor' | 'moderate' | 'serious' | 'critical' | null;
  description?: string;
  help: string;
  helpUrl?: string;
  tags?: string[];
  nodes: Array<{
    target: string[];
    html?: string;
    failureSummary?: string;
  }>;
}

export interface AxeRunResultsLike {
  violations: AxeViolationLike[];
  passes?: Array<{ id: string }>;
  incomplete?: AxeViolationLike[];
}

export interface AxeCrossCheckSummary {
  totalInternalIssues: number;
  totalAxeViolations: number;
  bothDetected: Array<{
    wcagCriterion: string;
    internalRuleIds: string[];
    axeRuleIds: string[];
  }>;
  onlyInternal: Array<{
    ruleId: string;
    wcagCriterion: string;
    count: number;
  }>;
  onlyAxe: Array<{
    axeRuleId: string;
    wcagCriterion: string;
    help: string;
    nodeCount: number;
  }>;
}

export interface CrawlPageResult {
  url: string;
  statusCode: number;
  pageTitle: string;
  score: number;
  grade: AccessibilityScoreSummary['grade'];
  errorCount: number;
  warningCount: number;
  report: AuditReport;
}

export interface SiteCrawlReport {
  startUrl: string;
  crawledAtIso: string;
  totalPages: number;
  averageScore: number;
  totalErrors: number;
  totalWarnings: number;
  pages: CrawlPageResult[];
  failedUrls: Array<{ url: string; reason: string }>;
  crossPageConsistency?: import('./disability-impact').CrossPageConsistencyReport;
  crossPageIssues?: AuditIssue[];
  templateDeduplication?: import('./governance-and-enterprise').TemplateDeduplicationReport;
  attachments?: import('./governance-and-enterprise').AttachmentAuditResult[];
  failedAttachments?: Array<{ url: string; reason: string }>;
  brokenLinks?: Array<{ sourceUrl: string; targetUrl: string; statusCode: number }>;
  wcagEmSamplingPlan?: import('./usability-and-governance').WcagEmSamplingPlan;
}

export interface PdfCheckItem {
  id: string;
  ruleId: string;
  wcagCriterion: string;
  wcagLevel: WcagLevel;
  passed: boolean;
  severity: IssueSeverity;
  title: string;
  details: string;
}

export interface PdfAccessibilityReport {
  sourceName: string;
  pdfVersion: string;
  byteLength: number;
  pageCount: number;
  isTagged: boolean;
  isPdfUaCandidate: boolean;
  hasTextLayer: boolean;
  hasOutlines: boolean;
  isEncrypted: boolean;
  documentLang: string | null;
  documentTitle: string | null;
  score: AccessibilityScoreSummary;
  checks: PdfCheckItem[];
  issues: AuditIssue[];
}

export type VisualRegressionStateName =
  'default' | 'focus-ring' | 'zoom-200' | 'reflow-400-320px' | 'text-spacing-1412';

export interface VisualDiffStateResult {
  state: VisualRegressionStateName;
  passed: boolean;
  width: number;
  height: number;
  totalPixels: number;
  diffPixelCount: number;
  diffRatio: number;
  reason?: string;
  baselinePath?: string;
  currentPath?: string;
  diffPath?: string;
}

export interface VisualRegressionReport {
  passed: boolean;
  maxDiffRatio: number;
  states: VisualDiffStateResult[];
  failedStatesCount: number;
}

export interface DomVisualStateSnapshot {
  url: string;
  viewportWidth: number;
  scrollWidth: number;
  horizontalOverflowPx: number;
  focusStopsCount: number;
  focusObscuredCount: number;
  focusSuppressedCount: number;
  clippedContainersCount: number;
}

export interface DomVisualRegressionDiff {
  passed: boolean;
  overflowDeltaPx: number;
  focusObscuredDelta: number;
  focusSuppressedDelta: number;
  clippedContainersDelta: number;
  regressions: string[];
}

export type ScreenReaderStepAction =
  | { type: 'next'; count?: number }
  | { type: 'previous'; count?: number }
  | { type: 'interact' }
  | { type: 'act' }
  | { type: 'type'; text: string };

export interface ScreenReaderStepResult {
  stepIndex: number;
  action: ScreenReaderStepAction;
  spokenPhrases: string[];
  activeItemText: string;
}

export type ScreenReaderAssertion =
  | { kind: 'contains'; text: string; description?: string }
  | { kind: 'matches'; pattern: string; flags?: string; description?: string }
  | { kind: 'role-announced'; role: string; description?: string }
  | { kind: 'landmark-present'; landmark: string; description?: string }
  | { kind: 'no-empty-announcements'; description?: string }
  | { kind: 'live-region-announced'; text?: string; description?: string };

export interface ScreenReaderAssertionOutcome {
  assertion: ScreenReaderAssertion;
  passed: boolean;
  details: string;
}

export interface ScreenReaderJourneyReport {
  engine: string;
  totalSteps: number;
  spokenPhraseLog: string[];
  steps: ScreenReaderStepResult[];
  assertions: ScreenReaderAssertionOutcome[];
  interactionCost?: {
    totalNavigations: number;
    stopsToMain: number | null;
    stopsToFirstFormField: number | null;
  };
  passed: boolean;
}

export * from './multi-engine-and-docs';
export * from './disability-impact';
export * from './portal-widgets-and-flows';
export * from './governance-and-enterprise';
export * from './triage-and-coverage';
export * from './usability-and-governance';
