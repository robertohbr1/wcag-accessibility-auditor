import { buildActionPlan } from '../analyzers/action-plan-builder';
import { summarizeManualChecklist } from '../analyzers/manual-checklist';
import { compareAuditReports, parseAuditReportJson } from '../exporters/report-comparison';
import {
  AccessibilityActionPlan,
  AuditComparisonResult,
  AuditIssue,
  AuditReport,
  ComplianceProfileId,
  DynamicFocusAuditResult,
  DynamicStateAuditReport,
  HintDisplayMode,
  InspectedElementSummary,
  ManualCheckStatus,
  OverlayVisibilityState,
  PanelDockPosition,
  ReportLocale,
  SessionBaselineDiff,
  ViewportSimulationMode,
  VisionSimulationMode,
} from '../types/audit';
import { VisualOverlayRenderer } from './overlay-renderer';
import { LinearFlowFilter } from './panel-checklist-renderer';
import { CoverageFilterMode } from './panel-coverage-renderer';
import {
  buildIssueFilterBar,
  buildLinearFilterBar,
  buildPanelTablist,
  buildSectionToggleBar,
  captureFocusSnapshot,
  ConfidenceFilter,
  countActiveIssueFilters,
  createUiElement,
  DisabilityFilter,
  filterAuditIssues,
  IssueFilterState,
  PanelTabDefinition,
  restoreFocusSnapshot,
} from './panel-filter-bar';
import {
  applyControlHint,
  HINT_DISPLAY_MODE_LABELS,
  loadPersistedHintMode,
  PanelHintKey,
  PanelHintTooltipController,
  savePersistedHintMode,
} from './panel-hints';
import {
  appendPanelTopBanners,
  buildPanelHeader,
  buildPanelStatusStrip,
  exportPanelReportArtifact,
  ReportExportFormat,
  SuppressIssueFormInput,
} from './panel-issue-card';
import type { ActiveHtmlEditRecord, ApplyHtmlEditHandler } from './live-html-preview';
import { buildSuggestedLiveDraft, hasAutoFixCandidate } from './live-fix-draft-builder';
import { formatLiveFixesAsMarkdown, type LiveFixExportEntry } from './live-fix-export';
import { verifySingleRuleOnElement, type LiveRuleVerificationResult } from './live-rule-verifier';
import {
  formatLiveFixesAsUnifiedDiffPreview,
  serializeLiveFixesToJson,
} from '../exporters/source-patch-exporter';
import { triggerReportDownload } from '../exporters/report-basic-exporters';
import type { PageAttachmentsAuditSummary } from './page-attachments-auditor';
import { buildPlainLanguageFilterBar, PlainLanguageFilter } from './panel-language-renderer';
import { renderActivePanelTabContent } from './panel-list-renderer';
import { PanelSessionStore } from './panel-session-store';
import {
  buildPageStructureSummary,
  buildStructureFilterBar,
  StructureViewFilter,
} from './panel-structure-renderer';
import {
  applyOverlayShortcutKey,
  buildPanelToolbar,
  ToolbarCallbacks,
  ToolbarState,
} from './panel-toolbar-builder';
import { buildTriageSummaryStrip } from './panel-triage-renderer';

type PanelTab =
  | 'issues'
  | 'keyboard'
  | 'contrast'
  | 'screen-reader'
  | 'structure'
  | 'language'
  | 'coverage'
  | 'manual';

export interface PanelCallbacks {
  onRevalidate: () => void;
  onClose: () => void;
  onVisibilityChange: (nextState: OverlayVisibilityState) => void;
  onVisionModeChange: (mode: VisionSimulationMode) => void;
  onViewportModeChange?: (mode: ViewportSimulationMode) => void;
  onToggleKeyboardOnly?: () => void;
  onRunDynamicFocusTest?: () => void;
  onRunDynamicStateAudit?: () => void;
  onTogglePicker?: () => void;
  onToggleFocusTracker?: () => void;
  onToggleTextSpacing?: () => void;
  onToggleReducedMotion?: () => void;
  onToggleSpaWatch?: () => void;
  onToggleColorPreview?: (element: Element, ruleId: string, suggestedHex: string) => void;
  isColorPreviewActive?: (element: Element | undefined, ruleId: string) => boolean;
  onScopeChange?: (element: Element | null) => void;
  onToggleMagnifier?: () => void;
  onToggleVoiceControl?: () => void;
  onToggleScreenCurtain?: () => void;
  onToggleMotorTremor?: () => void;
  onToggleLiveRegionInspector?: () => void;
  onToggleNarrator?: () => void;
  onToggleTextZoom?: () => void;
  onToggleForcedColors?: () => void;
  onSpeakElement?: (element: Element) => void;
  onPrepareWindowsNarrator?: (element: Element) => void;
  onApplyHtmlEdit?: ApplyHtmlEditHandler;
  onRestoreHtmlEdit?: (issueId: string) => void;
  onRestoreAllHtmlEdits?: () => void;
  isHtmlEditActive?: (issueId: string) => boolean;
  getActiveHtmlEditsCount?: () => number;
  getActiveHtmlEdits?: () => ActiveHtmlEditRecord[];
  onVerifyRuleOnElement?: (ruleId: string, element: Element) => LiveRuleVerificationResult;
  onToggleKeyboardRecorder?: () => void;
  onClearKeyboardRecording?: () => void;
  getKeyboardRecordingSpec?: () => string;
  onAuditAttachments?: () => void;
  onToggleIncludeAaa?: (includeAAA: boolean) => void;
  onProfileChange?: (profile: ComplianceProfileId) => void;
}

const DOCK_CYCLE: PanelDockPosition[] = ['right', 'left', 'bottom'];
const DOCK_LABELS: Record<PanelDockPosition, string> = {
  right: 'direita',
  left: 'esquerda',
  bottom: 'base',
};

function createDefaultIssueFilters(): IssueFilterState {
  return {
    category: 'all',
    severity: 'all',
    wcagLevel: 'all',
    disability: 'all',
    confidence: 'all',
    priorityFocus: 'all',
    onlyNew: false,
    showSuppressed: false,
    contentEditorOnly: false,
    sortBy: 'priority',
    viewMode: 'detailed',
    query: '',
    groupByRule: false,
    mutedRuleIds: new Set<string>(),
  };
}

