/**
 * ID único do container raiz injetado pelo validador na página auditada.
 * Todos os analisadores ignoram elementos descendentes deste ID para evitar autoauditoria.
 */
export const AUDITOR_HOST_ID = 'wcag-a11y-auditor-host';

export type WcagLevel = 'A' | 'AA' | 'AAA';

export type AuditCategory = 'keyboard' | 'contrast' | 'screen-reader' | 'plain-language';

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
  category: AuditCategory;
  severity: IssueSeverity;
  title: string;
  description: string;
  recommendation: string;
  fixExample?: IssueFixExample;
  suggestedColorHex?: string;
  selector: string;
  snippet: string;
  box?: BoundingBox;
  elementRef?: Element;
}

export interface GroupedIssueBucket {
  ruleId: string;
  wcagCriterion: string;
  wcagLevel: WcagLevel;
  wcagUrl?: string;
  category: AuditCategory;
  severity: IssueSeverity;
  title: string;
  recommendation: string;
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

export interface AuditSummary {
  totalIssues: number;
  errorCount: number;
  warningCount: number;
  keyboardIssuesCount: number;
  contrastIssuesCount: number;
  screenReaderIssuesCount: number;
  plainLanguageIssuesCount?: number;
  totalFocusableElements: number;
  totalContrastChecks: number;
  passedContrastChecks: number;
  totalScreenReaderItems: number;
  totalPlainLanguageFindings?: number;
  meetsMinimumWcagAPlusContrast: boolean;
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
}

export type VisionSimulationMode =
  | 'none'
  | 'protanopia'
  | 'deuteranopia'
  | 'tritanopia'
  | 'achromatopsia'
  | 'low-vision-blur'
  | 'low-contrast';

export type PanelDockPosition = 'right' | 'left' | 'bottom';

export interface AuditRunOptions {
  scopeRoot?: Element;
  excludedSelectors?: string[];
  ignoredRuleIds?: string[];
}

export interface InspectedElementSummary {
  selector: string;
  snippet: string;
  tagName: string;
  accessibleName: string;
  role: string;
  ariaAttributes: Array<{ name: string; value: string }>;
  tabIndex: number | null;
  isFocusable: boolean;
  box: BoundingBox;
  contrastRatio?: number;
  requiredRatio?: number;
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
  isFocusLostToBody: boolean;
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
}

export interface OverlayVisibilityState {
  showKeyboardOrder: boolean;
  showIssueHighlights: boolean;
  showScreenReaderBadges: boolean;
  showLandmarksAndHeadings?: boolean;
}
