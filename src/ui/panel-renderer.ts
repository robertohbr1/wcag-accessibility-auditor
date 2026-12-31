import { buildActionPlan } from '../analyzers/action-plan-builder';
import { computeResilientIssueFingerprint } from '../analyzers/issue-fingerprint';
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
import {
  formatLiveFixesAsMarkdown,
  formatLiveFixesAsPrSummary,
  type LiveFixExportEntry,
} from './live-fix-export';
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
import { detectVisualVsDomOrderMismatches } from './structure-visual-order';
import {
  applyOverlayShortcutKey,
  buildPanelToolbar,
  DEFAULT_OVERLAY_VISIBILITY,
  ToolbarCallbacks,
  ToolbarState,
} from './panel-toolbar-builder';
import {
  attachPanelResizeHandle,
  clampPanelWidth,
  DEFAULT_PANEL_WIDTH_PX,
  loadPanelLayoutPreferences,
  type PanelPersonaId,
  type PanelThemeMode,
  type PanelUiMode,
  type SavedFilterPreset,
  savePanelLayoutPreferences,
  type ValidationPresetId,
  WIDE_PANEL_WIDTH_PX,
} from './panel-layout-preferences';
import type { FormValidationTestReport } from '../analyzers/form-validation-tester';
import type { PrintMediaAuditReport } from '../analyzers/print-media-auditor';
import {
  verifySkipLinksLive,
  type SkipLinkVerificationReport,
} from '../analyzers/skip-link-verifier';
import { buildPagePaletteMatrix } from '../analyzers/page-palette-matrix';
import {
  formatIssueAsAiFixPrompt,
  formatShortShareSummary,
} from '../exporters/quick-share-exporter';
import { buildMinimizedPillBar } from './panel-chrome';
import { buildMediaGalleryModal, collectPageMediaItems } from './panel-media-gallery';
import { buildPaletteMatrixModal } from './panel-palette-matrix';
import {
  auditActiveModalOrMenu,
  type ActiveModalAuditReport,
} from '../analyzers/active-modal-auditor';
import {
  scanFocusAndStateContrast,
  type FocusStateContrastScanReport,
} from '../analyzers/focus-state-contrast-scanner';
import {
  auditReturnFocusOnClose,
  type ReturnFocusAuditReport,
} from '../analyzers/return-focus-auditor';
import {
  testHoverDismissibleContent,
  type HoverContentTestReport,
} from '../analyzers/hover-content-tester';
import { analyzeThirdPartyPrivacy } from '../analyzers/third-party-privacy-analyzer';
import type { ReducedMotionAuditReport } from './reduced-motion-verifier';
import { runExecutiveCheckup, type ExecutiveCheckupReport } from './executive-checkup-runner';
import { buildFormGalleryModal } from './panel-form-gallery';
import { buildTableXrayModal } from './panel-table-xray';
import { buildThirdPartyPrivacyModal } from './panel-privacy-modal';
import { buildSecurityHeadersRecipeModal } from './panel-headers-recipe-modal';
import { buildManualGuideModal } from './panel-manual-guide-modal';
import { buildSecurityXrayModal, buildSecurityXraySummary } from './panel-security-xray-modal';
import { parseTeamConfigPreset, serializeTeamConfigPreset } from './team-config-preset';
import { analyzeSuppressionCalibration } from '../analyzers/suppression-calibrator';
import {
  runTolerantFormatTest,
  type TolerantFormatTestReport,
} from '../analyzers/tolerant-format-tester';
import { exportAnnotatedPageScreenshot } from './annotated-page-screenshot';
import {
  detectDominantPageType,
  findPageTypePreset,
  type PageTypePresetId,
} from './page-type-presets';
import {
  buildOnboardingTourBanner,
  markOnboardingCompleted,
  ONBOARDING_TOUR_STEPS,
} from './panel-onboarding-tour';
import { buildSuppressionCalibratorModal } from './panel-suppression-calibrator';
import type { SessionTimerDetectorSnapshot } from './session-timer-detector';
import { buildGuidedWorkflowBanner } from './panel-guided-workflow';
import type { QuickMatrixReport } from './quick-matrix-runner';
import { buildBeforeAfterSessionReportHtml } from './panel-live-projection';
import { applyPersonaPreset } from './panel-persona';
import { discoverAuditableRegions } from './panel-region-scope';
import type { SimulatorDiffResult } from './panel-simulator-diff';
import type { RuntimeHealthSnapshot } from './runtime-health-monitor';
import type { JourneySummary } from './session-journey-accumulator';
import {
  buildCommandPaletteModal,
  buildShortcutsHelpModal,
  type CommandPaletteItem,
} from './panel-command-palette';
import { buildActiveSimulatorsBar, buildQuickActionBar } from './panel-quick-bar';
import { syncHudStackDockPosition } from './hud-stack';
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
  onRunFormValidationTest?: () => void;
  onRunPrintAudit?: () => void;
  onRunQuickMatrix?: () => void;
  onToggleNoCss?: () => void;
  onRunSkipLinkCheck?: () => void;
  onRunTolerantFormatTest?: () => void;
  onClearSessionTimers?: () => void;
  onCycleTextExpansionRtl?: () => void;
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
  onUndoHtmlEdit?: () => boolean;
  onRedoHtmlEdit?: () => boolean;
  canUndoHtmlEdit?: () => boolean;
  canRedoHtmlEdit?: () => boolean;
  onHoldCompareOriginal?: (holding: boolean) => void;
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
  onResetAllSimulators?: () => void;
  onApplyValidationPreset?: (presetId: ValidationPresetId) => void;
  onToggleKeyboardSmoke?: () => void;
  onToggleJourneyAccumulator?: () => void;
  onRunSimulatorDiff?: () => void;
  onClearSimulatorDiff?: () => void;
  onExportJourneyHtml?: () => void;
  onExportJourneyJson?: () => void;
  onClearJourney?: () => void;
  onClearRuntimeHealth?: () => void;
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
    onlyInViewport: false,
    showSuppressed: false,
    hidePassedFixes: false,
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
  private uiModeBtn!: HTMLButtonElement;
  private themeBtn?: HTMLButtonElement;
  private widthBtn!: HTMLButtonElement;
  private personaSelect?: HTMLSelectElement;
  private activeTab: PanelTab = 'issues';
  private linearFlowFilter: LinearFlowFilter = 'components';
  private structureFilter: StructureViewFilter = 'outline';
  private structureQuery = '';
  private structureOnlyProblems = false;
  private isHoldingAltCompare = false;
  private cleanupAltCompareListeners?: () => void;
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
  private uiMode: PanelUiMode = 'simple';
  private themeMode: PanelThemeMode = 'auto';
  private guidedWorkflowOpen = false;
  private workflowKeyboardDone = false;
  private workflowMatrixDone = false;
  private workflowFormsStatesDone = false;
  private printAuditResult: PrintMediaAuditReport | null = null;
  private quickMatrixResult: QuickMatrixReport | null = null;
  private skipLinkResult: SkipLinkVerificationReport | null = null;
  private tolerantFormatResult: TolerantFormatTestReport | null = null;
  private sessionTimersSnapshot: SessionTimerDetectorSnapshot | null = null;
  private activeModalResult: ActiveModalAuditReport | null = null;
  private focusContrastResult: FocusStateContrastScanReport | null = null;
  private reducedMotionResult: ReducedMotionAuditReport | null = null;
  private returnFocusResult: ReturnFocusAuditReport | null = null;
  private hoverContentResult: HoverContentTestReport | null = null;
  private executiveCheckupResult: ExecutiveCheckupReport | null = null;
  private expandedCardKey: string | null = null;
  private onboardingTourOpen = false;
  private onboardingStepIndex = 0;
  private minimizedPillEl: HTMLElement | null = null;
  private persona: PanelPersonaId = 'default';
  private savedFilterPresets: SavedFilterPreset[] = [];
  private panelWidthPx = DEFAULT_PANEL_WIDTH_PX;
  private activeIssueStepIndex = 0;
  private focusModeActive = false;
  private tabsExpandedInSimpleMode = false;
  private formValidationResult: FormValidationTestReport | null = null;
  private activeIssueId: string | null = null;
  private readonly unmarkedIssueIds = new Set<string>();
  private cleanPageViewActive = false;
  private commandPaletteOpen = false;
  private shortcutsHelpOpen = false;
  private activeModalEl: HTMLElement | null = null;
  private lastFocusedBeforeModal: HTMLElement | null = null;
  private followFocusEnabled = false;
  private simulatorDiffResult: SimulatorDiffResult | null = null;
  private simulatorDiffFilterActive = false;
  private journeySummary: JourneySummary | null = null;
  private runtimeHealthSnapshot: RuntimeHealthSnapshot | null = null;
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

    const resolvedStorage = this.resolveStorage();
    const initialHintMode = loadPersistedHintMode(resolvedStorage);
    const savedLayout = loadPanelLayoutPreferences(resolvedStorage);
    if (savedLayout.dockPosition) this.dockPosition = savedLayout.dockPosition;
    if (savedLayout.uiMode) this.uiMode = savedLayout.uiMode;
    if (savedLayout.themeMode) this.themeMode = savedLayout.themeMode;
    if (savedLayout.persona) this.persona = savedLayout.persona;
    if (savedLayout.savedFilterPresets) {
      this.savedFilterPresets = savedLayout.savedFilterPresets;
    }
    if (savedLayout.isToolbarCollapsed !== undefined) {
      this.isToolbarCollapsed = savedLayout.isToolbarCollapsed;
    }
    if (savedLayout.isFilterBarCollapsed !== undefined) {
      this.isFilterBarCollapsed = savedLayout.isFilterBarCollapsed;
    }
    if (savedLayout.isTriageCollapsed !== undefined) {
      this.isTriageCollapsed = savedLayout.isTriageCollapsed;
    }
    if (savedLayout.hidePassedFixes !== undefined) {
      this.issueFilters.hidePassedFixes = savedLayout.hidePassedFixes;
    }
    if (savedLayout.widthPx !== undefined) {
      this.panelWidthPx = clampPanelWidth(savedLayout.widthPx, doc.defaultView?.innerWidth ?? 1280);
    }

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
      {
        uiMode: this.uiMode,
        themeMode: this.themeMode,
        isWide: this.panelWidthPx >= WIDE_PANEL_WIDTH_PX - 20,
        persona: this.persona,
        onPersonaChange: (nextPersona) => this.setPersona(nextPersona),
        onToggleUiMode: () => this.setUiMode(this.uiMode === 'simple' ? 'advanced' : 'simple'),
        onCycleThemeMode: () => this.cycleThemeMode(),
        onToggleWidth: () =>
          this.setPanelWidth(
            this.panelWidthPx >= WIDE_PANEL_WIDTH_PX - 20
              ? DEFAULT_PANEL_WIDTH_PX
              : WIDE_PANEL_WIDTH_PX,
          ),
        onToggleManualGuide: () => this.openManualGuideModal(),
        onToggleShortcuts: () => this.toggleShortcutsHelp(),
      },
    );
    this.dockBtn = header.dockBtn;
    this.minimizeBtn = header.minimizeBtn;
    this.uiModeBtn = header.uiModeBtn;
    this.themeBtn = header.themeBtn;
    this.widthBtn = header.widthBtn;
    this.personaSelect = header.personaSelect;
    this.applyThemeModeClass();
    this.updateDockButtonLabel();
    this.panelEl.classList.toggle('dock-left', this.dockPosition === 'left');
    this.panelEl.classList.toggle('dock-bottom', this.dockPosition === 'bottom');
    if (this.dockPosition !== 'bottom' && this.panelWidthPx !== DEFAULT_PANEL_WIDTH_PX) {
      this.panelEl.style.width = `${this.panelWidthPx}px`;
    }

    this.bodyEl = createUiElement(doc, 'div', 'panel-body');
    this.panelEl.append(header.headerEl, this.bodyEl, this.liveRegionEl);
    attachPanelResizeHandle(
      doc,
      this.panelEl,
      () => this.dockPosition,
      (widthPx) => this.setPanelWidth(widthPx),
    );
    this.hintController = new PanelHintTooltipController(doc, this.panelEl, initialHintMode);
    this.panelEl.addEventListener('keydown', (e) => this.handlePanelKeyDown(e));
    this.panelEl.addEventListener('pointerdown', (event) => {
      const target = event.target as Node | null;
      const openMenus = Array.from(this.panelEl.querySelectorAll('.quick-dropdown[open]'));
      for (const menu of openMenus) {
        if (!target || !menu.contains(target)) {
          (menu as HTMLDetailsElement).open = false;
        }
      }
    });
    shadowRoot.appendChild(this.panelEl);
    syncHudStackDockPosition(this.shadowRoot, this.dockPosition);

    const win = doc.defaultView;
    if (win) {
      const onWinKeyDown = (event: KeyboardEvent): void => {
        if (
          event.key === 'Alt' &&
          !event.ctrlKey &&
          !event.metaKey &&
          !event.shiftKey &&
          !event.repeat &&
          !this.isHoldingAltCompare &&
          (this.callbacks.getActiveHtmlEditsCount?.() ?? 0) > 0 &&
          !this.isEditableTarget(event.target)
        ) {
          this.isHoldingAltCompare = true;
          this.callbacks.onHoldCompareOriginal?.(true);
        }
      };
      const onWinKeyUp = (event: KeyboardEvent): void => {
        if (event.key === 'Alt' && this.isHoldingAltCompare) {
          this.isHoldingAltCompare = false;
          this.callbacks.onHoldCompareOriginal?.(false);
        }
      };
      const onWinBlur = (): void => {
        if (this.isHoldingAltCompare) {
          this.isHoldingAltCompare = false;
          this.callbacks.onHoldCompareOriginal?.(false);
        }
      };
      win.addEventListener('keydown', onWinKeyDown);
      win.addEventListener('keyup', onWinKeyUp);
      win.addEventListener('blur', onWinBlur);
      this.cleanupAltCompareListeners = () => {
        win.removeEventListener('keydown', onWinKeyDown);
        win.removeEventListener('keyup', onWinKeyUp);
        win.removeEventListener('blur', onWinBlur);
      };
    }
  }

  private isEditableTarget(target: EventTarget | null): boolean {
    if (!target || typeof (target as Element).tagName !== 'string') {
      return false;
    }
    const tag = (target as Element).tagName.toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select';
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

  private persistLayoutPrefs(): void {
    savePanelLayoutPreferences(
      {
        dockPosition: this.dockPosition,
        widthPx: this.panelWidthPx,
        uiMode: this.uiMode,
        themeMode: this.themeMode,
        persona: this.persona,
        savedFilterPresets: this.savedFilterPresets,
        isToolbarCollapsed: this.isToolbarCollapsed,
        isFilterBarCollapsed: this.isFilterBarCollapsed,
        isTriageCollapsed: this.isTriageCollapsed,
        hidePassedFixes: Boolean(this.issueFilters.hidePassedFixes),
      },
      this.resolveStorage(),
    );
  }

  public setPersona(personaId: PanelPersonaId): void {
    const config = applyPersonaPreset(personaId);
    this.persona = config.id;
    this.uiMode = config.uiMode;
    this.activeTab = config.suggestedTab;
    this.issueFilters = {
      ...this.issueFilters,
      ...config.filters,
      scopedElementSelector: undefined,
    };
    if (this.personaSelect) {
      this.personaSelect.value = config.id;
    }
    this.syncHeaderModeButtons();
    this.persistLayoutPrefs();
    this.announce(`Perfil de uso alterado para ${config.label}.`);
    if (this.currentReport) this.render(this.currentReport);
  }

  public setSimulatorDiffResult(diff: SimulatorDiffResult | null): void {
    this.simulatorDiffResult = diff;
    if (!diff) {
      this.simulatorDiffFilterActive = false;
    }
    if (this.currentReport) this.render(this.currentReport);
  }

  public setJourneySummary(summary: JourneySummary | null): void {
    this.journeySummary = summary;
    if (this.currentReport) this.render(this.currentReport);
  }

  public setRuntimeHealthSnapshot(snapshot: RuntimeHealthSnapshot | null): void {
    this.runtimeHealthSnapshot = snapshot;
    if (this.currentReport) this.render(this.currentReport);
  }

  private handleSaveFilterPreset(): void {
    const labelParts: string[] = [];
    if (this.issueFilters.query.trim()) {
      labelParts.push(this.issueFilters.query.trim().slice(0, 18));
    } else if (this.issueFilters.category !== 'all') {
      labelParts.push(this.issueFilters.category);
    } else if (this.issueFilters.severity !== 'all') {
      labelParts.push(this.issueFilters.severity);
    } else if (this.issueFilters.priorityFocus && this.issueFilters.priorityFocus !== 'all') {
      labelParts.push(this.issueFilters.priorityFocus);
    } else {
      labelParts.push(`Filtro ${this.savedFilterPresets.length + 1}`);
    }
    const preset: SavedFilterPreset = {
      id: `sf-${Date.now()}`,
      label: labelParts.join(' · ').slice(0, 32),
      query: this.issueFilters.query,
      category: this.issueFilters.category,
      severity: this.issueFilters.severity,
      wcagLevel: this.issueFilters.wcagLevel,
      confidence: this.issueFilters.confidence,
      contentEditorOnly: Boolean(this.issueFilters.contentEditorOnly),
      priorityFocus: this.issueFilters.priorityFocus,
    };
    this.savedFilterPresets = [...this.savedFilterPresets.slice(-7), preset];
    this.persistLayoutPrefs();
    this.announce(`Filtro salvo: ${preset.label}.`);
    if (this.currentReport) this.render(this.currentReport);
  }

  private syncHeaderModeButtons(): void {
    const isAdvanced = this.uiMode === 'advanced';
    this.uiModeBtn.textContent = isAdvanced ? 'Avançado' : 'Simples';
    this.uiModeBtn.classList.toggle('active', isAdvanced);
    this.uiModeBtn.setAttribute('aria-pressed', String(isAdvanced));
    this.uiModeBtn.setAttribute(
      'aria-label',
      `Modo da interface: ${isAdvanced ? 'Avançado' : 'Simples'}`,
    );
    const isWide = this.panelWidthPx >= WIDE_PANEL_WIDTH_PX - 20;
    this.widthBtn.setAttribute('aria-pressed', String(isWide));
    this.widthBtn.setAttribute(
      'aria-label',
      isWide ? 'Restaurar largura compacta do painel' : 'Expandir largura do painel',
    );
  }

  public setUiMode(mode: PanelUiMode): void {
    this.uiMode = mode;
    this.syncHeaderModeButtons();
    this.persistLayoutPrefs();
    this.announce(
      `Modo da interface alterado para ${mode === 'advanced' ? 'Avançado' : 'Simples'}.`,
    );
    if (this.currentReport) this.render(this.currentReport);
  }

  public setPanelWidth(widthPx: number): void {
    this.panelWidthPx = clampPanelWidth(widthPx, this.doc.defaultView?.innerWidth ?? 1280);
    if (this.dockPosition !== 'bottom') {
      this.panelEl.style.width = `${this.panelWidthPx}px`;
    }
    this.syncHeaderModeButtons();
    this.persistLayoutPrefs();
    this.announce(`Largura do painel ajustada para ${this.panelWidthPx}px.`);
  }

  public setDockPosition(position: PanelDockPosition): void {
    this.dockPosition = position;
    this.panelEl.classList.toggle('dock-left', position === 'left');
    this.panelEl.classList.toggle('dock-bottom', position === 'bottom');
    this.panelEl.style.width = position === 'bottom' ? '' : `${this.panelWidthPx}px`;
    this.updateDockButtonLabel();
    this.overlay.setDockPosition(position);
    syncHudStackDockPosition(this.shadowRoot, position);
    this.persistLayoutPrefs();
    this.announce(`Painel posicionado na ${DOCK_LABELS[position]}.`);
  }

  public setMinimized(minimized: boolean): void {
    this.isMinimized = minimized;
    this.minimizeBtn.textContent = minimized ? '+' : '–';
    this.minimizeBtn.setAttribute('aria-expanded', String(!minimized));
    this.bodyEl.style.display = minimized ? 'none' : 'flex';
    this.panelEl.classList.toggle('minimized', minimized);
    this.syncMinimizedPill();
    this.announce(minimized ? 'Painel minimizado.' : 'Painel expandido.');
  }

  private syncMinimizedPill(): void {
    this.minimizedPillEl?.remove();
    this.minimizedPillEl = null;
    if (!this.isMinimized) {
      return;
    }
    const pill = buildMinimizedPillBar(
      this.doc,
      this.currentReport,
      this.toolbarState.pickerActive,
      {
        onExpand: () => this.setMinimized(false),
        onRevalidate: () => this.callbacks.onRevalidate(),
        onTogglePicker: this.callbacks.onTogglePicker
          ? () => this.callbacks.onTogglePicker?.()
          : undefined,
      },
    );
    this.minimizedPillEl = pill;
    this.panelEl.appendChild(pill);
  }

  public setToolbarCollapsed(collapsed: boolean): void {
    this.isToolbarCollapsed = collapsed;
    this.persistLayoutPrefs();
    this.announce(
      collapsed
        ? 'Barra de ferramentas e simuladores ocultada.'
        : 'Barra de ferramentas e simuladores exibida.',
    );
    if (this.currentReport) this.render(this.currentReport);
  }

  public setFilterBarCollapsed(collapsed: boolean): void {
    this.isFilterBarCollapsed = collapsed;
    this.persistLayoutPrefs();
    this.announce(collapsed ? 'Barra de filtros ocultada.' : 'Barra de filtros exibida.');
    if (this.currentReport) this.render(this.currentReport);
  }

  public setTriageCollapsed(collapsed: boolean): void {
    this.isTriageCollapsed = collapsed;
    this.persistLayoutPrefs();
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
    this.persistLayoutPrefs();
    this.announce(
      next
        ? 'Regiões de filtros e triagem ocultadas para ampliar a lista de erros.'
        : 'Regiões de filtros e triagem restauradas.',
    );
    if (this.currentReport) this.render(this.currentReport);
  }

  public closeActiveModal(): boolean {
    if (!this.activeModalEl && !this.commandPaletteOpen && !this.shortcutsHelpOpen) {
      return false;
    }
    this.activeModalEl?.remove();
    this.activeModalEl = null;
    this.commandPaletteOpen = false;
    this.shortcutsHelpOpen = false;
    if (this.lastFocusedBeforeModal?.isConnected) {
      this.lastFocusedBeforeModal.focus();
    }
    this.lastFocusedBeforeModal = null;
    return true;
  }

  public openCommandPalette(): void {
    if (this.commandPaletteOpen) {
      this.closeActiveModal();
      return;
    }
    const previousFocus = this.shadowRoot.activeElement as HTMLElement | null;
    this.closeActiveModal();
    this.lastFocusedBeforeModal = previousFocus;
    this.commandPaletteOpen = true;
    const modal = buildCommandPaletteModal(
      this.doc,
      this.buildCommandPaletteItems(),
      () => this.closeActiveModal(),
      (msg) => this.announce(msg),
    );
    this.activeModalEl = modal;
    this.panelEl.appendChild(modal);
    const input = modal.querySelector(
      '[data-focus-key="command-palette-input"]',
    ) as HTMLElement | null;
    input?.focus();
  }

  public toggleShortcutsHelp(): void {
    if (this.shortcutsHelpOpen) {
      this.closeActiveModal();
      return;
    }
    const previousFocus = this.shadowRoot.activeElement as HTMLElement | null;
    this.closeActiveModal();
    this.lastFocusedBeforeModal = previousFocus;
    this.shortcutsHelpOpen = true;
    const modal = buildShortcutsHelpModal(this.doc, () => this.closeActiveModal());
    this.activeModalEl = modal;
    this.panelEl.appendChild(modal);
    const closeBtn = modal.querySelector(
      '[data-focus-key="shortcuts-help-close"]',
    ) as HTMLElement | null;
    closeBtn?.focus();
  }

  private getPassedLiveFixIds(): Set<string> {
    const passed = new Set<string>();
    for (const [id, result] of this.liveRuleVerificationById.entries()) {
      if (result.passed) {
        passed.add(id);
      }
    }
    return passed;
  }

  private getCurrentFilteredIssues(
    report: AuditReport,
    actionPlan?: AccessibilityActionPlan,
  ): AuditIssue[] {
    const newIssueIds = this.sessionDiff?.hasBaseline
      ? new Set(this.sessionDiff.newIssueIds)
      : undefined;
    const localSuppressions = this.sessionStore.getLocalSuppressions();
    const passedLiveFixIds = this.getPassedLiveFixIds();
    const rawFiltered = filterAuditIssues(report.issues, this.issueFilters, actionPlan, {
      localSuppressions,
      newIssueIds,
      passedLiveFixIds,
    });
    const filtered =
      this.simulatorDiffFilterActive && this.simulatorDiffResult
        ? rawFiltered.filter((issue) => this.simulatorDiffResult!.newIssueIds.has(issue.id))
        : rawFiltered;
    const sortBy = this.issueFilters.sortBy ?? 'priority';
    if (sortBy === 'dom') return filtered;
    if (sortBy === 'severity') {
      return [...filtered].sort((a, b) =>
        a.severity === b.severity ? 0 : a.severity === 'error' ? -1 : 1,
      );
    }
    if (!actionPlan) return filtered;
    return [...filtered].sort((a, b) => {
      const scoreA = actionPlan.issueMetaById[a.id]?.impactScore ?? 0;
      const scoreB = actionPlan.issueMetaById[b.id]?.impactScore ?? 0;
      if (scoreB !== scoreA) return scoreB - scoreA;
      return a.severity === b.severity ? 0 : a.severity === 'error' ? -1 : 1;
    });
  }

  private scrollIssueCardIntoView(issueId: string): void {
    const cards = Array.from(this.bodyEl.querySelectorAll('[data-issue-id]')) as HTMLElement[];
    const card = cards.find((el) => el.getAttribute('data-issue-id') === issueId);
    if (card && typeof card.scrollIntoView === 'function') {
      card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  /**
   * Aplica ou desfaz a correção sugerida de um problema (usado também pelo popover na página),
   * mantendo verificação instantânea, progresso ao vivo e pausa do monitor SPA.
   */
  public quickFixIssue(issue: AuditIssue): void {
    this.handleQuickFixIssue(issue);
  }

  /**
   * Sincroniza o painel com o elemento atualmente focado na página quando "Seguir foco" está ativo.
   */
  public syncWithFocusedElement(element: Element | null): void {
    if (!this.followFocusEnabled || !element || !this.currentReport) {
      return;
    }
    const matched = this.currentReport.issues.find((issue) => {
      if (!issue.elementRef) return false;
      return (
        issue.elementRef === element ||
        element.contains(issue.elementRef) ||
        issue.elementRef.contains(element)
      );
    });
    if (!matched) {
      this.announce('✓ Sem erros detectados no elemento focado.');
      return;
    }
    this.focusIssueInPanel(matched.id);
  }

  public focusIssueInPanel(issueId: string): void {
    if (!this.currentReport) return;
    this.expandedCardKey = issueId;
    if (this.isMinimized) {
      this.setMinimized(false);
    }
    this.activeTab = 'issues';
    this.issueFilters.groupByRule = false;
    this.issueFilters.viewMode = 'detailed';
    let filtered = this.getCurrentFilteredIssues(
      this.currentReport,
      buildActionPlan(this.currentReport),
    );
    let idx = filtered.findIndex((i) => i.id === issueId);
    if (idx === -1) {
      this.issueFilters = createDefaultIssueFilters();
      filtered = this.getCurrentFilteredIssues(
        this.currentReport,
        buildActionPlan(this.currentReport),
      );
      idx = filtered.findIndex((i) => i.id === issueId);
    }
    if (idx !== -1) {
      this.activeIssueStepIndex = idx;
      this.activeIssueId = issueId;
    }
    this.render(this.currentReport);
    this.scrollIssueCardIntoView(issueId);
    if (idx !== -1) {
      this.announce(`Erro ${idx + 1} de ${filtered.length}: ${filtered[idx].title}.`);
    }
  }

  public stepIssue(delta: number): void {
    if (!this.currentReport || this.activeTab !== 'issues') return;
    const filtered = this.getCurrentFilteredIssues(
      this.currentReport,
      buildActionPlan(this.currentReport),
    );
    if (filtered.length === 0) return;
    const nextIdx = Math.min(Math.max(0, this.activeIssueStepIndex + delta), filtered.length - 1);
    const target = filtered[nextIdx];
    this.activeIssueStepIndex = nextIdx;
    this.activeIssueId = target.id;
    this.overlay.focusElement(target.elementRef, target.box);
    this.render(this.currentReport);
    this.scrollIssueCardIntoView(target.id);
    this.announce(`Erro ${nextIdx + 1} de ${filtered.length}: ${target.title}.`);
  }

  private handleApplyPreset(presetId: ValidationPresetId): void {
    if (this.callbacks.onApplyValidationPreset) {
      this.callbacks.onApplyValidationPreset(presetId);
    }
    if (presetId === 'content') {
      this.activeTab = 'issues';
      this.issueFilters.contentEditorOnly = true;
      if (this.currentReport) this.render(this.currentReport);
      this.announce('Filtro de Revisão de Conteúdo aplicado.');
      return;
    }
    this.issueFilters.contentEditorOnly = false;
    if (!this.callbacks.onApplyValidationPreset) {
      const nextVis = { ...DEFAULT_OVERLAY_VISIBILITY };
      this.toolbarState.focusTrackerEnabled = false;
      this.toolbarState.keyboardOnlyEnabled = false;
      this.toolbarState.textSpacingEnabled = false;
      this.toolbarState.textZoomEnabled = false;
      this.toolbarState.viewportMode = 'none';
      this.toolbarState.liveRegionInspectorEnabled = false;
      this.toolbarState.narratorEnabled = false;
      if (presetId === 'keyboard') {
        nextVis.showKeyboardOrder = true;
        nextVis.showTargetAreas = true;
        this.toolbarState.focusTrackerEnabled = true;
        this.toolbarState.keyboardOnlyEnabled = true;
      } else if (presetId === 'low-vision') {
        this.toolbarState.textSpacingEnabled = true;
        this.toolbarState.textZoomEnabled = true;
        this.toolbarState.viewportMode = 'mobile-320';
      } else if (presetId === 'screen-reader') {
        nextVis.showLandmarksAndHeadings = true;
        this.toolbarState.liveRegionInspectorEnabled = true;
        this.toolbarState.narratorEnabled = true;
      }
      this.toolbarState.visibilityState = nextVis;
      this.callbacks.onVisibilityChange(nextVis);
      if (this.currentReport) this.render(this.currentReport);
    }
  }

  private handleResetAllSimulators(): void {
    this.issueFilters.contentEditorOnly = false;
    this.followFocusEnabled = false;
    if (this.callbacks.onResetAllSimulators) {
      this.callbacks.onResetAllSimulators();
      if (this.currentReport) this.render(this.currentReport);
      return;
    }
    this.toolbarState = {
      ...this.toolbarState,
      visibilityState: { ...DEFAULT_OVERLAY_VISIBILITY },
      visionMode: 'none',
      viewportMode: 'none',
      keyboardOnlyEnabled: false,
      reducedMotionEnabled: false,
      focusTrackerEnabled: false,
      textSpacingEnabled: false,
      clippedCount: 0,
      textZoomEnabled: false,
      textZoomClippedCount: 0,
      forcedColorsEnabled: false,
      spaWatchEnabled: false,
      magnifierEnabled: false,
      voiceControlEnabled: false,
      screenCurtainEnabled: false,
      motorTremorEnabled: false,
      liveRegionInspectorEnabled: false,
      narratorEnabled: false,
      keyboardRecorderEnabled: false,
    };
    this.callbacks.onVisibilityChange({ ...DEFAULT_OVERLAY_VISIBILITY });
    this.callbacks.onVisionModeChange('none');
    this.announce('Todos os simuladores e camadas visuais foram desativados.');
    if (this.currentReport) this.render(this.currentReport);
  }

  private handleQuickFixIssue(issue: AuditIssue): void {
    if (!this.callbacks.onApplyHtmlEdit || !this.callbacks.onRestoreHtmlEdit) return;
    if (this.callbacks.isHtmlEditActive?.(issue.id)) {
      this.htmlStatusByIssueId.delete(issue.id);
      this.liveRuleVerificationById.delete(issue.id);
      this.callbacks.onRestoreHtmlEdit(issue.id);
      if (this.currentReport) this.render(this.currentReport);
      return;
    }
    if (!issue.elementRef) return;
    const code =
      this.htmlDraftByIssueId.get(issue.id) ??
      buildSuggestedLiveDraft(issue.elementRef, issue).draft;
    const res = this.callbacks.onApplyHtmlEdit(issue.id, issue.elementRef, code);
    if (res.ok) {
      const verifyTarget = res.primaryElement ?? issue.elementRef;
      const verification = this.callbacks.onVerifyRuleOnElement
        ? this.callbacks.onVerifyRuleOnElement(issue.ruleId, verifyTarget)
        : verifySingleRuleOnElement(
            this.doc,
            this.doc.defaultView ?? window,
            issue.ruleId,
            verifyTarget,
            { profile: this.toolbarState.complianceProfile },
          );
      this.liveRuleVerificationById.set(issue.id, verification);
    }
    if (this.currentReport) this.render(this.currentReport);
  }

  private buildCommandPaletteItems(): CommandPaletteItem[] {
    const report = this.currentReport;
    const items: CommandPaletteItem[] = [
      {
        id: 'act-revalidate',
        label: 'Revalidar página',
        group: 'Auditoria',
        keywords: 'revalidar atualizar rodar auditoria',
        run: () => this.callbacks.onRevalidate(),
      },
      {
        id: 'act-picker',
        label: this.toolbarState.pickerActive ? 'Cancelar inspetor' : 'Inspecionar elemento',
        group: 'Auditoria',
        keywords: 'picker conta gotas inspecionar elemento',
        isActive: this.toolbarState.pickerActive,
        run: () => this.callbacks.onTogglePicker?.(),
      },
      {
        id: 'act-ui-mode',
        label: `Mudar para modo ${this.uiMode === 'simple' ? 'Avançado' : 'Simples'}`,
        group: 'Interface',
        keywords: 'simples avancado compacto detalhes modo',
        run: () => this.setUiMode(this.uiMode === 'simple' ? 'advanced' : 'simple'),
      },
      {
        id: 'act-width',
        label: this.panelWidthPx >= WIDE_PANEL_WIDTH_PX - 20 ? 'Painel compacto' : 'Painel largo',
        group: 'Interface',
        keywords: 'largura redimensionar expandir',
        run: () =>
          this.setPanelWidth(
            this.panelWidthPx >= WIDE_PANEL_WIDTH_PX - 20
              ? DEFAULT_PANEL_WIDTH_PX
              : WIDE_PANEL_WIDTH_PX,
          ),
      },
      {
        id: 'act-shortcuts',
        label: 'Ver atalhos de teclado',
        group: 'Ajuda',
        keywords: 'atalhos teclado ajuda',
        shortcut: '?',
        run: () => this.toggleShortcutsHelp(),
      },
      {
        id: 'preset-kb',
        label: 'Pacote: Teste de Teclado',
        group: 'Pacotes',
        keywords: 'preset teclado tab foco alvos',
        run: () => this.handleApplyPreset('keyboard'),
      },
      {
        id: 'preset-lv',
        label: 'Pacote: Teste de Baixa Visão',
        group: 'Pacotes',
        keywords: 'preset baixa visao zoom 200 320px espacamento',
        run: () => this.handleApplyPreset('low-vision'),
      },
      {
        id: 'preset-sr',
        label: 'Pacote: Teste de Leitor de Tela',
        group: 'Pacotes',
        keywords: 'preset leitor tela narrador landmarks live',
        run: () => this.handleApplyPreset('screen-reader'),
      },
      {
        id: 'preset-content',
        label: 'Pacote: Revisão de Conteúdo',
        group: 'Pacotes',
        keywords: 'preset editor conteudo cms alt',
        run: () => this.handleApplyPreset('content'),
      },
      {
        id: 'preset-reset',
        label: 'Desligar todos os simuladores',
        group: 'Simuladores',
        keywords: 'reset limpar desligar tudo simuladores camadas',
        run: () => this.handleResetAllSimulators(),
      },
      {
        id: 'filter-viewport-cmd',
        label: this.issueFilters.onlyInViewport
          ? 'Desativar filtro Na tela agora'
          : 'Filtrar: Na tela agora (viewport)',
        group: 'Filtros',
        keywords: 'viewport tela visivel agora secao filtro',
        isActive: Boolean(this.issueFilters.onlyInViewport),
        run: () => {
          this.activeTab = 'issues';
          this.updateIssueFilters({ onlyInViewport: !Boolean(this.issueFilters.onlyInViewport) });
        },
      },
      {
        id: 'filter-follow-focus-cmd',
        label: this.followFocusEnabled ? 'Desativar Seguir foco' : 'Ativar Seguir foco (Tab)',
        group: 'Filtros',
        keywords: 'seguir foco tab sincronizar teclado',
        isActive: this.followFocusEnabled,
        run: () => this.toggleFollowFocus(),
      },
      {
        id: 'sim-keyboard-smoke-cmd',
        label: this.toolbarState.keyboardSmokeEnabled
          ? 'Desativar Smoke Test de Teclado (60s)'
          : 'Ativar Smoke Test de Teclado (60s)',
        group: 'Simuladores',
        keywords: 'smoke test teclado passeio guiado tab skip link armadilha',
        isActive: Boolean(this.toolbarState.keyboardSmokeEnabled),
        run: () => this.callbacks.onToggleKeyboardSmoke?.(),
      },
      {
        id: 'sim-journey-accumulator-cmd',
        label: this.toolbarState.journeyAccumulating
          ? 'Pausar Acumulador de Jornada Multi-Tela'
          : 'Ativar Acumulador de Jornada Multi-Tela',
        group: 'Auditoria',
        keywords: 'jornada multi tela acumular template global',
        isActive: Boolean(this.toolbarState.journeyAccumulating),
        run: () => this.callbacks.onToggleJourneyAccumulator?.(),
      },
      ...(this.callbacks.onRunSimulatorDiff
        ? [
            {
              id: 'sim-diff-audit-cmd',
              label: 'Auditar diferença no simulador ativo',
              group: 'Simuladores',
              keywords: 'diferenca diff simulador refluxo zoom 200',
              run: () => this.callbacks.onRunSimulatorDiff?.(),
            },
          ]
        : []),
      {
        id: 'ov-tab',
        label: 'Alternar camada Ordem Tab',
        group: 'Camadas',
        keywords: 'overlay tab ordem foco',
        shortcut: 'Alt+1',
        isActive: this.toolbarState.visibilityState.showKeyboardOrder,
        run: () => this.toggleOverlayFlag('showKeyboardOrder'),
      },
      {
        id: 'ov-issues',
        label: 'Alternar camada Destaques Erro',
        group: 'Camadas',
        keywords: 'overlay destaques erros caixas',
        shortcut: 'Alt+2',
        isActive: this.toolbarState.visibilityState.showIssueHighlights,
        run: () => this.toggleOverlayFlag('showIssueHighlights'),
      },
      {
        id: 'ov-sr',
        label: 'Alternar camada Leitor de Tela',
        group: 'Camadas',
        keywords: 'overlay leitor tela badges',
        shortcut: 'Alt+3',
        isActive: this.toolbarState.visibilityState.showScreenReaderBadges,
        run: () => this.toggleOverlayFlag('showScreenReaderBadges'),
      },
      {
        id: 'ov-landmarks',
        label: 'Alternar camada Landmarks/H1-H6',
        group: 'Camadas',
        keywords: 'overlay landmarks titulos headings',
        shortcut: 'Alt+4',
        isActive: Boolean(this.toolbarState.visibilityState.showLandmarksAndHeadings),
        run: () => this.toggleOverlayFlag('showLandmarksAndHeadings'),
      },
      {
        id: 'ov-targets',
        label: 'Alternar camada Áreas Alvo',
        group: 'Camadas',
        keywords: 'overlay alvos clique 24px',
        shortcut: 'Alt+5',
        isActive: Boolean(this.toolbarState.visibilityState.showTargetAreas),
        run: () => this.toggleOverlayFlag('showTargetAreas'),
      },
    ];

    const tabs: Array<{ id: PanelTab; label: string }> = [
      { id: 'issues', label: 'Aba: Problemas' },
      { id: 'keyboard', label: 'Aba: Teclado' },
      { id: 'contrast', label: 'Aba: Contraste' },
      { id: 'screen-reader', label: 'Aba: Leitor de Tela' },
      { id: 'structure', label: 'Aba: Estrutura' },
      { id: 'language', label: 'Aba: Linguagem' },
      { id: 'coverage', label: 'Aba: Cobertura' },
      { id: 'manual', label: 'Aba: Checklist Manual' },
    ];
    for (const tab of tabs) {
      items.push({
        id: `tab-${tab.id}`,
        label: tab.label,
        group: 'Navegação',
        keywords: `aba ir para ${tab.label}`,
        isActive: this.activeTab === tab.id,
        run: () => {
          this.activeTab = tab.id;
          if (this.currentReport) this.render(this.currentReport);
        },
      });
    }

    if (report) {
      const exportsList: Array<{ format: ReportExportFormat; label: string }> = [
        { format: 'html', label: 'Exportar HTML' },
        { format: 'evidence-zip', label: 'Exportar ZIP Evidências' },
        { format: 'csv', label: 'Exportar CSV' },
        { format: 'json', label: 'Exportar JSON' },
        { format: 'sarif', label: 'Exportar SARIF' },
        { format: 'vpat', label: 'Exportar VPAT' },
        { format: 'earl', label: 'Exportar EARL' },
        { format: 'statement', label: 'Exportar Declaração' },
        { format: 'jira-csv', label: 'Exportar Jira CSV' },
        { format: 'azure-csv', label: 'Exportar Azure CSV' },
      ];
      for (const exp of exportsList) {
        items.push({
          id: `exp-${exp.format}`,
          label: exp.label,
          group: 'Exportar',
          keywords: `exportar baixar relatorio ${exp.format} ${exp.label}`,
          run: () => this.triggerExport(report, exp.format),
        });
      }
    }
    return items;
  }

  private toggleOverlayFlag(
    key:
      | 'showKeyboardOrder'
      | 'showIssueHighlights'
      | 'showScreenReaderBadges'
      | 'showLandmarksAndHeadings'
      | 'showTargetAreas',
    forceValue?: boolean,
  ): void {
    const nextState: OverlayVisibilityState = {
      ...this.toolbarState.visibilityState,
      [key]: forceValue !== undefined ? forceValue : !this.toolbarState.visibilityState[key],
    };
    this.toolbarState.visibilityState = nextState;
    this.callbacks.onVisibilityChange(nextState);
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
    if (result) this.workflowFormsStatesDone = true;
    if (this.currentReport) this.render(this.currentReport);
    if (result) this.announce(result.summaryMessage);
  }

  public setFormValidationResult(result: FormValidationTestReport | null): void {
    this.formValidationResult = result;
    if (result) this.workflowFormsStatesDone = true;
    if (this.currentReport) this.render(this.currentReport);
    if (result) {
      this.announce(
        `Validação de formulário concluída: ${result.testedFormsCount} testado(s), ${result.failedFormsCount} com falha.`,
      );
    }
  }

  public setPrintAuditResult(result: PrintMediaAuditReport | null): void {
    this.printAuditResult = result;
    if (this.currentReport) this.render(this.currentReport);
    if (result) this.announce(result.summary);
  }

  public setQuickMatrixResult(result: QuickMatrixReport | null): void {
    this.quickMatrixResult = result;
    if (result) this.workflowMatrixDone = true;
    if (this.currentReport) this.render(this.currentReport);
    if (result) {
      this.announce(
        `Matriz rápida concluída: ${result.totalNewIssues} problema(s) exclusivo(s) nos 4 modos.`,
      );
    }
  }

  public setSkipLinkResult(result: SkipLinkVerificationReport | null): void {
    this.skipLinkResult = result;
    if (this.currentReport) this.render(this.currentReport);
    if (result) this.announce(result.summary);
  }

  public setTolerantFormatResult(result: TolerantFormatTestReport | null): void {
    this.tolerantFormatResult = result;
    if (this.currentReport) this.render(this.currentReport);
    if (result) this.announce(result.summary);
  }

  public setSessionTimersSnapshot(snapshot: SessionTimerDetectorSnapshot | null): void {
    this.sessionTimersSnapshot = snapshot;
    if (this.currentReport) this.render(this.currentReport);
  }

  public setActiveModalResult(result: ActiveModalAuditReport | null): void {
    this.activeModalResult = result;
    if (this.currentReport) this.render(this.currentReport);
  }

  public setFocusContrastResult(result: FocusStateContrastScanReport | null): void {
    this.focusContrastResult = result;
    if (this.currentReport) this.render(this.currentReport);
  }

  public setExecutiveCheckupResult(result: ExecutiveCheckupReport | null): void {
    this.executiveCheckupResult = result;
    if (this.currentReport) this.render(this.currentReport);
  }

  public runExecutiveCheckupAction(): void {
    const win = this.doc.defaultView;
    if (!win || !this.currentReport) return;
    const res = runExecutiveCheckup(this.doc, win, this.currentReport);
    this.setExecutiveCheckupResult(res);
    this.announce(
      `Checkup concluído: ${res.topBlockers.length} bloqueador(es) prioritário(s), ${res.focusContrast.failedCount} falha(s) de contraste de foco.`,
    );
  }

  public setReducedMotionResult(result: ReducedMotionAuditReport | null): void {
    this.reducedMotionResult = result;
    if (this.currentReport) this.render(this.currentReport);
  }

  public setReturnFocusResult(result: ReturnFocusAuditReport | null): void {
    this.returnFocusResult = result;
    if (this.currentReport) this.render(this.currentReport);
  }

  public setHoverContentResult(result: HoverContentTestReport | null): void {
    this.hoverContentResult = result;
    if (this.currentReport) this.render(this.currentReport);
  }

  public runHoverContentTest(): void {
    const win = this.doc.defaultView;
    if (!win) return;
    const res = testHoverDismissibleContent(this.doc, win);
    this.setHoverContentResult(res);
    this.announce(
      `Teste hover 1.4.13 concluído: ${res.passedCount}/${res.testedCount} gatilho(s) abriram e fecharam com Escape.`,
    );
  }

  public openSecurityHeadersRecipeModal(): void {
    const previousFocus = this.shadowRoot.activeElement as HTMLElement | null;
    this.closeActiveModal();
    this.lastFocusedBeforeModal = previousFocus;
    const modal = buildSecurityHeadersRecipeModal(
      this.doc,
      this.currentReport?.issues ?? [],
      () => this.closeActiveModal(),
      (msg) => this.announce(msg),
    );
    this.activeModalEl = modal;
    this.panelEl.appendChild(modal);
    (modal.querySelector('button') as HTMLButtonElement | null)?.focus();
    this.announce('Receita de cabeçalhos HTTP aberta.');
  }

  public openSecurityXrayModal(): void {
    const win = this.doc.defaultView;
    if (!win) return;
    const previousFocus = this.shadowRoot.activeElement as HTMLElement | null;
    this.closeActiveModal();
    this.lastFocusedBeforeModal = previousFocus;
    const summary = buildSecurityXraySummary(this.doc, win, this.currentReport?.issues ?? []);
    const modal = buildSecurityXrayModal(
      this.doc,
      summary,
      () => this.closeActiveModal(),
      () => this.handleFilterScoreDomain('security'),
      (msg) => this.announce(msg),
    );
    this.activeModalEl = modal;
    this.panelEl.appendChild(modal);
    (modal.querySelector('button') as HTMLButtonElement | null)?.focus();
    this.announce(
      `Raio-X de Segurança aberto: ${summary.securityErrors} erro(s), ${summary.securityWarnings} aviso(s).`,
    );
  }

  public openManualGuideModal(): void {
    const previousFocus = this.shadowRoot.activeElement as HTMLElement | null;
    this.closeActiveModal();
    this.lastFocusedBeforeModal = previousFocus;
    const modal = buildManualGuideModal(this.doc, () => this.closeActiveModal());
    this.activeModalEl = modal;
    this.panelEl.appendChild(modal);
    (modal.querySelector('input[type="search"]') as HTMLInputElement | null)?.focus();
    this.announce('Guia rápido dos botões aberto.');
  }

  public runReturnFocusTest(): void {
    const win = this.doc.defaultView;
    if (!win) return;
    const res = auditReturnFocusOnClose(this.doc, win);
    this.setReturnFocusResult(res);
    this.announce(
      `Retorno de foco testado: ${res.passedCount}/${res.testedCount} disparador(es) retornaram o foco ao pressionar Escape.`,
    );
  }

  public openThirdPartyPrivacyModal(): void {
    const win = this.doc.defaultView;
    if (!win) return;
    const previousFocus = this.shadowRoot.activeElement as HTMLElement | null;
    this.closeActiveModal();
    this.lastFocusedBeforeModal = previousFocus;
    const report = analyzeThirdPartyPrivacy(this.doc, win);
    const modal = buildThirdPartyPrivacyModal(
      this.doc,
      report,
      () => this.closeActiveModal(),
      (msg) => this.announce(msg),
    );
    this.activeModalEl = modal;
    this.panelEl.appendChild(modal);
    (modal.querySelector('button') as HTMLButtonElement | null)?.focus();
    this.announce(
      `Mapa de terceiros aberto: ${report.totalExternalDomains} domínio(s) externo(s), ${report.totalMissingSri} recurso(s) sem SRI.`,
    );
  }

  public captureSessionBaselineNow(): void {
    if (!this.currentReport) return;
    if (this.baselineReport) {
      this.baselineReport = null;
      this.comparisonResult = null;
      this.announce('Baseline da sessão removido.');
    } else {
      this.baselineReport = this.currentReport;
      this.comparisonResult = compareAuditReports(this.baselineReport, this.currentReport);
      this.announce('Estado atual marcado como baseline. Revalide após corrigir para ver o delta.');
    }
    this.render(this.currentReport);
  }

  private getActiveScoreDomain(): 'wcag' | 'usability' | 'security' | null {
    if (this.issueFilters.category === 'usability') return 'usability';
    if (this.issueFilters.category === 'security') return 'security';
    if (this.issueFilters.category === 'all' && this.issueFilters.severity === 'error') {
      return 'wcag';
    }
    return null;
  }

  private handleFilterScoreDomain(domain: 'wcag' | 'usability' | 'security'): void {
    this.activeTab = 'issues';
    if (domain === 'usability') {
      const nextCat = this.issueFilters.category === 'usability' ? 'all' : 'usability';
      this.updateIssueFilters({ category: nextCat, severity: 'all' });
      this.announce(
        nextCat === 'usability' ? 'Filtrando problemas de Usabilidade.' : 'Filtro de frente limpo.',
      );
      return;
    }
    if (domain === 'security') {
      const nextCat = this.issueFilters.category === 'security' ? 'all' : 'security';
      this.updateIssueFilters({ category: nextCat, severity: 'all' });
      this.announce(
        nextCat === 'security' ? 'Filtrando alertas de Segurança.' : 'Filtro de frente limpo.',
      );
      return;
    }
    const isAlreadyWcagErrors =
      this.issueFilters.category === 'all' && this.issueFilters.severity === 'error';
    this.updateIssueFilters({
      category: 'all',
      severity: isAlreadyWcagErrors ? 'all' : 'error',
    });
    this.announce(
      isAlreadyWcagErrors
        ? 'Exibindo todas as severidades.'
        : 'Filtrando erros prioritários de WCAG.',
    );
  }

  public startOnboardingTour(): void {
    this.onboardingTourOpen = true;
    this.onboardingStepIndex = 0;
    this.announce('Tour de primeiro uso iniciado (passo 1 de 5).');
    if (this.currentReport) this.render(this.currentReport);
  }

  public openSuppressionCalibrator(): void {
    const previousFocus = this.shadowRoot.activeElement as HTMLElement | null;
    this.closeActiveModal();
    this.lastFocusedBeforeModal = previousFocus;
    const calibration = analyzeSuppressionCalibration(this.sessionStore.getLocalSuppressions());
    const modal = buildSuppressionCalibratorModal(
      this.doc,
      calibration,
      () => this.closeActiveModal(),
      (msg) => this.announce(msg),
    );
    this.activeModalEl = modal;
    this.panelEl.appendChild(modal);
    (modal.querySelector('[data-focus-key="calibrator-close"]') as HTMLElement | null)?.focus();
  }

  public applyPageTypePreset(presetId: PageTypePresetId): void {
    const preset = findPageTypePreset(presetId);
    if (!preset) return;
    this.activeTab = 'issues';
    this.issueFilters.query = preset.filterQuery;
    this.issueFilters.category = preset.category;
    const nextVis = { ...this.toolbarState.visibilityState, ...preset.overlays };
    this.toolbarState.visibilityState = nextVis;
    this.callbacks.onVisibilityChange(nextVis);
    this.announce(`${preset.label} ativado. ${preset.suggestedAction}`);
    if (this.currentReport) this.render(this.currentReport);
  }

  public openMediaGallery(): void {
    const win = this.doc.defaultView;
    if (!win) return;
    const previousFocus = this.shadowRoot.activeElement as HTMLElement | null;
    this.closeActiveModal();
    this.lastFocusedBeforeModal = previousFocus;
    const items = collectPageMediaItems(this.doc, win);
    const modal = buildMediaGalleryModal(
      this.doc,
      items,
      {
        onApplyHtmlEdit: this.callbacks.onApplyHtmlEdit,
        onHighlightElement: (el) => {
          this.overlay.focusElement(el);
        },
        onAnnounce: (msg) => this.announce(msg),
      },
      () => this.closeActiveModal(),
    );
    this.activeModalEl = modal;
    this.panelEl.appendChild(modal);
    (modal.querySelector('[data-focus-key="media-gallery-close"]') as HTMLElement | null)?.focus();
  }

  public openPaletteMatrix(): void {
    const win = this.doc.defaultView;
    if (!win) return;
    const previousFocus = this.shadowRoot.activeElement as HTMLElement | null;
    this.closeActiveModal();
    this.lastFocusedBeforeModal = previousFocus;
    const matrix = buildPagePaletteMatrix(this.doc, win);
    const modal = buildPaletteMatrixModal(this.doc, matrix, () => this.closeActiveModal());
    this.activeModalEl = modal;
    this.panelEl.appendChild(modal);
    (modal.querySelector('[data-focus-key="palette-matrix-close"]') as HTMLElement | null)?.focus();
  }

  public openFormGallery(): void {
    const win = this.doc.defaultView;
    if (!win) return;
    const previousFocus = this.shadowRoot.activeElement as HTMLElement | null;
    this.closeActiveModal();
    this.lastFocusedBeforeModal = previousFocus;
    const modal = buildFormGalleryModal(
      this.doc,
      win,
      () => this.closeActiveModal(),
      (el) => this.overlay.focusElement(el),
      () => this.announce('Campo de formulário atualizado.'),
    );
    this.activeModalEl = modal;
    this.panelEl.appendChild(modal);
  }

  public openTableXray(): void {
    const previousFocus = this.shadowRoot.activeElement as HTMLElement | null;
    this.closeActiveModal();
    this.lastFocusedBeforeModal = previousFocus;
    const modal = buildTableXrayModal(
      this.doc,
      () => this.closeActiveModal(),
      (cellEl) => this.overlay.focusElement(cellEl),
    );
    this.activeModalEl = modal;
    this.panelEl.appendChild(modal);
  }

  public runActiveModalAudit(): void {
    const win = this.doc.defaultView;
    if (!win) return;
    const res = auditActiveModalOrMenu(this.doc, win);
    this.setActiveModalResult(res);
    this.announce(res.summary);
  }

  public runFocusContrastScan(): void {
    const win = this.doc.defaultView;
    if (!win) return;
    const res = scanFocusAndStateContrast(this.doc, win);
    this.setFocusContrastResult(res);
    this.announce(
      `Contraste de foco: ${res.checkedCount} verificado(s), ${res.failedCount} abaixo do mínimo.`,
    );
  }

  public exportTeamConfigJson(): string {
    return serializeTeamConfigPreset({
      layoutPrefs: {
        dockPosition: this.dockPosition,
        widthPx: this.panelWidthPx,
        uiMode: this.uiMode,
        themeMode: this.themeMode,
        persona: this.persona,
        savedFilterPresets: this.savedFilterPresets,
        isToolbarCollapsed: this.isToolbarCollapsed,
        isFilterBarCollapsed: this.isFilterBarCollapsed,
        isTriageCollapsed: this.isTriageCollapsed,
        hidePassedFixes: Boolean(this.issueFilters.hidePassedFixes),
      },
      complianceProfile: this.toolbarState.complianceProfile ?? 'emag-3.1',
      includeAAA: Boolean(this.toolbarState.includeAAA),
      exportLocale: this.toolbarState.exportLocale ?? 'pt-BR',
      suppressions: this.sessionStore.getLocalSuppressions(),
    });
  }

  public importTeamConfigJson(rawJson: string): { ok: boolean; message: string } {
    const parsed = parseTeamConfigPreset(rawJson);
    if (!parsed.ok) {
      this.announce(`Erro ao importar preset: ${parsed.error}`);
      return { ok: false, message: parsed.error };
    }
    const { preset } = parsed;
    if (preset.layoutPrefs.dockPosition) {
      this.dockPosition = preset.layoutPrefs.dockPosition;
    }
    if (preset.layoutPrefs.widthPx) {
      this.panelWidthPx = clampPanelWidth(
        preset.layoutPrefs.widthPx,
        this.doc.defaultView?.innerWidth ?? 1280,
      );
    }
    if (preset.layoutPrefs.uiMode) {
      this.uiMode = preset.layoutPrefs.uiMode;
    }
    if (preset.layoutPrefs.themeMode) {
      this.themeMode = preset.layoutPrefs.themeMode;
      this.applyThemeModeClass();
    }
    if (preset.layoutPrefs.persona) {
      this.persona = preset.layoutPrefs.persona;
    }
    if (preset.layoutPrefs.savedFilterPresets) {
      this.savedFilterPresets = preset.layoutPrefs.savedFilterPresets;
    }
    this.toolbarState.complianceProfile = preset.complianceProfile;
    this.toolbarState.includeAAA = preset.includeAAA;
    this.toolbarState.exportLocale = preset.exportLocale;
    this.sessionStore.mergeSuppressions(preset.suppressions);
    this.persistLayoutPrefs();
    this.syncHeaderModeButtons();
    if (this.currentReport) this.render(this.currentReport);
    const msg = `Preset importado: perfil ${preset.complianceProfile}, ${preset.suppressions.length} supressão(ões) mesclada(s).`;
    this.announce(msg);
    return { ok: true, message: msg };
  }

  private applyThemeModeClass(): void {
    const win = this.doc.defaultView;
    const prefersDark = Boolean(win?.matchMedia?.('(prefers-color-scheme: dark)')?.matches);
    const isDark = this.themeMode === 'dark' || (this.themeMode === 'auto' && prefersDark);
    this.panelEl.classList.toggle('panel-theme-dark', isDark);
    this.panelEl.classList.toggle('panel-theme-light', !isDark);
    if (this.themeBtn) {
      this.themeBtn.textContent =
        this.themeMode === 'dark' ? '🌙' : this.themeMode === 'light' ? '☀️' : '🌓';
      this.themeBtn.setAttribute('aria-label', `Tema da interface: ${this.themeMode}`);
    }
  }

  private cycleThemeMode(): void {
    const order: PanelThemeMode[] = ['auto', 'light', 'dark'];
    const nextIdx = (order.indexOf(this.themeMode) + 1) % order.length;
    this.themeMode = order[nextIdx];
    this.applyThemeModeClass();
    this.persistLayoutPrefs();
    this.announce(`Tema alterado para ${this.themeMode}.`);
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
        if (this.currentReport) this.render(this.currentReport);
      },
      onVisionModeChange: (mode) => {
        this.toolbarState.visionMode = mode;
        if (mode !== 'forced-colors') {
          this.toolbarState.forcedColorsEnabled = false;
        }
        this.callbacks.onVisionModeChange(mode);
        this.announce(`Simulador de visão alterado para ${mode}.`);
        if (this.currentReport) this.render(this.currentReport);
      },
      onViewportModeChange: (mode) => {
        this.toolbarState.viewportMode = mode;
        this.callbacks.onViewportModeChange?.(mode);
        if (this.currentReport) this.render(this.currentReport);
      },
      onToggleKeyboardOnly: () => this.callbacks.onToggleKeyboardOnly?.(),
      ...(this.callbacks.onToggleKeyboardRecorder
        ? { onToggleKeyboardRecorder: () => this.callbacks.onToggleKeyboardRecorder?.() }
        : {}),
      ...(this.callbacks.onToggleKeyboardSmoke
        ? { onToggleKeyboardSmoke: () => this.callbacks.onToggleKeyboardSmoke?.() }
        : {}),
      ...(this.callbacks.onToggleJourneyAccumulator
        ? { onToggleJourneyAccumulator: () => this.callbacks.onToggleJourneyAccumulator?.() }
        : {}),
      ...(this.callbacks.onAuditAttachments
        ? { onAuditAttachments: () => this.callbacks.onAuditAttachments?.() }
        : {}),
      onRunDynamicFocusTest: () => this.callbacks.onRunDynamicFocusTest?.(),
      ...(this.callbacks.onRunDynamicStateAudit
        ? { onRunDynamicStateAudit: () => this.callbacks.onRunDynamicStateAudit?.() }
        : {}),
      ...(this.callbacks.onRunFormValidationTest
        ? { onRunFormValidationTest: () => this.callbacks.onRunFormValidationTest?.() }
        : {}),
      ...(this.callbacks.onRunQuickMatrix
        ? { onRunQuickMatrix: () => this.callbacks.onRunQuickMatrix?.() }
        : {}),
      ...(this.callbacks.onRunPrintAudit
        ? { onRunPrintAudit: () => this.callbacks.onRunPrintAudit?.() }
        : {}),
      ...(this.callbacks.onToggleNoCss
        ? { onToggleNoCss: () => this.callbacks.onToggleNoCss?.() }
        : {}),
      onRunSkipLinkCheck: () => {
        if (this.callbacks.onRunSkipLinkCheck) {
          this.callbacks.onRunSkipLinkCheck();
          return;
        }
        const win = this.doc.defaultView;
        if (win) this.setSkipLinkResult(verifySkipLinksLive(this.doc, win));
      },
      onRunTolerantFormatTest: () => {
        if (this.callbacks.onRunTolerantFormatTest) {
          this.callbacks.onRunTolerantFormatTest();
          return;
        }
        const win = this.doc.defaultView;
        if (win) this.setTolerantFormatResult(runTolerantFormatTest(this.doc, win));
      },
      ...(this.callbacks.onCycleTextExpansionRtl
        ? { onCycleTextExpansionRtl: () => this.callbacks.onCycleTextExpansionRtl?.() }
        : {}),
      onOpenMediaGallery: () => this.openMediaGallery(),
      onOpenPaletteMatrix: () => this.openPaletteMatrix(),
      onAuditActiveModal: () => this.runActiveModalAudit(),
      onOpenFormGallery: () => this.openFormGallery(),
      onOpenTableXray: () => this.openTableXray(),
      onScanFocusContrast: () => this.runFocusContrastScan(),
      onRunReturnFocusTest: () => this.runReturnFocusTest(),
      onOpenThirdPartyPrivacy: () => this.openThirdPartyPrivacyModal(),
      onRunHoverContentTest: () => this.runHoverContentTest(),
      onOpenHeadersRecipe: () => this.openSecurityHeadersRecipeModal(),
      onOpenSecurityXray: () => this.openSecurityXrayModal(),
      onRunExecutiveCheckup: () => this.runExecutiveCheckupAction(),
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
      onToolInvoked: (toolKey: string) => this.sessionStore.recordToolUsage(toolKey),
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

    const passedLiveFixIds = this.getPassedLiveFixIds();
    const routeHistory = this.sessionStore.recordRouteHistory(report);
    if (this.isMinimized) {
      this.syncMinimizedPill();
    }
    this.bodyEl.innerHTML = '';
    this.bodyEl.appendChild(
      buildPanelStatusStrip(
        this.doc,
        report,
        passedLiveFixIds.size,
        passedLiveFixIds,
        routeHistory,
        {
          activeDomain: this.getActiveScoreDomain(),
          onFilterScoreDomain: (domain) => this.handleFilterScoreDomain(domain),
          sessionDiff: this.sessionDiff,
          onlyNewActive: Boolean(this.issueFilters.onlyNew),
          onToggleOnlyNew: () => {
            this.activeTab = 'issues';
            this.updateIssueFilters({ onlyNew: !Boolean(this.issueFilters.onlyNew) });
          },
        },
      ),
    );
    const totalIssuesCount = report.issues.length;
    if (totalIssuesCount > 0) {
      const reviewedKeys = this.sessionStore.getReviewedIssueIds();
      let doneCount = 0;
      for (const issue of report.issues) {
        if (
          passedLiveFixIds.has(issue.id) ||
          reviewedKeys.has(computeResilientIssueFingerprint(issue))
        ) {
          doneCount += 1;
        }
      }
      const pct = Math.min(100, Math.round((doneCount / totalIssuesCount) * 100));
      const progWrap = createUiElement(this.doc, 'div', 'session-progress-wrap');
      const progLabel = createUiElement(
        this.doc,
        'span',
        '',
        `Progresso: ${doneCount}/${totalIssuesCount} (${pct}%)`,
      );
      const progBar = createUiElement(this.doc, 'div', 'session-progress-bar');
      const progFill = createUiElement(this.doc, 'div', 'session-progress-fill');
      progFill.style.width = `${pct}%`;
      progBar.appendChild(progFill);
      progWrap.append(progLabel, progBar);
      this.bodyEl.appendChild(progWrap);

      let wcagTotal = 0;
      let wcagDone = 0;
      let uxTotal = 0;
      let uxDone = 0;
      let secTotal = 0;
      let secDone = 0;
      for (const issue of report.issues) {
        const isDone =
          passedLiveFixIds.has(issue.id) ||
          reviewedKeys.has(computeResilientIssueFingerprint(issue));
        if (issue.category === 'usability') {
          uxTotal += 1;
          if (isDone) uxDone += 1;
        } else if (issue.category === 'security') {
          secTotal += 1;
          if (isDone) secDone += 1;
        } else {
          wcagTotal += 1;
          if (isDone) wcagDone += 1;
        }
      }
      const pillarStrip = createUiElement(this.doc, 'div', 'pillar-progress-strip');
      pillarStrip.appendChild(createUiElement(this.doc, 'span', '', `♿ ${wcagDone}/${wcagTotal}`));
      pillarStrip.appendChild(createUiElement(this.doc, 'span', '', `✨ ${uxDone}/${uxTotal}`));
      pillarStrip.appendChild(createUiElement(this.doc, 'span', '', `🛡️ ${secDone}/${secTotal}`));
      const activeFiltersCount = countActiveIssueFilters(this.issueFilters);
      if (activeFiltersCount > 0) {
        const filteredNow = this.getCurrentFilteredIssues(report, buildActionPlan(report)).length;
        const resetWrap = createUiElement(this.doc, 'span', 'active-filter-reset-bar');
        resetWrap.appendChild(
          createUiElement(this.doc, 'span', '', `Mostrando ${filteredNow} de ${totalIssuesCount}`),
        );
        const clearBtn = createUiElement(this.doc, 'button', 'copy-btn', '✕ Limpar filtros');
        clearBtn.type = 'button';
        clearBtn.setAttribute('data-focus-key', 'pillar-reset-filters');
        clearBtn.setAttribute('data-hint-title', 'Limpar todos os filtros');
        clearBtn.setAttribute(
          'data-hint',
          'Restaura busca, severidade, categoria e nível WCAG para exibir todos os itens.',
        );
        clearBtn.addEventListener('click', () => {
          this.issueFilters = createDefaultIssueFilters();
          this.announce('Todos os filtros foram limpos.');
          if (this.currentReport) this.render(this.currentReport);
        });
        resetWrap.appendChild(clearBtn);
        pillarStrip.appendChild(resetWrap);
      }
      this.bodyEl.appendChild(pillarStrip);
    }
    const detectedPageType = detectDominantPageType(this.doc);
    if (detectedPageType) {
      const preset = findPageTypePreset(detectedPageType);
      if (preset) {
        const suggestChip = createUiElement(this.doc, 'button', 'copy-btn page-type-suggest-chip');
        suggestChip.type = 'button';
        suggestChip.textContent = `💡 ${preset.label} detectado · Aplicar pacote?`;
        suggestChip.setAttribute('data-focus-key', 'page-type-suggest');
        suggestChip.setAttribute('data-hint-title', 'Aplicar pacote sugerido');
        suggestChip.setAttribute(
          'data-hint',
          'Configura automaticamente os filtros e verificações mais relevantes para o tipo de página detectado.',
        );
        suggestChip.addEventListener('click', () => this.applyPageTypePreset(detectedPageType));
        this.bodyEl.appendChild(suggestChip);
      }
    }
    if (this.onboardingTourOpen) {
      this.bodyEl.appendChild(
        buildOnboardingTourBanner(this.doc, this.onboardingStepIndex, {
          onPrev: () => {
            this.onboardingStepIndex = Math.max(0, this.onboardingStepIndex - 1);
            if (this.currentReport) this.render(this.currentReport);
          },
          onNext: () => {
            this.onboardingStepIndex = Math.min(
              ONBOARDING_TOUR_STEPS.length - 1,
              this.onboardingStepIndex + 1,
            );
            if (this.currentReport) this.render(this.currentReport);
          },
          onFinish: () => {
            this.onboardingTourOpen = false;
            markOnboardingCompleted(this.resolveStorage());
            this.announce('Tour de primeiro uso concluído.');
            if (this.currentReport) this.render(this.currentReport);
          },
        }),
      );
    }
    if (this.guidedWorkflowOpen) {
      this.bodyEl.appendChild(
        buildGuidedWorkflowBanner(
          this.doc,
          report,
          {
            autoDone: true,
            keyboardDone:
              this.workflowKeyboardDone || Boolean(this.toolbarState.keyboardSmokeEnabled),
            zoomMatrixDone: this.workflowMatrixDone,
            formsStatesDone: this.workflowFormsStatesDone,
          },
          {
            onRunKeyboardSmoke: () => {
              this.workflowKeyboardDone = true;
              this.callbacks.onToggleKeyboardSmoke?.();
            },
            onRunQuickMatrix: () => this.callbacks.onRunQuickMatrix?.(),
            onRunFormsAndStates: () => {
              this.callbacks.onRunFormValidationTest?.();
              this.callbacks.onRunDynamicStateAudit?.();
            },
            onExportFinalHtml: () => this.triggerExport(report, 'html'),
            onExportFinalZip: () => this.triggerExport(report, 'evidence-zip'),
            onClose: () => {
              this.guidedWorkflowOpen = false;
              if (this.currentReport) this.render(this.currentReport);
            },
          },
        ),
      );
    }
    this.bodyEl.appendChild(
      buildQuickActionBar(this.doc, {
        pickerActive: this.toolbarState.pickerActive,
        regions: this.doc.defaultView
          ? discoverAuditableRegions(this.doc, this.doc.defaultView)
          : [],
        activeScopeSelector: report.scopedSelector,
        onSelectRegionScope: this.callbacks.onScopeChange
          ? (el) => this.callbacks.onScopeChange?.(el)
          : undefined,
        onRevalidate: () => this.callbacks.onRevalidate(),
        onTogglePicker: () => this.callbacks.onTogglePicker?.(),
        onExport: (format) => this.triggerExport(report, format),
        onCopyShortSummary: () => {
          const text = formatShortShareSummary(report, buildActionPlan(report), passedLiveFixIds);
          void this.doc.defaultView?.navigator?.clipboard?.writeText?.(text);
          this.announce('Resumo curto copiado para a área de transferência.');
        },
        onExportTeamConfig: () => {
          const json = this.exportTeamConfigJson();
          triggerReportDownload(
            'a11y-team-preset.json',
            json,
            'application/json;charset=utf-8',
            this.doc,
          );
          this.announce('Configuração da equipe exportada (a11y-team-preset.json).');
        },
        onImportTeamConfig: (file) => {
          void file.text().then((raw) => {
            this.importTeamConfigJson(raw);
          });
        },
        onExportAnnotatedMap: () => {
          const filtered = this.getCurrentFilteredIssues(report, buildActionPlan(report));
          void exportAnnotatedPageScreenshot(this.doc, report, filtered).then((res) => {
            this.announce(`Mapa anotado exportado (${res.filename}).`);
          });
        },
        onOpenSuppressionCalibrator: () => this.openSuppressionCalibrator(),
        onStartOnboardingTour: () => this.startOnboardingTour(),
        onApplyPageTypePreset: (presetId) => this.applyPageTypePreset(presetId),
        onStartGuidedWorkflow: () => {
          this.guidedWorkflowOpen = true;
          this.announce('Trilha de auditoria guiada em 4 passos aberta.');
          if (this.currentReport) this.render(this.currentReport);
        },
        onApplyPreset: (presetId) => this.handleApplyPreset(presetId),
        onResetSimulators: () => this.handleResetAllSimulators(),
        onOpenCommandPalette: () => this.openCommandPalette(),
        hasBaseline: Boolean(this.baselineReport),
        onToggleBaseline: () => this.captureSessionBaselineNow(),
        inViewportCount: this.countIssuesInViewport(report),
        onlyInViewportActive: Boolean(this.issueFilters.onlyInViewport),
        onToggleOnlyInViewport: () =>
          this.updateIssueFilters({ onlyInViewport: !Boolean(this.issueFilters.onlyInViewport) }),
      }),
    );
    const activeSimsBar = buildActiveSimulatorsBar(this.doc, this.toolbarState, {
      onClearVision: () => {
        this.toolbarState.visionMode = 'none';
        this.callbacks.onVisionModeChange('none');
        this.render(report);
      },
      onClearViewport: () => {
        this.toolbarState.viewportMode = 'none';
        this.callbacks.onViewportModeChange?.('none');
        this.render(report);
      },
      onToggleKeyboardOnly: () => {
        if (this.callbacks.onToggleKeyboardOnly) {
          this.callbacks.onToggleKeyboardOnly();
        } else {
          this.toolbarState.keyboardOnlyEnabled = false;
          this.render(report);
        }
      },
      onToggleFocusTracker: () => {
        if (this.callbacks.onToggleFocusTracker) {
          this.callbacks.onToggleFocusTracker();
        } else {
          this.toolbarState.focusTrackerEnabled = false;
          this.render(report);
        }
      },
      onToggleTextSpacing: () => {
        if (this.callbacks.onToggleTextSpacing) {
          this.callbacks.onToggleTextSpacing();
        } else {
          this.toolbarState.textSpacingEnabled = false;
          this.render(report);
        }
      },
      onToggleTextZoom: () => {
        if (this.callbacks.onToggleTextZoom) {
          this.callbacks.onToggleTextZoom();
        } else {
          this.toolbarState.textZoomEnabled = false;
          this.render(report);
        }
      },
      onToggleReducedMotion: () => {
        if (this.callbacks.onToggleReducedMotion) {
          this.callbacks.onToggleReducedMotion();
        } else {
          this.toolbarState.reducedMotionEnabled = false;
          this.render(report);
        }
      },
      onToggleSpaWatch: () => {
        if (this.callbacks.onToggleSpaWatch) {
          this.callbacks.onToggleSpaWatch();
        } else {
          this.toolbarState.spaWatchEnabled = false;
          this.render(report);
        }
      },
      onToggleMagnifier: () => {
        if (this.callbacks.onToggleMagnifier) {
          this.callbacks.onToggleMagnifier();
        } else {
          this.toolbarState.magnifierEnabled = false;
          this.render(report);
        }
      },
      onToggleVoiceControl: () => {
        if (this.callbacks.onToggleVoiceControl) {
          this.callbacks.onToggleVoiceControl();
        } else {
          this.toolbarState.voiceControlEnabled = false;
          this.render(report);
        }
      },
      onToggleScreenCurtain: () => {
        if (this.callbacks.onToggleScreenCurtain) {
          this.callbacks.onToggleScreenCurtain();
        } else {
          this.toolbarState.screenCurtainEnabled = false;
          this.render(report);
        }
      },
      onToggleMotorTremor: () => {
        if (this.callbacks.onToggleMotorTremor) {
          this.callbacks.onToggleMotorTremor();
        } else {
          this.toolbarState.motorTremorEnabled = false;
          this.render(report);
        }
      },
      onToggleLiveRegionInspector: () => {
        if (this.callbacks.onToggleLiveRegionInspector) {
          this.callbacks.onToggleLiveRegionInspector();
        } else {
          this.toolbarState.liveRegionInspectorEnabled = false;
          this.render(report);
        }
      },
      onToggleNarrator: () => {
        if (this.callbacks.onToggleNarrator) {
          this.callbacks.onToggleNarrator();
        } else {
          this.toolbarState.narratorEnabled = false;
          this.render(report);
        }
      },
      onToggleForcedColors: () => {
        if (this.callbacks.onToggleForcedColors) {
          this.callbacks.onToggleForcedColors();
        } else {
          this.toolbarState.forcedColorsEnabled = false;
          this.toolbarState.visionMode = 'none';
          this.render(report);
        }
      },
      onToggleKeyboardRecorder: () => {
        if (this.callbacks.onToggleKeyboardRecorder) {
          this.callbacks.onToggleKeyboardRecorder();
        } else {
          this.toolbarState.keyboardRecorderEnabled = false;
          this.render(report);
        }
      },
      onToggleKeyboardSmoke: this.callbacks.onToggleKeyboardSmoke
        ? () => this.callbacks.onToggleKeyboardSmoke?.()
        : undefined,
      onToggleNoCss: this.callbacks.onToggleNoCss
        ? () => this.callbacks.onToggleNoCss?.()
        : undefined,
      onClearTextExpansionRtl: this.callbacks.onCycleTextExpansionRtl
        ? () => this.callbacks.onCycleTextExpansionRtl?.()
        : undefined,
      onRunSimulatorDiff: this.callbacks.onRunSimulatorDiff
        ? () => this.callbacks.onRunSimulatorDiff?.()
        : undefined,
      onClearOverlay: (key) => this.toggleOverlayFlag(key, false),
      onResetAll: () => this.handleResetAllSimulators(),
    });
    if (activeSimsBar) {
      this.bodyEl.appendChild(activeSimsBar);
    }
    appendPanelTopBanners(this.doc, this.bodyEl, {
      report,
      inspectedSummary: this.inspectedSummary,
      comparisonResult: this.comparisonResult,
      comparisonError: this.comparisonError,
      dynamicFocusResult: this.dynamicFocusResult,
      dynamicStateResult: this.dynamicStateResult,
      formValidationResult: this.formValidationResult,
      printAuditResult: this.printAuditResult,
      quickMatrixResult: this.quickMatrixResult,
      skipLinkResult: this.skipLinkResult,
      tolerantFormatResult: this.tolerantFormatResult,
      sessionTimersSnapshot: this.sessionTimersSnapshot,
      activeModalResult: this.activeModalResult,
      focusContrastResult: this.focusContrastResult,
      reducedMotionResult: this.reducedMotionResult,
      returnFocusResult: this.returnFocusResult,
      hoverContentResult: this.hoverContentResult,
      executiveCheckupResult: this.executiveCheckupResult,
      onClearScope: () => this.callbacks.onScopeChange?.(null),
      onScopeToInspected: (el) => this.callbacks.onScopeChange?.(el),
      onFilterByInspectedElement: (selector) => {
        this.activeTab = 'issues';
        this.updateIssueFilters({ scopedElementSelector: selector });
      },
      onClearInspected: () => this.setInspectedElement(null),
      onClearDynamicFocus: () => this.setDynamicFocusResult(null),
      onClearDynamicState: () => this.setDynamicStateResult(null),
      onClearFormValidation: () => this.setFormValidationResult(null),
      onClearPrintAudit: () => this.setPrintAuditResult(null),
      onClearQuickMatrix: () => this.setQuickMatrixResult(null),
      onClearSkipLinkResult: () => this.setSkipLinkResult(null),
      onClearTolerantFormatResult: () => this.setTolerantFormatResult(null),
      onClearSessionTimers: () => {
        this.callbacks.onClearSessionTimers?.();
        this.setSessionTimersSnapshot(null);
      },
      onClearActiveModal: () => this.setActiveModalResult(null),
      onClearFocusContrast: () => this.setFocusContrastResult(null),
      onClearReducedMotion: () => this.setReducedMotionResult(null),
      onClearReturnFocus: () => this.setReturnFocusResult(null),
      onFocusReturnFocusElement: (el) => {
        if (el) this.overlay.focusElement(el);
      },
      onClearHoverContent: () => this.setHoverContentResult(null),
      onFocusHoverContentElement: (el) => {
        if (el) this.overlay.focusElement(el);
      },
      onClearExecutiveCheckup: () => this.setExecutiveCheckupResult(null),
      onFocusExecutiveBlocker: (issueId: string) => {
        const issue = this.currentReport?.issues.find((i) => i.id === issueId);
        if (issue) {
          this.overlay.focusElement(issue.elementRef, issue.box);
          this.focusIssueInPanel(issueId);
        }
      },
      onSpeakElement: this.callbacks.onSpeakElement,
      onPrepareWindowsNarrator: this.callbacks.onPrepareWindowsNarrator,
      liveFixes: this.callbacks.onApplyHtmlEdit
        ? {
            activeCount: activeHtmlEditsCount,
            pendingAutoFixCount: pendingAutoFixIssues.length,
            passedCount: passedLiveFixIds.size,
            totalIssuesCount: report.issues.length,
            hidePassedFixes: Boolean(this.issueFilters.hidePassedFixes),
            onToggleHidePassedFixes: () => {
              this.issueFilters.hidePassedFixes = !Boolean(this.issueFilters.hidePassedFixes);
              this.persistLayoutPrefs();
              if (this.currentReport) this.render(this.currentReport);
            },
            cleanPageViewActive: this.cleanPageViewActive,
            onToggleCleanPageView: () => {
              this.cleanPageViewActive = !this.cleanPageViewActive;
              if (this.cleanPageViewActive) {
                this.overlay.clearSpotlight();
              }
              this.announce(
                this.cleanPageViewActive
                  ? 'Marcações ocultadas para visualização limpa da página.'
                  : 'Marcações reexibidas na página.',
              );
              if (this.currentReport) this.render(this.currentReport);
            },
            onHoldCompareOriginal: this.callbacks.onHoldCompareOriginal,
            canUndo: Boolean(this.callbacks.canUndoHtmlEdit?.()),
            canRedo: Boolean(this.callbacks.canRedoHtmlEdit?.()),
            onUndo: this.callbacks.onUndoHtmlEdit
              ? () => {
                  if (this.callbacks.onUndoHtmlEdit?.()) {
                    this.announce('Última edição desfeita.');
                    if (this.currentReport) this.render(this.currentReport);
                  }
                }
              : undefined,
            onRedo: this.callbacks.onRedoHtmlEdit
              ? () => {
                  if (this.callbacks.onRedoHtmlEdit?.()) {
                    this.announce('Edição refeita.');
                    if (this.currentReport) this.render(this.currentReport);
                  }
                }
              : undefined,
            onApplyAll: () => this.applyAllAutoFixes(pendingAutoFixIssues),
            onRestoreAll: () => {
              this.htmlStatusByIssueId.clear();
              this.liveRuleVerificationById.clear();
              this.callbacks.onRestoreAllHtmlEdits?.();
            },
            getExportMarkdown: this.callbacks.getActiveHtmlEdits
              ? () => this.buildActiveLiveFixesMarkdown()
              : undefined,
            getPrSummaryMarkdown: this.callbacks.getActiveHtmlEdits
              ? () =>
                  formatLiveFixesAsPrSummary(
                    this.buildActiveLiveFixEntries(),
                    this.currentReport?.summary.accessibilityScore
                      ? {
                          baseScore: this.currentReport.summary.accessibilityScore.score,
                          projectedScore: this.currentReport.summary.accessibilityScore.score,
                        }
                      : undefined,
                  )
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
            onExportBeforeAfterHtml: this.callbacks.getActiveHtmlEdits
              ? () => {
                  const html = buildBeforeAfterSessionReportHtml(
                    report,
                    this.buildActiveLiveFixEntries(),
                    passedLiveFixIds,
                  );
                  triggerReportDownload(
                    'relatorio-antes-depois.html',
                    html,
                    'text/html;charset=utf-8',
                    this.doc,
                  );
                  this.announce('Relatório Antes × Depois exportado em HTML.');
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
      simulatorDiff: this.simulatorDiffResult,
      simulatorDiffFilterActive: this.simulatorDiffFilterActive,
      onToggleSimulatorDiffFilter: () => {
        this.simulatorDiffFilterActive = !this.simulatorDiffFilterActive;
        if (this.currentReport) this.render(this.currentReport);
      },
      onClearSimulatorDiff: () => {
        this.simulatorDiffResult = null;
        this.simulatorDiffFilterActive = false;
        this.callbacks.onClearSimulatorDiff?.();
        if (this.currentReport) this.render(this.currentReport);
      },
      journeySummary: this.journeySummary,
      onExportJourneyHtml: this.callbacks.onExportJourneyHtml,
      onExportJourneyJson: this.callbacks.onExportJourneyJson,
      onClearJourney: this.callbacks.onClearJourney,
      runtimeHealth: this.runtimeHealthSnapshot,
      onClearRuntimeHealth: this.callbacks.onClearRuntimeHealth,
      uiMode: this.uiMode,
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

    const toolbarEl = buildPanelToolbar(
      this.doc,
      {
        ...this.toolbarState,
        mostUsedToolKeys: this.sessionStore.getMostUsedTools(4),
      },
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
        onToggle: () => this.setToolbarCollapsed(!this.isToolbarCollapsed),
      }),
    );
    this.bodyEl.appendChild(toolbarEl);
    this.bodyEl.appendChild(this.buildTabs(report));
    const actionPlan = buildActionPlan(report);
    const filteredForOverlay = this.getCurrentFilteredIssues(report, actionPlan);
    if (this.toolbarState.visibilityState.showIssueHighlights) {
      const hiddenIds = new Set<string>(this.unmarkedIssueIds);
      if (this.cleanPageViewActive) {
        for (const issue of report.issues) {
          if (this.callbacks.isHtmlEditActive?.(issue.id) || passedLiveFixIds.has(issue.id)) {
            hiddenIds.add(issue.id);
          }
        }
      }
      this.overlay.render(report, this.toolbarState.visibilityState, {
        filteredIssues: filteredForOverlay,
        passedIssueIds: passedLiveFixIds,
        hiddenIssueIds: hiddenIds,
      });
    }
    const isFocusTriage = this.activeTab === 'issues' && this.focusModeActive;
    if (!isFocusTriage) {
      this.appendActiveFilterBar(report, actionPlan, newIssueIds);
    }

    if (this.activeTab === 'issues' && !isFocusTriage) {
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
        onSelectRegionToken: (token) => {
          const cur = this.issueFilters.query.trim();
          const next = cur.includes(token)
            ? cur
                .split(/\s+/)
                .filter((t) => t !== token)
                .join(' ')
            : [cur, token].filter(Boolean).join(' ');
          this.updateIssueFilters({ query: next });
        },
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

    const visualOrderMismatches =
      this.activeTab === 'structure' && this.doc.defaultView
        ? detectVisualVsDomOrderMismatches(this.doc, this.doc.defaultView)
        : [];
    this.overlay.renderVisualOrderMismatches?.(
      this.activeTab === 'structure' && this.structureFilter === 'visual-order'
        ? visualOrderMismatches
        : [],
    );

    renderActivePanelTabContent(this.doc, scrollArea, report, {
      activeTab: this.activeTab,
      linearFlowFilter: this.linearFlowFilter,
      structureFilter: this.structureFilter,
      structureQuery: this.structureQuery,
      structureOnlyProblems: this.structureOnlyProblems,
      onStructureQueryChange: (q) => {
        this.structureQuery = q;
        if (this.currentReport) this.render(this.currentReport);
      },
      onToggleStructureOnlyProblems: () => {
        this.structureOnlyProblems = !this.structureOnlyProblems;
        if (this.currentReport) this.render(this.currentReport);
      },
      visualOrderMismatches,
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
      passedLiveFixIds,
      reviewedIssueKeys: this.sessionStore.getReviewedIssueIds(),
      isIssueReviewed: (issue) =>
        this.sessionStore.isIssueReviewed(computeResilientIssueFingerprint(issue)),
      onToggleReviewedIssue: (issue) => {
        const nowReviewed = this.sessionStore.toggleReviewedIssue(
          computeResilientIssueFingerprint(issue),
        );
        this.announce(
          nowReviewed
            ? 'Ocorrência marcada como revisada.'
            : 'Marcação de revisado removida da ocorrência.',
        );
        if (this.currentReport) this.render(this.currentReport);
      },
      businessMode: this.persona === 'manager',
      expandedCardKey: this.expandedCardKey,
      onToggleExpandedCard: (cardKey) => {
        this.expandedCardKey = this.expandedCardKey === cardKey ? null : cardKey;
        if (this.currentReport) this.render(this.currentReport);
      },
      uiMode: this.uiMode,
      activeIssueId: this.activeIssueId,
      activeIssueStepIndex: this.activeIssueStepIndex,
      focusModeActive: this.focusModeActive,
      onToggleFocusMode: () => {
        this.focusModeActive = !this.focusModeActive;
        this.announce(
          this.focusModeActive ? 'Modo Foco ativado: 1 problema por vez.' : 'Modo Foco encerrado.',
        );
        if (this.currentReport) this.render(this.currentReport);
      },
      onStepIssueChange: (nextIndex, issue) => {
        this.activeIssueStepIndex = nextIndex;
        this.activeIssueId = issue.id;
        this.overlay.focusElement(issue.elementRef, issue.box);
        if (this.currentReport) {
          this.render(this.currentReport);
          this.scrollIssueCardIntoView(issue.id);
          const total = this.getCurrentFilteredIssues(
            this.currentReport,
            buildActionPlan(this.currentReport),
          ).length;
          this.announce(`Erro ${nextIndex + 1} de ${total}: ${issue.title}.`);
        }
      },
      onQuickFixIssue: (issue) => this.handleQuickFixIssue(issue),
      canQuickFixIssue: (issue) => hasAutoFixCandidate(issue),
      onApplyBatchFixes: (issues) => this.applyAllAutoFixes(issues),
      onRestoreBatchFixes: (issues) => {
        for (const item of issues) {
          this.htmlStatusByIssueId.delete(item.id);
          this.liveRuleVerificationById.delete(item.id);
          this.callbacks.onRestoreHtmlEdit?.(item.id);
        }
        this.announce(`${issues.length} correção(ões) desfeita(s).`);
        if (this.currentReport) this.render(this.currentReport);
      },
      onToggleIssueHighlight: (issueId, el, box) => {
        if (this.unmarkedIssueIds.has(issueId)) {
          this.unmarkedIssueIds.delete(issueId);
          this.activeIssueId = issueId;
          this.overlay.focusElement(el, box);
          this.announce('Destaque do elemento reativado na página.');
        } else {
          this.unmarkedIssueIds.add(issueId);
          if (this.overlay.getSpotlightElement() === el || this.activeIssueId === issueId) {
            this.overlay.clearSpotlight();
          }
          if (this.activeIssueId === issueId) {
            this.activeIssueId = null;
          }
          this.announce('Item desmarcado na página para inspeção visual limpa.');
        }
        if (this.currentReport) this.render(this.currentReport);
      },
      isIssueUnmarked: (issueId) => this.unmarkedIssueIds.has(issueId),
      onFocusTarget: (el, box) => {
        const isHighlighted = this.overlay.toggleFocusElement(el, box);
        if (!isHighlighted) {
          this.activeIssueId = null;
        }
      },
      onHoverTarget: (el, box) => this.overlay.highlightHoverElement(el, box),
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
        if (this.openHtmlEditorIssueId) this.expandedCardKey = id;
        if (this.currentReport) this.render(this.currentReport);
      },
      openContrastTunerIssueId: this.openContrastTunerIssueId,
      onToggleContrastTuner: (id) => {
        this.openContrastTunerIssueId = this.openContrastTunerIssueId === id ? null : id;
        if (this.openContrastTunerIssueId) this.expandedCardKey = id;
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
        passedLiveFixIds: this.getPassedLiveFixIds(),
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
          onToggleOnlyInViewport: () =>
            this.updateIssueFilters({
              onlyInViewport: !Boolean(this.issueFilters.onlyInViewport),
            }),
          onToggleFollowFocus: () => this.toggleFollowFocus(),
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
          onClearScopedElement: () => this.updateIssueFilters({ scopedElementSelector: undefined }),
          onSaveFilterPreset: () => this.handleSaveFilterPreset(),
          onApplyFilterPreset: (preset) => {
            this.updateIssueFilters({
              query: preset.query,
              ...(preset.category
                ? { category: preset.category as IssueFilterState['category'] }
                : {}),
              ...(preset.severity
                ? { severity: preset.severity as IssueFilterState['severity'] }
                : {}),
              ...(preset.wcagLevel
                ? { wcagLevel: preset.wcagLevel as IssueFilterState['wcagLevel'] }
                : {}),
              ...(preset.confidence ? { confidence: preset.confidence as ConfidenceFilter } : {}),
              ...(preset.contentEditorOnly !== undefined
                ? { contentEditorOnly: preset.contentEditorOnly }
                : {}),
              ...(preset.priorityFocus
                ? { priorityFocus: preset.priorityFocus as IssueFilterState['priorityFocus'] }
                : {}),
            });
            this.announce(`Filtro salvo "${preset.label}" aplicado.`);
          },
          onRemoveFilterPreset: (id) => {
            this.savedFilterPresets = this.savedFilterPresets.filter((p) => p.id !== id);
            this.persistLayoutPrefs();
            if (this.currentReport) this.render(this.currentReport);
          },
          onQueryChange: (query) => this.updateIssueFilters({ query }),
          onToggleGroupByRule: () => {
            const nextGrouped = !this.issueFilters.groupByRule;
            this.updateIssueFilters({
              groupByRule: nextGrouped,
              groupByComponent: false,
              viewMode: nextGrouped ? 'grouped' : 'detailed',
            });
          },
          onToggleGroupByComponent: () => {
            const nextComp = !this.issueFilters.groupByComponent;
            this.updateIssueFilters({
              groupByComponent: nextComp,
              groupByRule: false,
              viewMode: nextComp ? 'detailed' : this.issueFilters.viewMode,
            });
          },
          onToggleHideReviewed: () => {
            this.updateIssueFilters({
              hideReviewed: !this.issueFilters.hideReviewed,
            });
          },
          onToggleOnlyAutoFixable: () => {
            this.updateIssueFilters({
              onlyAutoFixable: !this.issueFilters.onlyAutoFixable,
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
        {
          sessionDiff: this.sessionDiff,
          localSuppressions,
          uiMode: this.uiMode,
          filteredCount: shownCount,
          followFocusEnabled: this.followFocusEnabled,
          savedFilterPresets: this.savedFilterPresets,
          reviewedCount: this.sessionStore.getReviewedIssueIds().size,
        },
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
      const visualMismatchCount = this.doc.defaultView
        ? detectVisualVsDomOrderMismatches(this.doc, this.doc.defaultView).length
        : 0;
      summaryText = `${structSummary.landmarks.length} landmark(s) · ${structSummary.headings.length} título(s)`;
      filterBarEl = buildStructureFilterBar(
        this.doc,
        structSummary,
        this.structureFilter,
        (next) => {
          this.structureFilter = next;
          if (this.currentReport) this.render(this.currentReport);
        },
        visualMismatchCount,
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

  private toggleFollowFocus(): void {
    this.followFocusEnabled = !this.followFocusEnabled;
    if (this.followFocusEnabled && !this.toolbarState.focusTrackerEnabled) {
      if (this.callbacks.onToggleFocusTracker) {
        this.callbacks.onToggleFocusTracker();
      } else {
        this.toolbarState.focusTrackerEnabled = true;
      }
    }
    this.announce(
      this.followFocusEnabled
        ? 'Modo Seguir foco ativado: pressione Tab na página para destacar os erros correspondentes.'
        : 'Modo Seguir foco desativado.',
    );
    if (this.currentReport) this.render(this.currentReport);
  }

  private updateIssueFilters(partial: Partial<IssueFilterState>): void {
    this.issueFilters = { ...this.issueFilters, ...partial };
    if (this.currentReport && this.activeIssueId) {
      const filtered = this.getCurrentFilteredIssues(
        this.currentReport,
        buildActionPlan(this.currentReport),
      );
      const nextIdx = filtered.findIndex((i) => i.id === this.activeIssueId);
      if (nextIdx === -1) {
        this.activeIssueStepIndex = 0;
        this.activeIssueId = filtered[0]?.id ?? null;
      } else {
        this.activeIssueStepIndex = nextIdx;
      }
    }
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
        secondaryInSimpleMode: true,
      },
      {
        id: 'screen-reader',
        label: `Leitor (${report.summary.totalScreenReaderItems})`,
        hintKey: 'tab-screen-reader',
        secondaryInSimpleMode: true,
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
        secondaryInSimpleMode: true,
      },
      {
        id: 'coverage',
        label: coverageCount > 0 ? `Cobertura (${coverageCount})` : 'Cobertura',
        hintKey: 'tab-coverage',
        secondaryInSimpleMode: true,
      },
      {
        id: 'manual',
        label: `Manual (${manualSummary.passed}/${manualSummary.total})`,
        hintKey: 'tab-manual',
      },
    ];
    const tablistEl = buildPanelTablist(
      this.doc,
      definitions,
      this.activeTab,
      (nextTab, moveFocus) => {
        this.activeTab = nextTab;
        if (moveFocus) this.pendingFocusKey = `tab-${nextTab}`;
        if (this.currentReport) this.render(this.currentReport);
      },
    );
    if (this.uiMode !== 'simple') {
      return tablistEl;
    }
    const tabsRow = createUiElement(
      this.doc,
      'div',
      `tabs-row tabs-compact-simple ${this.tabsExpandedInSimpleMode ? 'tabs-expanded' : ''}`,
    );
    const moreTabsBtn = createUiElement(
      this.doc,
      'button',
      'copy-btn tabs-more-btn',
      this.tabsExpandedInSimpleMode ? 'Menos ▴' : 'Mais (4) ▾',
    );
    moreTabsBtn.type = 'button';
    moreTabsBtn.setAttribute('aria-expanded', String(this.tabsExpandedInSimpleMode));
    moreTabsBtn.setAttribute('data-focus-key', 'toggle-more-tabs');
    moreTabsBtn.addEventListener('click', () => {
      this.tabsExpandedInSimpleMode = !this.tabsExpandedInSimpleMode;
      if (this.currentReport) this.render(this.currentReport);
    });
    tabsRow.append(tablistEl, moreTabsBtn);
    return tabsRow;
  }

  private handlePanelKeyDown(event: KeyboardEvent): void {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      this.openCommandPalette();
      return;
    }

    const activeTag = (this.shadowRoot.activeElement as HTMLElement | null)?.tagName?.toLowerCase();
    const isTypingField =
      activeTag === 'input' || activeTag === 'textarea' || activeTag === 'select';
    if ((event.ctrlKey || event.metaKey) && !isTypingField) {
      const lower = event.key.toLowerCase();
      if (lower === 'z' && !event.shiftKey && this.callbacks.onUndoHtmlEdit?.()) {
        event.preventDefault();
        this.announce('Última edição desfeita.');
        if (this.currentReport) this.render(this.currentReport);
        return;
      }
      if (
        (lower === 'y' || (lower === 'z' && event.shiftKey)) &&
        this.callbacks.onRedoHtmlEdit?.()
      ) {
        event.preventDefault();
        this.announce('Edição refeita.');
        if (this.currentReport) this.render(this.currentReport);
        return;
      }
    }
    if (event.key === '?' && !isTypingField && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      this.toggleShortcutsHelp();
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      if (event.shiftKey) {
        this.callbacks.onClose();
        return;
      }
      if (this.closeActiveModal()) {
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

    if (!event.altKey) {
      // Navegação rápida J/K (e ↑/↓ nos títulos) nos cards em accordion exclusivo
      if (
        this.activeTab === 'issues' &&
        !this.focusModeActive &&
        !isTypingField &&
        !event.ctrlKey &&
        !event.metaKey &&
        !this.activeModalEl
      ) {
        const lower = event.key.toLowerCase();
        const activeEl = this.shadowRoot.activeElement as HTMLElement | null;
        const isArrowOnCard =
          (event.key === 'ArrowDown' || event.key === 'ArrowUp') &&
          Boolean(activeEl?.classList.contains('card-focus-btn'));
        if (lower === 'j' || lower === 'k' || isArrowOnCard) {
          const cardBtns = Array.from(
            this.bodyEl.querySelectorAll('.list-scroll .card-focus-btn'),
          ) as HTMLButtonElement[];
          if (cardBtns.length > 0) {
            event.preventDefault();
            const delta = lower === 'j' || event.key === 'ArrowDown' ? 1 : -1;
            const currentIdx = cardBtns.findIndex(
              (btn) => btn === activeEl || btn.getAttribute('aria-expanded') === 'true',
            );
            const nextIdx =
              currentIdx === -1
                ? delta > 0
                  ? 0
                  : cardBtns.length - 1
                : (currentIdx + delta + cardBtns.length) % cardBtns.length;
            const targetBtn = cardBtns[nextIdx];
            targetBtn.click();
            const refreshedBtns = Array.from(
              this.bodyEl.querySelectorAll('.list-scroll .card-focus-btn'),
            ) as HTMLButtonElement[];
            refreshedBtns[nextIdx]?.focus();
            return;
          }
        }
      }

      // Atalhos rápidos no Modo Foco de Triagem (1 card por vez)
      if (
        this.activeTab === 'issues' &&
        this.focusModeActive &&
        !isTypingField &&
        !event.ctrlKey &&
        !event.metaKey &&
        !this.activeModalEl &&
        this.currentReport
      ) {
        const lower = event.key.toLowerCase();
        const plan = buildActionPlan(this.currentReport);
        const list = this.getCurrentFilteredIssues(this.currentReport, plan);
        const idx = Math.min(Math.max(0, this.activeIssueStepIndex), Math.max(0, list.length - 1));
        const current = list[idx];
        if (lower === 'j') {
          event.preventDefault();
          this.stepIssue(1);
          return;
        }
        if (lower === 'k') {
          event.preventDefault();
          this.stepIssue(-1);
          return;
        }
        if (current && lower === 'h') {
          event.preventDefault();
          this.overlay.focusElement(current.elementRef, current.box);
          this.announce(`Destacando: ${current.title}`);
          return;
        }
        if (current && lower === 'f' && hasAutoFixCandidate(current)) {
          event.preventDefault();
          this.handleQuickFixIssue(current);
          return;
        }
        if (current && lower === 'x') {
          event.preventDefault();
          this.sessionStore.addSuppression({
            ruleId: current.ruleId,
            selector: current.selector,
            reason: 'Falso positivo (triagem rápida)',
          });
          this.announce(`Suprimido como falso positivo: ${current.title}`);
          this.render(this.currentReport);
          return;
        }
        if (current && lower === 'c') {
          event.preventDefault();
          const prompt = formatIssueAsAiFixPrompt(current);
          void this.doc.defaultView?.navigator?.clipboard?.writeText?.(prompt);
          this.announce('Prompt de correção IA copiado para a área de transferência.');
          return;
        }
      }
      return;
    }
    if (event.key === 'ArrowRight' && this.activeTab === 'issues') {
      event.preventDefault();
      this.stepIssue(1);
      return;
    }
    if (event.key === 'ArrowLeft' && this.activeTab === 'issues') {
      event.preventDefault();
      this.stepIssue(-1);
      return;
    }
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
    let passed = 0;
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
        const verifyTarget = res.primaryElement ?? issue.elementRef;
        const verification = this.callbacks.onVerifyRuleOnElement
          ? this.callbacks.onVerifyRuleOnElement(issue.ruleId, verifyTarget)
          : verifySingleRuleOnElement(
              this.doc,
              this.doc.defaultView ?? window,
              issue.ruleId,
              verifyTarget,
              { profile: this.toolbarState.complianceProfile },
            );
        this.liveRuleVerificationById.set(issue.id, verification);
        if (verification.passed) {
          passed += 1;
        }
      }
    }
    if (this.currentReport) {
      this.render(this.currentReport);
    }
    this.announce(
      `${applied} correção(ões) automática(s) aplicada(s) na página (${passed} validada(s) ao vivo).`,
    );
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

  private countIssuesInViewport(report: AuditReport): number {
    const win = this.doc.defaultView;
    const vh = win?.innerHeight || this.doc.documentElement?.clientHeight || 800;
    const vw = win?.innerWidth || this.doc.documentElement?.clientWidth || 1280;
    let count = 0;
    for (const issue of report.issues) {
      const rect = issue.elementRef?.getBoundingClientRect?.();
      if (!rect) continue;
      if (rect.bottom >= 0 && rect.right >= 0 && rect.top <= vh && rect.left <= vw) {
        count += 1;
      }
    }
    return count;
  }

  private buildActiveLiveFixesMarkdown(): string {
    return formatLiveFixesAsMarkdown(this.buildActiveLiveFixEntries());
  }

  public dispose(): void {
    this.cleanupAltCompareListeners?.();
    this.cleanupAltCompareListeners = undefined;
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
