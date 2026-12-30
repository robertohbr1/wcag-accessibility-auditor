import {
  AccessibilityActionPlan,
  AuditIssue,
  AuditReport,
  BoundingBox,
  LocalSuppressionEntry,
  ManualCheckItem,
  ManualCheckStatus,
} from '../types/audit';
import {
  LinearFlowFilter,
  renderLinearReadingContent,
  renderManualChecklistTab,
} from './panel-checklist-renderer';
import { CoverageFilterMode, renderCoverageTabContent } from './panel-coverage-renderer';
import { createUiElement, filterAuditIssues, IssueFilterState } from './panel-filter-bar';
import { buildGuidedReviewSteps, renderGuidedReviewPanel } from './panel-guided-review';
import {
  appendColorSuggestion,
  createColorPreviewButton,
  IssueCardActionCallbacks,
  renderComponentGroupedIssuesList,
  renderDetailedIssuesList,
  renderGroupedIssuesList,
  SuppressIssueFormInput,
} from './panel-issue-card';
import { buildIssueStepperBar } from './panel-issue-stepper';
import type { PanelUiMode } from './panel-layout-preferences';
import type { ApplyHtmlEditHandler } from './live-html-preview';
import type { LiveRuleVerificationResult } from './live-rule-verifier';
import { PlainLanguageFilter, renderPlainLanguageTabContent } from './panel-language-renderer';
import {
  renderStructureTabContent,
  StructureViewFilter,
  type VisualDomOrderMismatch,
} from './panel-structure-renderer';
import { renderActionPlanView } from './panel-triage-renderer';

export type { IssueFilter } from './panel-filter-bar';

type FocusTargetHandler = (element: Element | undefined, box?: BoundingBox) => void;

export interface ContrastTabCallbacks {
  onFocusTarget: FocusTargetHandler;
  onToggleColorPreview?: (element: Element, ruleId: string, suggestedHex: string) => void;
  isColorPreviewActive?: (element: Element | undefined, ruleId: string) => boolean;
}

function sortFilteredIssues(
  issues: AuditIssue[],
  filterState: IssueFilterState,
  actionPlan?: AccessibilityActionPlan,
): AuditIssue[] {
  const sortBy = filterState.sortBy ?? 'priority';
  if (sortBy === 'dom') {
    return issues;
  }
  if (sortBy === 'severity') {
    return [...issues].sort((a, b) => {
      if (a.severity === b.severity) return 0;
      return a.severity === 'error' ? -1 : 1;
    });
  }
  if (!actionPlan) {
    return issues;
  }
  return [...issues].sort((a, b) => {
    const scoreA = actionPlan.issueMetaById[a.id]?.impactScore ?? 0;
    const scoreB = actionPlan.issueMetaById[b.id]?.impactScore ?? 0;
    if (scoreB !== scoreA) {
      return scoreB - scoreA;
    }
    if (a.severity === b.severity) return 0;
    return a.severity === 'error' ? -1 : 1;
  });
}

export interface IssuesTabExtraOptions {
  passedLiveFixIds?: ReadonlySet<string>;
  reviewedIssueKeys?: ReadonlySet<string>;
  stepIndex?: number;
  focusModeActive?: boolean;
  onToggleFocusMode?: () => void;
  onStepChange?: (nextIndex: number, issue: AuditIssue) => void;
  onQuickFixIssue?: (issue: AuditIssue) => void;
  canQuickFixIssue?: (issue: AuditIssue) => boolean;
}

/**
 * Renderiza a lista filtrável (detalhada, agrupada por regra, Modo Foco ou Plano de Ação) de problemas encontrados.
 */
