import type { PanelDockPosition } from '../types/audit';

export type PanelUiMode = 'simple' | 'advanced';

export type PanelThemeMode = 'auto' | 'light' | 'dark';

export type ValidationPresetId = 'keyboard' | 'low-vision' | 'screen-reader' | 'content';

export type PanelPersonaId = 'default' | 'dev' | 'qa' | 'content' | 'manager';

export interface SavedFilterPreset {
  id: string;
  label: string;
  query: string;
  category?: string;
  severity?: string;
  wcagLevel?: string;
  confidence?: string;
  contentEditorOnly?: boolean;
  priorityFocus?: string;
}

export const PANEL_LAYOUT_STORAGE_KEY = 'wcag-auditor-layout-prefs';
export const DEFAULT_PANEL_WIDTH_PX = 470;
export const WIDE_PANEL_WIDTH_PX = 660;
const MIN_PANEL_WIDTH_PX = 360;
const MAX_PANEL_WIDTH_PX = 820;

export interface PanelLayoutPreferences {
  dockPosition?: PanelDockPosition;
  widthPx?: number;
  uiMode?: PanelUiMode;
  themeMode?: PanelThemeMode;
  persona?: PanelPersonaId;
  savedFilterPresets?: SavedFilterPreset[];
  isToolbarCollapsed?: boolean;
  isFilterBarCollapsed?: boolean;
  isTriageCollapsed?: boolean;
  hidePassedFixes?: boolean;
}

function isValidPersonaId(value: unknown): value is PanelPersonaId {
  return (
    value === 'default' ||
    value === 'dev' ||
    value === 'qa' ||
    value === 'content' ||
    value === 'manager'
  );
}

function parseSavedFilterPresets(raw: unknown): SavedFilterPreset[] | undefined {
  if (!Array.isArray(raw)) {
    return undefined;
  }
  const result: SavedFilterPreset[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    const rec = item as Record<string, unknown>;
    if (
      typeof rec.id !== 'string' ||
      typeof rec.label !== 'string' ||
      typeof rec.query !== 'string'
    ) {
      continue;
    }
    result.push({
      id: rec.id,
      label: rec.label.slice(0, 40),
      query: rec.query,
      ...(typeof rec.category === 'string' ? { category: rec.category } : {}),
      ...(typeof rec.severity === 'string' ? { severity: rec.severity } : {}),
      ...(typeof rec.wcagLevel === 'string' ? { wcagLevel: rec.wcagLevel } : {}),
      ...(typeof rec.confidence === 'string' ? { confidence: rec.confidence } : {}),
      ...(typeof rec.contentEditorOnly === 'boolean'
        ? { contentEditorOnly: rec.contentEditorOnly }
        : {}),
      ...(typeof rec.priorityFocus === 'string' ? { priorityFocus: rec.priorityFocus } : {}),
    });
    if (result.length >= 10) {
      break;
    }
  }
  return result;
}

function isValidDockPosition(value: unknown): value is PanelDockPosition {
  return value === 'right' || value === 'left' || value === 'bottom';
}

function isValidUiMode(value: unknown): value is PanelUiMode {
  return value === 'simple' || value === 'advanced';
}

function isValidThemeMode(value: unknown): value is PanelThemeMode {
  return value === 'auto' || value === 'light' || value === 'dark';
}

/**
 * Restringe a largura do painel aos limites utilizáveis dentro da viewport atual.
 */
export function clampPanelWidth(widthPx: number, viewportWidth: number): number {
  const maxAllowed = Math.min(MAX_PANEL_WIDTH_PX, Math.max(MIN_PANEL_WIDTH_PX, viewportWidth - 32));
  if (!Number.isFinite(widthPx)) {
    return DEFAULT_PANEL_WIDTH_PX;
  }
  return Math.round(Math.min(maxAllowed, Math.max(MIN_PANEL_WIDTH_PX, widthPx)));
}

/**
 * Carrega preferências de layout e modo de interface persistidas localmente.
 * Falhas de leitura ou JSON inválido retornam um objeto vazio para preservar os padrões.
 */
