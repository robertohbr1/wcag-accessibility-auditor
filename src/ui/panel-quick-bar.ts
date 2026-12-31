import type { ReportExportFormat } from './panel-chrome';
import { createUiElement } from './panel-filter-bar';
import { applyControlHint, applyRawHint, type PanelHintKey } from './panel-hints';
import type { ValidationPresetId } from './panel-layout-preferences';
import type { AuditableRegionOption } from './panel-region-scope';
import type { ToolbarState } from './panel-toolbar-builder';
import { VIEWPORT_SIMULATION_LABELS } from './viewport-simulator';
import { VISION_SIMULATION_LABELS } from './vision-simulator';
import { PAGE_TYPE_PRESETS, type PageTypePresetId } from './page-type-presets';
import { TEXT_EXPANSION_RTL_LABELS } from './text-expansion-rtl-simulator';

export interface QuickActionBarOptions {
  pickerActive: boolean;
  regions?: AuditableRegionOption[];
  activeScopeSelector?: string;
  onSelectRegionScope?: (element: Element | null) => void;
  onRevalidate: () => void;
  onTogglePicker: () => void;
  onExport: (format: ReportExportFormat) => void;
  onCopyShortSummary?: () => void;
  onExportAnnotatedMap?: () => void;
  onOpenSuppressionCalibrator?: () => void;
  onStartOnboardingTour?: () => void;
  onExportTeamConfig?: () => void;
  onImportTeamConfig?: (file: File) => void;
  onStartGuidedWorkflow?: () => void;
  onApplyPreset: (presetId: ValidationPresetId) => void;
  onApplyPageTypePreset?: (presetId: PageTypePresetId) => void;
  onResetSimulators: () => void;
  onOpenCommandPalette: () => void;
  hasBaseline?: boolean;
  onToggleBaseline?: () => void;
  inViewportCount?: number;
  onlyInViewportActive?: boolean;
  onToggleOnlyInViewport?: () => void;
}

const PRIMARY_EXPORTS: ReadonlyArray<{
  format: ReportExportFormat;
  label: string;
  hintKey: PanelHintKey;
}> = [
  { format: 'html', label: 'Relatório HTML', hintKey: 'toolbar-export-html' },
  { format: 'evidence-zip', label: 'ZIP Evidências', hintKey: 'toolbar-export-evidence-zip' },
  { format: 'csv', label: 'Planilha CSV', hintKey: 'toolbar-export-csv' },
  { format: 'json', label: 'Dados JSON', hintKey: 'toolbar-export-json' },
];

const ADVANCED_EXPORTS: ReadonlyArray<{
  format: ReportExportFormat;
  label: string;
  hintKey: PanelHintKey;
}> = [
  { format: 'sarif', label: 'SARIF (CI/CD)', hintKey: 'toolbar-export-sarif' },
  { format: 'vpat', label: 'VPAT / ACR (MD)', hintKey: 'toolbar-export-vpat' },
  {
    format: 'signoff',
    label: '📋 Termo de Homologação (MD)',
    hintKey: 'toolbar-export-signoff',
  },
  { format: 'earl', label: 'W3C EARL (JSON-LD)', hintKey: 'toolbar-export-earl' },
  { format: 'statement', label: 'Declaração (MD)', hintKey: 'toolbar-export-statement' },
  { format: 'jira-csv', label: 'Jira CSV', hintKey: 'toolbar-export-jira' },
  { format: 'azure-csv', label: 'Azure DevOps CSV', hintKey: 'toolbar-export-azure' },
];

