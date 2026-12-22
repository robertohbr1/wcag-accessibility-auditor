import type {
  AccessibilityScoreSummary,
  AuditIssue,
  ComplianceProfileId,
  IssueSeverity,
  ReportLocale,
} from './audit';

export type IssueConfidence = 'certain' | 'needs-review';

export interface GovernedSuppressionEntry {
  ruleId: string;
  selector?: string;
  reason: string;
  owner?: string;
  expiresAt?: string;
}

export type TemplateShellRegion = 'header' | 'nav' | 'footer' | 'main' | 'aside' | 'unknown';

export interface TemplateIssueCluster {
  key: string;
  ruleId: string;
  title: string;
  severity: IssueSeverity;
  wcagCriterion: string;
  region: TemplateShellRegion;
  normalizedSelector: string;
  affectedPagesCount: number;
  affectedUrls: string[];
  impactStatement: string;
}

export interface TemplateDeduplicationReport {
  totalRawIssues: number;
  uniqueTemplateClustersCount: number;
  deduplicatedTemplateOccurrences: number;
  pageSpecificIssuesCount: number;
  deduplicationSavingsPercent: number;
  templateFindings: TemplateIssueCluster[];
  pageSpecificFindings: Array<{
    url: string;
    ruleId: string;
    selector: string;
    title: string;
    severity: IssueSeverity;
  }>;
}

export type AttachmentKind = 'pdf' | 'docx' | 'xlsx' | 'pptx' | 'vtt' | 'srt';

export interface AttachmentAuditResult {
  url: string;
  kind: AttachmentKind;
  fileName: string;
  byteLength: number;
  score: number;
  grade: AccessibilityScoreSummary['grade'];
  errorCount: number;
  warningCount: number;
  issues: AuditIssue[];
}

export interface EvidenceBundleOptions {
  locale?: ReportLocale;
  profile?: ComplianceProfileId;
  includeAAA?: boolean;
  auditorName?: string;
  productName?: string;
  extraFiles?: Record<string, string | Uint8Array>;
}

export type EditorDiagnosticSeverity = 'error' | 'warning';

export interface EditorDiagnosticRange {
  start: { line: number; character: number };
  end: { line: number; character: number };
}

export interface EditorDiagnosticItem {
  filePath: string;
  ruleId: string;
  severity: EditorDiagnosticSeverity;
  code: string;
  source: 'wcag-a11y-auditor';
  message: string;
  range: EditorDiagnosticRange;
  wcagCriterion: string;
}

export interface EditorQuickFixItem {
  filePath: string;
  ruleId: string;
  title: string;
  line: number;
  before: string;
  after: string;
}

export interface BrowserFailedRequest {
  url: string;
  status: number;
  method?: string;
}

export interface BrowserRuntimeDiagnostics {
  consoleErrors: string[];
  pageErrors: string[];
  failedRequests: BrowserFailedRequest[];
}
