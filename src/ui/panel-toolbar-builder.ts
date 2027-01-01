import {
  ComplianceProfileId,
  HintDisplayMode,
  OverlayVisibilityState,
  ReportLocale,
  ViewportSimulationMode,
  VisionSimulationMode,
} from '../types/audit';
import {
  buildComparisonBanner,
  buildDynamicFocusBanner,
  buildDynamicStateBanner,
  buildInspectorBanner,
  buildScopeBanner,
  type InspectorBannerCallbacks,
} from './panel-banners';
import { createUiElement } from './panel-filter-bar';
import { applyControlHint, applyRawHint } from './panel-hints';
import {
  buildAuditToolbarGroup,
  buildLayersAndExportGroups,
  createToggleActionPill,
  createToolbarGroup,
} from './panel-toolbar-groups';
import { VIEWPORT_SIMULATION_LABELS } from './viewport-simulator';
import { VISION_SIMULATION_LABELS } from './vision-simulator';
import {
  TEXT_EXPANSION_RTL_LABELS,
  type TextExpansionRtlMode,
} from './text-expansion-rtl-simulator';

export {
  buildComparisonBanner,
  buildDynamicFocusBanner,
  buildDynamicStateBanner,
  buildInspectorBanner,
  buildScopeBanner,
  type InspectorBannerCallbacks,
};

export const DEFAULT_OVERLAY_VISIBILITY: Readonly<OverlayVisibilityState> = {
  showKeyboardOrder: false,
  showIssueHighlights: false,
  showScreenReaderBadges: false,
  showLandmarksAndHeadings: false,
  showTargetAreas: false,
};

export interface ToolbarState {
  visibilityState: OverlayVisibilityState;
  visionMode: VisionSimulationMode;
  viewportMode: ViewportSimulationMode;
  keyboardOnlyEnabled: boolean;
  noCssEnabled?: boolean;
  textExpansionRtlMode?: TextExpansionRtlMode;
  keyboardRecorderEnabled?: boolean;
  keyboardSmokeEnabled?: boolean;
  journeyAccumulating?: boolean;
  reducedMotionEnabled: boolean;
  focusTrackerEnabled: boolean;
  textSpacingEnabled: boolean;
  pickerActive: boolean;
  spaWatchEnabled: boolean;
  magnifierEnabled?: boolean;
  voiceControlEnabled?: boolean;
  screenCurtainEnabled?: boolean;
  motorTremorEnabled?: boolean;
  liveRegionInspectorEnabled?: boolean;
  narratorEnabled?: boolean;
  textZoomEnabled?: boolean;
  textZoomClippedCount?: number;
  forcedColorsEnabled?: boolean;
  includeAAA?: boolean;
  exportLocale?: ReportLocale;
  complianceProfile?: ComplianceProfileId;
  hintMode?: HintDisplayMode;
  clippedCount: number;
  mostUsedToolKeys?: string[];
}

