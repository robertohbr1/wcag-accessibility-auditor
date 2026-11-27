import { collectAuditableElements } from '../dom/dom-traverser';
import { buildUniqueSelector } from '../dom/element-inspector';
import { AuditIssue, AuditReport, AuditRunOptions, AuditSummary } from '../types/audit';
import { BackgroundImageLookup, preloadBackgroundImageSamples } from './background-image-sampler';
import { analyzePageContrast } from './contrast-analyzer';
import { analyzeKeyboardNavigation } from './keyboard-analyzer';
import { buildLinearReadingFlow } from './linear-reading-analyzer';
import { createDefaultManualChecklist } from './manual-checklist';
import { analyzeMotionAndReflowRules } from './motion-reflow-rules';
import { analyzePlainLanguage } from './plain-language-analyzer';
import { enrichIssueWithRemediation } from './remediation-guide';
import { analyzeScreenReaderSupport } from './screen-reader-analyzer';

function sortIssuesBySeverity(issues: AuditIssue[]): AuditIssue[] {
  return [...issues].sort((a, b) => {
    if (a.severity === b.severity) {
      return 0;
    }
    return a.severity === 'error' ? -1 : 1;
  });
}

function buildAuditSummary(
  issues: AuditIssue[],
  totalFocusableElements: number,
  contrastPassed: number,
  contrastTotal: number,
  totalScreenReaderItems: number,
  totalPlainLanguageFindings: number,
): AuditSummary {
  let errorCount = 0;
  let warningCount = 0;
  let keyboardIssuesCount = 0;
  let contrastIssuesCount = 0;
  let screenReaderIssuesCount = 0;
  let plainLanguageIssuesCount = 0;

  for (const issue of issues) {
    if (issue.severity === 'error') {
      errorCount += 1;
    } else {
      warningCount += 1;
    }

    if (issue.category === 'keyboard') {
      keyboardIssuesCount += 1;
    } else if (issue.category === 'contrast') {
      contrastIssuesCount += 1;
    } else if (issue.category === 'screen-reader') {
      screenReaderIssuesCount += 1;
    } else {
      plainLanguageIssuesCount += 1;
    }
  }

  return {
    totalIssues: issues.length,
    errorCount,
    warningCount,
    keyboardIssuesCount,
    contrastIssuesCount,
    screenReaderIssuesCount,
    plainLanguageIssuesCount,
    totalFocusableElements,
    totalContrastChecks: contrastTotal,
    passedContrastChecks: contrastPassed,
    totalScreenReaderItems,
    totalPlainLanguageFindings,
    meetsMinimumWcagAPlusContrast: errorCount === 0,
  };
}

/**
 * Executa a auditoria completa na página atualmente aberta (teclado, contraste por fonte e leitor de tela)
 * consolidando métricas para WCAG 2.1/2.2 Nível A + Contraste Mínimo (1.4.3).
 */
export function runAccessibilityAudit(
  doc: Document,
  win: Window,
  imageLookup?: BackgroundImageLookup,
  options?: AuditRunOptions,
): AuditReport {
  const keyboardResult = analyzeKeyboardNavigation(doc, win, options, imageLookup);
  const contrastResult = analyzePageContrast(doc, win, imageLookup, options);
  const screenReaderResult = analyzeScreenReaderSupport(doc, win, options);
  const auditableElements = collectAuditableElements(doc, {
    scopeRoot: options?.scopeRoot,
    excludedSelectors: options?.excludedSelectors,
  });
  const motionReflowIssues = analyzeMotionAndReflowRules(
    doc,
    win,
    auditableElements,
    keyboardResult.stops,
    { value: 0 },
    options,
  );
  const plainLanguageResult = analyzePlainLanguage(doc, win, options);
  const linearReadingFlow = buildLinearReadingFlow(doc, win, auditableElements);
  const manualChecklist = createDefaultManualChecklist();
  const ignoredRules = new Set(
    (options?.ignoredRuleIds || []).map((rule) => rule.trim()).filter(Boolean),
  );

  const combinedIssues = sortIssuesBySeverity([
    ...keyboardResult.issues,
    ...contrastResult.issues,
    ...screenReaderResult.issues,
    ...motionReflowIssues,
    ...plainLanguageResult.issues,
  ])
    .filter((issue) => !ignoredRules.has(issue.ruleId))
    .map(enrichIssueWithRemediation);

  const filteredLanguageFindings = plainLanguageResult.findings.filter(
    (finding) => !ignoredRules.has(finding.ruleId),
  );

  const passedContrastChecks = contrastResult.measurements.filter((m) => m.passed).length;

  const summary = buildAuditSummary(
    combinedIssues,
    keyboardResult.stops.length,
    passedContrastChecks,
    contrastResult.measurements.length,
    screenReaderResult.items.length,
    filteredLanguageFindings.length,
  );

  return {
    url: win.location?.href || doc.URL || '',
    pageTitle: doc.title || '(sem título)',
    documentLang: doc.documentElement.getAttribute('lang') || '(não definido)',
    auditedAtIso: new Date().toISOString(),
    ...(options?.scopeRoot ? { scopedSelector: buildUniqueSelector(options.scopeRoot) } : {}),
    summary,
    issues: combinedIssues,
    keyboardStops: keyboardResult.stops,
    contrastMeasurements: contrastResult.measurements,
    screenReaderItems: screenReaderResult.items,
    linearReadingFlow,
    manualChecklist,
    plainLanguageFindings: filteredLanguageFindings,
  };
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
