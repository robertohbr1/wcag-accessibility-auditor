import type {
  AccessibilityScoreSummary,
  AuditCategory,
  AuditIssue,
  AuditReport,
  AxeRunResultsLike,
  ComplianceProfileId,
  IssueSeverity,
  WcagLevel,
} from './audit';

export interface ApcaContrastEvaluation {
  apcaLc: number;
  apcaRequiredLc: number;
  apcaPassed: boolean;
  polarity: 'dark-on-light' | 'light-on-dark';
}

export type DynamicStateTriggerKind =
  'disclosure' | 'details' | 'tab' | 'modal' | 'form-validation';

export interface DynamicStateTransitionResult {
  triggerSelector: string;
  triggerLabel: string;
  kind: DynamicStateTriggerKind;
  stateChanged: boolean;
  newIssuesCount: number;
  behavioralWarningsCount: number;
  notes: string[];
}

export interface DynamicStateAuditOptions {
  maxStates?: number;
  includeAAA?: boolean;
  profile?: ComplianceProfileId;
}

export interface DynamicStateAuditReport {
  testedStatesCount: number;
  transitions: DynamicStateTransitionResult[];
  discoveredIssues: AuditIssue[];
  behavioralIssues: AuditIssue[];
  apgKeyboard?: import('./portal-widgets-and-flows').AriaApgKeyboardAuditReport;
  runtimeErrors?: string[];
  passed: boolean;
  summaryMessage: string;
}

export type MultiEngineSource = 'internal' | 'axe-core' | 'pa11y' | 'lighthouse';

export interface Pa11yIssueLike {
  code: string;
  type: 'error' | 'warning' | 'notice' | string;
  message: string;
  selector?: string;
  context?: string;
}

export interface LighthouseAuditLike {
  id: string;
  title: string;
  description?: string;
  score: number | null;
  details?: {
    items?: Array<Record<string, unknown>>;
  };
}

export interface NormalizedEngineFinding {
  engine: MultiEngineSource;
  ruleId: string;
  wcagCriterion: string;
  severity: IssueSeverity;
  message: string;
  count: number;
}

export interface MultiEngineCriterionSummary {
  wcagCriterion: string;
  engines: MultiEngineSource[];
  findingCount: number;
  ruleIdsByEngine: Partial<Record<MultiEngineSource, string[]>>;
  confidence: 'consensus' | 'single-engine';
  needsManualVerification: boolean;
}

export interface MultiEngineComparisonReport {
  activeEngines: MultiEngineSource[];
  engineCounts: Partial<Record<MultiEngineSource, number>>;
  consensusCriteria: MultiEngineCriterionSummary[];
  singleEngineFindings: MultiEngineCriterionSummary[];
  agreementRate: number;
}

export type DisabilityImpactGroup =
  | 'blind-screen-reader'
  | 'low-vision'
  | 'color-blind'
  | 'deaf-hard-of-hearing'
  | 'limited-hearing'
  | 'speech-voice-control'
  | 'keyboard-motor'
  | 'limited-reach'
  | 'photosensitive-vestibular'
  | 'cognitive-dyslexia'
  | 'privacy-assistive';

export type ImpactPriorityTier = 'blocker' | 'critical' | 'high' | 'moderate' | 'quick-win';

export interface PrioritizedIssueBucket {
  ruleId: string;
  title: string;
  wcagCriterion: string;
  wcagLevel: WcagLevel;
  category: AuditCategory;
  severity: IssueSeverity;
  occurrences: number;
  impactScore: number;
  tier: ImpactPriorityTier;
  estimatedEffort: 'low' | 'medium' | 'high';
  affectedGroups: DisabilityImpactGroup[];
  affectedUsers?: import('./disability-impact').DisabilityGroupImpactEntry[];
  assistiveTechnologies?: import('./disability-impact').AssistiveTechnologyId[];
  howItAffects?: string;
  sampleSelectors: string[];
}

export interface ImpactPrioritizationSummary {
  totalIssues: number;
  prioritizedBuckets: PrioritizedIssueBucket[];
  topBlockers: PrioritizedIssueBucket[];
  quickWins: PrioritizedIssueBucket[];
  impactByGroup: Record<DisabilityImpactGroup, number>;
}

export type OfficeDocumentFormat = 'docx' | 'xlsx' | 'pptx';