const PRESET_ENTRIES: ReadonlyArray<{
  id: ValidationPresetId;
  label: string;
  focusKey: string;
  hintKey: PanelHintKey;
}> = [
  {
    id: 'keyboard',
    label: '⌨️ Teste de Teclado',
    focusKey: 'preset-keyboard',
    hintKey: 'preset-keyboard',
  },
  {
    id: 'low-vision',
    label: '🔍 Teste de Baixa Visão',
    focusKey: 'preset-low-vision',
    hintKey: 'preset-low-vision',
  },
  {
    id: 'screen-reader',
    label: '🔊 Teste de Leitor de Tela',
    focusKey: 'preset-screen-reader',
    hintKey: 'preset-screen-reader',
  },
  {
    id: 'content',
    label: '✍️ Revisão de Conteúdo',
    focusKey: 'preset-content',
    hintKey: 'preset-content',
  },
];

/**
 * Mini-barra fixa logo abaixo da faixa de status mantendo as ações mais usadas acessíveis em 1 clique
 * mesmo com a barra de ferramentas recolhida.
 */
export function buildQuickActionBar(doc: Document, opts: QuickActionBarOptions): HTMLElement {
  const bar = createUiElement(doc, 'div', 'quick-action-bar');

  const revalBtn = createUiElement(doc, 'button', 'action-btn quick-action-btn', '↻ Revalidar');
  revalBtn.type = 'button';
  revalBtn.setAttribute('data-focus-key', 'quick-revalidate');
  applyControlHint(revalBtn, 'quick-revalidate');
  revalBtn.addEventListener('click', opts.onRevalidate);

  const pickerBtn = createUiElement(
    doc,
    'button',
    `secondary-btn quick-action-btn ${opts.pickerActive ? 'active-preview-btn' : ''}`,
    opts.pickerActive ? 'Cancelar insp.' : '⌖ Inspecionar',
  );
  pickerBtn.type = 'button';
  pickerBtn.setAttribute('aria-pressed', String(opts.pickerActive));
  pickerBtn.setAttribute('data-focus-key', 'quick-picker');
  applyControlHint(pickerBtn, 'quick-picker');
  pickerBtn.addEventListener('click', opts.onTogglePicker);

  const exportDetails = createUiElement(doc, 'details', 'quick-dropdown quick-export-menu');
  const exportSummary = createUiElement(
    doc,
    'summary',
    'secondary-btn quick-action-btn',
    '⬇ Exportar ▾',
  );
  exportSummary.setAttribute('data-focus-key', 'quick-export-toggle');
  applyControlHint(exportSummary, 'quick-export-toggle');
  const exportMenu = createUiElement(doc, 'div', 'quick-dropdown-menu');

  for (const item of PRIMARY_EXPORTS) {
    const btn = createUiElement(doc, 'button', 'quick-dropdown-item', item.label);
    btn.type = 'button';
    btn.setAttribute('data-export-format', item.format);
    applyControlHint(btn, item.hintKey);
    btn.addEventListener('click', () => {
      exportDetails.open = false;
      opts.onExport(item.format);
    });
    exportMenu.appendChild(btn);
  }
  exportMenu.appendChild(createUiElement(doc, 'div', 'quick-dropdown-divider'));
  if (opts.onCopyShortSummary) {
    const shortBtn = createUiElement(
      doc,
      'button',
      'quick-dropdown-item',
      '📤 Copiar resumo curto',
    );
    shortBtn.type = 'button';
    shortBtn.setAttribute('data-focus-key', 'quick-copy-short-summary');
    applyControlHint(shortBtn, 'quick-copy-short-summary');
    shortBtn.addEventListener('click', () => {
      exportDetails.open = false;
      opts.onCopyShortSummary?.();
    });
    exportMenu.appendChild(shortBtn);
    exportMenu.appendChild(createUiElement(doc, 'div', 'quick-dropdown-divider'));
  }
  for (const item of ADVANCED_EXPORTS) {
    const btn = createUiElement(doc, 'button', 'quick-dropdown-item', item.label);
    btn.type = 'button';
    btn.setAttribute('data-export-format', item.format);
    applyControlHint(btn, item.hintKey);
    btn.addEventListener('click', () => {
      exportDetails.open = false;
      opts.onExport(item.format);
    });
    exportMenu.appendChild(btn);
  }
  if (opts.onExportAnnotatedMap) {
    const mapBtn = createUiElement(doc, 'button', 'quick-dropdown-item', '🗺️ Mapa Anotado (PNG)');
    mapBtn.type = 'button';
    mapBtn.setAttribute('data-focus-key', 'quick-export-annotated-map');
    applyControlHint(mapBtn, 'quick-export-annotated-map');
    mapBtn.addEventListener('click', () => {
      exportDetails.open = false;
      opts.onExportAnnotatedMap?.();
    });
    exportMenu.appendChild(mapBtn);
  }
  if (opts.onOpenSuppressionCalibrator) {
    const calBtn = createUiElement(
      doc,
      'button',
      'quick-dropdown-item',
      '🎚️ Calibrar falsos positivos',
    );
    calBtn.type = 'button';
    calBtn.setAttribute('data-focus-key', 'quick-open-calibrator');
    applyControlHint(calBtn, 'quick-open-calibrator');
    calBtn.addEventListener('click', () => {
      exportDetails.open = false;
      opts.onOpenSuppressionCalibrator?.();
    });
    exportMenu.appendChild(calBtn);
  }
  if (opts.onExportTeamConfig || opts.onImportTeamConfig) {
    exportMenu.appendChild(createUiElement(doc, 'div', 'quick-dropdown-divider'));
  }
  if (opts.onExportTeamConfig) {
    const expCfg = createUiElement(
      doc,
      'button',
      'quick-dropdown-item',
      '⚙️ Exportar config da equipe',
    );
    expCfg.type = 'button';
    expCfg.setAttribute('data-focus-key', 'quick-export-team-config');
    applyControlHint(expCfg, 'quick-export-team-config');
    expCfg.addEventListener('click', () => {
      exportDetails.open = false;
      opts.onExportTeamConfig?.();
    });
    exportMenu.appendChild(expCfg);
  }
  if (opts.onImportTeamConfig) {
    const fileInput = doc.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = '.json,application/json';
    fileInput.style.display = 'none';
    fileInput.addEventListener('change', () => {
      const file = fileInput.files?.[0];
      if (file) {
        opts.onImportTeamConfig?.(file);
        fileInput.value = '';
      }
    });
    const impCfg = createUiElement(
      doc,
      'button',
      'quick-dropdown-item',
      '📥 Importar config da equipe',
    );
    impCfg.type = 'button';
    impCfg.setAttribute('data-focus-key', 'quick-import-team-config');
    applyControlHint(impCfg, 'quick-import-team-config');
    impCfg.addEventListener('click', () => {
      exportDetails.open = false;
      fileInput.click();
    });
    exportMenu.append(impCfg, fileInput);
  }
  exportDetails.append(exportSummary, exportMenu);

  const presetDetails = createUiElement(doc, 'details', 'quick-dropdown quick-presets-menu');
  const presetSummary = createUiElement(
    doc,
    'summary',
    'secondary-btn quick-action-btn',
    '⚡ Pacotes ▾',
  );
  presetSummary.setAttribute('data-focus-key', 'quick-presets-toggle');
  applyControlHint(presetSummary, 'quick-presets-toggle');
  const presetMenu = createUiElement(doc, 'div', 'quick-dropdown-menu');

  if (opts.onStartGuidedWorkflow) {
    const wfBtn = createUiElement(
      doc,
      'button',
      'quick-dropdown-item',
      '✨ Auditoria Guiada (4 etapas)',
    );
    wfBtn.type = 'button';
    wfBtn.setAttribute('data-focus-key', 'preset-guided-workflow');
    applyControlHint(wfBtn, 'preset-guided-workflow');
    wfBtn.addEventListener('click', () => {
      presetDetails.open = false;
      opts.onStartGuidedWorkflow?.();
    });
    presetMenu.appendChild(wfBtn);
    presetMenu.appendChild(createUiElement(doc, 'div', 'quick-dropdown-divider'));
  }
  for (const preset of PRESET_ENTRIES) {
    const btn = createUiElement(doc, 'button', 'quick-dropdown-item', preset.label);
    btn.type = 'button';
    btn.setAttribute('data-focus-key', preset.focusKey);
    applyControlHint(btn, preset.hintKey);
    btn.addEventListener('click', () => {
      presetDetails.open = false;
      opts.onApplyPreset(preset.id);
    });
    presetMenu.appendChild(btn);
  }
  if (opts.onApplyPageTypePreset) {
    presetMenu.appendChild(createUiElement(doc, 'div', 'quick-dropdown-divider'));
    for (const pt of PAGE_TYPE_PRESETS) {
      const btn = createUiElement(doc, 'button', 'quick-dropdown-item', pt.label);
      btn.type = 'button';
      applyRawHint(btn, pt.shortDescription, pt.label);
      btn.setAttribute('data-focus-key', `page-preset-${pt.id}`);
      btn.addEventListener('click', () => {
        presetDetails.open = false;
        opts.onApplyPageTypePreset?.(pt.id);
      });
      presetMenu.appendChild(btn);
    }
  }
  if (opts.onStartOnboardingTour) {
    presetMenu.appendChild(createUiElement(doc, 'div', 'quick-dropdown-divider'));
    const tourBtn = createUiElement(
      doc,
      'button',
      'quick-dropdown-item',
      '🎓 Tour da interface (5 passos)',
    );
    tourBtn.type = 'button';
    tourBtn.setAttribute('data-focus-key', 'preset-onboarding-tour');
    applyControlHint(tourBtn, 'preset-onboarding-tour');
    tourBtn.addEventListener('click', () => {
      presetDetails.open = false;
      opts.onStartOnboardingTour?.();
    });
    presetMenu.appendChild(tourBtn);
  }
  presetMenu.appendChild(createUiElement(doc, 'div', 'quick-dropdown-divider'));
  const resetBtn = createUiElement(doc, 'button', 'quick-dropdown-item', '✕ Limpar simulações');
  resetBtn.type = 'button';
  resetBtn.setAttribute('data-focus-key', 'preset-reset');
  applyControlHint(resetBtn, 'preset-reset');
  resetBtn.addEventListener('click', () => {
    presetDetails.open = false;
    opts.onResetSimulators();
  });
  presetMenu.appendChild(resetBtn);
  presetDetails.append(presetSummary, presetMenu);

  // Mantém apenas um dropdown aberto por vez e permite fechar via Esc.
  exportDetails.addEventListener('toggle', () => {
    if (exportDetails.open && presetDetails.open) {
      presetDetails.open = false;
    }
  });
  presetDetails.addEventListener('toggle', () => {
    if (presetDetails.open && exportDetails.open) {
      exportDetails.open = false;
    }
  });
  bar.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && (exportDetails.open || presetDetails.open)) {
      event.preventDefault();
      event.stopPropagation();
      if (exportDetails.open) {
        exportDetails.open = false;
        exportSummary.focus();
      }
      if (presetDetails.open) {
        presetDetails.open = false;
        presetSummary.focus();
      }
    }
  });

  const paletteBtn = createUiElement(doc, 'button', 'secondary-btn quick-action-btn', '⌘K');
  paletteBtn.type = 'button';
  paletteBtn.setAttribute('aria-label', 'Abrir paleta rápida de comandos (Ctrl+K)');
  paletteBtn.setAttribute('data-focus-key', 'quick-command-palette');
  applyControlHint(paletteBtn, 'quick-command-palette');
  paletteBtn.addEventListener('click', opts.onOpenCommandPalette);

  bar.append(revalBtn, pickerBtn, exportDetails, presetDetails, paletteBtn);

  if (opts.onToggleBaseline) {
    const baselineBtn = createUiElement(
      doc,
      'button',
      `secondary-btn quick-action-btn ${opts.hasBaseline ? 'active-preview-btn' : ''}`,
      opts.hasBaseline ? '📸 Base ativa' : '📸 Baseline',
    );
    baselineBtn.type = 'button';
    baselineBtn.setAttribute('aria-pressed', String(Boolean(opts.hasBaseline)));
    baselineBtn.setAttribute('data-focus-key', 'quick-baseline-toggle');
    applyControlHint(baselineBtn, 'quick-baseline-toggle');
    baselineBtn.addEventListener('click', opts.onToggleBaseline);
    bar.appendChild(baselineBtn);
  }

  if (opts.onToggleOnlyInViewport) {
    const vpLabel =
      opts.inViewportCount !== undefined ? `👁️ Na tela (${opts.inViewportCount})` : '👁️ Na tela';
    const vpBtn = createUiElement(
      doc,
      'button',
      `secondary-btn quick-action-btn viewport-quick-pill ${opts.onlyInViewportActive ? 'active-preview-btn' : ''}`,
      vpLabel,
    );
    vpBtn.type = 'button';
    vpBtn.setAttribute('aria-pressed', String(Boolean(opts.onlyInViewportActive)));
    vpBtn.setAttribute('data-focus-key', 'quick-viewport-filter');
    applyControlHint(vpBtn, 'quick-viewport-filter');
    vpBtn.addEventListener('click', opts.onToggleOnlyInViewport);
    bar.appendChild(vpBtn);
  }

  if (opts.onSelectRegionScope && opts.regions && opts.regions.length > 0) {
    const scopeSelect = createUiElement(doc, 'select', 'region-scope-select');
    scopeSelect.setAttribute('aria-label', 'Escopo rápido de auditoria por região');
    scopeSelect.setAttribute('data-focus-key', 'quick-region-scope');
    applyControlHint(scopeSelect, 'quick-region-scope');

    const allOpt = createUiElement(doc, 'option', '', '📍 Página inteira');
    allOpt.value = '';
    allOpt.selected = !opts.activeScopeSelector;
    scopeSelect.appendChild(allOpt);

    for (const region of opts.regions) {
      const opt = createUiElement(doc, 'option', '', `📍 ${region.label}`);
      opt.value = region.id;
      opt.selected = Boolean(
        opts.activeScopeSelector && opts.activeScopeSelector === region.selector,
      );
      scopeSelect.appendChild(opt);
    }

    scopeSelect.addEventListener('change', () => {
      const chosen = opts.regions?.find((r) => r.id === scopeSelect.value);
      opts.onSelectRegionScope?.(chosen ? chosen.elementRef : null);
    });
    bar.appendChild(scopeSelect);
  }

  return bar;
}

