import {
  auditActiveModalOrMenu,
  type ActiveModalAuditReport,
} from '../analyzers/active-modal-auditor';
import {
  scanFocusAndStateContrast,
  type FocusStateContrastScanReport,
} from '../analyzers/focus-state-contrast-scanner';
import { buildFormAccessibilityGallery } from '../analyzers/form-gallery-analyzer';
import {
  analyzeSecurityHeaders,
  type RawHttpHeadersMap,
} from '../analyzers/security-headers-analyzer';
import {
  verifySkipLinksLive,
  type SkipLinkVerificationReport,
} from '../analyzers/skip-link-verifier';
import type { AccessibilityScoreSummary, AuditIssue, AuditReport } from '../types/audit';
import type {
  SecurityScoreSummary,
  UsabilityScoreSummary,
} from '../types/usability-and-governance';
import type { QuickMatrixReport } from './quick-matrix-runner';

export interface ExecutiveCheckupBlocker {
  issueId: string;
  ruleId: string;
  category: AuditIssue['category'];
  severity: AuditIssue['severity'];
  title: string;
  selector: string;
}

export interface ExecutiveCheckupReport {
  checkedAtIso: string;
  wcagScore?: AccessibilityScoreSummary;
  usabilityScore?: UsabilityScoreSummary;
  securityScore?: SecurityScoreSummary;
  skipLinks: SkipLinkVerificationReport;
  focusContrast: FocusStateContrastScanReport;
  formsTotal: number;
  formsWithIssues: number;
  activeModal: ActiveModalAuditReport | null;
  quickMatrix: QuickMatrixReport | null;
  headerIssuesCount: number;
  topBlockers: ExecutiveCheckupBlocker[];
}

function rankBlockerIssue(issue: AuditIssue): number {
  let score = issue.severity === 'error' ? 100 : 30;
  if (issue.category === 'security' && issue.severity === 'error') {
    score += 40;
  }
  const blocksDisability = (issue.affectedDisabilities ?? []).some((d) => d.intensity === 'blocks');
  if (blocksDisability) {
    score += 25;
  }
  if (issue.confidence === 'certain') {
    score += 10;
  }
  return score;
}

/**
 * Executa um checkup executivo em 1 clique consolidando notas WCAG · UX · SEG,
 * skip-links, contraste de foco, galeria de formulários, modal aberto (se houver),
 * matriz rápida opcional e os Top 3 bloqueadores priorizados.
 */
export function runExecutiveCheckup(
  doc: Document,
  win: Window,
  report: AuditReport,
  options?: {
    runQuickMatrix?: () => QuickMatrixReport;
    headers?: RawHttpHeadersMap;
  },
): ExecutiveCheckupReport {
  const skipLinks = verifySkipLinksLive(doc, win);
  const focusContrast = scanFocusAndStateContrast(doc, win);
  const forms = buildFormAccessibilityGallery(doc, win);
  const formsWithIssues = forms.filter((f) => f.status !== 'ok').length;
  const modalResult = auditActiveModalOrMenu(doc, win);
  const activeModal = modalResult.found ? modalResult : null;
  const quickMatrix = options?.runQuickMatrix ? options.runQuickMatrix() : null;

  let headerIssuesCount = 0;
  if (options?.headers && Object.keys(options.headers).length > 0) {
    const hasSensitiveForm = Boolean(doc.querySelector('input[type="password"]'));
    headerIssuesCount = analyzeSecurityHeaders(options.headers, report.url, {
      hasSensitiveForm,
    }).length;
  }

  const topBlockers: ExecutiveCheckupBlocker[] = [...report.issues]
    .sort((a, b) => rankBlockerIssue(b) - rankBlockerIssue(a))
    .slice(0, 3)
    .map((issue) => ({
      issueId: issue.id,
      ruleId: issue.ruleId,
      category: issue.category,
      severity: issue.severity,
      title: issue.title,
      selector: issue.selector,
    }));

  return {
    checkedAtIso: new Date().toISOString(),
    wcagScore: report.summary.accessibilityScore,
    usabilityScore: report.summary.usabilityScore,
    securityScore: report.summary.securityScore,
    skipLinks,
    focusContrast,
    formsTotal: forms.length,
    formsWithIssues,
    activeModal,
    quickMatrix,
    headerIssuesCount,
    topBlockers,
  };
}