function renderIssuesTabContent(
  doc: Document,
  container: HTMLElement,
  report: AuditReport,
  filterState: IssueFilterState,
  callbacks: IssueCardActionCallbacks,
  actionPlan?: AccessibilityActionPlan,
  extras?: IssuesTabExtraOptions,
): void {
  const filtered = sortFilteredIssues(
    filterAuditIssues(report.issues, filterState, actionPlan, {
      localSuppressions: callbacks.localSuppressions,
      newIssueIds: callbacks.newIssueIds,
      passedLiveFixIds: extras?.passedLiveFixIds,
      reviewedIssueKeys: extras?.reviewedIssueKeys,
    }),
    filterState,
    actionPlan,
  );

  if (filtered.length === 0) {
    container.appendChild(
      createUiElement(doc, 'div', 'empty-state', 'Nenhum problema encontrado neste filtro.'),
    );
    return;
  }

  if (extras?.focusModeActive && extras.onStepChange) {
    const safeIdx = Math.min(Math.max(0, extras.stepIndex ?? 0), filtered.length - 1);
    const current = filtered[safeIdx];
    const workspace = createUiElement(doc, 'div', 'focus-triage-workspace');
    const hdr = createUiElement(doc, 'div', 'focus-triage-header');
    hdr.appendChild(
      createUiElement(
        doc,
        'strong',
        '',
        `🎯 Triagem em Foco — Passo ${safeIdx + 1} de ${filtered.length}`,
      ),
    );
    if (extras.onToggleFocusMode) {
      const exitBtn = createUiElement(doc, 'button', 'copy-btn', '↩ Sair do Modo Foco');
      exitBtn.type = 'button';
      exitBtn.setAttribute('data-focus-key', 'stepper-focus-mode');
      exitBtn.addEventListener('click', () => extras.onToggleFocusMode?.());
      hdr.appendChild(exitBtn);
    }
    workspace.appendChild(hdr);
    workspace.appendChild(
      createUiElement(
        doc,
        'div',
        'stepper-hotkey-legend',
        'Atalhos: J/K navegar · H destacar · F corrigir · X falso positivo · C copiar IA',
      ),
    );

    renderDetailedIssuesList(
      doc,
      workspace,
      [current],
      { ...callbacks, uiMode: 'advanced' },
      actionPlan?.issueMetaById,
    );

    const footer = createUiElement(doc, 'div', 'focus-triage-actions');
    const prevBtn = createUiElement(doc, 'button', 'secondary-btn', '← Anterior');
    prevBtn.type = 'button';
    prevBtn.disabled = safeIdx === 0;
    prevBtn.addEventListener('click', () => {
      const next = Math.max(0, safeIdx - 1);
      extras.onStepChange?.(next, filtered[next]);
    });
    footer.appendChild(prevBtn);

    if (callbacks.onSuppressIssue) {
      const fpBtn = createUiElement(doc, 'button', 'secondary-btn', '⊘ Falso positivo');
      fpBtn.type = 'button';
      fpBtn.addEventListener('click', () => {
        callbacks.onSuppressIssue?.({
          ruleId: current.ruleId,
          selector: current.selector,
          reason: 'Descartado no Modo Foco',
        });
      });
      footer.appendChild(fpBtn);
    }

    const nextBtn = createUiElement(
      doc,
      'button',
      'action-btn',
      safeIdx >= filtered.length - 1 ? '✓ Concluir' : '✓ Próximo →',
    );
    nextBtn.type = 'button';
    nextBtn.addEventListener('click', () => {
      if (safeIdx >= filtered.length - 1) {
        extras.onToggleFocusMode?.();
        return;
      }
      const next = safeIdx + 1;
      extras.onStepChange?.(next, filtered[next]);
    });
    footer.appendChild(nextBtn);
    workspace.appendChild(footer);
    container.appendChild(workspace);
    return;
  }

  const viewMode = filterState.viewMode ?? (filterState.groupByRule ? 'grouped' : 'detailed');
  if (viewMode === 'action-plan' && actionPlan) {
    renderActionPlanView(doc, container, filtered, actionPlan, callbacks);
    return;
  }
  if (filterState.groupByComponent) {
    renderComponentGroupedIssuesList(doc, container, filtered, callbacks);
    return;
  }
  if (viewMode === 'grouped' || filterState.groupByRule) {
    renderGroupedIssuesList(doc, container, filtered, callbacks);
    return;
  }
  if (extras?.onStepChange) {
    const stepperEl = buildIssueStepperBar(doc, filtered, extras.stepIndex ?? 0, {
      onStepChange: extras.onStepChange,
      onFocusTarget: callbacks.onFocusTarget,
      onQuickFix: extras.onQuickFixIssue,
      canQuickFix: extras.canQuickFixIssue,
      isFixed: callbacks.isHtmlEditActive,
      focusModeActive: extras.focusModeActive,
      onToggleFocusMode: extras.onToggleFocusMode,
    });
    if (stepperEl) {
      container.appendChild(stepperEl);
    }
  }
  renderDetailedIssuesList(doc, container, filtered, callbacks, actionPlan?.issueMetaById);
}

/**
 * Renderiza a lista ordenada da sequência de tabulação (Tab) detectada na página.
 */
