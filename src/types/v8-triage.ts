import type {
  AccessibilityScoreSummary,
  AuditIssue,
  ImpactPriorityTier,
  IssueFixExample,
  PrioritizedIssueBucket,
} from './audit';
import type { IssueConfidence, TemplateShellRegion } from './v7-enterprise';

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
