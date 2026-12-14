import { AccessibleAssertionResult, AccessibleMatcherOptions, AuditReport } from '../types/audit';
import { runAccessibilityAudit } from './audit-runner';

function resolveDocumentAndWindow(target: Document | Element): {
  doc: Document;
  win: Window;
  scopeRoot?: Element;
} {
  if ('documentElement' in target && 'querySelectorAll' in target) {
    const win = target.defaultView ?? (globalThis as unknown as Window);
    return { doc: target, win };
  }
  const doc = target.ownerDocument;
  const win = doc.defaultView ?? (globalThis as unknown as Window);
  return { doc, win, scopeRoot: target };
}

function formatFailureSummary(report: AuditReport, maxErrors: number): string {
  const errorIssues = report.issues.filter((i) => i.severity === 'error');
  const lines = [
    `Esperado no máximo ${maxErrors} erro(s) de acessibilidade, mas encontrados ${errorIssues.length} erro(s) e ${report.summary.warningCount} aviso(s):`,
  ];
  for (const issue of errorIssues.slice(0, 10)) {
    const impact = issue.affectedDisabilities?.map((d) => d.en301549Clause).join(', ');
    lines.push(
      `- [${issue.ruleId}] (${issue.wcagCriterion}${impact ? ` | EN 301 549 ${impact}` : ''}) ${issue.title} -> ${issue.selector}`,
    );
  }
  return lines.join('\n');
}

/**
 * Executa a auditoria WCAG/eMAG em um `Document` ou `Element` para uso direto em suítes de testes.
 */
export function assertAccessibleDom(
  target: Document | Element,
  options: AccessibleMatcherOptions = {},
): AccessibleAssertionResult {
  const { doc, win, scopeRoot } = resolveDocumentAndWindow(target);
  const maxErrors = options.maxErrors ?? 0;
  const report = runAccessibilityAudit(doc, win, undefined, {
    scopeRoot,
    includeAAA: options.includeAAA,
    includePlainLanguage: options.includePlainLanguage ?? false,
    ignoredRuleIds: options.ignoredRuleIds,
    excludedSelectors: options.excludedSelectors,
    profile: options.profile,
  });
  const errorCount = report.summary.errorCount;
  const pass = errorCount <= maxErrors;

  return {
    pass,
    errorCount,
    warningCount: report.summary.warningCount,
    report,
    message: () =>
      pass
        ? `Esperado mais que ${maxErrors} erro(s) de acessibilidade, mas encontrados ${errorCount}.`
        : formatFailureSummary(report, maxErrors),
  };
}

/**
 * Matcher compatível com `expect.extend({ toBeAccessible })` no Vitest e Jest.
 */
export function toBeAccessible(
  received: Document | Element,
  options: AccessibleMatcherOptions = {},
): { pass: boolean; message: () => string } {
  const result = assertAccessibleDom(received, options);
  return {
    pass: result.pass,
    message: result.message,
  };
}
