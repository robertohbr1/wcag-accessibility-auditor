import { collectAuditableElementsWithMeta } from '../dom/dom-traverser';
import { AnalyzerTimingEntry, AuditReport, AuditRunOptions } from '../types/audit';
import {
  evaluateAnalyzerSkipReason,
  measureDurationMs,
  PRIMARY_ANALYZER_RULE_IDS,
} from './analyzer-registry';
import { BackgroundImageLookup, preloadBackgroundImageSamples } from './background-image-sampler';
import { runCoreAccessibilityAudit } from './core-audit-runner';
import { buildLinearReadingFlow } from './linear-reading-analyzer';
import { createDefaultManualChecklist } from './manual-checklist';
import { analyzePlainLanguage } from './plain-language-analyzer';
import { enrichIssueWithRemediation } from './remediation-guide';

/**
 * Executa a auditoria completa na página atualmente aberta (teclado, contraste, leitor de tela,
 * WCAG 2.1/2.2, eMAG 3.1 e Linguagem Simples/Sem Gênero/Clareza).
 */
export function runAccessibilityAudit(
  doc: Document,
  win: Window,
  imageLookup?: BackgroundImageLookup,
  options?: AuditRunOptions,
): AuditReport {
  const { elements: auditableElements, skippedIframes } = collectAuditableElementsWithMeta(doc, {
    scopeRoot: options?.scopeRoot,
    excludedSelectors: options?.excludedSelectors,
  });

  const ignoredRules = new Set(
    (options?.ignoredRuleIds || []).map((rule) => rule.trim()).filter(Boolean),
  );
  const onlyRuleIdsSet =
    options?.onlyRuleIds && options.onlyRuleIds.length > 0
      ? new Set(options.onlyRuleIds.map((r) => r.trim()).filter(Boolean))
      : undefined;

  const plainSkipReason =
    options?.includePlainLanguage === false
      ? 'disabled-option'
      : evaluateAnalyzerSkipReason(
          {
            category: 'plain-language',
            ruleIds: PRIMARY_ANALYZER_RULE_IDS.plainLanguage,
            isFastModeEligible: false,
          },
          options,
          ignoredRules,
          onlyRuleIdsSet,
        );

  const extraTimings: AnalyzerTimingEntry[] = [];
  let plainLanguageResult: {
    issues: AuditReport['issues'];
    findings: NonNullable<AuditReport['plainLanguageFindings']>;
  } = {
    issues: [],
    findings: [],
  };

  if (plainSkipReason) {
    extraTimings.push({
      analyzerId: 'plain-language',
      category: 'plain-language',
      durationMs: 0,
      issueCount: 0,
      skipped: true,
      skipReason: plainSkipReason,
    });
  } else {
    const start = measureDurationMs();
    plainLanguageResult = analyzePlainLanguage(doc, win, options);
    extraTimings.push({
      analyzerId: 'plain-language',
      category: 'plain-language',
      durationMs: Math.round((measureDurationMs() - start) * 100) / 100,
      issueCount: plainLanguageResult.issues.length,
      skipped: false,
    });
  }

  const linearReadingFlow = buildLinearReadingFlow(doc, win, auditableElements);
  const manualChecklist = createDefaultManualChecklist();

  return runCoreAccessibilityAudit(doc, win, imageLookup, options, {
    extraIssues: plainLanguageResult.issues,
    extraFindings: plainLanguageResult.findings,
    extraTimings,
    precollectedElements: auditableElements,
    precollectedSkippedIframes: skippedIframes,
    linearReadingFlow,
    manualChecklist,
    enrichIssue: enrichIssueWithRemediation,
  });
}

/**
 * Versão assíncrona da auditoria que pré-amostra imagens `background-image: url(...)`
 * antes de medir contraste.
 */
export async function runAccessibilityAuditAsync(
  doc: Document,
  win: Window,
  options?: AuditRunOptions,
): Promise<AuditReport> {
  const imageLookup = await preloadBackgroundImageSamples(doc, win);
  return runAccessibilityAudit(doc, win, imageLookup, options);
}
