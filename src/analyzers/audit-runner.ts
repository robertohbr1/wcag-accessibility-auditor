import { collectAuditableElements } from '../dom/dom-traverser';
import { AuditReport, AuditRunOptions } from '../types/audit';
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
  const auditableElements = collectAuditableElements(doc, {
    scopeRoot: options?.scopeRoot,
    excludedSelectors: options?.excludedSelectors,
  });
  const includePlainLanguage = options?.includePlainLanguage !== false;
  const plainLanguageResult = includePlainLanguage
    ? analyzePlainLanguage(doc, win, options)
    : { issues: [], findings: [] };
  const linearReadingFlow = buildLinearReadingFlow(doc, win, auditableElements);
  const manualChecklist = createDefaultManualChecklist();

  return runCoreAccessibilityAudit(doc, win, imageLookup, options, {
    extraIssues: plainLanguageResult.issues,
    extraFindings: plainLanguageResult.findings,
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