export interface ToolbarCallbacks {
  onRevalidate: () => void;
  onTogglePicker: () => void;
  onExportHtml: () => void;
  onExportCsv: () => void;
  onExportJson: () => void;
  onExportSarif: () => void;
  onExportVpat: () => void;
  onExportEarl?: () => void;
  onExportEvidenceZip?: () => void;
  onExportStatement?: () => void;
  onExportJiraCsv?: () => void;
  onExportAzureCsv?: () => void;
  onCompareFile: (file: File) => void;
  onOpenRouteHistory?: () => void;
  onVisibilityChange: (nextState: OverlayVisibilityState) => void;
  onVisionModeChange: (mode: VisionSimulationMode) => void;
  onViewportModeChange: (mode: ViewportSimulationMode) => void;
  onToggleKeyboardOnly: () => void;
  onToggleNoCss?: () => void;
  onRunPrintAudit?: () => void;
  onRunQuickMatrix?: () => void;
  onRunSkipLinkCheck?: () => void;
  onRunTolerantFormatTest?: () => void;
  onAuditActiveModal?: () => void;
  onOpenFormGallery?: () => void;
  onOpenTableXray?: () => void;
  onScanFocusContrast?: () => void;
  onRunReturnFocusTest?: () => void;
  onOpenThirdPartyPrivacy?: () => void;
  onRunHoverContentTest?: () => void;
  onOpenHeadersRecipe?: () => void;
  onOpenSecurityXray?: () => void;
  onRunExecutiveCheckup?: () => void;
  onCycleTextExpansionRtl?: () => void;
  onOpenMediaGallery?: () => void;
  onOpenPaletteMatrix?: () => void;
  onToggleKeyboardRecorder?: () => void;
  onToggleKeyboardSmoke?: () => void;
  onToggleJourneyAccumulator?: () => void;
  onAuditAttachments?: () => void;
  onRunDynamicFocusTest: () => void;
  onRunDynamicStateAudit?: () => void;
  onRunFormValidationTest?: () => void;
  onToggleFocusTracker: () => void;
  onToggleTextSpacing: () => void;
  onToggleReducedMotion: () => void;
  onToggleSpaWatch: () => void;
  onToggleMagnifier?: () => void;
  onToggleVoiceControl?: () => void;
  onToggleScreenCurtain?: () => void;
  onToggleMotorTremor?: () => void;
  onToggleLiveRegionInspector?: () => void;
  onToggleNarrator?: () => void;
  onToggleTextZoom?: () => void;
  onToggleForcedColors?: () => void;
  onToggleIncludeAaa?: () => void;
  onExportLocaleChange?: (locale: ReportLocale) => void;
  onComplianceProfileChange?: (profile: ComplianceProfileId) => void;
  onHintModeChange?: (mode: HintDisplayMode) => void;
  onToolInvoked?: (toolKey: string) => void;
}

