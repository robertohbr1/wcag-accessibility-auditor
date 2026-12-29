import type {
  AccessibilityScoreSummary,
  AuditIssue,
  GovernedSuppressionEntry,
  ImpactPriorityTier,
  ReportLocale,
  TemplateShellRegion,
  UserTestingProfileId,
} from './audit';

export interface UsabilityScoreSummary {
  score: number;
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  issueCount: number;
  errorCount: number;
  warningCount: number;
  penalty: number;
}

export interface SecurityScoreSummary {
  score: number;
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  issueCount: number;
  errorCount: number;
  warningCount: number;
  penalty: number;
}

export interface InteractionCostMetrics {
  totalTabStops: number;
  tabStopsToMain: number | null;
  tabStopsToFirstFormField: number | null;
  tabStopsToTarget?: number | null;
  targetSelector?: string;
  screenReaderStopsToMain: number | null;
  screenReaderStopsToFirstFormField: number | null;
  estimatedPointerDistancePx: number;
}

export interface WebVitalsBudgets {
  maxCls?: number;
  maxLcpMs?: number;
  maxTransferBytes?: number;
}

export interface BrowserWebVitalsMetrics {
  cls: number;
  lcpMs: number | null;
  totalTransferBytes: number;
  resourceCount: number;
  networkProfile: 'default' | 'slow-3g';
  warnings: string[];
  passed: boolean;
}

export interface SusSurveyResponse {
  participantCode: string;
  profileId: UserTestingProfileId;
  answers: number[];
}

export interface SeqTaskRating {
  taskId: string;
  participantCode: string;
  profileId: UserTestingProfileId;
  rating: number;
}

export interface SusScoreResult {
  score: number;
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  adjective: string;
}

export interface UsabilityMetricsByProfile {
  total: number;
  completed: number;
  completionRate: number;
  blockers: number;
  avgDurationSeconds?: number;
  avgSeq?: number;
  avgSus?: number;
}

export interface AccessibilityStatementOptions {
  organizationName: string;
  productName: string;
  contactEmail?: string;
  contactPhone?: string;
  contactUrl?: string;
  feedbackChannel?: string;
  conformanceTarget?: 'WCAG 2.2 AA' | 'WCAG 2.2 AAA' | 'eMAG 3.1';
  knownLimitations?: string[];
  remediationPlan?: string;
  reviewDateIso?: string;
  suppressions?: GovernedSuppressionEntry[];
  locale?: ReportLocale;
}

export type WcagEmPageType =
  'home' | 'search' | 'form' | 'login' | 'news' | 'table' | 'accessibility' | 'other';

export interface WcagEmSamplePage {
  url: string;
  sampleKind: 'structured' | 'random';
  pageType: WcagEmPageType;
}

export interface WcagEmSamplingPlan {
  siteUrl: string;
  generatedAtIso: string;
  sitemapUrl?: string;
  totalDiscoveredUrls: number;
  structuredSample: WcagEmSamplePage[];
  randomSample: WcagEmSamplePage[];
  allSelectedUrls: string[];
}

export interface PortfolioSiteConfig {
  id: string;
  name: string;
  unit: string;
  url?: string;
  reportPath?: string;
  owner?: string;
}

export interface PortfolioConfigFile {
  title: string;
  sites: PortfolioSiteConfig[];
}

export interface PortfolioSiteResult {
  id: string;
  name: string;
  unit: string;
  url: string;
  owner?: string;
  score: number;
  grade: AccessibilityScoreSummary['grade'];
  usabilityScore?: number;
  errorCount: number;
  warningCount: number;
  usabilityIssuesCount: number;
  auditedAtIso: string;
  topIssues?: AuditIssue[];
}

export interface PortfolioUnitRanking {
  unit: string;
  sitesCount: number;
  averageScore: number;
  averageUsabilityScore: number;
  totalErrors: number;
  totalWarnings: number;
  totalUsabilityIssues: number;
  grade: AccessibilityScoreSummary['grade'];
}

export interface PortfolioSummaryReport {
  title: string;
  generatedAtIso: string;
  totalSites: number;
  averageScore: number;
  averageUsabilityScore: number;
  totalErrors: number;
  totalWarnings: number;
  totalUsabilityIssues: number;
  sites: PortfolioSiteResult[];
  unitRankings: PortfolioUnitRanking[];
}

export type TicketExportTarget = 'jira' | 'azure-devops' | 'gitlab';

export interface ExportedTicketItem {
  key: string;
  ruleId: string;
  title: string;
  description: string;
  priority: ImpactPriorityTier;
  wcagCriterion: string;
  wcagLevel: 'A' | 'AA' | 'AAA';
  category: string;
  region: TemplateShellRegion;
  isTemplateGlobal: boolean;
  affectedPagesCount: number;
  occurrences: number;
  selectors: string[];
  labels: string[];
  effort: 'low' | 'medium' | 'high';
  estimatedScoreGain: number;
}

export type RealScreenReaderEngine = 'nvda' | 'jaws' | 'voiceover';

export interface ScreenReaderLogEntry {
  index: number;
  rawText: string;
  normalizedText: string;
  detectedRole?: string;
  isUnlabeledControl: boolean;
  isLandmarkMain: boolean;
  isFormControl: boolean;
}

export interface ImportedScreenReaderLogReport {
  engine: RealScreenReaderEngine;
  totalUtterances: number;
  entries: ScreenReaderLogEntry[];
  unlabeledControls: ScreenReaderLogEntry[];
  stopsToMain: number | null;
  stopsToFirstFormField: number | null;
  repeatedPhrases: Array<{ text: string; count: number }>;
  observations: import('./audit').UserTestingObservation[];
}

export interface PortfolioTrendPoint {
  generatedAtIso: string;
  title: string;
  totalSites: number;
  averageScore: number;
  averageUsabilityScore: number;
  totalErrors: number;
  totalUsabilityIssues: number;
}

export interface PortfolioUnitTrendEntry {
  unit: string;
  initialScore: number;
  latestScore: number;
  scoreDelta: number;
  initialUsabilityScore: number;
  latestUsabilityScore: number;
  usabilityScoreDelta: number;
  latestErrors: number;
}

export interface PortfolioTrendSummary {
  title: string;
  points: PortfolioTrendPoint[];
  scoreDelta: number;
  usabilityScoreDelta: number;
  errorDelta: number;
  direction: 'improving' | 'regressing' | 'stable';
  unitTrends: PortfolioUnitTrendEntry[];
}