function renderKeyboardTabContent(
  doc: Document,
  container: HTMLElement,
  report: AuditReport,
  onFocusTarget: FocusTargetHandler,
): void {
  if (report.keyboardStops.length === 0) {
    container.appendChild(
      createUiElement(doc, 'div', 'empty-state', 'Nenhum elemento focável via Tab foi encontrado.'),
    );
    return;
  }

  for (const stop of report.keyboardStops) {
    const severityClass = stop.hasOrderAnomaly ? 'severity-error' : 'severity-ok';
    const card = createUiElement(doc, 'button', `item-card ${severityClass}`);
    card.type = 'button';
    card.addEventListener('click', () => onFocusTarget(stop.elementRef, stop.box));

    const meta = createUiElement(doc, 'div', 'card-meta');
    meta.appendChild(
      createUiElement(
        doc,
        'span',
        `pill ${stop.hasOrderAnomaly ? 'pill-error' : 'pill-ok'}`,
        `Tab #${stop.order}`,
      ),
    );
    meta.appendChild(
      createUiElement(
        doc,
        'span',
        '',
        `<${stop.tagName}> · role=${stop.role} · tabindex=${stop.tabIndex}`,
      ),
    );

    card.appendChild(meta);
    card.appendChild(createUiElement(doc, 'div', 'card-title', stop.accessibleName));
    if (stop.anomalyReason) {
      card.appendChild(createUiElement(doc, 'div', 'card-desc', stop.anomalyReason));
    }
    card.appendChild(createUiElement(doc, 'code', 'card-code', stop.selector));
    container.appendChild(card);
  }
}

/**
 * Renderiza a lista de medições de contraste ordenando falhas primeiro, com pré-visualização de cor sugerida.
 */
function renderContrastTabContent(
  doc: Document,
  container: HTMLElement,
  report: AuditReport,
  callbacks: ContrastTabCallbacks,
): void {
  if (report.contrastMeasurements.length === 0) {
    container.appendChild(
      createUiElement(doc, 'div', 'empty-state', 'Nenhum texto visível medido nesta página.'),
    );
    return;
  }

  const sorted = [...report.contrastMeasurements].sort(
    (a, b) => Number(a.passed) - Number(b.passed) || a.contrastRatio - b.contrastRatio,
  );

  sorted.forEach((item, index) => {
    const severityCls = item.passed
      ? 'severity-ok'
      : item.needsManualReview
        ? 'severity-warning'
        : 'severity-error';
    const pillCls = item.passed
      ? 'pill-ok'
      : item.needsManualReview
        ? 'pill-warning'
        : 'pill-error';
    const pillLabel = item.needsManualReview
      ? 'Verificação manual'
      : `${item.contrastRatio.toFixed(2)}:1 (mín. ${item.requiredRatio.toFixed(1)}:1)`;
    const bgLabel = item.needsManualReview
      ? `Texto ${item.foregroundHex} sobre imagem de fundo (verificação manual)`
      : `Texto ${item.foregroundHex} sobre fundo ${item.backgroundHex}`;

    const card = createUiElement(doc, 'article', `item-card ${severityCls}`);
    const focusBtn = createUiElement(doc, 'button', 'card-focus-btn');
    focusBtn.type = 'button';
    focusBtn.addEventListener('click', () => callbacks.onFocusTarget(item.elementRef, item.box));

    const meta = createUiElement(doc, 'div', 'card-meta');
    const leftMeta = createUiElement(doc, 'div', 'card-meta-badges');
    leftMeta.appendChild(createUiElement(doc, 'span', `pill ${pillCls}`, pillLabel));
    if (item.sourceType === 'placeholder') {
      leftMeta.appendChild(createUiElement(doc, 'span', 'pill pill-placeholder', 'placeholder'));
    }
    meta.appendChild(leftMeta);
    meta.appendChild(
      createUiElement(
        doc,
        'span',
        '',
        `${item.fontSizePx}px · peso ${item.fontWeight} (${item.isLargeText ? 'Grande' : 'Normal'})`,
      ),
    );

    focusBtn.appendChild(meta);
    focusBtn.appendChild(createUiElement(doc, 'div', 'card-title', `"${item.textSample}"`));
    focusBtn.appendChild(createUiElement(doc, 'div', 'card-desc', bgLabel));
    card.appendChild(focusBtn);

    if (!item.passed && item.suggestedForegroundHex) {
      appendColorSuggestion(
        doc,
        card,
        'Sugestão:',
        item.suggestedForegroundHex,
        item.suggestedContrastRatio,
      );
    }

    const footer = createUiElement(doc, 'div', 'card-footer');
    footer.appendChild(createUiElement(doc, 'code', 'card-code', item.elementSelector));

    if (!item.passed && item.suggestedForegroundHex && item.elementRef) {
      const ruleId =
        item.sourceType === 'placeholder' ? 'color-contrast-placeholder' : 'color-contrast-minimum';
      const previewBtn = createColorPreviewButton(
        doc,
        item.elementRef,
        ruleId,
        item.suggestedForegroundHex,
        `preview-contrast-${index}`,
        callbacks,
      );
      if (previewBtn) {
        const actions = createUiElement(doc, 'div', 'card-footer-actions');
        actions.appendChild(previewBtn);
        footer.appendChild(actions);
      }
    }

    card.appendChild(footer);
    container.appendChild(card);
  });
}

