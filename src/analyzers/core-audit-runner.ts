import { collectAuditableElements } from '../dom/dom-traverser';
import { buildUniqueSelector } from '../dom/element-inspector';
import { withLayoutSnapshotCache } from '../dom/layout-snapshot-cache';
import {
  AuditIssue,
  AuditReport,
  AuditRunOptions,
  AuditSummary,
  LinearReadingNode,
  ManualCheckItem,
  PlainLanguageFinding,
} from '../types/audit';
import { calculateAccessibilityScore } from './audit-score';
import { BackgroundImageLookup } from './background-image-sampler';
import { analyzeChartColorBlindness } from './chart-colorblind-analyzer';
import { resolveComplianceReferences } from './compliance-profiles';
import { analyzePageContrast } from './contrast-analyzer';
import { analyzeCssLayoutOrderRules } from './css-layout-order-rules';
import { analyzeDatagridAndTableRules } from './datagrid-and-table-rules';
import { analyzeDatavizAndPortalRules } from './dataviz-and-portal-rules';
import { enrichIssueWithDisabilityImpact } from './disability-impact-registry';
import { analyzeDocumentAndMediaRules } from './document-media-rules';
import { resolveEmagRecommendation } from './emag-mapping';
import { analyzeKeyboardNavigation } from './keyboard-analyzer';
import { analyzeLanguageOfPartsRules } from './language-of-parts-rule';
import { analyzeMobileInputRules } from './mobile-and-cognitive-rules';
import { analyzeMotionAndReflowRules } from './motion-reflow-rules';
import { analyzePortalWidgetRules } from './portal-widgets-rules';
import { resolveRuleConfidence } from './rule-confidence';
import { analyzeSafetyAndPreferencesRules } from './safety-and-preferences-rules';
import { analyzeScreenReaderSupport } from './screen-reader-analyzer';
import { analyzeSemanticStructureRules } from './semantic-structure-rules';
import { analyzeTimingAndSessionRules } from './timing-and-session-rules';
import { analyzeWcagAaaRules } from './wcag-aaa-rules';
import { analyzeWcag22AndInteractionRules } from './wcag22-interaction-rules';
import { analyzeWebComponentsRules } from './web-components-rules';

export interface CoreAuditExtras {
  extraIssues?: AuditIssue[];
  extraFindings?: PlainLanguageFinding[];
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

function defaultLiteIssueEnricher(issue: AuditIssue): AuditIssue {
  const emagRecommendation =
    issue.emagRecommendation ?? resolveEmagRecommendation(issue.wcagCriterion, issue.ruleId);
  const compliance = resolveComplianceReferences(issue.wcagCriterion, issue.ruleId);
  const en301549Clause = issue.en301549Clause ?? compliance.en301549Clause;
  const rgaaCriterion = issue.rgaaCriterion ?? compliance.rgaaCriterion;
  return enrichIssueWithDisabilityImpact({
    ...issue,
    confidence: issue.confidence ?? resolveRuleConfidence(issue.ruleId),
    ...(emagRecommendation ? { emagRecommendation } : {}),
    ...(en301549Clause ? { en301549Clause } : {}),
    ...(rgaaCriterion ? { rgaaCriterion } : {}),
  });
}

function buildCoreSummary(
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
    accessibilityScore: calculateAccessibilityScore(issues),
  };
}

/**
 * Executa o núcleo técnico da auditoria WCAG 2.1/2.2 + eMAG (teclado, contraste, leitor de tela,
 * movimento/refluxo, interação WCAG 2.2 e estrutura semântica) sem acoplar o módulo pesado de Linguagem Simples.
 */
