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
import { applyControlHint, HINT_DISPLAY_MODE_LABELS, PanelHintKey } from './panel-hints';
import { VIEWPORT_SIMULATION_LABELS } from './viewport-simulator';
import { VISION_SIMULATION_LABELS } from './vision-simulator';

export {
  buildComparisonBanner,
  buildDynamicFocusBanner,
  buildDynamicStateBanner,
  buildInspectorBanner,
  buildScopeBanner,
  type InspectorBannerCallbacks,
};

export interface ToolbarState {
  visibilityState: OverlayVisibilityState;
  visionMode: VisionSimulationMode;
  viewportMode: ViewportSimulationMode;
  keyboardOnlyEnabled: boolean;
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
  includeAAA?: boolean;
  exportLocale?: ReportLocale;
  complianceProfile?: ComplianceProfileId;
  hintMode?: HintDisplayMode;
  clippedCount: number;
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
  onCompareFile: (file: File) => void;
  onVisibilityChange: (nextState: OverlayVisibilityState) => void;
  onVisionModeChange: (mode: VisionSimulationMode) => void;
  onViewportModeChange: (mode: ViewportSimulationMode) => void;
  onToggleKeyboardOnly: () => void;
  onRunDynamicFocusTest: () => void;
  onRunDynamicStateAudit?: () => void;
  onToggleFocusTracker: () => void;
  onToggleTextSpacing: () => void;
  onToggleReducedMotion: () => void;
  onToggleSpaWatch: () => void;
  onToggleMagnifier?: () => void;
  onToggleVoiceControl?: () => void;
  onToggleScreenCurtain?: () => void;
  onToggleMotorTremor?: () => void;
  onToggleLiveRegionInspector?: () => void;
  onToggleIncludeAaa?: () => void;
  onExportLocaleChange?: (locale: ReportLocale) => void;
  onComplianceProfileChange?: (profile: ComplianceProfileId) => void;
  onHintModeChange?: (mode: HintDisplayMode) => void;
}

function createOverlayToggle(
  doc: Document,
  labelText: string,
  checked: boolean,
  focusKey: string,
  hintKey: PanelHintKey,
  onChange: (isChecked: boolean) => void,
): HTMLLabelElement {
  const label = createUiElement(doc, 'label', 'toggle-label');
  applyControlHint(label, hintKey);
  const checkbox = createUiElement(doc, 'input');
  checkbox.type = 'checkbox';
  checkbox.checked = checked;
  checkbox.setAttribute('data-focus-key', focusKey);
  applyControlHint(checkbox, hintKey);
  checkbox.addEventListener('change', () => onChange(checkbox.checked));
  label.appendChild(checkbox);
  label.appendChild(doc.createTextNode(labelText));
  return label;
}

function createToggleActionPill(
  doc: Document,
  labelText: string,
  active: boolean,
  focusKey: string,
  hintKey: PanelHintKey,
  onClick: () => void,
): HTMLButtonElement {
  const btn = createUiElement(doc, 'button', `filter-pill ${active ? 'active' : ''}`, labelText);
  btn.type = 'button';
  btn.setAttribute('aria-pressed', String(active));
  btn.setAttribute('data-focus-key', focusKey);
  applyControlHint(btn, hintKey);
  btn.addEventListener('click', onClick);
  return btn;
}