/**
 * Renderiza a prévia sequencial de leitura pelos leitores de tela.
 */
function renderScreenReaderTabContent(
  doc: Document,
  container: HTMLElement,
  report: AuditReport,
  onFocusTarget: FocusTargetHandler,
): void {
  if (report.screenReaderItems.length === 0) {
    container.appendChild(
      createUiElement(doc, 'div', 'empty-state', 'Nenhum componente de leitor de tela detectado.'),
    );
    return;
  }

  for (const item of report.screenReaderItems) {
    const card = createUiElement(
      doc,
      'button',
      `item-card ${item.hasIssue ? 'severity-error' : 'severity-ok'}`,
    );
    card.type = 'button';
    card.addEventListener('click', () => onFocusTarget(item.elementRef, item.box));

    const meta = createUiElement(doc, 'div', 'card-meta');
    meta.appendChild(
      createUiElement(
        doc,
        'span',
        `pill ${item.hasIssue ? 'pill-error' : 'pill-ok'}`,
        `#${item.order} ${item.category}`,
      ),
    );
    meta.appendChild(createUiElement(doc, 'span', '', item.hasIssue ? 'Requer ajuste' : 'Legível'));

    card.appendChild(meta);
    card.appendChild(createUiElement(doc, 'div', 'card-title', item.announcementPreview));
    card.appendChild(createUiElement(doc, 'code', 'card-code', item.selector));
    container.appendChild(card);
  }
}

