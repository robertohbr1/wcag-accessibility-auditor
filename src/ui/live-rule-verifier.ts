import { analyzePlainLanguage } from '../analyzers/plain-language-analyzer';
import { runCoreAccessibilityAudit } from '../analyzers/core-audit-runner';
import type { AuditIssue, ComplianceProfileId } from '../types/audit';

export interface LiveRuleVerificationResult {
  ruleId: string;
  passed: boolean;
  remainingCount: number;
  message: string;
  checkedAtMs: number;
}

const GLOBAL_SCOPE_RULES = new Set<string>([
  'html-lang-missing',
  'document-title-missing',
  'emag-access-bar-missing',
]);

function isRelatedIssue(
  issue: AuditIssue,
  targetElement: Element,
  useGlobalScope: boolean,
): boolean {
  if (useGlobalScope) {
    return true;
  }
  const ref = issue.elementRef;
  if (!ref) {
    return false;
  }
  if (ref === targetElement) {
    return true;
  }
  if (targetElement.contains(ref)) {
    return true;
  }
  return Boolean(ref.parentElement && ref.contains(targetElement));
}

/**
 * Reexecuta apenas a regra especificada sobre o elemento modificado (ou seu pai imediato,
 * para detectar `<label for>`/`<small>` inseridos como irmãos) e informa se passou.
 */
export function verifySingleRuleOnElement(
  doc: Document,
  win: Window,
  ruleId: string,
  targetElement: Element | null | undefined,
  options?: { profile?: ComplianceProfileId },
): LiveRuleVerificationResult {
  const checkedAtMs = Date.now();
  if (!targetElement || !targetElement.isConnected) {
    return {
      ruleId,
      passed: false,
      remainingCount: 1,
      message: 'Elemento não conectado ao DOM.',
      checkedAtMs,
    };
  }

  const tag = targetElement.tagName.toLowerCase();
  const useGlobalScope =
    tag === 'html' || tag === 'head' || tag === 'body' || GLOBAL_SCOPE_RULES.has(ruleId);
  const scopeRoot = useGlobalScope ? undefined : (targetElement.parentElement ?? targetElement);
  const includeAAA = ruleId.endsWith('-aaa') || ruleId === 'contrast-enhanced-aaa';

  let candidates: AuditIssue[];
  if (ruleId.startsWith('plain-language-')) {
    const plainRes = analyzePlainLanguage(doc, win, {
      scopeRoot,
      onlyRuleIds: [ruleId],
    });
    candidates = plainRes.issues.filter((issue) => issue.ruleId === ruleId);
  } else {
    const report = runCoreAccessibilityAudit(doc, win, undefined, {
      scopeRoot,
      onlyRuleIds: [ruleId],
      includeAAA,
      profile: options?.profile,
    });
    candidates = report.issues.filter((issue) => issue.ruleId === ruleId);
  }

  const matched = candidates.filter((issue) =>
    isRelatedIssue(issue, targetElement, useGlobalScope),
  );
  if (matched.length === 0) {
    return {
      ruleId,
      passed: true,
      remainingCount: 0,
      message: '✓ Passou na regra',
      checkedAtMs,
    };
  }

  return {
    ruleId,
    passed: false,
    remainingCount: matched.length,
    message: `Ainda falha: ${matched[0].description}`,
    checkedAtMs,
  };
}