/**
 * Gerencia o painel lateral interativo no Shadow DOM com navegação acessível por teclado,
 * preservação de foco, `aria-live`, filtros avançados, supressões locais, baseline de sessão,
 * matriz de cobertura e revisão guiada.
 */
export class AuditorPanelRenderer {
  private readonly doc: Document;
  private readonly shadowRoot: ShadowRoot;
  private readonly overlay: VisualOverlayRenderer;
  private readonly callbacks: PanelCallbacks;
  private readonly storage?: Storage;
  private readonly sessionStore: PanelSessionStore;
  private readonly panelEl: HTMLElement;
  private readonly bodyEl: HTMLElement;
  private readonly liveRegionEl: HTMLElement;
  private readonly hintController: PanelHintTooltipController;
  private minimizeBtn!: HTMLButtonElement;
  private dockBtn!: HTMLButtonElement;
  private activeTab: PanelTab = 'issues';
  private linearFlowFilter: LinearFlowFilter = 'components';
  private structureFilter: StructureViewFilter = 'outline';
  private openHtmlEditorIssueId: string | null = null;
  private openContrastTunerIssueId: string | null = null;
  private readonly htmlDraftByIssueId = new Map<string, string>();
  private readonly htmlStatusByIssueId = new Map<string, { ok: boolean; message: string }>();
  private readonly liveRuleVerificationById = new Map<string, LiveRuleVerificationResult>();
  private recordedKeyboardStepCount = 0;
  private attachmentsAuditSummary: PageAttachmentsAuditSummary | null = null;
  private readonly liveFixIssueMetaById = new Map<
    string,
    { ruleId: string; title: string; selector: string }
  >();
  private readonly screenshotsByIssueId = new Map<string, string>();
  private plainLanguageFilter: PlainLanguageFilter = 'all';
  private coverageFilter: CoverageFilterMode = 'all';
  private issueFilters: IssueFilterState = createDefaultIssueFilters();
  private isMinimized = false;
  private isToolbarCollapsed = true;
  private isFilterBarCollapsed = false;
  private isTriageCollapsed = false;
  private dockPosition: PanelDockPosition = 'right';
  private currentReport: AuditReport | null = null;
  private baselineReport: AuditReport | null = null;
  private comparisonResult: AuditComparisonResult | null = null;
  private comparisonError: string | null = null;
  private sessionDiff: SessionBaselineDiff | null = null;
  private inspectedSummary: InspectedElementSummary | null = null;
  private dynamicFocusResult: DynamicFocusAuditResult | null = null;
  private dynamicStateResult: DynamicStateAuditReport | null = null;
  private highlightedManualItemId: string | null = null;
  private guidedReviewActive = false;
  private guidedReviewStepIndex = 0;
  private toolbarState: ToolbarState;
  private pendingFocusKey: string | null = null;

  constructor(
    doc: Document,
    shadowRoot: ShadowRoot,
    overlay: VisualOverlayRenderer,
    initialVisibility: OverlayVisibilityState,
    callbacks: PanelCallbacks,
    storage?: Storage,
  ) {
    this.doc = doc;
    this.shadowRoot = shadowRoot;
    this.overlay = overlay;
    this.callbacks = callbacks;
    this.storage = storage;
    this.sessionStore = new PanelSessionStore(this.getPageUrl(), storage);

    const initialHintMode = loadPersistedHintMode(this.resolveStorage());
    this.toolbarState = {
      visibilityState: { ...initialVisibility },
      visionMode: 'none',
      viewportMode: 'none',
      keyboardOnlyEnabled: false,
      reducedMotionEnabled: false,
      focusTrackerEnabled: false,
      textSpacingEnabled: false,
      pickerActive: false,
      spaWatchEnabled: false,
      magnifierEnabled: false,
      voiceControlEnabled: false,
      screenCurtainEnabled: false,
      motorTremorEnabled: false,
      liveRegionInspectorEnabled: false,
      narratorEnabled: false,
      textZoomEnabled: false,
      textZoomClippedCount: 0,
      forcedColorsEnabled: false,
      includeAAA: false,
      exportLocale: 'pt-BR',
      complianceProfile: 'emag-3.1',
      hintMode: initialHintMode,
      clippedCount: 0,
    };

    this.panelEl = createUiElement(doc, 'aside', 'auditor-panel');
    this.panelEl.setAttribute('role', 'dialog');
    this.panelEl.setAttribute('aria-label', 'Validador de Acessibilidade WCAG');

    this.liveRegionEl = createUiElement(doc, 'div', 'sr-only');
    this.liveRegionEl.setAttribute('role', 'status');
    this.liveRegionEl.setAttribute('aria-live', 'polite');
    this.liveRegionEl.setAttribute('aria-atomic', 'true');

    const header = buildPanelHeader(
      doc,
      () => {
        const nextIdx = (DOCK_CYCLE.indexOf(this.dockPosition) + 1) % DOCK_CYCLE.length;
        this.setDockPosition(DOCK_CYCLE[nextIdx]);
      },
      () => this.setMinimized(!this.isMinimized),
      () => this.callbacks.onClose(),
    );
    this.dockBtn = header.dockBtn;
    this.minimizeBtn = header.minimizeBtn;
    this.updateDockButtonLabel();

    this.bodyEl = createUiElement(doc, 'div', 'panel-body');
    this.panelEl.append(header.headerEl, this.bodyEl, this.liveRegionEl);
    this.hintController = new PanelHintTooltipController(doc, this.panelEl, initialHintMode);
    this.panelEl.addEventListener('keydown', (e) => this.handlePanelKeyDown(e));
    shadowRoot.appendChild(this.panelEl);
  }

  private resolveStorage(): Storage | undefined {
    try {
      return this.storage ?? this.doc.defaultView?.localStorage;
    } catch {
      return this.storage;
    }
  }

  private getPageUrl(): string {
    return this.doc.defaultView?.location?.href || this.doc.URL || '';
  }

  private updateDockButtonLabel(): void {
    this.dockBtn.setAttribute(
      'aria-label',
      `Alternar posição do painel (atual: ${DOCK_LABELS[this.dockPosition]})`,
    );
  }

  public announce(message: string): void {
    this.liveRegionEl.textContent = message;
  }