export interface ActiveSimulatorsResetCallbacks {
  onClearVision: () => void;
  onClearViewport: () => void;
  onToggleKeyboardOnly: () => void;
  onToggleFocusTracker: () => void;
  onToggleTextSpacing: () => void;
  onToggleTextZoom: () => void;
  onToggleReducedMotion: () => void;
  onToggleSpaWatch: () => void;
  onToggleMagnifier: () => void;
  onToggleVoiceControl: () => void;
  onToggleScreenCurtain: () => void;
  onToggleMotorTremor: () => void;
  onToggleLiveRegionInspector: () => void;
  onToggleNarrator: () => void;
  onToggleForcedColors: () => void;
  onToggleKeyboardRecorder: () => void;
  onToggleKeyboardSmoke?: () => void;
  onToggleNoCss?: () => void;
  onClearTextExpansionRtl?: () => void;
  onRunSimulatorDiff?: () => void;
  onClearOverlay: (
    key:
      | 'showKeyboardOrder'
      | 'showIssueHighlights'
      | 'showScreenReaderBadges'
      | 'showLandmarksAndHeadings'
      | 'showTargetAreas',
  ) => void;
  onResetAll: () => void;
}

/**
 * Faixa exibida apenas quando há simuladores ou camadas ativas, permitindo removê-los individualmente
 * ou desligar tudo em 1 clique.
 */
