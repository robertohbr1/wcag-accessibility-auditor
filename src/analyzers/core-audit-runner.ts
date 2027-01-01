import { collectAuditableElementsWithMeta } from '../dom/dom-traverser';
import { buildUniqueSelector } from '../dom/element-inspector';
import { withLayoutSnapshotCache } from '../dom/layout-snapshot-cache';
import {
  AnalyzerTimingEntry,
  AuditIssue,
  AuditReport,
  AuditRunOptions,
  ContrastMeasurement,
  KeyboardStopItem,
  LinearReadingNode,
  ManualCheckItem,
  PlainLanguageFinding,
  ScreenReaderItem,
  SkippedIframeInfo,
} from '../types/audit';
import {
  AnalyzerContext,
  CORE_ANALYZER_REGISTRY,
  evaluateAnalyzerSkipReason,
  measureDurationMs,
  PRIMARY_ANALYZER_RULE_IDS,
} from './analyzer-registry';
import { buildAuditSummary } from './audit-score';
import { roundMs } from '../utils/shared-helpers';
import { BackgroundImageLookup } from './background-image-sampler';
import { analyzePageContrast } from './contrast-analyzer';
import { analyzeInteractionCost } from './interaction-cost-analyzer';
import { enrichIssueBaseMetadata } from './issue-metadata-enricher';
import { analyzeKeyboardNavigation } from './keyboard-analyzer';
import { buildMatrixDrivenManualChecklist } from './manual-checklist';
import { analyzeScreenReaderSupport } from './screen-reader-analyzer';
import { buildWcagCoverageMatrix } from './wcag-coverage-matrix';

export interface CoreAuditExtras {
  extraIssues?: AuditIssue[];
  extraFindings?: PlainLanguageFinding[];
  extraTimings?: AnalyzerTimingEntry[];
  precollectedElements?: Element[];
  precollectedSkippedIframes?: SkippedIframeInfo[];
  linearReadingFlow?: LinearReadingNode[];
  manualChecklist?: ManualCheckItem[];
  enrichIssue?: (issue: AuditIssue) => AuditIssue;
}

function sortIssuesBySeverity(issues: AuditIssue[]): AuditIssue[] {
  return [...issues].sort((a, b) => {
    if (a.severity === b.severity) {
      return 0;
    }
    return a.severity === 'error' ? -1 : 1;
  });
}

/**
 * Executa o núcleo técnico da auditoria WCAG 2.1/2.2 + eMAG utilizando o registro de analisadores,
 * com suporte a execução seletiva (`ignoredRuleIds`, `onlyCategories`, `onlyRuleIds`, `fastMode`),
 * detecção de iframes não auditados e profiling de tempo por analisador.
 */