function buildSimulatorsToolbarGroup(
  doc: Document,
  state: ToolbarState,
  callbacks: ToolbarCallbacks,
): HTMLElement {
  const activeGroup = createToolbarGroup(doc, 'Testes Ativos');
  const layoutGroup = createToolbarGroup(doc, 'Visão & Layout');
  const assistiveGroup = createToolbarGroup(doc, 'Assistivas & Jornada');

  const simGroup = createToolbarGroup(doc, 'Testar & Simular');
  const favStrip = createUiElement(doc, 'div', 'favorite-tools-strip');
  const filterRow = createUiElement(doc, 'div', 'toolbar-row');
  const toolFilterInput = createUiElement(doc, 'input', 'search-input');
  toolFilterInput.type = 'search';
  toolFilterInput.placeholder = 'Filtrar ferramentas (ex.: modal, contraste, teclado)...';
  toolFilterInput.setAttribute('aria-label', 'Filtrar ferramentas e simuladores');
  toolFilterInput.style.marginBottom = '6px';
  filterRow.appendChild(toolFilterInput);
  simGroup.groupEl.append(favStrip, filterRow);
  simGroup.groupEl.append(activeGroup.groupEl, layoutGroup.groupEl, assistiveGroup.groupEl);

  const rowActive = activeGroup.bodyEl;
  const rowLayout = layoutGroup.bodyEl;
  const rowAssistive = assistiveGroup.bodyEl;
  const rowSim = rowLayout;

  const trackClick = (el: HTMLElement): void => {
    const key = el.getAttribute('data-focus-key');
    if (key) {
      el.addEventListener('click', () => callbacks.onToolInvoked?.(key));
    }
  };

  toolFilterInput.addEventListener('input', () => {
    const q = toolFilterInput.value.trim().toLowerCase();
    for (const grp of [activeGroup.bodyEl, layoutGroup.bodyEl, assistiveGroup.bodyEl]) {
      for (const child of Array.from(grp.children)) {
        const el = child as HTMLElement;
        const match = !q || (el.textContent || '').toLowerCase().includes(q);
        el.style.display = match ? '' : 'none';
      }
    }
  });

  const visionLabel = createUiElement(doc, 'label', 'vision-label', 'Visão:');
  applyControlHint(visionLabel, 'toolbar-vision-select');
  const visionSelect = createUiElement(doc, 'select', 'vision-select');
  visionSelect.setAttribute('aria-label', 'Simulador de visão e contraste');
  visionSelect.setAttribute('data-focus-key', 'toolbar-vision-select');
  applyControlHint(visionSelect, 'toolbar-vision-select');
  for (const [mode, label] of Object.entries(VISION_SIMULATION_LABELS)) {
    const opt = createUiElement(doc, 'option', '', label);
    opt.value = mode;
    opt.selected = mode === state.visionMode;
    visionSelect.appendChild(opt);
  }
  visionSelect.addEventListener('change', () =>
    callbacks.onVisionModeChange(visionSelect.value as VisionSimulationMode),
  );
  visionLabel.appendChild(visionSelect);
  rowSim.appendChild(visionLabel);

  const viewportLabel = createUiElement(doc, 'label', 'vision-label', 'Tela:');
  applyControlHint(viewportLabel, 'toolbar-viewport-select');
  const viewportSelect = createUiElement(doc, 'select', 'vision-select');
  viewportSelect.setAttribute('aria-label', 'Simulador de zoom e viewport');
  viewportSelect.setAttribute('data-focus-key', 'toolbar-viewport-select');
  applyControlHint(viewportSelect, 'toolbar-viewport-select');
  for (const [mode, label] of Object.entries(VIEWPORT_SIMULATION_LABELS)) {
    const opt = createUiElement(doc, 'option', '', label);
    opt.value = mode;
    opt.selected = mode === state.viewportMode;
    viewportSelect.appendChild(opt);
  }
  viewportSelect.addEventListener('change', () =>
    callbacks.onViewportModeChange(viewportSelect.value as ViewportSimulationMode),
  );
  viewportLabel.appendChild(viewportSelect);
  rowSim.appendChild(viewportLabel);

  const focusTestBtn = createUiElement(doc, 'button', 'secondary-btn', 'Testar Foco');
  focusTestBtn.type = 'button';
  focusTestBtn.setAttribute('data-focus-key', 'toolbar-dynamic-focus-test');
  applyControlHint(focusTestBtn, 'toolbar-dynamic-focus-test');
  focusTestBtn.addEventListener('click', callbacks.onRunDynamicFocusTest);
  rowActive.appendChild(focusTestBtn);

  if (callbacks.onRunExecutiveCheckup) {
    const checkupBtn = createUiElement(doc, 'button', 'secondary-btn', '🚀 Checkup 1-Clique');
    checkupBtn.type = 'button';
    checkupBtn.setAttribute('data-focus-key', 'toolbar-executive-checkup');
    applyControlHint(checkupBtn, 'toolbar-executive-checkup');
    checkupBtn.addEventListener('click', callbacks.onRunExecutiveCheckup);
    rowActive.appendChild(checkupBtn);
  }

  if (callbacks.onRunDynamicStateAudit) {
    const stateTestBtn = createUiElement(doc, 'button', 'secondary-btn', 'Testar Estados');
    stateTestBtn.type = 'button';
    stateTestBtn.setAttribute('data-focus-key', 'toolbar-dynamic-states-test');
    applyControlHint(stateTestBtn, 'toolbar-dynamic-states-test');
    stateTestBtn.addEventListener('click', callbacks.onRunDynamicStateAudit);
    rowActive.appendChild(stateTestBtn);
  }

  if (callbacks.onAuditActiveModal) {
    const modalBtn = createUiElement(doc, 'button', 'secondary-btn', '🪟 Modal Aberto');
    modalBtn.type = 'button';
    modalBtn.setAttribute('data-focus-key', 'toolbar-active-modal');
    applyControlHint(modalBtn, 'toolbar-active-modal');
    modalBtn.addEventListener('click', callbacks.onAuditActiveModal);
    rowActive.appendChild(modalBtn);
  }

  if (callbacks.onRunFormValidationTest) {
    const formTestBtn = createUiElement(doc, 'button', 'secondary-btn', '🧪 Testar Form');
    formTestBtn.type = 'button';
    formTestBtn.setAttribute('data-focus-key', 'toolbar-form-validation-test');
    applyControlHint(formTestBtn, 'toolbar-form-validation-test');
    formTestBtn.addEventListener('click', callbacks.onRunFormValidationTest);
    rowActive.appendChild(formTestBtn);
  }

  if (callbacks.onRunQuickMatrix) {
    const matrixBtn = createUiElement(doc, 'button', 'secondary-btn', '🧪 Matriz Rápida');
    matrixBtn.type = 'button';
    matrixBtn.setAttribute('data-focus-key', 'toolbar-quick-matrix');
    applyControlHint(matrixBtn, 'toolbar-quick-matrix');
    matrixBtn.addEventListener('click', callbacks.onRunQuickMatrix);
    rowActive.appendChild(matrixBtn);
  }

  if (callbacks.onRunPrintAudit) {
    const printBtn = createUiElement(doc, 'button', 'secondary-btn', '🖨️ Impressão');
    printBtn.type = 'button';
    printBtn.setAttribute('data-focus-key', 'toolbar-print-audit');
    applyControlHint(printBtn, 'toolbar-print-audit');
    printBtn.addEventListener('click', callbacks.onRunPrintAudit);
    rowActive.appendChild(printBtn);
  }

  if (callbacks.onScanFocusContrast) {
    const fcBtn = createUiElement(doc, 'button', 'secondary-btn', '🎯 Contraste Foco');
    fcBtn.type = 'button';
    fcBtn.setAttribute('data-focus-key', 'toolbar-focus-contrast');
    applyControlHint(fcBtn, 'toolbar-focus-contrast');
    fcBtn.addEventListener('click', callbacks.onScanFocusContrast);
    rowActive.appendChild(fcBtn);
  }

  if (callbacks.onRunReturnFocusTest) {
    const rfBtn = createUiElement(doc, 'button', 'secondary-btn', '🔄 Retorno Foco');
    rfBtn.type = 'button';
    rfBtn.setAttribute('data-focus-key', 'toolbar-return-focus');
    applyControlHint(rfBtn, 'toolbar-return-focus');
    rfBtn.addEventListener('click', callbacks.onRunReturnFocusTest);
    rowActive.appendChild(rfBtn);
  }

  if (callbacks.onOpenThirdPartyPrivacy) {
    const tpBtn = createUiElement(doc, 'button', 'secondary-btn', '🌐 Terceiros & LGPD');
    tpBtn.type = 'button';
    tpBtn.setAttribute('data-focus-key', 'toolbar-third-party-privacy');
    applyControlHint(tpBtn, 'toolbar-third-party-privacy');
    tpBtn.addEventListener('click', callbacks.onOpenThirdPartyPrivacy);
    rowActive.appendChild(tpBtn);
  }

  if (callbacks.onRunHoverContentTest) {
    const hvBtn = createUiElement(doc, 'button', 'secondary-btn', '💬 Hover 1.4.13');
    hvBtn.type = 'button';
    hvBtn.setAttribute('data-focus-key', 'toolbar-hover-content');
    applyControlHint(hvBtn, 'toolbar-hover-content');
    hvBtn.addEventListener('click', callbacks.onRunHoverContentTest);
    rowActive.appendChild(hvBtn);
  }

  if (callbacks.onOpenHeadersRecipe) {
    const hrBtn = createUiElement(doc, 'button', 'secondary-btn', '🔧 Receita Headers');
    hrBtn.type = 'button';
    hrBtn.setAttribute('data-focus-key', 'toolbar-headers-recipe');
    applyControlHint(hrBtn, 'toolbar-headers-recipe');
    hrBtn.addEventListener('click', callbacks.onOpenHeadersRecipe);
    rowActive.appendChild(hrBtn);
  }

  if (callbacks.onOpenSecurityXray) {
    const sxBtn = createUiElement(doc, 'button', 'secondary-btn', '🛡️ Raio-X Segurança');
    sxBtn.type = 'button';
    sxBtn.setAttribute('data-focus-key', 'toolbar-security-xray');
    applyControlHint(sxBtn, 'toolbar-security-xray');
    sxBtn.addEventListener('click', callbacks.onOpenSecurityXray);
    rowActive.appendChild(sxBtn);
  }

  if (callbacks.onOpenFormGallery) {
    const fgBtn = createUiElement(doc, 'button', 'secondary-btn', '📝 Galeria Forms');
    fgBtn.type = 'button';
    fgBtn.setAttribute('data-focus-key', 'toolbar-form-gallery');
    applyControlHint(fgBtn, 'toolbar-form-gallery');
    fgBtn.addEventListener('click', callbacks.onOpenFormGallery);
    rowActive.appendChild(fgBtn);
  }

  if (callbacks.onOpenTableXray) {
    const txBtn = createUiElement(doc, 'button', 'secondary-btn', '📊 Raio-X Tabelas');
    txBtn.type = 'button';
    txBtn.setAttribute('data-focus-key', 'toolbar-table-xray');
    applyControlHint(txBtn, 'toolbar-table-xray');
    txBtn.addEventListener('click', callbacks.onOpenTableXray);
    rowActive.appendChild(txBtn);
  }

  if (callbacks.onToggleNoCss) {
    rowSim.appendChild(
      createToggleActionPill(
        doc,
        '🧱 Sem CSS',
        Boolean(state.noCssEnabled),
        'sim-no-css',
        'sim-no-css',
        callbacks.onToggleNoCss,
      ),
    );
  }
  if (callbacks.onRunSkipLinkCheck) {
    const skipBtn = createUiElement(doc, 'button', 'secondary-btn', '⏭ Skip-Link');
    skipBtn.type = 'button';
    skipBtn.setAttribute('data-focus-key', 'toolbar-skip-link-check');
    applyControlHint(skipBtn, 'toolbar-skip-link-check');
    skipBtn.addEventListener('click', callbacks.onRunSkipLinkCheck);
    rowActive.appendChild(skipBtn);
  }
  if (callbacks.onRunTolerantFormatTest) {
    const fmtBtn = createUiElement(doc, 'button', 'secondary-btn', '🧪 Formatos');
    fmtBtn.type = 'button';
    fmtBtn.setAttribute('data-focus-key', 'toolbar-tolerant-formats');
    applyControlHint(fmtBtn, 'toolbar-tolerant-formats');
    fmtBtn.addEventListener('click', callbacks.onRunTolerantFormatTest);
    rowActive.appendChild(fmtBtn);
  }
  if (callbacks.onCycleTextExpansionRtl) {
    const mode = state.textExpansionRtlMode ?? 'off';
    const label = mode === 'off' ? '↔ +35% / RTL' : `↔ ${TEXT_EXPANSION_RTL_LABELS[mode]}`;
    rowSim.appendChild(
      createToggleActionPill(
        doc,
        label,
        mode !== 'off',
        'sim-text-expansion-rtl',
        'sim-text-expansion-rtl',
        callbacks.onCycleTextExpansionRtl,
      ),
    );
  }
  if (callbacks.onOpenMediaGallery) {
    const mediaBtn = createUiElement(doc, 'button', 'secondary-btn', '🖼️ Galeria Alt');
    mediaBtn.type = 'button';
    mediaBtn.setAttribute('data-focus-key', 'toolbar-media-gallery');
    applyControlHint(mediaBtn, 'toolbar-media-gallery');
    mediaBtn.addEventListener('click', callbacks.onOpenMediaGallery);
    rowSim.appendChild(mediaBtn);
  }
  if (callbacks.onOpenPaletteMatrix) {
    const palBtn = createUiElement(doc, 'button', 'secondary-btn', '🎨 Matriz Cores');
    palBtn.type = 'button';
    palBtn.setAttribute('data-focus-key', 'toolbar-palette-matrix');
    applyControlHint(palBtn, 'toolbar-palette-matrix');
    palBtn.addEventListener('click', callbacks.onOpenPaletteMatrix);
    rowSim.appendChild(palBtn);
  }

  const spacingLabel =
    state.textSpacingEnabled && state.clippedCount > 0
      ? `Espaçamento 1.4.12 (${state.clippedCount} recorte)`
      : 'Espaçamento 1.4.12';

  rowAssistive.append(
    createToggleActionPill(
      doc,
      'Rastrear Foco',
      state.focusTrackerEnabled,
      'sim-focus-tracker',
      'sim-focus-tracker',
      callbacks.onToggleFocusTracker,
    ),
    createToggleActionPill(
      doc,
      'Só Teclado',
      state.keyboardOnlyEnabled,
      'sim-keyboard-only',
      'sim-keyboard-only',
      callbacks.onToggleKeyboardOnly,
    ),
    createToggleActionPill(
      doc,
      'Auto SPA',
      state.spaWatchEnabled,
      'sim-spa-watch',
      'sim-spa-watch',
      callbacks.onToggleSpaWatch,
    ),
  );
  rowLayout.append(
    createToggleActionPill(
      doc,
      spacingLabel,
      state.textSpacingEnabled,
      'sim-text-spacing',
      'sim-text-spacing',
      callbacks.onToggleTextSpacing,
    ),
    createToggleActionPill(
      doc,
      'Reduzir Mov.',
      state.reducedMotionEnabled,
      'sim-reduced-motion',
      'sim-reduced-motion',
      callbacks.onToggleReducedMotion,
    ),
  );

  if (callbacks.onToggleMagnifier) {
    rowSim.appendChild(
      createToggleActionPill(
        doc,
        'Lupa 2×',
        Boolean(state.magnifierEnabled),
        'sim-magnifier',
        'sim-magnifier',
        callbacks.onToggleMagnifier,
      ),
    );
  }
  if (callbacks.onToggleVoiceControl) {
    rowAssistive.appendChild(
      createToggleActionPill(
        doc,
        'Voz (Voice)',
        Boolean(state.voiceControlEnabled),
        'sim-voice-control',
        'sim-voice-control',
        callbacks.onToggleVoiceControl,
      ),
    );
  }
  if (callbacks.onToggleScreenCurtain) {
    rowAssistive.appendChild(
      createToggleActionPill(
        doc,
        'Cortina Tela',
        Boolean(state.screenCurtainEnabled),
        'sim-screen-curtain',
        'sim-screen-curtain',
        callbacks.onToggleScreenCurtain,
      ),
    );
  }
  if (callbacks.onToggleMotorTremor) {
    rowAssistive.appendChild(
      createToggleActionPill(
        doc,
        'Tremor Motor',
        Boolean(state.motorTremorEnabled),
        'sim-motor-tremor',
        'sim-motor-tremor',
        callbacks.onToggleMotorTremor,
      ),
    );
  }
  if (callbacks.onToggleLiveRegionInspector) {
    rowAssistive.appendChild(
      createToggleActionPill(
        doc,
        'Monitor Live',
        Boolean(state.liveRegionInspectorEnabled),
        'sim-live-region',
        'sim-live-region',
        callbacks.onToggleLiveRegionInspector,
      ),
    );
  }
  if (callbacks.onToggleNarrator) {
    rowAssistive.appendChild(
      createToggleActionPill(
        doc,
        '🔊 Narrador (Voz)',
        Boolean(state.narratorEnabled),
        'sim-narrator',
        'sim-narrator',
        callbacks.onToggleNarrator,
      ),
    );
  }
  if (callbacks.onToggleTextZoom) {
    const zoomLabel =
      state.textZoomEnabled && (state.textZoomClippedCount ?? 0) > 0
        ? `Texto 200% (${state.textZoomClippedCount} recorte)`
        : 'Texto 200%';
    rowSim.appendChild(
      createToggleActionPill(
        doc,
        zoomLabel,
        Boolean(state.textZoomEnabled),
        'sim-text-zoom',
        'sim-text-zoom',
        callbacks.onToggleTextZoom,
      ),
    );
  }
  if (callbacks.onToggleForcedColors) {
    rowSim.appendChild(
      createToggleActionPill(
        doc,
        'Alto Contraste',
        Boolean(state.forcedColorsEnabled),
        'sim-forced-colors',
        'sim-forced-colors',
        callbacks.onToggleForcedColors,
      ),
    );
  }
  if (callbacks.onToggleKeyboardRecorder) {
    rowAssistive.appendChild(
      createToggleActionPill(
        doc,
        state.keyboardRecorderEnabled ? '⏹ Parar Gravação' : '⏺ Gravar Teclado',
        Boolean(state.keyboardRecorderEnabled),
        'sim-keyboard-recorder',
        'sim-keyboard-recorder',
        callbacks.onToggleKeyboardRecorder,
      ),
    );
  }
  if (callbacks.onToggleKeyboardSmoke) {
    rowAssistive.appendChild(
      createToggleActionPill(
        doc,
        '🧭 Smoke Test 60s',
        Boolean(state.keyboardSmokeEnabled),
        'sim-keyboard-smoke',
        'sim-keyboard-smoke',
        callbacks.onToggleKeyboardSmoke,
      ),
    );
  }
  if (callbacks.onToggleJourneyAccumulator) {
    rowAssistive.appendChild(
      createToggleActionPill(
        doc,
        state.journeyAccumulating ? '✓ Acumulando Jornada' : '+ Acumular Jornada',
        Boolean(state.journeyAccumulating),
        'sim-journey-accumulator',
        'sim-journey-accumulator',
        callbacks.onToggleJourneyAccumulator,
      ),
    );
  }

  const allToolEls: HTMLElement[] = [];
  for (const grp of [activeGroup.bodyEl, layoutGroup.bodyEl, assistiveGroup.bodyEl]) {
    for (const child of Array.from(grp.children)) {
      const el = child as HTMLElement;
      trackClick(el);
      allToolEls.push(el);
    }
  }
  const mostUsed = (state.mostUsedToolKeys ?? []).slice(0, 4);
  const favButtons: HTMLElement[] = [];
  for (const key of mostUsed) {
    const match = allToolEls.find((el) => el.getAttribute('data-focus-key') === key);
    if (!match || match.tagName !== 'BUTTON') {
      continue;
    }
    const quickBtn = createUiElement(doc, 'button', 'copy-btn', match.textContent || key);
    quickBtn.type = 'button';
    quickBtn.setAttribute('data-fav-tool-key', key);
    const srcHint = match.getAttribute('data-hint');
    const srcHintTitle = match.getAttribute('data-hint-title') || undefined;
    applyRawHint(
      quickBtn,
      srcHint || `Atalho rápido para ${match.textContent || key}.`,
      srcHintTitle || 'Ferramenta mais usada',
    );
    quickBtn.addEventListener('click', () => match.click());
    favButtons.push(quickBtn);
  }
  if (favButtons.length > 0) {
    favStrip.appendChild(createUiElement(doc, 'span', 'toolbar-group-label', '⭐ Mais usadas:'));
    for (const b of favButtons) {
      favStrip.appendChild(b);
    }
  } else {
    favStrip.style.display = 'none';
  }

  return simGroup.groupEl;
}