export function buildActiveSimulatorsBar(
  doc: Document,
  state: ToolbarState,
  callbacks: ActiveSimulatorsResetCallbacks,
): HTMLElement | null {
  const chips: Array<{ key: string; label: string; onRemove: () => void }> = [];

  if (state.visionMode !== 'none' && !state.forcedColorsEnabled) {
    chips.push({
      key: 'vision',
      label: VISION_SIMULATION_LABELS[state.visionMode] ?? state.visionMode,
      onRemove: callbacks.onClearVision,
    });
  }
  if (state.forcedColorsEnabled) {
    chips.push({
      key: 'forced-colors',
      label: 'Alto Contraste',
      onRemove: callbacks.onToggleForcedColors,
    });
  }
  if (state.viewportMode !== 'none') {
    chips.push({
      key: 'viewport',
      label: VIEWPORT_SIMULATION_LABELS[state.viewportMode] ?? state.viewportMode,
      onRemove: callbacks.onClearViewport,
    });
  }
  if (state.keyboardOnlyEnabled) {
    chips.push({ key: 'kb-only', label: 'Só Teclado', onRemove: callbacks.onToggleKeyboardOnly });
  }
  if (state.focusTrackerEnabled) {
    chips.push({
      key: 'focus-tracker',
      label: 'Rastrear Foco',
      onRemove: callbacks.onToggleFocusTracker,
    });
  }
  if (state.textSpacingEnabled) {
    chips.push({
      key: 'text-spacing',
      label: 'Espaçamento 1.4.12',
      onRemove: callbacks.onToggleTextSpacing,
    });
  }
  if (state.textZoomEnabled) {
    chips.push({ key: 'text-zoom', label: 'Texto 200%', onRemove: callbacks.onToggleTextZoom });
  }
  if (state.reducedMotionEnabled) {
    chips.push({
      key: 'reduced-motion',
      label: 'Reduzir Mov.',
      onRemove: callbacks.onToggleReducedMotion,
    });
  }
  if (state.spaWatchEnabled) {
    chips.push({ key: 'spa-watch', label: 'Auto SPA', onRemove: callbacks.onToggleSpaWatch });
  }
  if (state.magnifierEnabled) {
    chips.push({ key: 'magnifier', label: 'Lupa 2×', onRemove: callbacks.onToggleMagnifier });
  }
  if (state.voiceControlEnabled) {
    chips.push({ key: 'voice', label: 'Voz', onRemove: callbacks.onToggleVoiceControl });
  }
  if (state.screenCurtainEnabled) {
    chips.push({
      key: 'curtain',
      label: 'Cortina Tela',
      onRemove: callbacks.onToggleScreenCurtain,
    });
  }
  if (state.motorTremorEnabled) {
    chips.push({ key: 'tremor', label: 'Tremor Motor', onRemove: callbacks.onToggleMotorTremor });
  }
  if (state.liveRegionInspectorEnabled) {
    chips.push({
      key: 'live-region',
      label: 'Monitor Live',
      onRemove: callbacks.onToggleLiveRegionInspector,
    });
  }
  if (state.narratorEnabled) {
    chips.push({ key: 'narrator', label: 'Narrador', onRemove: callbacks.onToggleNarrator });
  }
  if (state.keyboardRecorderEnabled) {
    chips.push({
      key: 'kb-recorder',
      label: 'Gravando Teclado',
      onRemove: callbacks.onToggleKeyboardRecorder,
    });
  }
  if (state.keyboardSmokeEnabled && callbacks.onToggleKeyboardSmoke) {
    chips.push({
      key: 'kb-smoke',
      label: 'Smoke Test 60s',
      onRemove: callbacks.onToggleKeyboardSmoke,
    });
  }
  if (state.noCssEnabled && callbacks.onToggleNoCss) {
    chips.push({
      key: 'no-css',
      label: '🧱 Sem CSS',
      onRemove: callbacks.onToggleNoCss,
    });
  }
  if (
    state.textExpansionRtlMode &&
    state.textExpansionRtlMode !== 'off' &&
    callbacks.onClearTextExpansionRtl
  ) {
    chips.push({
      key: 'text-expansion-rtl',
      label: `↔ ${TEXT_EXPANSION_RTL_LABELS[state.textExpansionRtlMode]}`,
      onRemove: callbacks.onClearTextExpansionRtl,
    });
  }

  const overlayEntries: Array<{
    key:
      | 'showKeyboardOrder'
      | 'showIssueHighlights'
      | 'showScreenReaderBadges'
      | 'showLandmarksAndHeadings'
      | 'showTargetAreas';
    label: string;
  }> = [
    { key: 'showKeyboardOrder', label: 'Ordem Tab' },
    { key: 'showIssueHighlights', label: 'Destaques Erro' },
    { key: 'showScreenReaderBadges', label: 'Leitor de Tela' },
    { key: 'showLandmarksAndHeadings', label: 'Landmarks/H1-H6' },
    { key: 'showTargetAreas', label: 'Áreas Alvo' },
  ];
  for (const overlay of overlayEntries) {
    if (state.visibilityState[overlay.key]) {
      chips.push({
        key: overlay.key,
        label: overlay.label,
        onRemove: () => callbacks.onClearOverlay(overlay.key),
      });
    }
  }

  if (chips.length === 0) {
    return null;
  }

  const bar = createUiElement(doc, 'div', 'active-sims-bar');
  bar.setAttribute('aria-label', 'Simuladores e camadas ativos');
  bar.appendChild(createUiElement(doc, 'span', 'active-sims-label', 'Ativos:'));

  const list = createUiElement(doc, 'div', 'active-sims-chips');
  for (const chip of chips) {
    const btn = createUiElement(doc, 'button', 'active-sim-chip', `${chip.label} ×`);
    btn.type = 'button';
    applyRawHint(btn, 'Clique para desativar esta simulação.', chip.label);
    btn.setAttribute('aria-label', `Desativar ${chip.label}`);
    btn.setAttribute('data-active-sim', chip.key);
    btn.addEventListener('click', chip.onRemove);
    list.appendChild(btn);
  }

  const clearAllBtn = createUiElement(doc, 'button', 'copy-btn active-sims-clear', 'Desligar tudo');
  clearAllBtn.type = 'button';
  clearAllBtn.setAttribute('data-focus-key', 'reset-all-simulators');
  applyControlHint(clearAllBtn, 'reset-all-simulators');
  clearAllBtn.addEventListener('click', callbacks.onResetAll);

  const hasVisualOrLayoutSim =
    state.viewportMode !== 'none' ||
    Boolean(state.textZoomEnabled) ||
    state.textSpacingEnabled ||
    Boolean(state.forcedColorsEnabled) ||
    state.visionMode === 'dark-mode';

  if (hasVisualOrLayoutSim && callbacks.onRunSimulatorDiff) {
    const diffBtn = createUiElement(
      doc,
      'button',
      'copy-btn active-sims-diff',
      '⚡ Auditar diferença',
    );
    diffBtn.type = 'button';
    diffBtn.setAttribute('data-focus-key', 'sim-diff-audit');
    applyControlHint(diffBtn, 'sim-diff-audit');
    diffBtn.addEventListener('click', callbacks.onRunSimulatorDiff);
    bar.append(list, diffBtn, clearAllBtn);
    return bar;
  }

  bar.append(list, clearAllBtn);
  return bar;
}
