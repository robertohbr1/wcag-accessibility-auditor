import type {
  AccessibilityScoreSummary,
  AuditCategory,
  AuditIssue,
  ImpactPriorityTier,
  IssueFixExample,
  PrioritizedIssueBucket,
  WcagLevel,
} from './audit';
import type {
  GovernedSuppressionEntry,
  IssueConfidence,
  TemplateShellRegion,
} from './governance-and-enterprise';

export type HintDisplayMode = 'off' | 'auto-3s' | 'sticky';

export interface IssuePriorityMeta {
  tier: ImpactPriorityTier;
  tierLabel: string;
  effort: 'low' | 'medium' | 'high';
  effortLabel: string;
  impactScore: number;
  estimatedScoreGain: number;
  region: TemplateShellRegion;
  regionLabel: string;
  isTemplateWide: boolean;
  confidence: IssueConfidence;
}

export interface ActionPlanItem extends PrioritizedIssueBucket {
  tierLabel: string;
  effortLabel: string;
  estimatedScoreGain: number;
  primaryRegion: TemplateShellRegion;
  regionLabel: string;
  isTemplateWide: boolean;
  confidence: IssueConfidence;
  recommendation: string;
  fixExample?: IssueFixExample;
  issues: AuditIssue[];
}

export interface ActionPlanSummary {
  totalIssues: number;
  currentScore: number;
  currentGrade: AccessibilityScoreSummary['grade'];
  blockersCount: number;
  criticalCount: number;
  urgentCount: number;
  quickWinsCount: number;
  templateIssuesCount: number;
  pageIssuesCount: number;
  certainCount: number;
  needsReviewCount: number;
  quickWinScoreGain: number;
  urgentScoreGain: number;
  projectedScoreAfterUrgent: number;
  projectedScoreAfterQuickWins: number;
}

export interface AccessibilityActionPlan {
  summary: ActionPlanSummary;
  items: ActionPlanItem[];
  issueMetaById: Record<string, IssuePriorityMeta>;
}

export type CriterionCoverageKind = 'automated' | 'partial' | 'manual' | 'not-tested';

export type CriterionVerificationStatus =
  'pass' | 'fail' | 'partial' | 'manual-pending' | 'not-applicable' | 'not-evaluated';

export interface WcagCriterionCoverageEntry {
  code: string;
  level: WcagLevel;
  name: string;
  coverageKind: CriterionCoverageKind;
  status: CriterionVerificationStatus;
  automatedRuleIds: string[];
  certainRuleIds: string[];
  heuristicRuleIds: string[];
  manualCheckIds: string[];
  errorCount: number;
  warningCount: number;
  manualPassedCount: number;
  manualFailedCount: number;
  manualPendingCount: number;
  manualNotApplicableCount: number;
}

export interface WcagCoverageSummary {
  totalCriteria: number;
  automatedCount: number;
  partialCount: number;
  manualOnlyCount: number;
  notTestedCount: number;
  passedCount: number;
  failedCount: number;
  manualPendingCount: number;
  notEvaluatedCount: number;
  notApplicableCount: number;
}

export interface WcagCoverageMatrix {
  includeAAA: boolean;
  summary: WcagCoverageSummary;
  criteria: WcagCriterionCoverageEntry[];
}

export type SkippedIframeReason = 'cross-origin' | 'sandboxed' | 'empty-or-detached' | 'max-depth';

export interface SkippedIframeInfo {
  selector: string;
  src: string;
  origin: string;
  title: string;
  reason: SkippedIframeReason;
}

export interface AnalyzerTimingEntry {
  analyzerId: string;
  category: AuditCategory | 'multi';
  durationMs: number;
  issueCount: number;
  skipped: boolean;
  skipReason?: string;
}

export interface AuditPerformanceProfile {
  totalDurationMs: number;
  analyzers: AnalyzerTimingEntry[];
  skippedCount: number;
}

export interface LocalSuppressionEntry extends GovernedSuppressionEntry {
  id: string;
  createdAtIso: string;
  pageUrl: string;
  owner?: string;
  fingerprint?: string;
}

export interface SessionBaselineSnapshot {
  url: string;
  savedAtIso: string;
  signatures: string[];
}

export interface SessionBaselineDiff {
  hasBaseline: boolean;
  baselineSavedAtIso?: string;
  newIssueIds: string[];
  knownIssueIds: string[];
  resolvedCount: number;
}
