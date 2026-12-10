import {
  OverlayVisibilityState,
  ViewportSimulationMode,
  VisionSimulationMode,
} from '../types/audit';
import {
  buildComparisonBanner,
  buildDynamicFocusBanner,
  buildInspectorBanner,
  buildScopeBanner,
  type InspectorBannerCallbacks,
} from './panel-banners';
import { createUiElement } from './panel-filter-bar';
import { VIEWPORT_SIMULATION_LABELS } from './viewport-simulator';
import { VISION_SIMULATION_LABELS } from './vision-simulator';

export {
  buildComparisonBanner,
  buildDynamicFocusBanner,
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
  onCompareFile: (file: File) => void;
  onVisibilityChange: (nextState: OverlayVisibilityState) => void;
  onVisionModeChange: (mode: VisionSimulationMode) => void;
  onViewportModeChange: (mode: ViewportSimulationMode) => void;
  onToggleKeyboardOnly: () => void;
  onRunDynamicFocusTest: () => void;
  onToggleFocusTracker: () => void;
  onToggleTextSpacing: () => void;
  onToggleReducedMotion: () => void;
  onToggleSpaWatch: () => void;
}

function createOverlayToggle(
  doc: Document,
  labelText: string,
  checked: boolean,
  focusKey: string,
  onChange: (isChecked: boolean) => void,
): HTMLLabelElement {
  const label = createUiElement(doc, 'label', 'toggle-label');
  const checkbox = createUiElement(doc, 'input');
  checkbox.type = 'checkbox';
  checkbox.checked = checked;
  checkbox.setAttribute('data-focus-key', focusKey);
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
  onClick: () => void,
): HTMLButtonElement {
  const btn = createUiElement(doc, 'button', `filter-pill ${active ? 'active' : ''}`, labelText);
  btn.type = 'button';
  btn.setAttribute('aria-pressed', String(active));
  btn.setAttribute('data-focus-key', focusKey);
  btn.addEventListener('click', onClick);
  return btn;
}

/**
 * Constrói a barra de ferramentas do painel com ações de auditoria, inspetor, exportação, overlays e simuladores.
 */