export interface OfficeCheckItem {
  id: string;
  ruleId: string;
  wcagCriterion: string;
  wcagLevel: WcagLevel;
  passed: boolean;
  severity: IssueSeverity;
  title: string;
  details: string;
}

export interface OfficeAccessibilityReport {
  sourceName: string;
  format: OfficeDocumentFormat;
  byteLength: number;
  entryCount: number;
  documentTitle: string | null;
  documentLang: string | null;
  score: AccessibilityScoreSummary;
  checks: OfficeCheckItem[];
  issues: AuditIssue[];
}

export interface EmailAccessibilityReport {
  sourceName: string;
  documentLang: string | null;
  documentTitle: string | null;
  textLength: number;
  imageCount: number;
  layoutTableCount: number;
  score: AccessibilityScoreSummary;
  issues: AuditIssue[];
}

export interface SourceLintIssue {
  id: string;
  ruleId: string;
  wcagCriterion: string;
  wcagLevel: WcagLevel;
  category: AuditCategory;
  severity: IssueSeverity;
  filePath: string;
  line: number;
  column: number;
  title: string;
  recommendation: string;
  snippet: string;
}

export interface SourceLintReport {
  filesScanned: number;
  totalIssues: number;
  errorCount: number;
  warningCount: number;
  issues: SourceLintIssue[];
  passed: boolean;
}

export interface BrowserEmulatedPreferences {
  colorScheme?: 'light' | 'dark' | 'no-preference';
  reducedMotion?: 'reduce' | 'no-preference';
  forcedColors?: 'active' | 'none';
  contrast?: 'more' | 'less' | 'no-preference';
}

export type BrowserMatrixPresetId =
  | 'desktop-default'
  | 'dark-mode'
  | 'forced-colors'
  | 'reduced-motion'
  | 'high-contrast'
  | 'mobile-320-reflow'
  | 'mobile-375-touch';

export interface BrowserMatrixPreset {
  id: BrowserMatrixPresetId;
  label: string;
  viewport: { width: number; height: number };
  preferences: BrowserEmulatedPreferences;
}

export interface BrowserMatrixEntry {
  presetId: BrowserMatrixPresetId;
  label: string;
  viewport: { width: number; height: number };
  preferences: BrowserEmulatedPreferences;
  score: number;
  grade: AccessibilityScoreSummary['grade'];
  errorCount: number;
  warningCount: number;
  onlyInPresetIssues: AuditIssue[];
  report: AuditReport;
}

export interface BrowserPreferenceMatrixReport {
  targetUrl: string;
  auditedAtIso: string;
  entries: BrowserMatrixEntry[];
  baselinePresetId: BrowserMatrixPresetId;
  totalUniqueExclusiveIssues: number;
  passed: boolean;
}

export type UserTestingProfileId =
  | 'screen-reader-nvda-jaws'
  | 'screen-reader-voiceover-talkback'
  | 'keyboard-only-motor'
  | 'low-vision-magnifier'
  | 'voice-control'
  | 'cognitive-plain-language';

export interface UserTestingTask {
  id: string;
  profileId: UserTestingProfileId;
  profileLabel: string;
  assistiveTech: string;
  title: string;
  steps: string[];
  successCriteria: string[];
  wcagFocus: string[];
}

export interface UserTestingProtocol {
  productName: string;
  targetUrl: string;
  createdAtIso: string;
  preparationChecklist: string[];
  tasks: UserTestingTask[];
}

export interface UserTestingObservation {
  taskId: string;
  profileId: UserTestingProfileId;
  participantCode: string;
  completed: boolean;
  severity: 'blocker' | 'major' | 'minor' | 'none';
  durationSeconds?: number;
  seqRating?: number;
  notes: string;
}

export interface UserTestingSessionSummary {
  protocolId: string;
  totalObservations: number;
  completionRate: number;
  blockerCount: number;
  majorCount: number;
  susScoreAverage?: number;
  susGrade?: 'A' | 'B' | 'C' | 'D' | 'F';
  seqAverage?: number;
  avgDurationSeconds?: number;
  byProfile: Record<string, import('./usability-and-governance').UsabilityMetricsByProfile>;
  keyFindings: string[];
}

export interface MultiEngineCrossCheckInput {
  internalReport: AuditReport;
  axeResults?: AxeRunResultsLike;
  pa11yIssues?: Pa11yIssueLike[];
  lighthouseAudits?: LighthouseAuditLike[];
}