  public setDockPosition(position: PanelDockPosition): void {
    this.dockPosition = position;
    this.panelEl.classList.toggle('dock-left', position === 'left');
    this.panelEl.classList.toggle('dock-bottom', position === 'bottom');
    this.updateDockButtonLabel();
    this.announce(`Painel posicionado na ${DOCK_LABELS[position]}.`);
  }

  public setMinimized(minimized: boolean): void {
    this.isMinimized = minimized;
    this.minimizeBtn.textContent = minimized ? '+' : '–';
    this.minimizeBtn.setAttribute('aria-expanded', String(!minimized));
    this.bodyEl.style.display = minimized ? 'none' : 'flex';
    this.panelEl.classList.toggle('minimized', minimized);
    this.announce(minimized ? 'Painel minimizado.' : 'Painel expandido.');
  }

  public setToolbarCollapsed(collapsed: boolean): void {
    this.isToolbarCollapsed = collapsed;
    this.announce(
      collapsed
        ? 'Barra de ferramentas e simuladores ocultada.'
        : 'Barra de ferramentas e simuladores exibida.',
    );
    if (this.currentReport) this.render(this.currentReport);
  }

  public setFilterBarCollapsed(collapsed: boolean): void {
    this.isFilterBarCollapsed = collapsed;
    this.announce(collapsed ? 'Barra de filtros ocultada.' : 'Barra de filtros exibida.');
    if (this.currentReport) this.render(this.currentReport);
  }

  public setTriageCollapsed(collapsed: boolean): void {
    this.isTriageCollapsed = collapsed;
    this.announce(
      collapsed ? 'Quadro "Por onde começar" ocultado.' : 'Quadro "Por onde começar" exibido.',
    );
    if (this.currentReport) this.render(this.currentReport);
  }

  private hasVisibleTriageStrip(): boolean {
    return (
      this.activeTab === 'issues' &&
      Boolean(this.currentReport && this.currentReport.issues.length > 0)
    );
  }

  public toggleExpandErrorsView(): void {
    const allCollapsed =
      this.isToolbarCollapsed &&
      this.isFilterBarCollapsed &&
      (!this.hasVisibleTriageStrip() || this.isTriageCollapsed);
    const next = !allCollapsed;
    this.isToolbarCollapsed = next;
    this.isFilterBarCollapsed = next;
    this.isTriageCollapsed = next;
    this.announce(
      next
        ? 'Regiões de filtros e triagem ocultadas para ampliar a lista de erros.'
        : 'Regiões de filtros e triagem restauradas.',
    );
    if (this.currentReport) this.render(this.currentReport);
  }

  public setToolbarState(partial: Partial<ToolbarState>): void {
    this.toolbarState = { ...this.toolbarState, ...partial };
    if (partial.hintMode) this.hintController.setMode(partial.hintMode);
    if (this.currentReport) this.render(this.currentReport);
  }

  public setHintMode(mode: HintDisplayMode): void {
    this.toolbarState.hintMode = mode;
    this.hintController.setMode(mode);
    savePersistedHintMode(mode, this.resolveStorage());
    this.announce(`Modo de hints alterado para ${HINT_DISPLAY_MODE_LABELS[mode]}.`);
    if (this.currentReport) this.render(this.currentReport);
  }

  public setInspectedElement(summary: InspectedElementSummary | null): void {
    this.inspectedSummary = summary;
    if (this.currentReport) this.render(this.currentReport);
    if (summary) this.announce(`Elemento inspecionado: ${summary.tagName} (${summary.role}).`);
  }

  public setDynamicFocusResult(result: DynamicFocusAuditResult | null): void {
    this.dynamicFocusResult = result;
    if (this.currentReport) this.render(this.currentReport);
    if (result) this.announce(result.summaryMessage);
  }

  public setDynamicStateResult(result: DynamicStateAuditReport | null): void {
    this.dynamicStateResult = result;
    if (this.currentReport) this.render(this.currentReport);
    if (result) this.announce(result.summaryMessage);
  }

  public renderLoading(): void {
    this.bodyEl.innerHTML = '';
    this.bodyEl.appendChild(
      createUiElement(
        this.doc,
        'div',
        'empty-state',
        'Analisando acessibilidade e amostrando imagens de fundo...',
      ),
    );
  }

  private buildExportableReport(report: AuditReport): AuditReport {
    return {
      ...report,
      issues: report.issues.map((issue) => {
        const storedShot = this.screenshotsByIssueId.get(issue.id);
        return storedShot ? { ...issue, screenshotDataUrl: storedShot } : issue;
      }),
      manualChecklist: this.sessionStore.getManualChecklist().map((item) => ({ ...item })),
    };
  }

  private triggerExport(report: AuditReport, format: ReportExportFormat): void {
    exportPanelReportArtifact(this.doc, this.buildExportableReport(report), format, {
      locale: this.toolbarState.exportLocale ?? 'pt-BR',
      profile: this.toolbarState.complianceProfile ?? 'emag-3.1',
      includeAAA: Boolean(this.toolbarState.includeAAA),
    });
    this.announce(`Relatório ${format.toUpperCase()} exportado.`);
  }