export interface PanelTabBodyParams {
  activeTab:
    | 'issues'
    | 'keyboard'
    | 'contrast'
    | 'screen-reader'
    | 'structure'
    | 'language'
    | 'manual'
    | 'coverage';
  linearFlowFilter: LinearFlowFilter;
  structureFilter?: StructureViewFilter;
  structureQuery?: string;
  structureOnlyProblems?: boolean;
  onStructureQueryChange?: (q: string) => void;
  onToggleStructureOnlyProblems?: () => void;
  visualOrderMismatches?: VisualDomOrderMismatch[];
  plainLanguageFilter: PlainLanguageFilter;
  coverageFilter?: CoverageFilterMode;
  issueFilters: IssueFilterState;
  actionPlan?: AccessibilityActionPlan;
  manualChecklistState: ManualCheckItem[];
  highlightedManualItemId?: string | null;
  guidedReviewActive?: boolean;
  guidedReviewStepIndex?: number;
  newIssueIds?: ReadonlySet<string>;
  localSuppressions?: LocalSuppressionEntry[];
  passedLiveFixIds?: ReadonlySet<string>;
  reviewedIssueKeys?: ReadonlySet<string>;
  isIssueReviewed?: (issue: AuditIssue) => boolean;
  onToggleReviewedIssue?: (issue: AuditIssue) => void;
  businessMode?: boolean;
  expandedCardKey?: string | null;
  onToggleExpandedCard?: (cardKey: string) => void;
  uiMode?: PanelUiMode;
  activeIssueId?: string | null;
  activeIssueStepIndex?: number;
  focusModeActive?: boolean;
  onToggleFocusMode?: () => void;
  onStepIssueChange?: (nextIndex: number, issue: AuditIssue) => void;
  onQuickFixIssue?: (issue: AuditIssue) => void;
  canQuickFixIssue?: (issue: AuditIssue) => boolean;
  onApplyBatchFixes?: (issues: AuditIssue[]) => void;
  onRestoreBatchFixes?: (issues: AuditIssue[]) => void;
  onToggleIssueHighlight?: (issueId: string, element?: Element, box?: BoundingBox) => void;
  isIssueUnmarked?: (issueId: string) => boolean;
  onFocusTarget: FocusTargetHandler;
  onHoverTarget?: FocusTargetHandler;
  onMuteRule: (ruleId: string) => void;
  onSuppressIssue?: (input: SuppressIssueFormInput) => void;
  onRemoveSuppression?: (id: string) => void;
  onOpenManualChecklistItem?: (manualItemId?: string) => void;
  onFilterByCriterion?: (wcagCode: string) => void;
  onCoverageFilterChange?: (next: CoverageFilterMode) => void;
  onStartGuidedReview?: () => void;
  onGuidedReviewStepChange?: (nextIndex: number) => void;
  onExitGuidedReview?: () => void;
  onToggleColorPreview?: (element: Element, ruleId: string, suggestedHex: string) => void;
  isColorPreviewActive?: (element: Element | undefined, ruleId: string) => boolean;
  onSpeakElement?: (element: Element) => void;
  onPrepareWindowsNarrator?: (element: Element) => void;
  onApplyHtmlEdit?: ApplyHtmlEditHandler;
  onRestoreHtmlEdit?: (issueId: string) => void;
  isHtmlEditActive?: (issueId: string) => boolean;
  getHtmlEditDraft?: (issueId: string) => string | undefined;
  onSetHtmlEditDraft?: (issueId: string, draft: string) => void;
  getHtmlEditStatus?: (issueId: string) => { ok: boolean; message: string } | undefined;
  openHtmlEditorIssueId?: string | null;
  onToggleHtmlEditor?: (issueId: string) => void;
  openContrastTunerIssueId?: string | null;
  onToggleContrastTuner?: (issueId: string) => void;
  getLiveRuleVerification?: (issueId: string) => LiveRuleVerificationResult | undefined;
  onSetIssueScreenshot?: (issueId: string, dataUrl: string | null) => void;
  getIssueScreenshot?: (issueId: string) => string | undefined;
  pageUrl?: string;
  onAnnounce: (msg: string) => void;
  onUpdateManualItem: (
    id: string,
    status: ManualCheckStatus,
    notes: string,
    shouldRerender: boolean,
  ) => void;
}

/**
 * Despacha a renderização do conteúdo principal da aba ativa do painel.
 */