function createToolbarGroup(
  doc: Document,
  title: string,
): { groupEl: HTMLElement; bodyEl: HTMLElement } {
  const groupEl = createUiElement(doc, 'div', 'toolbar-group');
  groupEl.appendChild(createUiElement(doc, 'span', 'toolbar-group-label', title));
  const bodyEl = createUiElement(doc, 'div', 'toolbar-row');
  groupEl.appendChild(bodyEl);
  return { groupEl, bodyEl };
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
  const currentVisibility: OverlayVisibilityState = { ...state.visibilityState };

  // Grupo 1: Auditoria & Padrão
  const auditGroup = createToolbarGroup(doc, 'Auditoria');
  const rowAudit = auditGroup.bodyEl;

  const revalidateBtn = createUiElement(doc, 'button', 'action-btn', 'Revalidar');
  revalidateBtn.type = 'button';
  revalidateBtn.setAttribute('data-focus-key', 'toolbar-revalidate');
  applyControlHint(revalidateBtn, 'toolbar-revalidate');
  revalidateBtn.addEventListener('click', callbacks.onRevalidate);
  rowAudit.appendChild(revalidateBtn);

  const pickerBtn = createUiElement(
    doc,
    'button',
    `secondary-btn ${state.pickerActive ? 'active-preview-btn' : ''}`,
    state.pickerActive ? 'Cancelar insp.' : 'Inspecionar',
  );
  pickerBtn.type = 'button';
  pickerBtn.setAttribute('aria-pressed', String(state.pickerActive));
  pickerBtn.setAttribute('data-focus-key', 'toolbar-picker');
  applyControlHint(pickerBtn, 'toolbar-picker');
  pickerBtn.addEventListener('click', callbacks.onTogglePicker);
  rowAudit.appendChild(pickerBtn);

  const compareFileInput = createUiElement(doc, 'input');
  compareFileInput.type = 'file';
  compareFileInput.accept = '.json,application/json';
  compareFileInput.style.display = 'none';
  compareFileInput.addEventListener('change', () => {
    const selected = compareFileInput.files?.[0];
    if (selected) {
      callbacks.onCompareFile(selected);
    }
    compareFileInput.value = '';
  });

  const compareJsonBtn = createUiElement(doc, 'button', 'secondary-btn', 'Comparar JSON');
  compareJsonBtn.type = 'button';
  compareJsonBtn.setAttribute('data-focus-key', 'toolbar-compare-json');
  applyControlHint(compareJsonBtn, 'toolbar-compare-json');
  compareJsonBtn.addEventListener('click', () => compareFileInput.click());
  rowAudit.appendChild(compareJsonBtn);
  rowAudit.appendChild(compareFileInput);

  if (callbacks.onToggleIncludeAaa) {
    rowAudit.appendChild(
      createToggleActionPill(
        doc,
        'Nível AAA',
        Boolean(state.includeAAA),
        'sim-include-aaa',
        'sim-include-aaa',
        callbacks.onToggleIncludeAaa,
      ),
    );
  }

  if (callbacks.onComplianceProfileChange) {
    const profLabel = createUiElement(doc, 'label', 'vision-label', 'Perfil:');
    applyControlHint(profLabel, 'toolbar-profile-select');
    const profSelect = createUiElement(doc, 'select', 'vision-select');
    profSelect.setAttribute('aria-label', 'Perfil de conformidade');
    profSelect.setAttribute('data-focus-key', 'toolbar-profile-select');
    applyControlHint(profSelect, 'toolbar-profile-select');
    const profiles: Array<{ id: ComplianceProfileId; label: string }> = [
      { id: 'emag-3.1', label: 'WCAG 2.2 + eMAG 3.1' },
      { id: 'en-301-549', label: 'EN 301 549 (UE)' },
      { id: 'rgaa-4.1', label: 'RGAA 4.1 (FR)' },
      { id: 'wcag22-aa', label: 'WCAG 2.2 AA' },
      { id: 'wcag22-aaa', label: 'WCAG 2.2 AAA' },
    ];
    for (const prof of profiles) {
      const opt = createUiElement(doc, 'option', '', prof.label);
      opt.value = prof.id;
      opt.selected = prof.id === (state.complianceProfile ?? 'emag-3.1');
      profSelect.appendChild(opt);
    }
    profSelect.addEventListener('change', () =>
      callbacks.onComplianceProfileChange?.(profSelect.value as ComplianceProfileId),
    );
    profLabel.appendChild(profSelect);
    rowAudit.appendChild(profLabel);
  }

  if (callbacks.onExportLocaleChange) {
    const langLabel = createUiElement(doc, 'label', 'vision-label', 'Idioma:');
    applyControlHint(langLabel, 'toolbar-locale-select');
    const langSelect = createUiElement(doc, 'select', 'vision-select');
    langSelect.setAttribute('aria-label', 'Idioma dos relatórios exportados');
    langSelect.setAttribute('data-focus-key', 'toolbar-locale-select');
    applyControlHint(langSelect, 'toolbar-locale-select');
    const locales: Array<{ id: ReportLocale; label: string }> = [
      { id: 'pt-BR', label: 'Português (BR)' },
      { id: 'en', label: 'English' },
      { id: 'es', label: 'Español' },
    ];
    for (const loc of locales) {
      const opt = createUiElement(doc, 'option', '', loc.label);
      opt.value = loc.id;
      opt.selected = loc.id === (state.exportLocale ?? 'pt-BR');
      langSelect.appendChild(opt);
    }
    langSelect.addEventListener('change', () =>
      callbacks.onExportLocaleChange?.(langSelect.value as ReportLocale),
    );
    langLabel.appendChild(langSelect);
    rowAudit.appendChild(langLabel);
  }

  if (callbacks.onHintModeChange) {
    const hintLabel = createUiElement(doc, 'label', 'vision-label', 'Hints:');
    applyControlHint(hintLabel, 'toolbar-hints-select');
    const hintSelect = createUiElement(doc, 'select', 'vision-select');
    hintSelect.setAttribute('aria-label', 'Modo de exibição dos hints');
    hintSelect.setAttribute('data-focus-key', 'toolbar-hints-select');
    applyControlHint(hintSelect, 'toolbar-hints-select');
    const hintModes: HintDisplayMode[] = ['auto-3s', 'off', 'sticky'];
    for (const mode of hintModes) {
      const opt = createUiElement(doc, 'option', '', HINT_DISPLAY_MODE_LABELS[mode]);
      opt.value = mode;
      opt.selected = mode === (state.hintMode ?? 'auto-3s');
      hintSelect.appendChild(opt);
    }
    hintSelect.addEventListener('change', () =>
      callbacks.onHintModeChange?.(hintSelect.value as HintDisplayMode),
    );
    hintLabel.appendChild(hintSelect);
    rowAudit.appendChild(hintLabel);
  }

  // Grupo 2: Camadas visuais na página
  const layersGroup = createToolbarGroup(doc, 'Camadas na página (Alt+1–5)');
  const rowLayers = layersGroup.bodyEl;
  rowLayers.appendChild(
    createOverlayToggle(
      doc,
      'Ordem Tab',
      currentVisibility.showKeyboardOrder,
      'overlay-tab',
      'overlay-tab',
      (val) => {
        currentVisibility.showKeyboardOrder = val;
        callbacks.onVisibilityChange({ ...currentVisibility });
      },
    ),
  );
  rowLayers.appendChild(
    createOverlayToggle(
      doc,
      'Destaques Erro',
      currentVisibility.showIssueHighlights,
      'overlay-issues',
      'overlay-issues',
      (val) => {
        currentVisibility.showIssueHighlights = val;
        callbacks.onVisibilityChange({ ...currentVisibility });
      },
    ),
  );
  rowLayers.appendChild(
    createOverlayToggle(
      doc,
      'Leitor de Tela',
      currentVisibility.showScreenReaderBadges,
      'overlay-sr',
      'overlay-sr',
      (val) => {
        currentVisibility.showScreenReaderBadges = val;
        callbacks.onVisibilityChange({ ...currentVisibility });
      },
    ),
  );
  rowLayers.appendChild(
    createOverlayToggle(
      doc,
      'Landmarks/H1-H6',
      Boolean(currentVisibility.showLandmarksAndHeadings),
      'overlay-landmarks',
      'overlay-landmarks',
      (val) => {
        currentVisibility.showLandmarksAndHeadings = val;
        callbacks.onVisibilityChange({ ...currentVisibility });
      },
    ),
  );
  rowLayers.appendChild(
    createOverlayToggle(
      doc,
      'Áreas Alvo',
      Boolean(currentVisibility.showTargetAreas),
      'overlay-targets',
      'overlay-targets',
      (val) => {
        currentVisibility.showTargetAreas = val;
        callbacks.onVisibilityChange({ ...currentVisibility });
      },
    ),
  );

  // Grupo 3: Testes interativos & Simuladores
  const simGroup = createToolbarGroup(doc, 'Testar & Simular');
  const rowSim = simGroup.bodyEl;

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
  rowSim.appendChild(focusTestBtn);

  if (callbacks.onRunDynamicStateAudit) {
    const stateTestBtn = createUiElement(doc, 'button', 'secondary-btn', 'Testar Estados');
    stateTestBtn.type = 'button';
    stateTestBtn.setAttribute('data-focus-key', 'toolbar-dynamic-states-test');
    applyControlHint(stateTestBtn, 'toolbar-dynamic-states-test');
    stateTestBtn.addEventListener('click', callbacks.onRunDynamicStateAudit);
    rowSim.appendChild(stateTestBtn);
  }

  const spacingLabel =
    state.textSpacingEnabled && state.clippedCount > 0
      ? `Espaçamento 1.4.12 (${state.clippedCount} recorte)`
      : 'Espaçamento 1.4.12';

  rowSim.appendChild(
    createToggleActionPill(
      doc,
      'Rastrear Foco',
      state.focusTrackerEnabled,
      'sim-focus-tracker',
      'sim-focus-tracker',
      callbacks.onToggleFocusTracker,
    ),
  );
  rowSim.appendChild(
    createToggleActionPill(
      doc,
      'Só Teclado',
      state.keyboardOnlyEnabled,
      'sim-keyboard-only',
      'sim-keyboard-only',
      callbacks.onToggleKeyboardOnly,
    ),
  );
  rowSim.appendChild(
    createToggleActionPill(
      doc,
      spacingLabel,
      state.textSpacingEnabled,
      'sim-text-spacing',
      'sim-text-spacing',
      callbacks.onToggleTextSpacing,
    ),
  );
  rowSim.appendChild(
    createToggleActionPill(
      doc,
      'Reduzir Mov.',
      state.reducedMotionEnabled,
      'sim-reduced-motion',
      'sim-reduced-motion',
      callbacks.onToggleReducedMotion,
    ),
  );
  rowSim.appendChild(
    createToggleActionPill(
      doc,
      'Auto SPA',
      state.spaWatchEnabled,
      'sim-spa-watch',
      'sim-spa-watch',
      callbacks.onToggleSpaWatch,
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
    rowSim.appendChild(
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
    rowSim.appendChild(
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
    rowSim.appendChild(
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
    rowSim.appendChild(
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

  // Grupo 4: Exportar relatórios
  const exportGroup = createToolbarGroup(doc, 'Exportar');
  const rowExport = exportGroup.bodyEl;
  const exportButtons: Array<{
    label: string;
    key: PanelHintKey;
    focusKey: string;
    handler: () => void;
  }> = [
    {
      label: 'HTML',
      key: 'toolbar-export-html',
      focusKey: 'export-html',
      handler: callbacks.onExportHtml,
    },
    ...(callbacks.onExportEvidenceZip
      ? [
          {
            label: 'ZIP Evidência',
            key: 'toolbar-export-evidence-zip' as PanelHintKey,
            focusKey: 'export-evidence-zip',
            handler: callbacks.onExportEvidenceZip,
          },
        ]
      : []),
    {
      label: 'CSV',
      key: 'toolbar-export-csv',
      focusKey: 'export-csv',
      handler: callbacks.onExportCsv,
    },
    {
      label: 'JSON',
      key: 'toolbar-export-json',
      focusKey: 'export-json',
      handler: callbacks.onExportJson,
    },
    {
      label: 'SARIF',
      key: 'toolbar-export-sarif',
      focusKey: 'export-sarif',
      handler: callbacks.onExportSarif,
    },
    {
      label: 'VPAT',
      key: 'toolbar-export-vpat',
      focusKey: 'export-vpat',
      handler: callbacks.onExportVpat,
    },
    ...(callbacks.onExportEarl
      ? [
          {
            label: 'EARL',
            key: 'toolbar-export-earl' as PanelHintKey,
            focusKey: 'export-earl',
            handler: callbacks.onExportEarl,
          },
        ]
      : []),
  ];
  for (const item of exportButtons) {
    const btn = createUiElement(doc, 'button', 'secondary-btn', item.label);
    btn.type = 'button';
    btn.setAttribute('data-focus-key', `toolbar-${item.focusKey}`);
    applyControlHint(btn, item.key);
    btn.addEventListener('click', item.handler);
    rowExport.appendChild(btn);
  }

  toolbar.append(auditGroup.groupEl, layersGroup.groupEl, simGroup.groupEl, exportGroup.groupEl);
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