  private buildToolbarCallbacks(report: AuditReport): ToolbarCallbacks {
    return {
      onRevalidate: () => this.callbacks.onRevalidate(),
      onTogglePicker: () => this.callbacks.onTogglePicker?.(),
      onExportHtml: () => this.triggerExport(report, 'html'),
      onExportCsv: () => this.triggerExport(report, 'csv'),
      onExportJson: () => this.triggerExport(report, 'json'),
      onExportSarif: () => this.triggerExport(report, 'sarif'),
      onExportVpat: () => this.triggerExport(report, 'vpat'),
      onExportEarl: () => this.triggerExport(report, 'earl'),
      onExportEvidenceZip: () => this.triggerExport(report, 'evidence-zip'),
      onExportStatement: () => this.triggerExport(report, 'statement'),
      onExportJiraCsv: () => this.triggerExport(report, 'jira-csv'),
      onExportAzureCsv: () => this.triggerExport(report, 'azure-csv'),
      onCompareFile: (file) => void this.handleCompareFileSelected(file, report),
      onVisibilityChange: (nextState) => {
        this.toolbarState.visibilityState = nextState;
        this.callbacks.onVisibilityChange(nextState);
      },
      onVisionModeChange: (mode) => {
        this.toolbarState.visionMode = mode;
        this.callbacks.onVisionModeChange(mode);
        this.announce(`Simulador de visão alterado para ${mode}.`);
      },
      onViewportModeChange: (mode) => {
        this.toolbarState.viewportMode = mode;
        this.callbacks.onViewportModeChange?.(mode);
      },
      onToggleKeyboardOnly: () => this.callbacks.onToggleKeyboardOnly?.(),
      ...(this.callbacks.onToggleKeyboardRecorder
        ? { onToggleKeyboardRecorder: () => this.callbacks.onToggleKeyboardRecorder?.() }
        : {}),
      ...(this.callbacks.onAuditAttachments
        ? { onAuditAttachments: () => this.callbacks.onAuditAttachments?.() }
        : {}),
      onRunDynamicFocusTest: () => this.callbacks.onRunDynamicFocusTest?.(),
      ...(this.callbacks.onRunDynamicStateAudit
        ? { onRunDynamicStateAudit: () => this.callbacks.onRunDynamicStateAudit?.() }
        : {}),
      onToggleFocusTracker: () => this.callbacks.onToggleFocusTracker?.(),
      onToggleTextSpacing: () => this.callbacks.onToggleTextSpacing?.(),
      onToggleReducedMotion: () => this.callbacks.onToggleReducedMotion?.(),
      onToggleSpaWatch: () => this.callbacks.onToggleSpaWatch?.(),
      ...(this.callbacks.onToggleMagnifier
        ? { onToggleMagnifier: () => this.callbacks.onToggleMagnifier?.() }
        : {}),
      ...(this.callbacks.onToggleVoiceControl
        ? { onToggleVoiceControl: () => this.callbacks.onToggleVoiceControl?.() }
        : {}),
      ...(this.callbacks.onToggleScreenCurtain
        ? { onToggleScreenCurtain: () => this.callbacks.onToggleScreenCurtain?.() }
        : {}),
      ...(this.callbacks.onToggleMotorTremor
        ? { onToggleMotorTremor: () => this.callbacks.onToggleMotorTremor?.() }
        : {}),
      ...(this.callbacks.onToggleLiveRegionInspector
        ? { onToggleLiveRegionInspector: () => this.callbacks.onToggleLiveRegionInspector?.() }
        : {}),
      ...(this.callbacks.onToggleNarrator
        ? { onToggleNarrator: () => this.callbacks.onToggleNarrator?.() }
        : {}),
      ...(this.callbacks.onToggleTextZoom
        ? { onToggleTextZoom: () => this.callbacks.onToggleTextZoom?.() }
        : {}),
      ...(this.callbacks.onToggleForcedColors
        ? { onToggleForcedColors: () => this.callbacks.onToggleForcedColors?.() }
        : {}),
      ...(this.callbacks.onToggleIncludeAaa
        ? {
            onToggleIncludeAaa: () => {
              const next = !this.toolbarState.includeAAA;
              this.toolbarState.includeAAA = next;
              this.callbacks.onToggleIncludeAaa?.(next);
            },
          }
        : {}),
      onExportLocaleChange: (locale: ReportLocale) => {
        this.toolbarState.exportLocale = locale;
        this.announce(`Idioma de exportação alterado para ${locale}.`);
      },
      onComplianceProfileChange: (profile: ComplianceProfileId) => {
        this.toolbarState.complianceProfile = profile;
        this.callbacks.onProfileChange?.(profile);
        this.announce(`Perfil de conformidade alterado para ${profile}.`);
      },
      onHintModeChange: (mode: HintDisplayMode) => this.setHintMode(mode),
    };
  }