export function renderActivePanelTabContent(
  doc: Document,
  container: HTMLElement,
  report: AuditReport,
  params: PanelTabBodyParams,
): void {
  if (params.activeTab === 'issues') {
    renderIssuesTabContent(
      doc,
      container,
      report,
      params.issueFilters,
      {
        onFocusTarget: params.onFocusTarget,
        onHoverTarget: params.onHoverTarget,
        onApplyBatchFixes: params.onApplyBatchFixes,
        onRestoreBatchFixes: params.onRestoreBatchFixes,
        onToggleIssueHighlight: params.onToggleIssueHighlight,
        isIssueUnmarked: params.isIssueUnmarked,
        uiMode: params.uiMode,
        activeIssueId: params.activeIssueId,
        onMuteRule: params.onMuteRule,
        onSuppressIssue: params.onSuppressIssue,
        onRemoveSuppression: params.onRemoveSuppression,
        isIssueReviewed: params.isIssueReviewed,
        onToggleReviewedIssue: params.onToggleReviewedIssue,
        businessMode: params.businessMode,
        expandedCardKey: params.expandedCardKey,
        onToggleExpandedCard: params.onToggleExpandedCard,
        onOpenManualChecklistItem: params.onOpenManualChecklistItem,
        newIssueIds: params.newIssueIds,
        localSuppressions: params.localSuppressions,
        manualChecklist: params.manualChecklistState,
        onToggleColorPreview: params.onToggleColorPreview,
        isColorPreviewActive: params.isColorPreviewActive,
        onSpeakElement: params.onSpeakElement,
        onPrepareWindowsNarrator: params.onPrepareWindowsNarrator,
        onApplyHtmlEdit: params.onApplyHtmlEdit,
        onRestoreHtmlEdit: params.onRestoreHtmlEdit,
        isHtmlEditActive: params.isHtmlEditActive,
        getHtmlEditDraft: params.getHtmlEditDraft,
        onSetHtmlEditDraft: params.onSetHtmlEditDraft,
        getHtmlEditStatus: params.getHtmlEditStatus,
        openHtmlEditorIssueId: params.openHtmlEditorIssueId,
        onToggleHtmlEditor: params.onToggleHtmlEditor,
        openContrastTunerIssueId: params.openContrastTunerIssueId,
        onToggleContrastTuner: params.onToggleContrastTuner,
        getLiveRuleVerification: params.getLiveRuleVerification,
        onSetIssueScreenshot: params.onSetIssueScreenshot,
        getIssueScreenshot: params.getIssueScreenshot,
        pageUrl: params.pageUrl,
        onAnnounce: params.onAnnounce,
      },
      params.actionPlan,
      {
        passedLiveFixIds: params.passedLiveFixIds,
        reviewedIssueKeys: params.reviewedIssueKeys,
        stepIndex: params.activeIssueStepIndex,
        focusModeActive: params.focusModeActive,
        onToggleFocusMode: params.onToggleFocusMode,
        onStepChange: params.onStepIssueChange,
        onQuickFixIssue: params.onQuickFixIssue,
        canQuickFixIssue: params.canQuickFixIssue,
      },
    );
    return;
  }
  if (params.activeTab === 'keyboard') {
    renderKeyboardTabContent(doc, container, report, params.onFocusTarget);
    return;
  }
  if (params.activeTab === 'contrast') {
    renderContrastTabContent(doc, container, report, {
      onFocusTarget: params.onFocusTarget,
      onToggleColorPreview: params.onToggleColorPreview,
      isColorPreviewActive: params.isColorPreviewActive,
    });
    return;
  }
  if (params.activeTab === 'structure') {
    renderStructureTabContent(doc, container, report, params.structureFilter ?? 'outline', {
      onFocusTarget: params.onFocusTarget,
      onHoverTarget: params.onHoverTarget,
      onSpeakElement: params.onSpeakElement,
      query: params.structureQuery,
      onlyProblems: params.structureOnlyProblems,
      onQueryChange: params.onStructureQueryChange,
      onToggleOnlyProblems: params.onToggleStructureOnlyProblems,
      onApplyHtmlEdit: params.onApplyHtmlEdit,
      onAnnounce: params.onAnnounce,
      visualOrderMismatches: params.visualOrderMismatches,
    });
    return;
  }
  if (params.activeTab === 'language') {
    renderPlainLanguageTabContent(
      doc,
      container,
      report.plainLanguageFindings || [],
      params.plainLanguageFilter,
      params.onFocusTarget,
      params.onAnnounce,
    );
    return;
  }
  if (params.activeTab === 'coverage') {
    renderCoverageTabContent(doc, container, report, {
      activeFilter: params.coverageFilter ?? 'all',
      onFilterChange: (next) => params.onCoverageFilterChange?.(next),
      onOpenCriterionIssues: (code) => params.onFilterByCriterion?.(code),
      onOpenManualItem: (manualId) => params.onOpenManualChecklistItem?.(manualId),
    });
    return;
  }
  if (params.activeTab === 'manual') {
    if (params.guidedReviewActive) {
      const needsReview = report.issues.filter((i) => i.confidence === 'needs-review');
      const steps = buildGuidedReviewSteps(needsReview, params.manualChecklistState);
      renderGuidedReviewPanel(doc, container, steps, params.guidedReviewStepIndex ?? 0, {
        onFocusTarget: params.onFocusTarget,
        onStepChange: (nextIdx) => params.onGuidedReviewStepChange?.(nextIdx),
        onExit: () => params.onExitGuidedReview?.(),
        onUpdateManualItem: params.onUpdateManualItem,
        onSuppressIssue: params.onSuppressIssue,
        onAnnounce: params.onAnnounce,
      });
      return;
    }
    renderManualChecklistTab(
      doc,
      container,
      params.manualChecklistState,
      params.onUpdateManualItem,
      {
        issues: report.issues,
        highlightedItemId: params.highlightedManualItemId,
        onFocusTarget: params.onFocusTarget,
        onFilterByCriterion: params.onFilterByCriterion,
        onStartGuidedReview: params.onStartGuidedReview,
      },
    );
    return;
  }
  if (params.linearFlowFilter === 'components') {
    renderScreenReaderTabContent(doc, container, report, params.onFocusTarget);
    return;
  }
  renderLinearReadingContent(
    doc,
    container,
    report.linearReadingFlow || [],
    params.linearFlowFilter,
    params.onFocusTarget,
  );
}