export function runCoreAccessibilityAudit(
  doc: Document,
  win: Window,
  imageLookup?: BackgroundImageLookup,
  options?: AuditRunOptions,
  extras?: CoreAuditExtras,
): AuditReport {
  return withLayoutSnapshotCache(() => {
    const auditStart = measureDurationMs();
    const ignoredRules = new Set(
      (options?.ignoredRuleIds || []).map((rule) => rule.trim()).filter(Boolean),
    );
    const onlyCategoriesSet =
      options?.onlyCategories && options.onlyCategories.length > 0
        ? new Set(options.onlyCategories)
        : undefined;
    const onlyRuleIdsSet =
      options?.onlyRuleIds && options.onlyRuleIds.length > 0
        ? new Set(options.onlyRuleIds.map((r) => r.trim()).filter(Boolean))
        : undefined;

    const analyzerTimings: AnalyzerTimingEntry[] = [];

    const motionReflowDef = CORE_ANALYZER_REGISTRY.find((d) => d.id === 'motion-reflow');
    const aaaDef = CORE_ANALYZER_REGISTRY.find((d) => d.id === 'wcag-aaa');
    const needKeyboardStops = Boolean(
      motionReflowDef &&
      !evaluateAnalyzerSkipReason(motionReflowDef, options, ignoredRules, onlyRuleIdsSet),
    );
    const needContrastMeasurements = Boolean(
      aaaDef &&
      !evaluateAnalyzerSkipReason(aaaDef, options, ignoredRules, onlyRuleIdsSet) &&
      (!onlyRuleIdsSet || onlyRuleIdsSet.has('contrast-enhanced-aaa')),
    );

    const keyboardSkipReason = evaluateAnalyzerSkipReason(
      { category: 'keyboard', ruleIds: PRIMARY_ANALYZER_RULE_IDS.keyboard },
      options,
      ignoredRules,
      onlyRuleIdsSet,
    );
    let keyboardStops: KeyboardStopItem[] = [];
    let keyboardIssues: AuditIssue[] = [];
    if (keyboardSkipReason && !needKeyboardStops) {
      analyzerTimings.push({
        analyzerId: 'keyboard',
        category: 'keyboard',
        durationMs: 0,
        issueCount: 0,
        skipped: true,
        skipReason: keyboardSkipReason,
      });
    } else {
      const start = measureDurationMs();
      const res = analyzeKeyboardNavigation(doc, win, options, imageLookup);
      keyboardStops = res.stops;
      keyboardIssues = res.issues;
      analyzerTimings.push({
        analyzerId: 'keyboard',
        category: 'keyboard',
        durationMs: roundMs(measureDurationMs() - start),
        issueCount: res.issues.length,
        skipped: false,
      });
    }

    const contrastSkipReason = evaluateAnalyzerSkipReason(
      { category: 'contrast', ruleIds: PRIMARY_ANALYZER_RULE_IDS.contrast },
      options,
      ignoredRules,
      onlyRuleIdsSet,
    );
    let contrastMeasurements: ContrastMeasurement[] = [];
    let contrastIssues: AuditIssue[] = [];
    if (contrastSkipReason && !needContrastMeasurements) {
      analyzerTimings.push({
        analyzerId: 'contrast',
        category: 'contrast',
        durationMs: 0,
        issueCount: 0,
        skipped: true,
        skipReason: contrastSkipReason,
      });
    } else {
      const start = measureDurationMs();
      const res = analyzePageContrast(doc, win, imageLookup, options);
      contrastMeasurements = res.measurements;
      contrastIssues = res.issues;
      analyzerTimings.push({
        analyzerId: 'contrast',
        category: 'contrast',
        durationMs: roundMs(measureDurationMs() - start),
        issueCount: res.issues.length,
        skipped: false,
      });
    }

    const srSkipReason = evaluateAnalyzerSkipReason(
      { category: 'screen-reader', ruleIds: PRIMARY_ANALYZER_RULE_IDS.screenReader },
      options,
      ignoredRules,
      onlyRuleIdsSet,
    );
    let screenReaderItems: ScreenReaderItem[] = [];
    let screenReaderIssues: AuditIssue[] = [];
    if (srSkipReason) {
      analyzerTimings.push({
        analyzerId: 'screen-reader',
        category: 'screen-reader',
        durationMs: 0,
        issueCount: 0,
        skipped: true,
        skipReason: srSkipReason,
      });
    } else {
      const start = measureDurationMs();
      const res = analyzeScreenReaderSupport(doc, win, options);
      screenReaderItems = res.items;
      screenReaderIssues = res.issues;
      analyzerTimings.push({
        analyzerId: 'screen-reader',
        category: 'screen-reader',
        durationMs: roundMs(measureDurationMs() - start),
        issueCount: res.issues.length,
        skipped: false,
      });
    }

    const collected = extras?.precollectedElements
      ? {
          elements: extras.precollectedElements,
          skippedIframes: extras.precollectedSkippedIframes ?? [],
        }
      : collectAuditableElementsWithMeta(doc, {
          scopeRoot: options?.scopeRoot,
          excludedSelectors: options?.excludedSelectors,
        });

    const sharedCounter = { value: 0 };
    const registryContext: AnalyzerContext = {
      doc,
      win,
      auditableElements: collected.elements,
      keyboardStops,
      contrastMeasurements,
      sharedCounter,
      options,
      imageLookup,
    };

    const secondaryIssues: AuditIssue[] = [];
    for (const def of CORE_ANALYZER_REGISTRY) {
      const skipReason = evaluateAnalyzerSkipReason(def, options, ignoredRules, onlyRuleIdsSet);
      if (skipReason) {
        analyzerTimings.push({
          analyzerId: def.id,
          category: def.category,
          durationMs: 0,
          issueCount: 0,
          skipped: true,
          skipReason,
        });
        continue;
      }
      const start = measureDurationMs();
      const produced = def.run(registryContext);
      analyzerTimings.push({
        analyzerId: def.id,
        category: def.category,
        durationMs: roundMs(measureDurationMs() - start),
        issueCount: produced.length,
        skipped: false,
      });
      secondaryIssues.push(...produced);
    }

    if (extras?.extraTimings) {
      analyzerTimings.push(...extras.extraTimings);
    }

    const enrich = extras?.enrichIssue ?? enrichIssueBaseMetadata;
    const isIssueAllowed = (issue: AuditIssue): boolean => {
      if (ignoredRules.has(issue.ruleId)) {
        return false;
      }
      if (onlyCategoriesSet && !onlyCategoriesSet.has(issue.category)) {
        return false;
      }
      if (onlyRuleIdsSet && !onlyRuleIdsSet.has(issue.ruleId)) {
        return false;
      }
      return true;
    };

    const combinedIssues = sortIssuesBySeverity([
      ...keyboardIssues,
      ...contrastIssues,
      ...screenReaderIssues,
      ...secondaryIssues,
      ...(extras?.extraIssues || []),
    ])
      .filter(isIssueAllowed)
      .map(enrich);

    const filteredLanguageFindings = (extras?.extraFindings || []).filter((finding) => {
      if (ignoredRules.has(finding.ruleId)) {
        return false;
      }
      if (onlyCategoriesSet && !onlyCategoriesSet.has('plain-language')) {
        return false;
      }
      if (onlyRuleIdsSet && !onlyRuleIdsSet.has(finding.ruleId)) {
        return false;
      }
      return true;
    });

    const passedContrastChecks = contrastMeasurements.filter((m) => m.passed).length;

    const summary = buildAuditSummary(
      combinedIssues,
      keyboardStops.length,
      passedContrastChecks,
      contrastMeasurements.length,
      screenReaderItems.length,
      filteredLanguageFindings.length,
    );

    const totalDurationMs = roundMs(measureDurationMs() - auditStart);
    const skippedCount = analyzerTimings.filter((t) => t.skipped).length;

    const baseReport: AuditReport = {
      url: win.location?.href || doc.URL || '',
      pageTitle: doc.title || '(sem título)',
      documentLang: doc.documentElement.getAttribute('lang') || '(não definido)',
      auditedAtIso: new Date().toISOString(),
      ...(options?.scopeRoot ? { scopedSelector: buildUniqueSelector(options.scopeRoot) } : {}),
      summary,
      issues: combinedIssues,
      keyboardStops,
      contrastMeasurements,
      screenReaderItems,
      ...(extras?.linearReadingFlow ? { linearReadingFlow: extras.linearReadingFlow } : {}),
      ...(extras?.manualChecklist ? { manualChecklist: extras.manualChecklist } : {}),
      ...(filteredLanguageFindings.length > 0
        ? { plainLanguageFindings: filteredLanguageFindings }
        : extras?.extraFindings
          ? { plainLanguageFindings: [] }
          : {}),
      ...(collected.skippedIframes.length > 0 ? { skippedIframes: collected.skippedIframes } : {}),
      performanceProfile: {
        totalDurationMs,
        analyzers: analyzerTimings,
        skippedCount,
      },
      interactionCost: analyzeInteractionCost(
        doc,
        win,
        keyboardStops,
        screenReaderItems,
        options?.interactionTargetSelector,
      ),
    };

    baseReport.coverageMatrix = buildWcagCoverageMatrix(baseReport, {
      includeAAA: Boolean(options?.includeAAA) || options?.profile === 'wcag22-aaa',
    });

    if (extras?.manualChecklist) {
      baseReport.manualChecklist = buildMatrixDrivenManualChecklist(
        baseReport,
        extras.manualChecklist,
        doc,
      );
    }

    return baseReport;
  });
}
