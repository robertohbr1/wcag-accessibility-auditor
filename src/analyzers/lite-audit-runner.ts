import { collectAuditableElementsWithMeta } from '../dom/dom-traverser';
import { withLayoutSnapshotCache } from '../dom/layout-snapshot-cache';
import { AnalyzerTimingEntry, AuditReport, AuditRunOptions } from '../types/audit';
import { buildAuditSummary } from './audit-score';
import { roundMs } from '../utils/shared-helpers';
import { BackgroundImageLookup } from './background-image-sampler';
import { analyzePageContrast } from './contrast-analyzer';
import { analyzeInteractionCost } from './interaction-cost-analyzer';
import { analyzeKeyboardNavigation } from './keyboard-analyzer';
import { analyzeMotionAndReflowRules } from './motion-reflow-rules';
import { analyzeScreenReaderSupport } from './screen-reader-analyzer';
import { analyzeSemanticStructureRules } from './semantic-structure-rules';
import { analyzeTextSpacingAndLiveMediaRules } from './text-spacing-and-media-rules';
import { analyzeUsabilityHeuristicsRules } from './usability-heuristics-rules';
import { analyzeUsabilityNavigationRules } from './usability-navigation-rules';

function nowMs(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

/**
 * Executa uma auditoria rápida e ultracompacta para o Bookmarklet Lite, evitando
 * importar catálogo completo, exemplos de remediação, léxico AAA e matriz de cobertura.
 */
export function runLiteAccessibilityAudit(
  doc: Document,
  win: Window,
  imageLookup?: BackgroundImageLookup,
  options?: AuditRunOptions,
): AuditReport {
  return withLayoutSnapshotCache(() => {
    const startTotal = nowMs();
    const timings: AnalyzerTimingEntry[] = [];
    const sharedCounter = { value: 0 };

    const tKb = nowMs();
    const keyboard = analyzeKeyboardNavigation(doc, win, options, imageLookup);
    timings.push({
      analyzerId: 'keyboard',
      category: 'keyboard',
      durationMs: roundMs(nowMs() - tKb),
      issueCount: keyboard.issues.length,
      skipped: false,
    });

    const tCt = nowMs();
    const contrast = analyzePageContrast(doc, win, imageLookup, options);
    timings.push({
      analyzerId: 'contrast',
      category: 'contrast',
      durationMs: roundMs(nowMs() - tCt),
      issueCount: contrast.issues.length,
      skipped: false,
    });

    const tSr = nowMs();
    const sr = analyzeScreenReaderSupport(doc, win, options);
    timings.push({
      analyzerId: 'screen-reader',
      category: 'screen-reader',
      durationMs: roundMs(nowMs() - tSr),
      issueCount: sr.issues.length,
      skipped: false,
    });

    const collected = collectAuditableElementsWithMeta(doc, {
      scopeRoot: options?.scopeRoot,
      excludedSelectors: options?.excludedSelectors,
    });

    const tSem = nowMs();
    const semanticIssues = analyzeSemanticStructureRules(
      doc,
      win,
      collected.elements,
      sharedCounter,
    );
    timings.push({
      analyzerId: 'semantic-structure',
      category: 'multi',
      durationMs: roundMs(nowMs() - tSem),
      issueCount: semanticIssues.length,
      skipped: false,
    });

    const tMotion = nowMs();
    const motionIssues = analyzeMotionAndReflowRules(
      doc,
      win,
      collected.elements,
      keyboard.stops,
      sharedCounter,
      options,
    );
    timings.push({
      analyzerId: 'motion-reflow',
      category: 'keyboard',
      durationMs: roundMs(nowMs() - tMotion),
      issueCount: motionIssues.length,
      skipped: false,
    });

    const tSpacing = nowMs();
    const spacingIssues = analyzeTextSpacingAndLiveMediaRules(
      doc,
      win,
      collected.elements,
      sharedCounter,
    );
    timings.push({
      analyzerId: 'text-spacing-live-media',
      category: 'multi',
      durationMs: roundMs(nowMs() - tSpacing),
      issueCount: spacingIssues.length,
      skipped: false,
    });

    const tUx = nowMs();
    const uxIssues = [
      ...analyzeUsabilityHeuristicsRules(doc, win, collected.elements, sharedCounter),
      ...analyzeUsabilityNavigationRules(doc, win, collected.elements, sharedCounter),
    ];
    timings.push({
      analyzerId: 'usability',
      category: 'usability',
      durationMs: roundMs(nowMs() - tUx),
      issueCount: uxIssues.length,
      skipped: false,
    });

    const allIssues = [
      ...keyboard.issues,
      ...contrast.issues,
      ...sr.issues,
      ...semanticIssues,
      ...motionIssues,
      ...spacingIssues,
      ...uxIssues,
    ].sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'error' ? -1 : 1));

    const passedContrast = contrast.measurements.filter((m) => m.passed).length;

    return {
      url: win.location?.href || doc.URL || '',
      pageTitle: doc.title || '(sem título)',
      documentLang: doc.documentElement.getAttribute('lang') || '(não definido)',
      auditedAtIso: new Date().toISOString(),
      summary: buildAuditSummary(
        allIssues,
        keyboard.stops.length,
        passedContrast,
        contrast.measurements.length,
        sr.items.length,
      ),
      issues: allIssues,
      keyboardStops: keyboard.stops,
      contrastMeasurements: contrast.measurements,
      screenReaderItems: sr.items,
      ...(collected.skippedIframes.length > 0 ? { skippedIframes: collected.skippedIframes } : {}),
      performanceProfile: {
        totalDurationMs: roundMs(nowMs() - startTotal),
        analyzers: timings,
        skippedCount: 0,
      },
      interactionCost: analyzeInteractionCost(
        doc,
        win,
        keyboard.stops,
        sr.items,
        options?.interactionTargetSelector,
      ),
    };
  });
}