  public render(report: AuditReport): void {
    const focusSnapshot = captureFocusSnapshot(this.shadowRoot, this.pendingFocusKey);
    this.pendingFocusKey = null;
    const prevScrollEl = this.bodyEl.querySelector('.list-scroll') as HTMLElement | null;
    const prevScrollTop = prevScrollEl ? prevScrollEl.scrollTop : 0;

    this.hintController.hide();
    this.currentReport = report;
    this.sessionDiff = this.sessionStore.evaluateSessionBaseline(report);
    if (this.baselineReport) {
      this.comparisonResult = compareAuditReports(this.baselineReport, report);
    }

    const newIssueIds = this.sessionDiff?.hasBaseline
      ? new Set(this.sessionDiff.newIssueIds)
      : undefined;
    const localSuppressions = this.sessionStore.getLocalSuppressions();

    for (const issue of report.issues) {
      this.liveFixIssueMetaById.set(issue.id, {
        ruleId: issue.ruleId,
        title: issue.title,
        selector: issue.selector,
      });
    }
    const activeHtmlEditsCount = this.callbacks.getActiveHtmlEditsCount?.() ?? 0;
    const pendingAutoFixIssues = this.callbacks.onApplyHtmlEdit
      ? report.issues.filter(
          (issue) => hasAutoFixCandidate(issue) && !this.callbacks.isHtmlEditActive?.(issue.id),
        )
      : [];

    this.bodyEl.innerHTML = '';
    this.bodyEl.appendChild(buildPanelStatusStrip(this.doc, report));
    appendPanelTopBanners(this.doc, this.bodyEl, {
      report,
      inspectedSummary: this.inspectedSummary,
      comparisonResult: this.comparisonResult,
      comparisonError: this.comparisonError,
      dynamicFocusResult: this.dynamicFocusResult,
      dynamicStateResult: this.dynamicStateResult,
      onClearScope: () => this.callbacks.onScopeChange?.(null),
      onScopeToInspected: (el) => this.callbacks.onScopeChange?.(el),
      onClearInspected: () => this.setInspectedElement(null),
      onClearDynamicFocus: () => this.setDynamicFocusResult(null),
      onClearDynamicState: () => this.setDynamicStateResult(null),
      onSpeakElement: this.callbacks.onSpeakElement,
      onPrepareWindowsNarrator: this.callbacks.onPrepareWindowsNarrator,
      liveFixes: this.callbacks.onApplyHtmlEdit
        ? {
            activeCount: activeHtmlEditsCount,
            pendingAutoFixCount: pendingAutoFixIssues.length,
            onApplyAll: () => this.applyAllAutoFixes(pendingAutoFixIssues),
            onRestoreAll: () => {
              this.htmlStatusByIssueId.clear();
              this.liveRuleVerificationById.clear();
              this.callbacks.onRestoreAllHtmlEdits?.();
            },
            getExportMarkdown: this.callbacks.getActiveHtmlEdits
              ? () => this.buildActiveLiveFixesMarkdown()
              : undefined,
            getExportDiff: this.callbacks.getActiveHtmlEdits
              ? () => formatLiveFixesAsUnifiedDiffPreview(this.buildActiveLiveFixEntries())
              : undefined,
            onDownloadJson: this.callbacks.getActiveHtmlEdits
              ? () => {
                  const json = serializeLiveFixesToJson(
                    this.getPageUrl(),
                    this.buildActiveLiveFixEntries(),
                  );
                  triggerReportDownload(
                    'correcoes-acessibilidade.json',
                    json,
                    'application/json',
                    this.doc,
                  );
                  this.announce('Bundle JSON de correções baixado.');
                }
              : undefined,
            onAnnounce: (msg) => this.announce(msg),
          }
        : undefined,
      keyboardRecorder: this.callbacks.onToggleKeyboardRecorder
        ? {
            recording: Boolean(this.toolbarState.keyboardRecorderEnabled),
            stepCount: this.recordedKeyboardStepCount,
            onToggleRecording: () => this.callbacks.onToggleKeyboardRecorder?.(),
            getPlaywrightSpec: () => this.callbacks.getKeyboardRecordingSpec?.() ?? '',
            onDownloadSpec: () => {
              const spec = this.callbacks.getKeyboardRecordingSpec?.() ?? '';
              if (!spec) return;
              triggerReportDownload('a11y-keyboard-journey.spec.ts', spec, 'text/plain', this.doc);
              this.announce('Spec Playwright baixado.');
            },
            onClear: () => {
              this.callbacks.onClearKeyboardRecording?.();
              this.recordedKeyboardStepCount = 0;
              if (this.currentReport) this.render(this.currentReport);
            },
            onAnnounce: (msg) => this.announce(msg),
          }
        : undefined,
      attachmentsAuditSummary: this.attachmentsAuditSummary,
      onClearAttachmentsAudit: () => {
        this.attachmentsAuditSummary = null;
        if (this.currentReport) this.render(this.currentReport);
      },
      onClearComparison: () => {
        this.baselineReport = null;
        this.comparisonResult = null;
        this.comparisonError = null;
        if (this.currentReport) this.render(this.currentReport);
      },
      onAnnounce: (msg) => this.announce(msg),
    });

    const allCollapsed =
      this.isToolbarCollapsed &&
      this.isFilterBarCollapsed &&
      (!this.hasVisibleTriageStrip() || this.isTriageCollapsed);
    const expandErrorsBtn = createUiElement(
      this.doc,
      'button',
      `expand-errors-btn ${allCollapsed ? 'active' : ''}`,
      allCollapsed ? '⤡ Mostrar filtros' : '⤢ Ampliar erros',
    );
    expandErrorsBtn.type = 'button';
    expandErrorsBtn.setAttribute('aria-pressed', String(allCollapsed));
    expandErrorsBtn.setAttribute('data-focus-key', 'toggle-expand-errors');
    applyControlHint(expandErrorsBtn, 'toggle-expand-errors');
    expandErrorsBtn.addEventListener('click', () => this.toggleExpandErrorsView());

    const toolbarEl = buildPanelToolbar(
      this.doc,
      this.toolbarState,
      this.buildToolbarCallbacks(report),
    );
    toolbarEl.id = 'wcag-toolbar-region';
    toolbarEl.hidden = this.isToolbarCollapsed;

    this.bodyEl.appendChild(
      buildSectionToggleBar(this.doc, {
        expanded: !this.isToolbarCollapsed,
        controlsId: 'wcag-toolbar-region',
        focusKey: 'toggle-toolbar-section',
        expandedLabel: 'Ocultar ferramentas e simuladores',
        collapsedLabel: 'Mostrar ferramentas e simuladores',
        hintKey: 'toggle-toolbar-section',
        rightAction: expandErrorsBtn,
        onToggle: () => this.setToolbarCollapsed(!this.isToolbarCollapsed),
      }),
    );
    this.bodyEl.appendChild(toolbarEl);
    this.bodyEl.appendChild(this.buildTabs(report));
    const actionPlan = buildActionPlan(report);
    this.appendActiveFilterBar(report, actionPlan, newIssueIds);

    if (this.activeTab === 'issues') {
      const triageStrip = buildTriageSummaryStrip(this.doc, report, actionPlan, this.issueFilters, {
        onPriorityFocusChange: (priorityFocus) => this.updateIssueFilters({ priorityFocus }),
        onToggleActionPlanView: () => {
          const isPlan = this.issueFilters.viewMode === 'action-plan';
          this.updateIssueFilters({
            viewMode: isPlan
              ? this.issueFilters.groupByRule
                ? 'grouped'
                : 'detailed'
              : 'action-plan',
          });
        },
        onSortChange: (sortBy) => this.updateIssueFilters({ sortBy }),
        onClose: () => {
          this.pendingFocusKey = 'toggle-triage-section';
          this.setTriageCollapsed(true);
        },
        onAnnounce: (msg) => this.announce(msg),
      });
      if (triageStrip) {
        triageStrip.id = 'wcag-triage-region';
        triageStrip.hidden = this.isTriageCollapsed;
        this.bodyEl.appendChild(
          buildSectionToggleBar(this.doc, {
            expanded: !this.isTriageCollapsed,
            controlsId: 'wcag-triage-region',
            focusKey: 'toggle-triage-section',
            expandedLabel: 'Ocultar Por onde começar',
            collapsedLabel: 'Mostrar Por onde começar',
            hintKey: 'toggle-triage-section',
            summaryText: this.isTriageCollapsed
              ? `Nota ${actionPlan.summary.currentScore}/100 · ${actionPlan.summary.urgentCount} urgente(s)`
              : undefined,
            onToggle: () => this.setTriageCollapsed(!this.isTriageCollapsed),
          }),
        );
        this.bodyEl.appendChild(triageStrip);
      }
    }

    const scrollArea = createUiElement(this.doc, 'div', 'list-scroll');
    scrollArea.id = `wcag-tabpanel-${this.activeTab}`;
    scrollArea.setAttribute('role', 'tabpanel');
    scrollArea.setAttribute('aria-labelledby', `wcag-tab-${this.activeTab}`);
    scrollArea.tabIndex = 0;

    renderActivePanelTabContent(this.doc, scrollArea, report, {
      activeTab: this.activeTab,
      linearFlowFilter: this.linearFlowFilter,
      structureFilter: this.structureFilter,
      plainLanguageFilter: this.plainLanguageFilter,
      coverageFilter: this.coverageFilter,
      issueFilters: this.issueFilters,
      actionPlan,
      manualChecklistState: this.sessionStore.getManualChecklist(),
      highlightedManualItemId: this.highlightedManualItemId,
      guidedReviewActive: this.guidedReviewActive,
      guidedReviewStepIndex: this.guidedReviewStepIndex,
      newIssueIds,
      localSuppressions,
      onFocusTarget: (el, box) => this.overlay.focusElement(el, box),
      onMuteRule: (ruleId) => {
        this.issueFilters.mutedRuleIds.add(ruleId);
        this.announce(`Regra ${ruleId} silenciada na sessão.`);
        if (this.currentReport) this.render(this.currentReport);
      },
      onSuppressIssue: (input) => this.handleSuppressIssue(input),
      onRemoveSuppression: (id) => {
        this.sessionStore.removeSuppression(id);
        this.announce('Supressão local removida.');
        if (this.currentReport) this.render(this.currentReport);
      },
      onOpenManualChecklistItem: (manualItemId) => {
        this.activeTab = 'manual';
        this.guidedReviewActive = false;
        this.highlightedManualItemId = manualItemId ?? null;
        this.pendingFocusKey = manualItemId ? `manual-${manualItemId}-pass` : 'tab-manual';
        if (this.currentReport) this.render(this.currentReport);
      },
      onFilterByCriterion: (wcagCode) => {
        this.activeTab = 'issues';
        this.updateIssueFilters({ query: wcagCode });
      },
      onCoverageFilterChange: (next) => {
        this.coverageFilter = next;
        if (this.currentReport) this.render(this.currentReport);
      },
      onStartGuidedReview: () => {
        this.guidedReviewActive = true;
        this.guidedReviewStepIndex = 0;
        this.announce('Revisão guiada iniciada.');
        if (this.currentReport) this.render(this.currentReport);
      },
      onGuidedReviewStepChange: (nextIndex) => {
        this.guidedReviewStepIndex = nextIndex;
        if (this.currentReport) this.render(this.currentReport);
      },
      onExitGuidedReview: () => {
        this.guidedReviewActive = false;
        this.announce('Revisão guiada encerrada.');
        if (this.currentReport) this.render(this.currentReport);
      },
      onToggleColorPreview: this.callbacks.onToggleColorPreview,
      isColorPreviewActive: this.callbacks.isColorPreviewActive,
      onSpeakElement: this.callbacks.onSpeakElement,
      onPrepareWindowsNarrator: this.callbacks.onPrepareWindowsNarrator,
      onApplyHtmlEdit: this.callbacks.onApplyHtmlEdit
        ? (id, element, html, options) => {
            this.htmlDraftByIssueId.set(id, html);
            const result = this.callbacks.onApplyHtmlEdit!(id, element, html, options);
            this.htmlStatusByIssueId.set(id, {
              ok: result.ok,
              message: result.ok
                ? result.mode === 'css'
                  ? 'CSS aplicado na página (pode afetar outros elementos correspondentes).'
                  : 'Alteração aplicada na página.'
                : `Erro: ${result.error}`,
            });
            if (result.ok) {
              const meta = this.liveFixIssueMetaById.get(id);
              const verifyTarget = result.primaryElement ?? element;
              if (meta && verifyTarget) {
                const verification = this.callbacks.onVerifyRuleOnElement
                  ? this.callbacks.onVerifyRuleOnElement(meta.ruleId, verifyTarget)
                  : verifySingleRuleOnElement(
                      this.doc,
                      this.doc.defaultView ?? window,
                      meta.ruleId,
                      verifyTarget,
                      { profile: this.toolbarState.complianceProfile },
                    );
                this.liveRuleVerificationById.set(id, verification);
              }
            }
            // Em modo silencioso (digitação ao vivo/lote), evita re-render para não perder o cursor.
            if (!options?.silent && this.currentReport) {
              this.render(this.currentReport);
            }
            return result;
          }
        : undefined,
      onRestoreHtmlEdit: this.callbacks.onRestoreHtmlEdit
        ? (id) => {
            this.htmlStatusByIssueId.delete(id);
            this.liveRuleVerificationById.delete(id);
            this.callbacks.onRestoreHtmlEdit!(id);
          }
        : undefined,
      isHtmlEditActive: this.callbacks.isHtmlEditActive,
      getHtmlEditDraft: (id) => this.htmlDraftByIssueId.get(id),
      onSetHtmlEditDraft: (id, draft) => {
        this.htmlDraftByIssueId.set(id, draft);
      },
      getHtmlEditStatus: (id) => this.htmlStatusByIssueId.get(id),
      openHtmlEditorIssueId: this.openHtmlEditorIssueId,
      onToggleHtmlEditor: (id) => {
        this.openHtmlEditorIssueId = this.openHtmlEditorIssueId === id ? null : id;
        if (this.currentReport) this.render(this.currentReport);
      },
      openContrastTunerIssueId: this.openContrastTunerIssueId,
      onToggleContrastTuner: (id) => {
        this.openContrastTunerIssueId = this.openContrastTunerIssueId === id ? null : id;
        if (this.currentReport) this.render(this.currentReport);
      },
      getLiveRuleVerification: (id) => this.liveRuleVerificationById.get(id),
      onSetIssueScreenshot: (id, dataUrl) => {
        if (dataUrl) {
          this.screenshotsByIssueId.set(id, dataUrl);
          this.announce('Evidência visual anexada à ocorrência.');
        } else {
          this.screenshotsByIssueId.delete(id);
          this.announce('Evidência visual removida.');
        }
        if (this.currentReport) this.render(this.currentReport);
      },
      getIssueScreenshot: (id) => this.screenshotsByIssueId.get(id),
      pageUrl: this.getPageUrl(),
      onAnnounce: (msg) => this.announce(msg),
      onUpdateManualItem: (id, st, notes, rr) => this.updateManualItem(id, st, notes, rr),
    });
    this.bodyEl.appendChild(scrollArea);
    scrollArea.scrollTop = prevScrollTop;
    this.hintController.runWithFocusSuppressed(() =>
      restoreFocusSnapshot(this.shadowRoot, focusSnapshot),
    );
  }

