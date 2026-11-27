import {
  AuditComparisonResult,
  InspectedElementSummary,
  OverlayVisibilityState,
  VisionSimulationMode,
} from '../types/audit';
import { copyTextWithFeedback, createUiElement } from './panel-filter-bar';
import { VISION_SIMULATION_LABELS } from './vision-simulator';

export interface ToolbarState {
  visibilityState: OverlayVisibilityState;
  visionMode: VisionSimulationMode;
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
  onCompareFile: (file: File) => void;
  onVisibilityChange: (nextState: OverlayVisibilityState) => void;
  onVisionModeChange: (mode: VisionSimulationMode) => void;
  onToggleFocusTracker: () => void;
  onToggleTextSpacing: () => void;
  onToggleReducedMotion: () => void;
  onToggleSpaWatch: () => void;
}

export interface InspectorBannerCallbacks {
  onScopeToElement: (element: Element) => void;
  onClear: () => void;
  onAnnounce?: (message: string) => void;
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

function formatDelta(delta: number): string {
  return delta > 0 ? `+${delta}` : String(delta);
}

/**
 * Constrói o banner de comparação Antes × Depois (ou erro de leitura) no topo do painel.
 */
export function buildComparisonBanner(
  doc: Document,
  comparisonResult: AuditComparisonResult | null,
  comparisonError: string | null,
  onClear: () => void,
): HTMLElement {
  const banner = createUiElement(
    doc,
    'div',
    `comparison-banner ${comparisonError ? 'comparison-error' : ''}`,
  );

  const header = createUiElement(doc, 'div', 'comparison-header');
  const title = comparisonError
    ? 'Erro ao comparar relatório JSON'
    : `Comparação com base (${comparisonResult?.baselineAuditedAtIso.slice(0, 19).replace('T', ' ') || ''})`;
  header.appendChild(createUiElement(doc, 'strong', '', title));

  const clearBtn = createUiElement(doc, 'button', 'copy-btn', '×');
  clearBtn.type = 'button';
  clearBtn.setAttribute('aria-label', 'Limpar comparação');
  clearBtn.setAttribute('data-focus-key', 'clear-comparison');
  clearBtn.addEventListener('click', onClear);
  header.appendChild(clearBtn);
  banner.appendChild(header);

  if (comparisonError) {
    banner.appendChild(createUiElement(doc, 'div', 'card-desc', comparisonError));
    return banner;
  }

  if (comparisonResult) {
    const metrics = createUiElement(doc, 'div', 'comparison-metrics');
    metrics.appendChild(
      createUiElement(
        doc,
        'span',
        'pill pill-ok',
        `Resolvidos: ${comparisonResult.resolvedIssues.length}`,
      ),
    );
    metrics.appendChild(
      createUiElement(
        doc,
        'span',
        `pill ${comparisonResult.newIssues.length > 0 ? 'pill-error' : 'pill-ok'}`,
        `Novos: ${comparisonResult.newIssues.length}`,
      ),
    );
    metrics.appendChild(
      createUiElement(
        doc,
        'span',
        'pill pill-count',
        `Pendentes: ${comparisonResult.persistingIssues.length}`,
      ),
    );
    metrics.appendChild(
      createUiElement(
        doc,
        'span',
        'pill pill-count',
        `Δ Erros: ${formatDelta(comparisonResult.errorDelta)} · Δ Avisos: ${formatDelta(comparisonResult.warningDelta)}`,
      ),
    );
    banner.appendChild(metrics);
  }

  return banner;
}

/**
 * Constrói o banner indicando que a auditoria atual está restrita a um container específico.
 */
export function buildScopeBanner(
  doc: Document,
  scopeSelector: string,
  onClearScope: () => void,
): HTMLElement {
  const banner = createUiElement(doc, 'div', 'scope-banner');
  const info = createUiElement(doc, 'div', 'scope-banner-text');
  info.appendChild(createUiElement(doc, 'strong', '', 'Escopo ativo: '));
  info.appendChild(createUiElement(doc, 'code', '', scopeSelector));
  banner.appendChild(info);

  const clearBtn = createUiElement(doc, 'button', 'copy-btn', 'Auditar página toda');
  clearBtn.type = 'button';
  clearBtn.setAttribute('data-focus-key', 'clear-scope');
  clearBtn.addEventListener('click', onClearScope);
  banner.appendChild(clearBtn);
  return banner;
}

/**
 * Constrói o card de resumo de acessibilidade para um elemento selecionado pelo modo Inspecionar.
 */
export function buildInspectorBanner(
  doc: Document,
  summary: InspectedElementSummary,
  callbacks: InspectorBannerCallbacks,
): HTMLElement {
  const banner = createUiElement(doc, 'div', 'inspector-banner');
  const header = createUiElement(doc, 'div', 'comparison-header');
  header.appendChild(
    createUiElement(doc, 'strong', '', `Elemento inspecionado: <${summary.tagName}>`),
  );

  const closeBtn = createUiElement(doc, 'button', 'copy-btn', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Fechar inspetor de elemento');
  closeBtn.setAttribute('data-focus-key', 'close-inspector');
  closeBtn.addEventListener('click', callbacks.onClear);
  header.appendChild(closeBtn);
  banner.appendChild(header);

  const details = createUiElement(
    doc,
    'div',
    'card-desc',
    `role=${summary.role} · Nome="${summary.accessibleName || '(vazio)'}" · Foco=${summary.isFocusable ? 'Sim' : 'Não'}${summary.tabIndex !== null ? ` (tabindex=${summary.tabIndex})` : ''}`,
  );
  banner.appendChild(details);

  if (summary.contrastRatio !== undefined && summary.requiredRatio !== undefined) {
    const contrastOk = summary.contrastRatio >= summary.requiredRatio;
    banner.appendChild(
      createUiElement(
        doc,
        'div',
        'card-desc',
        `Contraste: ${summary.contrastRatio.toFixed(2)}:1 (mín. ${summary.requiredRatio.toFixed(1)}:1 — ${contrastOk ? 'OK' : 'Falha'}) · ${summary.foregroundHex} / ${summary.backgroundHex}`,
      ),
    );
  }

  if (summary.ariaAttributes.length > 0) {
    const ariaText = summary.ariaAttributes.map((a) => `${a.name}="${a.value}"`).join(' · ');
    banner.appendChild(createUiElement(doc, 'div', 'card-desc', `ARIA: ${ariaText}`));
  }

  const actions = createUiElement(doc, 'div', 'toolbar-row');
  const scopeBtn = createUiElement(doc, 'button', 'copy-btn', 'Auditar só este bloco');
  scopeBtn.type = 'button';
  scopeBtn.setAttribute('data-focus-key', 'scope-to-inspected');
  scopeBtn.addEventListener('click', () => callbacks.onScopeToElement(summary.elementRef));
  actions.appendChild(scopeBtn);

  const copyBtn = createUiElement(doc, 'button', 'copy-btn', 'Copiar seletor');
  copyBtn.type = 'button';
  copyBtn.setAttribute('data-focus-key', 'copy-inspected-selector');
  copyBtn.addEventListener('click', () =>
    copyTextWithFeedback(
      doc,
      copyBtn,
      summary.selector,
      'Copiar seletor',
      'Seletor do elemento inspecionado copiado.',
      callbacks.onAnnounce,
    ),
  );
  actions.appendChild(copyBtn);
  banner.appendChild(actions);

  return banner;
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

  const row3 = createUiElement(doc, 'div', 'toolbar-row');
  const visionLabel = createUiElement(doc, 'label', 'vision-label', 'Visão:');
  const visionSelect = createUiElement(doc, 'select', 'vision-select');
  visionSelect.setAttribute('aria-label', 'Simulador de visão');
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

  const spacingLabel =
    state.textSpacingEnabled && state.clippedCount > 0
      ? `Espaçamento 1.4.12 (${state.clippedCount} recorte)`
      : 'Espaçamento 1.4.12';

  row3.appendChild(
    createToggleActionPill(
      doc,
      'Rastrear Foco',
      state.focusTrackerEnabled,
      'sim-focus-tracker',
      callbacks.onToggleFocusTracker,
    ),
  );
  row3.appendChild(
    createToggleActionPill(
      doc,
      spacingLabel,
      state.textSpacingEnabled,
      'sim-text-spacing',
      callbacks.onToggleTextSpacing,
    ),
  );
  row3.appendChild(
    createToggleActionPill(
      doc,
      'Reduzir Mov.',
      state.reducedMotionEnabled,
      'sim-reduced-motion',
      callbacks.onToggleReducedMotion,
    ),
  );
  row3.appendChild(
    createToggleActionPill(
      doc,
      'Auto SPA',
      state.spaWatchEnabled,
      'sim-spa-watch',
      callbacks.onToggleSpaWatch,
    ),
  );

  toolbar.appendChild(row1);
  toolbar.appendChild(row2);
  toolbar.appendChild(row3);
  return toolbar;
}

/**
 * Alterna a visibilidade de um overlay via atalho `Alt+1..4`, retornando o novo estado e o anúncio.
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
  return null;
}