export function loadPanelLayoutPreferences(storage?: Storage): PanelLayoutPreferences {
  try {
    const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    const raw = target?.getItem(PANEL_LAYOUT_STORAGE_KEY);
    if (!raw) {
      return {};
    }
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return {};
    }
    const record = parsed as Record<string, unknown>;
    const prefs: PanelLayoutPreferences = {};
    if (isValidDockPosition(record.dockPosition)) {
      prefs.dockPosition = record.dockPosition;
    }
    if (typeof record.widthPx === 'number' && Number.isFinite(record.widthPx)) {
      prefs.widthPx = Math.round(record.widthPx);
    }
    if (isValidUiMode(record.uiMode)) {
      prefs.uiMode = record.uiMode;
    }
    if (isValidThemeMode(record.themeMode)) {
      prefs.themeMode = record.themeMode;
    }
    if (isValidPersonaId(record.persona)) {
      prefs.persona = record.persona;
    }
    const parsedPresets = parseSavedFilterPresets(record.savedFilterPresets);
    if (parsedPresets) {
      prefs.savedFilterPresets = parsedPresets;
    }
    if (typeof record.isToolbarCollapsed === 'boolean') {
      prefs.isToolbarCollapsed = record.isToolbarCollapsed;
    }
    if (typeof record.isFilterBarCollapsed === 'boolean') {
      prefs.isFilterBarCollapsed = record.isFilterBarCollapsed;
    }
    if (typeof record.isTriageCollapsed === 'boolean') {
      prefs.isTriageCollapsed = record.isTriageCollapsed;
    }
    if (typeof record.hidePassedFixes === 'boolean') {
      prefs.hidePassedFixes = record.hidePassedFixes;
    }
    return prefs;
  } catch {
    return {};
  }
}

/**
 * Persiste preferências de layout do painel sem lançar exceções em ambientes restritos.
 */
export function savePanelLayoutPreferences(prefs: PanelLayoutPreferences, storage?: Storage): void {
  try {
    const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    target?.setItem(PANEL_LAYOUT_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ambiente sem suporte ou com acesso bloqueado a localStorage
  }
}

/**
 * Anexa uma alça de redimensionamento na borda lateral do painel (arraste horizontal e duplo clique para restaurar).
 */
export function attachPanelResizeHandle(
  doc: Document,
  panelEl: HTMLElement,
  getDockPosition: () => PanelDockPosition,
  onWidthCommit: (widthPx: number) => void,
): HTMLElement {
  const handle = doc.createElement('div');
  handle.className = 'panel-resize-handle';
  handle.setAttribute('role', 'separator');
  handle.setAttribute('aria-orientation', 'vertical');
  handle.setAttribute('aria-label', 'Redimensionar largura do painel');
  handle.tabIndex = -1;

  const win = doc.defaultView;
  let dragging = false;
  let startX = 0;
  let startWidth = DEFAULT_PANEL_WIDTH_PX;
  let lastWidth = DEFAULT_PANEL_WIDTH_PX;

  const onPointerMove = (event: PointerEvent): void => {
    if (!dragging) {
      return;
    }
    const dock = getDockPosition();
    if (dock === 'bottom') {
      return;
    }
    const deltaX = event.clientX - startX;
    const rawNext = dock === 'left' ? startWidth + deltaX : startWidth - deltaX;
    const clamped = clampPanelWidth(rawNext, win?.innerWidth ?? 1280);
    lastWidth = clamped;
    panelEl.style.width = `${clamped}px`;
  };

  const stopDrag = (): void => {
    if (!dragging) {
      return;
    }
    dragging = false;
    panelEl.classList.remove('is-resizing');
    win?.removeEventListener('pointermove', onPointerMove);
    win?.removeEventListener('pointerup', stopDrag);
    win?.removeEventListener('pointercancel', stopDrag);
    onWidthCommit(lastWidth);
  };

  handle.addEventListener('pointerdown', (event) => {
    if (getDockPosition() === 'bottom') {
      return;
    }
    event.preventDefault();
    dragging = true;
    startX = event.clientX;
    const rectWidth = panelEl.getBoundingClientRect?.().width ?? 0;
    const styleWidth = parseInt(panelEl.style.width, 10);
    startWidth =
      rectWidth > 0 ? rectWidth : Number.isFinite(styleWidth) ? styleWidth : DEFAULT_PANEL_WIDTH_PX;
    lastWidth = startWidth;
    panelEl.classList.add('is-resizing');
    win?.addEventListener('pointermove', onPointerMove);
    win?.addEventListener('pointerup', stopDrag);
    win?.addEventListener('pointercancel', stopDrag);
  });

  handle.addEventListener('dblclick', () => {
    panelEl.style.width = `${DEFAULT_PANEL_WIDTH_PX}px`;
    onWidthCommit(DEFAULT_PANEL_WIDTH_PX);
  });

  panelEl.appendChild(handle);
  return handle;
}