export function buildPanelToolbar(
  doc: Document,
  state: ToolbarState,
  callbacks: ToolbarCallbacks,
): HTMLElement {
  const toolbar = createUiElement(doc, 'div', 'toolbar');
  const currentVisibility: OverlayVisibilityState = { ...state.visibilityState };

  const row1 = createUiElement(doc, 'div', 'toolbar-row');
  const revalidateBtn = createUiElement(doc, 'button', 'action-btn', 'Revalidar');
  revalidateBtn.type = 'button';
  revalidateBtn.setAttribute('data-focus-key', 'toolbar-revalidate');
  revalidateBtn.addEventListener('click', callbacks.onRevalidate);
  row1.appendChild(revalidateBtn);

  const pickerBtn = createUiElement(
    doc,
    'button',
    `secondary-btn ${state.pickerActive ? 'active-preview-btn' : ''}`,
    state.pickerActive ? 'Cancelar insp.' : 'Inspecionar',
  );
  pickerBtn.type = 'button';
  pickerBtn.setAttribute('aria-pressed', String(state.pickerActive));
  pickerBtn.setAttribute('data-focus-key', 'toolbar-picker');
  pickerBtn.addEventListener('click', callbacks.onTogglePicker);
  row1.appendChild(pickerBtn);

  const exportButtons: Array<{ label: string; key: string; handler: () => void }> = [
    { label: 'HTML', key: 'export-html', handler: callbacks.onExportHtml },
    { label: 'CSV', key: 'export-csv', handler: callbacks.onExportCsv },
    { label: 'JSON', key: 'export-json', handler: callbacks.onExportJson },
    { label: 'SARIF', key: 'export-sarif', handler: callbacks.onExportSarif },
    { label: 'VPAT', key: 'export-vpat', handler: callbacks.onExportVpat },
  ];
  for (const item of exportButtons) {
    const btn = createUiElement(doc, 'button', 'secondary-btn', item.label);
    btn.type = 'button';
    btn.setAttribute('data-focus-key', `toolbar-${item.key}`);
    btn.addEventListener('click', item.handler);
    row1.appendChild(btn);
  }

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
  compareJsonBtn.addEventListener('click', () => compareFileInput.click());
  row1.appendChild(compareJsonBtn);
  row1.appendChild(compareFileInput);

  const row2 = createUiElement(doc, 'div', 'toolbar-row');
  row2.appendChild(
    createOverlayToggle(
      doc,
      'Ordem Tab',
      currentVisibility.showKeyboardOrder,
      'overlay-tab',
      (val) => {
        currentVisibility.showKeyboardOrder = val;
        callbacks.onVisibilityChange({ ...currentVisibility });
      },
    ),
  );
  row2.appendChild(
    createOverlayToggle(
      doc,
      'Destaques Erro',
      currentVisibility.showIssueHighlights,
      'overlay-issues',
      (val) => {
        currentVisibility.showIssueHighlights = val;
        callbacks.onVisibilityChange({ ...currentVisibility });
      },
    ),
  );
  row2.appendChild(
    createOverlayToggle(
      doc,
      'Leitor de Tela',
      currentVisibility.showScreenReaderBadges,
      'overlay-sr',
      (val) => {
        currentVisibility.showScreenReaderBadges = val;
        callbacks.onVisibilityChange({ ...currentVisibility });
      },
    ),
  );
  row2.appendChild(
    createOverlayToggle(
      doc,
      'Landmarks/H1-H6',
      Boolean(currentVisibility.showLandmarksAndHeadings),
      'overlay-landmarks',
      (val) => {
        currentVisibility.showLandmarksAndHeadings = val;
        callbacks.onVisibilityChange({ ...currentVisibility });
      },
    ),
  );
  row2.appendChild(
    createOverlayToggle(
      doc,
      'Áreas Alvo',
      Boolean(currentVisibility.showTargetAreas),
      'overlay-targets',
      (val) => {
        currentVisibility.showTargetAreas = val;
        callbacks.onVisibilityChange({ ...currentVisibility });
      },
    ),
  );

  const row3 = createUiElement(doc, 'div', 'toolbar-row');
  const visionLabel = createUiElement(doc, 'label', 'vision-label', 'Visão:');
  const visionSelect = createUiElement(doc, 'select', 'vision-select');
  visionSelect.setAttribute('aria-label', 'Simulador de visão e contraste');
  visionSelect.setAttribute('data-focus-key', 'toolbar-vision-select');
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
  row3.appendChild(visionLabel);

  const viewportLabel = createUiElement(doc, 'label', 'vision-label', 'Tela:');
  const viewportSelect = createUiElement(doc, 'select', 'vision-select');
  viewportSelect.setAttribute('aria-label', 'Simulador de zoom e viewport');
  viewportSelect.setAttribute('data-focus-key', 'toolbar-viewport-select');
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
  row3.appendChild(viewportLabel);

  const spacingLabel =
    state.textSpacingEnabled && state.clippedCount > 0
      ? `Espaçamento 1.4.12 (${state.clippedCount} recorte)`
      : 'Espaçamento 1.4.12';

  const row4 = createUiElement(doc, 'div', 'toolbar-row');
  row4.appendChild(
    createToggleActionPill(
      doc,
      'Rastrear Foco',
      state.focusTrackerEnabled,
      'sim-focus-tracker',
      callbacks.onToggleFocusTracker,
    ),
  );
  row4.appendChild(
    createToggleActionPill(
      doc,
      'Só Teclado',
      state.keyboardOnlyEnabled,
      'sim-keyboard-only',
      callbacks.onToggleKeyboardOnly,
    ),
  );

  const focusTestBtn = createUiElement(doc, 'button', 'secondary-btn', 'Testar Foco');
  focusTestBtn.type = 'button';
  focusTestBtn.setAttribute('data-focus-key', 'toolbar-dynamic-focus-test');
  focusTestBtn.addEventListener('click', callbacks.onRunDynamicFocusTest);
  row4.appendChild(focusTestBtn);

  row4.appendChild(
    createToggleActionPill(
      doc,
      spacingLabel,
      state.textSpacingEnabled,
      'sim-text-spacing',
      callbacks.onToggleTextSpacing,
    ),
  );
  row4.appendChild(
    createToggleActionPill(
      doc,
      'Reduzir Mov.',
      state.reducedMotionEnabled,
      'sim-reduced-motion',
      callbacks.onToggleReducedMotion,
    ),
  );
  row4.appendChild(
    createToggleActionPill(
      doc,
      'Auto SPA',
      state.spaWatchEnabled,
      'sim-spa-watch',
      callbacks.onToggleSpaWatch,
    ),
  );

  toolbar.append(row1, row2, row3, row4);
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
