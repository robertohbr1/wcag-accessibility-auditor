import {
  ComplianceProfileId,
  HintDisplayMode,
  OverlayVisibilityState,
  ReportLocale,
} from '../types/audit';
import { createUiElement } from './panel-filter-bar';
import { applyControlHint, HINT_DISPLAY_MODE_LABELS, PanelHintKey } from './panel-hints';
import type { ToolbarCallbacks, ToolbarState } from './panel-toolbar-builder';

export function createOverlayToggle(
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

export function createToggleActionPill(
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

export function createToolbarGroup(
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
 * Constrói o grupo "Auditoria" com revalidação, inspetor, comparação JSON, AAA, perfil, idioma e hints.
 */
export function buildAuditToolbarGroup(
  doc: Document,
  state: ToolbarState,
  callbacks: ToolbarCallbacks,
): HTMLElement {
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
  rowAudit.append(compareJsonBtn, compareFileInput);

  if (callbacks.onAuditAttachments) {
    const attachAuditBtn = createUiElement(doc, 'button', 'secondary-btn', '📎 Anexos');
    attachAuditBtn.type = 'button';
    attachAuditBtn.setAttribute('data-focus-key', 'toolbar-audit-attachments');
    applyControlHint(attachAuditBtn, 'toolbar-audit-attachments');
    attachAuditBtn.addEventListener('click', callbacks.onAuditAttachments);
    rowAudit.appendChild(attachAuditBtn);
  }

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
    const hintModes: HintDisplayMode[] = ['off', 'auto-3s', 'sticky'];
    for (const mode of hintModes) {
      const opt = createUiElement(doc, 'option', '', HINT_DISPLAY_MODE_LABELS[mode]);
      opt.value = mode;
      opt.selected = mode === (state.hintMode ?? 'off');
      hintSelect.appendChild(opt);
    }
    hintSelect.addEventListener('change', () =>
      callbacks.onHintModeChange?.(hintSelect.value as HintDisplayMode),
    );
    hintLabel.appendChild(hintSelect);
    rowAudit.appendChild(hintLabel);
  }

  return auditGroup.groupEl;
}

/**
 * Constrói o grupo "Camadas na página (Alt+1–5)" e o grupo "Exportar".
 */
export function buildLayersAndExportGroups(
  doc: Document,
  currentVisibility: OverlayVisibilityState,
  callbacks: ToolbarCallbacks,
): { layersEl: HTMLElement; exportEl: HTMLElement } {
  const layersGroup = createToolbarGroup(doc, 'Camadas na página (Alt+1–5)');
  const rowLayers = layersGroup.bodyEl;
  rowLayers.append(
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
    ...(callbacks.onExportStatement
      ? [
          {
            label: 'Declaração',
            key: 'toolbar-export-statement' as PanelHintKey,
            focusKey: 'export-statement',
            handler: callbacks.onExportStatement,
          },
        ]
      : []),
    ...(callbacks.onExportJiraCsv
      ? [
          {
            label: 'Jira CSV',
            key: 'toolbar-export-jira' as PanelHintKey,
            focusKey: 'export-jira',
            handler: callbacks.onExportJiraCsv,
          },
        ]
      : []),
    ...(callbacks.onExportAzureCsv
      ? [
          {
            label: 'Azure CSV',
            key: 'toolbar-export-azure' as PanelHintKey,
            focusKey: 'export-azure',
            handler: callbacks.onExportAzureCsv,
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

  return { layersEl: layersGroup.groupEl, exportEl: exportGroup.groupEl };
}
