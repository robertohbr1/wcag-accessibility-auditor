import {
  AuditComparisonResult,
  OverlayVisibilityState,
  VisionSimulationMode,
} from '../types/audit';
import { VISION_SIMULATION_LABELS } from './vision-simulator';

export interface ToolbarCallbacks {
  onRevalidate: () => void;
  onExportHtml: () => void;
  onExportCsv: () => void;
  onExportJson: () => void;
  onCompareFile: (file: File) => void;
  onVisibilityChange: (nextState: OverlayVisibilityState) => void;
  onVisionModeChange: (mode: VisionSimulationMode) => void;
}

function createEl<K extends keyof HTMLElementTagNameMap>(
  doc: Document,
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const el = doc.createElement(tag);
  if (className) {
    el.className = className;
  }
  if (text !== undefined) {
    el.textContent = text;
  }
  return el;
}

function createOverlayToggle(
  doc: Document,
  labelText: string,
  checked: boolean,
  onChange: (isChecked: boolean) => void,
): HTMLLabelElement {
  const label = createEl(doc, 'label', 'toggle-label');
  const checkbox = createEl(doc, 'input');
  checkbox.type = 'checkbox';
  checkbox.checked = checked;
  checkbox.addEventListener('change', () => onChange(checkbox.checked));
  label.appendChild(checkbox);
  label.appendChild(doc.createTextNode(labelText));
  return label;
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
  const banner = createEl(
    doc,
    'div',
    `comparison-banner ${comparisonError ? 'comparison-error' : ''}`,
  );

  const header = createEl(doc, 'div', 'comparison-header');
  const title = comparisonError
    ? 'Erro ao comparar relatório JSON'
    : `Comparação com base (${comparisonResult?.baselineAuditedAtIso.slice(0, 19).replace('T', ' ') || ''})`;
  header.appendChild(createEl(doc, 'strong', '', title));

  const clearBtn = createEl(doc, 'button', 'copy-btn', '×');
  clearBtn.type = 'button';
  clearBtn.setAttribute('aria-label', 'Limpar comparação');
  clearBtn.addEventListener('click', onClear);
  header.appendChild(clearBtn);
  banner.appendChild(header);

  if (comparisonError) {
    banner.appendChild(createEl(doc, 'div', 'card-desc', comparisonError));
    return banner;
  }

  if (comparisonResult) {
    const metrics = createEl(doc, 'div', 'comparison-metrics');
    metrics.appendChild(
      createEl(
        doc,
        'span',
        'pill pill-ok',
        `Resolvidos: ${comparisonResult.resolvedIssues.length}`,
      ),
    );
    metrics.appendChild(
      createEl(
        doc,
        'span',
        `pill ${comparisonResult.newIssues.length > 0 ? 'pill-error' : 'pill-ok'}`,
        `Novos: ${comparisonResult.newIssues.length}`,
      ),
    );
    metrics.appendChild(
      createEl(
        doc,
        'span',
        'pill pill-count',
        `Pendentes: ${comparisonResult.persistingIssues.length}`,
      ),
    );
    metrics.appendChild(
      createEl(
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
 * Constrói a barra de ferramentas do painel com ações de auditoria, exportação, overlays e daltonismo.
 */
export function buildPanelToolbar(
  doc: Document,
  visibilityState: OverlayVisibilityState,
  visionMode: VisionSimulationMode,
  callbacks: ToolbarCallbacks,
): HTMLElement {
  const toolbar = createEl(doc, 'div', 'toolbar');
  const currentVisibility: OverlayVisibilityState = { ...visibilityState };

  const row1 = createEl(doc, 'div', 'toolbar-row');
  const revalidateBtn = createEl(doc, 'button', 'action-btn', 'Revalidar Página');
  revalidateBtn.type = 'button';
  revalidateBtn.addEventListener('click', callbacks.onRevalidate);
  row1.appendChild(revalidateBtn);

  const exportButtons: Array<{ label: string; handler: () => void }> = [
    { label: 'Exportar HTML', handler: callbacks.onExportHtml },
    { label: 'CSV', handler: callbacks.onExportCsv },
    { label: 'JSON', handler: callbacks.onExportJson },
  ];
  for (const item of exportButtons) {
    const btn = createEl(doc, 'button', 'secondary-btn', item.label);
    btn.type = 'button';
    btn.addEventListener('click', item.handler);
    row1.appendChild(btn);
  }

  const compareFileInput = createEl(doc, 'input');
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

  const compareJsonBtn = createEl(doc, 'button', 'secondary-btn', 'Comparar JSON');
  compareJsonBtn.type = 'button';
  compareJsonBtn.addEventListener('click', () => compareFileInput.click());
  row1.appendChild(compareJsonBtn);
  row1.appendChild(compareFileInput);

  const row2 = createEl(doc, 'div', 'toolbar-row');
  row2.appendChild(
    createOverlayToggle(doc, 'Ordem Tab', currentVisibility.showKeyboardOrder, (val) => {
      currentVisibility.showKeyboardOrder = val;
      callbacks.onVisibilityChange({ ...currentVisibility });
    }),
  );
  row2.appendChild(
    createOverlayToggle(doc, 'Destaques Erro', currentVisibility.showIssueHighlights, (val) => {
      currentVisibility.showIssueHighlights = val;
      callbacks.onVisibilityChange({ ...currentVisibility });
    }),
  );
  row2.appendChild(
    createOverlayToggle(doc, 'Leitor de Tela', currentVisibility.showScreenReaderBadges, (val) => {
      currentVisibility.showScreenReaderBadges = val;
      callbacks.onVisibilityChange({ ...currentVisibility });
    }),
  );
  row2.appendChild(
    createOverlayToggle(
      doc,
      'Landmarks/H1-H6',
      Boolean(currentVisibility.showLandmarksAndHeadings),
      (val) => {
        currentVisibility.showLandmarksAndHeadings = val;
        callbacks.onVisibilityChange({ ...currentVisibility });
      },
    ),
  );

  const row3 = createEl(doc, 'div', 'toolbar-row');
  const visionLabel = createEl(doc, 'label', 'vision-label', 'Daltonismo:');
  const visionSelect = createEl(doc, 'select', 'vision-select');
  visionSelect.setAttribute('aria-label', 'Simulador de visão de cores');
  for (const [mode, label] of Object.entries(VISION_SIMULATION_LABELS)) {
    const opt = createEl(doc, 'option', '', label);
    opt.value = mode;
    opt.selected = mode === visionMode;
    visionSelect.appendChild(opt);
  }
  visionSelect.addEventListener('change', () =>
    callbacks.onVisionModeChange(visionSelect.value as VisionSimulationMode),
  );
  visionLabel.appendChild(visionSelect);
  row3.appendChild(visionLabel);

  toolbar.appendChild(row1);
  toolbar.appendChild(row2);
  toolbar.appendChild(row3);
  return toolbar;
}