  private handleSuppressIssue(input: SuppressIssueFormInput): void {
    this.sessionStore.addSuppression(input);
    this.announce(`Ocorrência suprimida localmente (${input.ruleId}).`);
    if (this.currentReport) this.render(this.currentReport);
  }

  private appendActiveFilterBar(
    report: AuditReport,
    actionPlan?: AccessibilityActionPlan,
    newIssueIds?: ReadonlySet<string>,
  ): void {
    let filterBarEl: HTMLElement | null = null;
    let summaryText: string | undefined;

    if (this.activeTab === 'issues') {
      const localSuppressions = this.sessionStore.getLocalSuppressions();
      const shownCount = filterAuditIssues(report.issues, this.issueFilters, actionPlan, {
        localSuppressions,
        newIssueIds,
      }).length;
      const activeCount = countActiveIssueFilters(this.issueFilters);
      summaryText =
        activeCount > 0
          ? `${shownCount}/${report.issues.length} · ${activeCount} filtro(s)`
          : `${report.issues.length} item(ns)`;

      filterBarEl = buildIssueFilterBar(
        this.doc,
        report,
        this.issueFilters,
        {
          onCategoryChange: (category) => this.updateIssueFilters({ category }),
          onSeverityChange: (severity) => this.updateIssueFilters({ severity }),
          onWcagLevelChange: (wcagLevel) => this.updateIssueFilters({ wcagLevel }),
          onDisabilityChange: (disability: DisabilityFilter) =>
            this.updateIssueFilters({ disability }),
          onConfidenceChange: (confidence: ConfidenceFilter) =>
            this.updateIssueFilters({ confidence }),
          onToggleOnlyNew: () =>
            this.updateIssueFilters({ onlyNew: !Boolean(this.issueFilters.onlyNew) }),
          onPinSessionBaseline: () => {
            if (!this.currentReport) return;
            this.sessionDiff = this.sessionStore.pinSessionBaseline(this.currentReport);
            this.announce('Base da sessão fixada para comparação nesta página.');
            this.render(this.currentReport);
          },
          onToggleShowSuppressed: () =>
            this.updateIssueFilters({
              showSuppressed: !Boolean(this.issueFilters.showSuppressed),
            }),
          onClearLocalSuppressions: () => {
            this.sessionStore.clearSuppressions();
            this.issueFilters.showSuppressed = false;
            this.announce('Supressões locais removidas.');
            if (this.currentReport) this.render(this.currentReport);
          },
          onQueryChange: (query) => this.updateIssueFilters({ query }),
          onToggleGroupByRule: () => {
            const nextGrouped = !this.issueFilters.groupByRule;
            this.updateIssueFilters({
              groupByRule: nextGrouped,
              viewMode: nextGrouped ? 'grouped' : 'detailed',
            });
          },
          onToggleContentEditorOnly: () => {
            this.updateIssueFilters({
              contentEditorOnly: !this.issueFilters.contentEditorOnly,
            });
          },
          onResetFilters: () => {
            this.issueFilters = createDefaultIssueFilters();
            this.announce('Filtros restaurados.');
            if (this.currentReport) this.render(this.currentReport);
          },
          onRestoreMutedRules: () => {
            this.issueFilters.mutedRuleIds.clear();
            this.announce('Regras silenciadas restauradas.');
            if (this.currentReport) this.render(this.currentReport);
          },
          onCopyIgnoreRulesFlag: () =>
            this.announce('Flag --ignore-rules copiada para a área de transferência.'),
          onAnnounce: (msg) => this.announce(msg),
        },
        { sessionDiff: this.sessionDiff, localSuppressions },
      );
    } else if (this.activeTab === 'screen-reader') {
      summaryText =
        this.linearFlowFilter === 'components'
          ? 'Componentes'
          : this.linearFlowFilter === 'linear-all'
            ? 'Fluxo Linear'
            : 'Só aria-hidden';
      filterBarEl = buildLinearFilterBar(this.doc, report, this.linearFlowFilter, (next) => {
        this.linearFlowFilter = next;
        if (this.currentReport) this.render(this.currentReport);
      });
    } else if (this.activeTab === 'structure') {
      const structSummary = buildPageStructureSummary(report);
      summaryText = `${structSummary.landmarks.length} landmark(s) · ${structSummary.headings.length} título(s)`;
      filterBarEl = buildStructureFilterBar(
        this.doc,
        structSummary,
        this.structureFilter,
        (next) => {
          this.structureFilter = next;
          if (this.currentReport) this.render(this.currentReport);
        },
      );
    } else if (this.activeTab === 'language') {
      const findings = report.plainLanguageFindings || [];
      summaryText = `${findings.length} item(ns)`;
      filterBarEl = buildPlainLanguageFilterBar(
        this.doc,
        findings,
        this.plainLanguageFilter,
        (next) => {
          this.plainLanguageFilter = next;
          if (this.currentReport) this.render(this.currentReport);
        },
      );
    }

    if (!filterBarEl) return;

    filterBarEl.id = 'wcag-filter-region';
    filterBarEl.hidden = this.isFilterBarCollapsed;

    this.bodyEl.appendChild(
      buildSectionToggleBar(this.doc, {
        expanded: !this.isFilterBarCollapsed,
        controlsId: 'wcag-filter-region',
        focusKey: 'toggle-filter-section',
        expandedLabel: 'Ocultar filtros',
        collapsedLabel: 'Mostrar filtros',
        hintKey: 'toggle-filter-section',
        summaryText,
        onToggle: () => this.setFilterBarCollapsed(!this.isFilterBarCollapsed),
      }),
    );
    this.bodyEl.appendChild(filterBarEl);
  }

