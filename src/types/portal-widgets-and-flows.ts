import type {
  AccessibilityScoreSummary,
  AuditIssue,
  AuditReport,
  ComplianceProfileId,
} from './audit';
import type { CrossPageConsistencyReport } from './disability-impact';

export type CaptionTrackFormat = 'vtt' | 'srt';

export interface CaptionCueItem {
  index: number;
  startSec: number;
  endSec: number;
  lines: string[];
  text: string;
  cps: number;
}

export interface CaptionValidationReport {
  sourceName: string;
  format: CaptionTrackFormat;
  cueCount: number;
  averageCps: number;
  maxCps: number;
  hasSpeakerOrSoundCue: boolean;
  score: AccessibilityScoreSummary;
  issues: AuditIssue[];
}

export type AriaApgWidgetKind =
  'tablist' | 'menu' | 'menubar' | 'listbox' | 'radiogroup' | 'combobox' | 'tree' | 'slider';

export interface AriaApgWidgetResult {
  kind: AriaApgWidgetKind;
  selector: string;
  label: string;
  passed: boolean;
  note: string;
}

export interface AriaApgKeyboardAuditReport {
  testedWidgetsCount: number;
  widgets: AriaApgWidgetResult[];
  issues: AuditIssue[];
  passed: boolean;
}

export interface SpaRouteSnapshot {
  url: string;
  pathnameAndSearch: string;
  title: string;
  activeSelector: string;
  headingText: string;
  liveRegionText: string;
}

export interface SpaRouteTransitionResult {
  fromUrl: string;
  toUrl: string;
  titleUpdated: boolean;
  focusManaged: boolean;
  issues: AuditIssue[];
}

export type LiveRegionPoliteness = 'polite' | 'assertive' | 'off';

export interface LiveRegionLogEntry {
  id: string;
  timestampIso: string;
  politeness: LiveRegionPoliteness;
  selector: string;
  text: string;
  status: 'announced' | 'anti-pattern';
  antiPatternRuleId?: string;
  note?: string;
}

export interface LiveRegionInspectorSummary {
  totalAnnouncements: number;
  antiPatternCount: number;
  assertiveCount: number;
  entries: LiveRegionLogEntry[];
  issues: AuditIssue[];
}

export interface DesignTokenColor {
  name: string;
  hex: string;
  theme: string;
  roleHint: 'foreground' | 'background' | 'unknown';
}

export interface DesignTokenPairResult {
  foregroundToken: string;
  backgroundToken: string;
  theme: string;
  foregroundHex: string;
  backgroundHex: string;
  contrastRatio: number;
  passedAA: boolean;
  passedAALarge: boolean;
  passedAAA: boolean;
  apcaLc: number;
  apcaPassed: boolean;
  suggestedForegroundHex?: string;
}

export interface DesignTokenContrastReport {
  tokensCount: number;
  pairsChecked: number;
  failuresCount: number;
  pairs: DesignTokenPairResult[];
  issues: AuditIssue[];
  passed: boolean;
}

export interface SourceAutoFixEntry {
  ruleId: string;
  filePath: string;
  line: number;
  description: string;
  before: string;
  after: string;
}

export interface SourceAutoFixResult {
  fixedCode: string;
  appliedFixes: SourceAutoFixEntry[];
  remainingIssues: import('./multi-engine-and-docs').SourceLintIssue[];
  changed: boolean;
}

export interface AxTreeNodeLike {
  nodeId: string;
  ignored?: boolean;
  role?: { value?: string };
  name?: { value?: string };
  backendDOMNodeId?: number;
  properties?: Array<{ name: string; value?: { value?: unknown } }>;
}

export interface AxTreeDivergence {
  kind: 'unnamed-in-axtree' | 'only-internal' | 'only-axtree';
  role: string;
  nodeId?: string;
  selector?: string;
  details: string;
}

export interface AxTreeCrossCheckReport {
  totalAxNodes: number;
  ignoredAxNodes: number;
  unnamedInteractiveInAxTree: number;
  internalUnnamedCount: number;
  divergences: AxTreeDivergence[];
  agreementSummary: string;
}

export type BrowserJourneyStep =
  | { type: 'navigate'; url: string }
  | { type: 'fill'; selector: string; value: string }
  | { type: 'click'; selector: string }
  | { type: 'press'; key: string }
  | { type: 'waitForSelector'; selector: string; timeoutMs?: number }
  | { type: 'audit'; label: string };

export interface BrowserJourneyDefinition {
  name: string;
  baseUrl?: string;
  steps: BrowserJourneyStep[];
}

export interface BrowserJourneyStepResult {
  stepIndex: number;
  label: string;
  url: string;
  pageTitle: string;
  score: number;
  grade: AccessibilityScoreSummary['grade'];
  errorCount: number;
  warningCount: number;
  tabStops?: number;
  tabStopsToMain?: number | null;
  report: AuditReport;
}

export interface BrowserJourneyReport {
  journeyName: string;
  auditedAtIso: string;
  auditedStepsCount: number;
  averageScore: number;
  totalErrors: number;
  totalWarnings: number;
  steps: BrowserJourneyStepResult[];
  crossPageConsistency?: CrossPageConsistencyReport;
  crossPageIssues: AuditIssue[];
  templateDeduplication?: import('./governance-and-enterprise').TemplateDeduplicationReport;
  interactionCost?: {
    totalClicks: number;
    totalFills: number;
    totalKeyPresses: number;
    maxTabStopsObserved: number;
    averageTabStopsToMain: number | null;
  };
  passed: boolean;
}

export interface AccessibleMatcherOptions {
  maxErrors?: number;
  includeAAA?: boolean;
  includePlainLanguage?: boolean;
  ignoredRuleIds?: string[];
  excludedSelectors?: string[];
  profile?: ComplianceProfileId;
}

export interface AccessibleAssertionResult {
  pass: boolean;
  errorCount: number;
  warningCount: number;
  report: AuditReport;
  message: () => string;
}