/**
 * Constrói a barra de ferramentas do painel organizada em grupos claros:
 * Auditoria, Camadas na página, Testar & Simular e Exportar.
 */
export function buildPanelToolbar(
  doc: Document,
  state: ToolbarState,
  callbacks: ToolbarCallbacks,
): HTMLElement {
  const toolbar = createUiElement(doc, 'div', 'toolbar');
  toolbar.setAttribute('role', 'region');
  toolbar.setAttribute('aria-label', 'Ferramentas e simuladores');
  toolbar.tabIndex = 0;
  const currentVisibility: OverlayVisibilityState = { ...state.visibilityState };

  const auditEl = buildAuditToolbarGroup(doc, state, callbacks);
  const { layersEl } = buildLayersAndExportGroups(doc, currentVisibility, callbacks);
  const simEl = buildSimulatorsToolbarGroup(doc, state, callbacks);

  // Os botões de Exportar ficam exclusivamente na QuickActionBar fixa (sem duplicação visual).
  toolbar.append(auditEl, layersEl, simEl);
  return toolbar;
}

/**
 * Alterna a visibilidade de um overlay via atalho `Alt+1..5`, retornando o novo estado e o anúncio.
 */
export function applyOverlayShortcutKey(
  key: string,
  current: OverlayVisibilityState,
): { nextState: OverlayVisibilityState; announcement: string } | null {
  const nextState: OverlayVisibilityState = { ...current };
  if (key === '1') {
    nextState.showKeyboardOrder = !nextState.showKeyboardOrder;
    return {
      nextState,
      announcement: `Ordem Tab ${nextState.showKeyboardOrder ? 'ativada' : 'desativada'}`,
    };
  }
  if (key === '2') {
    nextState.showIssueHighlights = !nextState.showIssueHighlights;
    return {
      nextState,
      announcement: `Destaques de erro ${nextState.showIssueHighlights ? 'ativados' : 'desativados'}`,
    };
  }
  if (key === '3') {
    nextState.showScreenReaderBadges = !nextState.showScreenReaderBadges;
    return {
      nextState,
      announcement: `Etiquetas de leitor de tela ${nextState.showScreenReaderBadges ? 'ativadas' : 'desativadas'}`,
    };
  }
  if (key === '4') {
    nextState.showLandmarksAndHeadings = !nextState.showLandmarksAndHeadings;
    return {
      nextState,
      announcement: `Landmarks/H1-H6 ${nextState.showLandmarksAndHeadings ? 'ativados' : 'desativados'}`,
    };
  }
  if (key === '5') {
    nextState.showTargetAreas = !nextState.showTargetAreas;
    return {
      nextState,
      announcement: `Áreas de alvo ${nextState.showTargetAreas ? 'ativadas' : 'desativadas'}`,
    };
  }
  return null;
}