  private updateIssueFilters(partial: Partial<IssueFilterState>): void {
    this.issueFilters = { ...this.issueFilters, ...partial };
    if (this.currentReport) this.render(this.currentReport);
  }

  private async handleCompareFileSelected(file: File, report: AuditReport): Promise<void> {
    try {
      const baseline = parseAuditReportJson(await file.text());
      this.baselineReport = baseline;
      this.comparisonError = null;
      this.comparisonResult = compareAuditReports(baseline, report);
      this.announce('Comparação JSON carregada com sucesso.');
    } catch (err) {
      this.baselineReport = null;
      this.comparisonResult = null;
      this.comparisonError = err instanceof Error ? err.message : String(err);
      this.announce('Erro ao carregar arquivo JSON para comparação.');
    }
    this.render(report);
  }

  private buildTabs(report: AuditReport): HTMLElement {
    const manualSummary = summarizeManualChecklist(this.sessionStore.getManualChecklist());
    const coverageCount = report.coverageMatrix?.summary.totalCriteria ?? 0;
    const definitions: Array<PanelTabDefinition<PanelTab> & { hintKey: PanelHintKey }> = [
      { id: 'issues', label: `Problemas (${report.summary.totalIssues})`, hintKey: 'tab-issues' },
      {
        id: 'keyboard',
        label: `Teclado (${report.summary.totalFocusableElements})`,
        hintKey: 'tab-keyboard',
      },
      {
        id: 'contrast',
        label: `Contraste (${report.summary.totalContrastChecks})`,
        hintKey: 'tab-contrast',
      },
      {
        id: 'screen-reader',
        label: `Leitor (${report.summary.totalScreenReaderItems})`,
        hintKey: 'tab-screen-reader',
      },
      {
        id: 'structure',
        label: 'Estrutura',
        hintKey: 'tab-structure',
      },
      {
        id: 'language',
        label: `Linguagem (${report.plainLanguageFindings?.length || 0})`,
        hintKey: 'tab-language',
      },
      {
        id: 'coverage',
        label: coverageCount > 0 ? `Cobertura (${coverageCount})` : 'Cobertura',
        hintKey: 'tab-coverage',
      },
      {
        id: 'manual',
        label: `Manual (${manualSummary.passed}/${manualSummary.total})`,
        hintKey: 'tab-manual',
      },
    ];
    return buildPanelTablist(this.doc, definitions, this.activeTab, (nextTab, moveFocus) => {
      this.activeTab = nextTab;
      if (moveFocus) this.pendingFocusKey = `tab-${nextTab}`;
      if (this.currentReport) this.render(this.currentReport);
    });
  }