export function runCoreAccessibilityAudit(
  doc: Document,
  win: Window,
  imageLookup?: BackgroundImageLookup,
  options?: AuditRunOptions,
  extras?: CoreAuditExtras,
): AuditReport {
  return withLayoutSnapshotCache(() => {
    const keyboardResult = analyzeKeyboardNavigation(doc, win, options, imageLookup);
    const contrastResult = analyzePageContrast(doc, win, imageLookup, options);
    const screenReaderResult = analyzeScreenReaderSupport(doc, win, options);
    const auditableElements = collectAuditableElements(doc, {
      scopeRoot: options?.scopeRoot,
      excludedSelectors: options?.excludedSelectors,
    });

    const sharedCounter = { value: 0 };
    const motionReflowIssues = analyzeMotionAndReflowRules(
      doc,
      win,
      auditableElements,
      keyboardResult.stops,
      sharedCounter,
      options,
    );
    const wcag22InteractionIssues = analyzeWcag22AndInteractionRules(
      doc,
      win,
      auditableElements,
      sharedCounter,
      options,
    );
    const semanticStructureIssues = analyzeSemanticStructureRules(
      doc,
      win,
      auditableElements,
      sharedCounter,
    );
    const documentMediaIssues = analyzeDocumentAndMediaRules(
      doc,
      win,
      auditableElements,
      sharedCounter,
    );
    const safetyPreferenceIssues = analyzeSafetyAndPreferencesRules(
      doc,
      win,
      auditableElements,
      sharedCounter,
    );
    const timingSessionIssues = analyzeTimingAndSessionRules(
      doc,
      win,
      auditableElements,
      sharedCounter,
    );
    const cssLayoutOrderIssues = analyzeCssLayoutOrderRules(
      doc,
      win,
      auditableElements,
      sharedCounter,
    );
    const datavizPortalIssues = analyzeDatavizAndPortalRules(
      doc,
      win,
      auditableElements,
      sharedCounter,
      options,
    );
    const languageOfPartsIssues = analyzeLanguageOfPartsRules(
      doc,
      win,
      auditableElements,
      sharedCounter,
    );
    const datagridIssues = analyzeDatagridAndTableRules(doc, win, auditableElements, sharedCounter);
    const webComponentIssues = analyzeWebComponentsRules(
      doc,
      win,
      auditableElements,
      sharedCounter,
    );
    const chartColorBlindIssues = analyzeChartColorBlindness(
      doc,
      win,
      auditableElements,
      sharedCounter,
    );
    const mobileInputIssues = analyzeMobileInputRules(doc, win, auditableElements, sharedCounter);
    const portalWidgetIssues = analyzePortalWidgetRules(
      doc,
      win,
      auditableElements,
      sharedCounter,
      options,
    );
    const aaaIssues = analyzeWcagAaaRules(
      doc,
      win,
      auditableElements,
      contrastResult.measurements,
      sharedCounter,
      options,
    );

    const ignoredRules = new Set(
      (options?.ignoredRuleIds || []).map((rule) => rule.trim()).filter(Boolean),
    );
    const enrich = extras?.enrichIssue ?? defaultLiteIssueEnricher;

    const combinedIssues = sortIssuesBySeverity([
      ...keyboardResult.issues,
      ...contrastResult.issues,
      ...screenReaderResult.issues,
      ...motionReflowIssues,
      ...wcag22InteractionIssues,
      ...semanticStructureIssues,
      ...documentMediaIssues,
      ...safetyPreferenceIssues,
      ...timingSessionIssues,
      ...cssLayoutOrderIssues,
      ...datavizPortalIssues,
      ...languageOfPartsIssues,
      ...datagridIssues,
      ...webComponentIssues,
      ...chartColorBlindIssues,
      ...mobileInputIssues,
      ...portalWidgetIssues,
      ...aaaIssues,
      ...(extras?.extraIssues || []),
    ])
      .filter((issue) => !ignoredRules.has(issue.ruleId))
      .map(enrich);

    const filteredLanguageFindings = (extras?.extraFindings || []).filter(
      (finding) => !ignoredRules.has(finding.ruleId),
    );

    const passedContrastChecks = contrastResult.measurements.filter((m) => m.passed).length;

    const summary = buildCoreSummary(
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
      ...(extras?.linearReadingFlow ? { linearReadingFlow: extras.linearReadingFlow } : {}),
      ...(extras?.manualChecklist ? { manualChecklist: extras.manualChecklist } : {}),
      ...(filteredLanguageFindings.length > 0
        ? { plainLanguageFindings: filteredLanguageFindings }
        : extras?.extraFindings
          ? { plainLanguageFindings: [] }
          : {}),
    };
  });
}
