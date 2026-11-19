/**
 * ID único do container raiz injetado pelo validador na página auditada.
 * Todos os analisadores ignoram elementos descendentes deste ID para evitar autoauditoria.
 */
export const AUDITOR_HOST_ID = 'wcag-a11y-auditor-host';

export type WcagLevel = 'A' | 'AA';

export type AuditCategory = 'keyboard' | 'contrast' | 'screen-reader';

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
  category: AuditCategory;
  severity: IssueSeverity;
  title: string;
  description: string;
  recommendation: string;
  selector: string;
  snippet: string;
  box?: BoundingBox;
  elementRef?: Element;
}

export interface AuditSummary {
  totalIssues: number;
  errorCount: number;
  warningCount: number;
  keyboardIssuesCount: number;
  contrastIssuesCount: number;
  screenReaderIssuesCount: number;
  totalFocusableElements: number;
  totalContrastChecks: number;
  passedContrastChecks: number;
  totalScreenReaderItems: number;
  meetsMinimumWcagAPlusContrast: boolean;
}

export interface AuditReport {
  url: string;
  pageTitle: string;
  documentLang: string;
  auditedAtIso: string;
  summary: AuditSummary;
  issues: AuditIssue[];
  keyboardStops: KeyboardStopItem[];
  contrastMeasurements: ContrastMeasurement[];
  screenReaderItems: ScreenReaderItem[];
}

export interface OverlayVisibilityState {
  showKeyboardOrder: boolean;
  showIssueHighlights: boolean;
  showScreenReaderBadges: boolean;
}