  private handlePanelKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      if (event.shiftKey) {
        this.callbacks.onClose();
        return;
      }
      if (this.toolbarState.pickerActive) {
        this.callbacks.onTogglePicker?.();
        return;
      }
      if (this.hintController.dismiss()) return;
      this.setMinimized(!this.isMinimized);
      this.hintController.runWithFocusSuppressed(() =>
        restoreFocusSnapshot(this.shadowRoot, {
          key: 'panel-minimize',
          selectionStart: null,
          selectionEnd: null,
        }),
      );
      return;
    }

    if (!event.altKey) return;
    const outcome = applyOverlayShortcutKey(event.key, this.toolbarState.visibilityState);
    if (!outcome) return;
    event.preventDefault();
    this.toolbarState.visibilityState = outcome.nextState;
    this.callbacks.onVisibilityChange(outcome.nextState);
    if (this.currentReport) this.render(this.currentReport);
    this.announce(outcome.announcement);
  }

  private applyAllAutoFixes(issues: AuditIssue[]): void {
    if (!this.callbacks.onApplyHtmlEdit) {
      return;
    }
    // Compõe múltiplas correções HTML no mesmo elemento em vez de sobrescrevê-las.
    const liveElByOriginal = new Map<Element, Element>();
    let applied = 0;
    for (const issue of issues) {
      if (!issue.elementRef) {
        continue;
      }
      const sourceEl = liveElByOriginal.get(issue.elementRef) ?? issue.elementRef;
      const draft = buildSuggestedLiveDraft(sourceEl, issue);
      this.htmlDraftByIssueId.set(issue.id, draft.draft);
      const res = this.callbacks.onApplyHtmlEdit(issue.id, issue.elementRef, draft.draft, {
        silent: true,
      });
      this.htmlStatusByIssueId.set(issue.id, {
        ok: res.ok,
        message: res.ok
          ? res.mode === 'css'
            ? 'CSS aplicado na página (pode afetar outros elementos correspondentes).'
            : 'Alteração aplicada na página.'
          : `Erro: ${res.error}`,
      });
      if (res.ok) {
        applied += 1;
        if (res.mode === 'html' && res.primaryElement) {
          liveElByOriginal.set(issue.elementRef, res.primaryElement);
        }
      }
    }
    if (this.currentReport) {
      this.render(this.currentReport);
    }
    this.announce(`${applied} correção(ões) automática(s) aplicada(s) na página.`);
  }

  public setKeyboardRecorderState(recording: boolean, stepCount: number): void {
    this.toolbarState.keyboardRecorderEnabled = recording;
    this.recordedKeyboardStepCount = stepCount;
    if (this.currentReport) {
      this.render(this.currentReport);
    }
  }

  public setAttachmentsAuditSummary(summary: PageAttachmentsAuditSummary | null): void {
    this.attachmentsAuditSummary = summary;
    if (this.currentReport) {
      this.render(this.currentReport);
    }
  }

  private buildActiveLiveFixEntries(): LiveFixExportEntry[] {
    const records = this.callbacks.getActiveHtmlEdits?.() ?? [];
    return records.map((rec) => {
      const meta = this.liveFixIssueMetaById.get(rec.issueId) ?? {
        ruleId: rec.issueId,
        title: rec.issueId,
        selector: '',
      };
      return {
        ruleId: meta.ruleId,
        title: meta.title,
        selector: meta.selector,
        kind: rec.kind,
        beforeHtml: rec.originalHtml,
        appliedCode: rec.kind === 'style' ? (rec.appliedCss ?? rec.appliedHtml) : rec.appliedHtml,
      };
    });
  }

  private buildActiveLiveFixesMarkdown(): string {
    return formatLiveFixesAsMarkdown(this.buildActiveLiveFixEntries());
  }

  private updateManualItem(
    itemId: string,
    nextStatus: ManualCheckStatus,
    nextNotes: string,
    shouldRerender: boolean,
  ): void {
    this.sessionStore.updateManualItem(itemId, nextStatus, nextNotes);
    if (shouldRerender && this.currentReport) {
      this.render(this.currentReport);
    }
  }
}
