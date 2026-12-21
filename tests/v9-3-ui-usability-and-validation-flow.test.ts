import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildPortalHtml } from '../scripts/portal-template';
import { createDefaultManualChecklist } from '../src/analyzers/manual-checklist';
import type { AuditIssue, AuditReport } from '../src/types/audit';
import { LiveHtmlPreviewController } from '../src/ui/live-html-preview';
import { verifySingleRuleOnElement } from '../src/ui/live-rule-verifier';
import { VisualOverlayRenderer } from '../src/ui/overlay-renderer';
import { filterCommandPaletteItems } from '../src/ui/panel-command-palette';
import {
  clampPanelWidth,
  DEFAULT_PANEL_WIDTH_PX,
  PANEL_LAYOUT_STORAGE_KEY,
  WIDE_PANEL_WIDTH_PX,
} from '../src/ui/panel-layout-preferences';
import { AuditorPanelRenderer } from '../src/ui/panel-renderer';
import { DEFAULT_OVERLAY_VISIBILITY } from '../src/ui/panel-toolbar-builder';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
}

function mockBox(el: Element, left: number, top: number, width: number, height: number): void {
  Object.defineProperty(el, 'getBoundingClientRect', {
    configurable: true,
    value: () => ({
      left,
      top,
      width,
      height,
      right: left + width,
      bottom: top + height,
      x: left,
      y: top,
      toJSON: () => ({}),
    }),
  });
}

function buildSampleReport(issues: AuditIssue[]): AuditReport {
  return {
    url: 'https://portal.gov.local/v93',
    pageTitle: 'Portal v9.3',
    documentLang: 'pt-BR',
    auditedAtIso: '2026-12-21T20:00:00.000Z',
    summary: {
      totalIssues: issues.length,
      errorCount: issues.filter((i) => i.severity === 'error').length,
      warningCount: issues.filter((i) => i.severity === 'warning').length,
      keyboardIssuesCount: issues.filter((i) => i.category === 'keyboard').length,
      contrastIssuesCount: issues.filter((i) => i.category === 'contrast').length,
      screenReaderIssuesCount: issues.filter((i) => i.category === 'screen-reader').length,
      plainLanguageIssuesCount: 0,
      totalFocusableElements: 2,
      totalContrastChecks: 1,
      passedContrastChecks: 1,
      totalScreenReaderItems: 2,
      totalPlainLanguageFindings: 0,
      meetsMinimumWcagAPlusContrast: issues.every((i) => i.severity !== 'error'),
    },
    issues,
    keyboardStops: [],
    contrastMeasurements: [],
    screenReaderItems: [],
    linearReadingFlow: [],
    manualChecklist: createDefaultManualChecklist(),
  };
}

function createPanelHost(
  storage?: Storage,
  extraCallbacks: Partial<ConstructorParameters<typeof AuditorPanelRenderer>[4]> = {},
) {
  const host = document.createElement('div');
  const shadow = host.attachShadow({ mode: 'open' });
  document.body.appendChild(host);
  const overlay = new VisualOverlayRenderer(document, window, shadow);
  const callbacks = {
    onRevalidate: vi.fn(),
    onClose: vi.fn(),
    onVisibilityChange: vi.fn(),
    onVisionModeChange: vi.fn(),
    onTogglePicker: vi.fn(),
    ...extraCallbacks,
  };
  const panel = new AuditorPanelRenderer(
    document,
    shadow,
    overlay,
    DEFAULT_OVERLAY_VISIBILITY,
    callbacks,
    storage,
  );
  return { host, shadow, overlay, panel, callbacks };
}

describe('v9.3 UI usability & bidirectional validation workflow', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = '';
    document.documentElement.setAttribute('lang', 'pt-BR');
  });

  it('uses compact 2-level cards in simple mode and opens details/more menus in advanced mode with persistence', () => {
    document.body.innerHTML = '<main><img id="img1" src="/a.png"></main>';
    const img1 = document.getElementById('img1')!;
    const storage = createMemoryStorage();
    const report = buildSampleReport([
      {
        id: 'i-1',
        ruleId: 'img-alt-missing',
        wcagCriterion: '1.1.1 Conteúdo Não Textual',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'error',
        title: 'Imagem sem alt',
        description: 'Descrição longa.',
        recommendation: 'Adicionar alt.',
        selector: '#img1',
        snippet: '<img id="img1" src="/a.png">',
        elementRef: img1,
      },
    ]);

    const { shadow, panel } = createPanelHost(storage);
    panel.render(report);

    const detailsEl = shadow.querySelector('.card-details-disclosure') as HTMLDetailsElement;
    const moreEl = shadow.querySelector('.card-more-menu') as HTMLDetailsElement;
    expect(detailsEl.open).toBe(false);
    expect(moreEl.open).toBe(false);

    (shadow.querySelector('[data-focus-key="panel-ui-mode"]') as HTMLButtonElement).click();
    expect(storage.getItem(PANEL_LAYOUT_STORAGE_KEY)).toContain('"uiMode":"advanced"');
    expect((shadow.querySelector('.card-details-disclosure') as HTMLDetailsElement).open).toBe(
      true,
    );
    expect((shadow.querySelector('.card-more-menu') as HTMLDetailsElement).open).toBe(true);

    // Reloaded panel restores persisted advanced mode
    const second = createPanelHost(storage);
    second.panel.render(report);
    expect(
      (second.shadow.querySelector('.card-details-disclosure') as HTMLDetailsElement).open,
    ).toBe(true);
  });

  it('exposes quick action bar (revalidate, picker, export dropdown, presets, Ctrl+K) and progressive filters', () => {
    const report = buildSampleReport([
      {
        id: 'i-1',
        ruleId: 'img-alt-missing',
        wcagCriterion: '1.1.1 Conteúdo Não Textual',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'error',
        title: 'Imagem sem alt',
        description: 'Falta alt.',
        recommendation: 'Adicionar alt.',
        selector: '#img1',
        snippet: '<img id="img1">',
      },
    ]);
    const { shadow, panel, callbacks } = createPanelHost();
    panel.render(report);

    (shadow.querySelector('[data-focus-key="quick-revalidate"]') as HTMLButtonElement).click();
    expect(callbacks.onRevalidate).toHaveBeenCalledTimes(1);

    (shadow.querySelector('[data-focus-key="quick-picker"]') as HTMLButtonElement).click();
    expect(callbacks.onTogglePicker).toHaveBeenCalledTimes(1);

    expect(shadow.querySelector('[data-focus-key="quick-export-toggle"]')).not.toBeNull();
    expect(shadow.querySelector('[data-export-format="html"]')).not.toBeNull();
    expect(shadow.querySelector('[data-export-format="vpat"]')).not.toBeNull();
    expect(shadow.querySelector('[data-focus-key="quick-presets-toggle"]')).not.toBeNull();
    expect(shadow.querySelector('[data-focus-key="quick-command-palette"]')).not.toBeNull();

    const advFilters = shadow.querySelector('.advanced-filters-details') as HTMLDetailsElement;
    expect(advFilters.open).toBe(false);
    (shadow.querySelector('[data-focus-key="filter-lvl-AA"]') as HTMLButtonElement).click();
    const updatedAdv = shadow.querySelector('.advanced-filters-details') as HTMLDetailsElement;
    expect(updatedAdv.open).toBe(true);
    expect(updatedAdv.textContent).toContain('Filtros avançados (1)');
  });

  it('toggles panel width, clamps resize values, and persists layout preferences', () => {
    expect(clampPanelWidth(200, 1280)).toBe(360);
    expect(clampPanelWidth(1200, 1000)).toBe(820);
    expect(clampPanelWidth(540, 1280)).toBe(540);

    const storage = createMemoryStorage();
    const { shadow, panel } = createPanelHost(storage);
    panel.render(buildSampleReport([]));

    const panelEl = shadow.querySelector('.auditor-panel') as HTMLElement;
    expect(shadow.querySelector('.panel-resize-handle')).not.toBeNull();

    const widthBtn = shadow.querySelector(
      '[data-focus-key="panel-width-toggle"]',
    ) as HTMLButtonElement;
    widthBtn.click();
    expect(panelEl.style.width).toBe(`${WIDE_PANEL_WIDTH_PX}px`);
    expect(storage.getItem(PANEL_LAYOUT_STORAGE_KEY)).toContain(`"widthPx":${WIDE_PANEL_WIDTH_PX}`);

    widthBtn.click();
    expect(panelEl.style.width).toBe(`${DEFAULT_PANEL_WIDTH_PX}px`);
  });

  it('supports bidirectional overlay: hover card highlights element and clicking issue-tag opens popover', () => {
    document.body.innerHTML = '<main><img id="hero" src="/hero.png"></main>';
    const hero = document.getElementById('hero')!;
    mockBox(hero, 40, 60, 120, 80);

    const box = { left: 40, top: 60, width: 120, height: 80, right: 160, bottom: 140 };
    const report = buildSampleReport([
      {
        id: 'hero-alt',
        ruleId: 'img-alt-missing',
        wcagCriterion: '1.1.1 Conteúdo Não Textual',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'error',
        title: 'Imagem hero sem alt',
        description: 'Falta alt.',
        recommendation: 'Adicione alt descritivo.',
        selector: '#hero',
        snippet: '<img id="hero" src="/hero.png">',
        box,
        elementRef: hero,
      },
    ]);

    const onSelectIssue = vi.fn();
    const onQuickFixIssue = vi.fn();
    const { shadow, overlay, panel } = createPanelHost();
    overlay.setIssueOverlayCallbacks({
      onSelectIssue,
      onQuickFixIssue,
      canQuickFixIssue: () => true,
      isIssueFixed: () => false,
    });
    panel.render(report);
    overlay.render(report, {
      ...DEFAULT_OVERLAY_VISIBILITY,
      showIssueHighlights: true,
    });

    // Card hover -> .hover-box rendered
    const card = shadow.querySelector('[data-issue-id="hero-alt"]') as HTMLElement;
    card.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
    expect(shadow.querySelector('.hover-box')).not.toBeNull();
    card.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }));
    expect(shadow.querySelector('.hover-box')).toBeNull();

    // Clicking overlay issue tag -> floating popover with quick fix + open panel
    const tagBtn = shadow.querySelector('[data-issue-tag-id="hero-alt"]') as HTMLButtonElement;
    expect(tagBtn).not.toBeNull();
    tagBtn.click();
    const popover = shadow.querySelector('[data-popover-issue-id="hero-alt"]') as HTMLElement;
    expect(popover).not.toBeNull();
    (popover.querySelector('[data-overlay-action="quick-fix"]') as HTMLButtonElement).click();
    expect(onQuickFixIssue).toHaveBeenCalledTimes(1);

    tagBtn.click();
    const popover2 = shadow.querySelector('[data-popover-issue-id="hero-alt"]') as HTMLElement;
    (popover2.querySelector('[data-overlay-action="open-panel"]') as HTMLButtonElement).click();
    expect(onSelectIssue).toHaveBeenCalledWith('hero-alt');
  });

  it('navigates step-by-step through issues with stepper buttons and Alt+ArrowRight shortcut', () => {
    document.body.innerHTML =
      '<main><img id="img1" src="/1.png"><img id="img2" src="/2.png"></main>';
    const img1 = document.getElementById('img1')!;
    const img2 = document.getElementById('img2')!;
    const report = buildSampleReport([
      {
        id: 'step-1',
        ruleId: 'img-alt-missing',
        wcagCriterion: '1.1.1 Conteúdo Não Textual',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'error',
        title: 'Primeira imagem',
        description: 'Falta alt.',
        recommendation: 'Adicionar alt.',
        selector: '#img1',
        snippet: '<img id="img1">',
        elementRef: img1,
      },
      {
        id: 'step-2',
        ruleId: 'img-alt-missing',
        wcagCriterion: '1.1.1 Conteúdo Não Textual',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'error',
        title: 'Segunda imagem',
        description: 'Falta alt.',
        recommendation: 'Adicionar alt.',
        selector: '#img2',
        snippet: '<img id="img2">',
        elementRef: img2,
      },
    ]);

    const { shadow, panel } = createPanelHost();
    panel.render(report);

    expect(shadow.querySelector('.issue-stepper-count')?.textContent).toBe('Erro 1 de 2');
    (shadow.querySelector('[data-focus-key="stepper-next"]') as HTMLButtonElement).click();
    expect(shadow.querySelector('.issue-stepper-count')?.textContent).toBe('Erro 2 de 2');
    expect(
      shadow.querySelector('[data-issue-id="step-2"]')?.classList.contains('item-card-active'),
    ).toBe(true);

    const panelEl = shadow.querySelector('.auditor-panel') as HTMLElement;
    panelEl.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowLeft', altKey: true, bubbles: true }),
    );
    expect(shadow.querySelector('.issue-stepper-count')?.textContent).toBe('Erro 1 de 2');
  });

  it('shows active simulators strip with individual removal, reset all, and validation presets', () => {
    const report = buildSampleReport([]);
    const { shadow, panel, callbacks } = createPanelHost();
    panel.render(report);

    expect(shadow.querySelector('.active-sims-bar')).toBeNull();

    (shadow.querySelector('[data-focus-key="preset-keyboard"]') as HTMLButtonElement).click();
    expect(shadow.querySelector('.active-sims-bar')).not.toBeNull();
    expect(shadow.querySelector('[data-active-sim="showKeyboardOrder"]')).not.toBeNull();
    expect(shadow.querySelector('[data-active-sim="kb-only"]')).not.toBeNull();

    (shadow.querySelector('[data-active-sim="kb-only"]') as HTMLButtonElement).click();
    expect(shadow.querySelector('[data-active-sim="kb-only"]')).toBeNull();

    (shadow.querySelector('[data-focus-key="reset-all-simulators"]') as HTMLButtonElement).click();
    expect(shadow.querySelector('.active-sims-bar')).toBeNull();
    expect(callbacks.onVisionModeChange).toHaveBeenCalledWith('none');
  });

  it('tracks live fix progress, hides passed cards, and supports batch fix per rule in grouped view', () => {
    document.body.innerHTML = '<main><img id="a1" src="/1.png"><img id="a2" src="/2.png"></main>';
    const a1 = document.getElementById('a1')!;
    const a2 = document.getElementById('a2')!;
    const preview = new LiveHtmlPreviewController(document);
    const report = buildSampleReport([
      {
        id: 'img-a1',
        ruleId: 'img-alt-missing',
        wcagCriterion: '1.1.1 Conteúdo Não Textual',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'error',
        title: 'Imagem sem alt 1',
        description: 'Sem alt.',
        recommendation: 'Adicionar alt.',
        selector: '#a1',
        snippet: a1.outerHTML,
        elementRef: a1,
      },
      {
        id: 'img-a2',
        ruleId: 'img-alt-missing',
        wcagCriterion: '1.1.1 Conteúdo Não Textual',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'error',
        title: 'Imagem sem alt 2',
        description: 'Sem alt.',
        recommendation: 'Adicionar alt.',
        selector: '#a2',
        snippet: a2.outerHTML,
        elementRef: a2,
      },
    ]);

    const { shadow, panel } = createPanelHost(createMemoryStorage(), {
      onApplyHtmlEdit: (id, el, html) => preview.applyHtmlEdit(id, el, html),
      onRestoreHtmlEdit: (id) => {
        preview.restoreEdit(id);
        panel.render(report);
      },
      isHtmlEditActive: (id) => preview.isEditActive(id),
      getActiveHtmlEditsCount: () => preview.getActiveCount(),
      getActiveHtmlEdits: () => preview.listActiveEdits(),
      onVerifyRuleOnElement: (ruleId, el) =>
        verifySingleRuleOnElement(document, window, ruleId, el),
    });
    panel.render(report);

    // Switch to grouped view and batch-fix the rule bucket
    (shadow.querySelector('[data-focus-key="filter-group-rule"]') as HTMLButtonElement).click();
    const batchBtn = shadow.querySelector(
      '[data-focus-key="group-fix-img-alt-missing"]',
    ) as HTMLButtonElement;
    expect(batchBtn).not.toBeNull();
    expect(batchBtn.textContent).toContain('2×');
    batchBtn.click();
    expect(preview.getActiveCount()).toBe(2);

    // Switch back to detailed view and verify live progress pill after verifying one fix
    (shadow.querySelector('[data-focus-key="filter-group-rule"]') as HTMLButtonElement).click();
    const quickInput = shadow.querySelector(
      '[data-focus-key="quick-field-img-a1"]',
    ) as HTMLInputElement;
    quickInput.value = 'Banner institucional';
    quickInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));

    expect(shadow.textContent).toContain('1/2 validado(s) ao vivo');
    (
      shadow.querySelector('[data-focus-key="toggle-hide-passed-fixes"]') as HTMLButtonElement
    ).click();
    expect(shadow.querySelectorAll('.item-card')).toHaveLength(1);
    expect(shadow.querySelector('[data-issue-id="img-a2"]')).not.toBeNull();
  });

  it('opens Command Palette (Ctrl+K), filters accent-insensitively, shows shortcuts modal (?), and closes on Escape before minimizing', () => {
    const filtered = filterCommandPaletteItems(
      [
        {
          id: '1',
          label: 'Pacote: Teste de Baixa Visão',
          group: 'Pacotes',
          keywords: 'zoom 200',
          run: () => undefined,
        },
        {
          id: '2',
          label: 'Exportar CSV',
          group: 'Exportar',
          keywords: 'planilha',
          run: () => undefined,
        },
      ],
      'visao',
    );
    expect(filtered.map((i) => i.id)).toEqual(['1']);

    const { shadow, panel } = createPanelHost();
    panel.render(buildSampleReport([]));
    const panelEl = shadow.querySelector('.auditor-panel') as HTMLElement;

    // Ctrl+K opens Command Palette
    panelEl.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true, cancelable: true }),
    );
    expect(shadow.querySelector('[data-modal-kind="command-palette"]')).not.toBeNull();

    // First Escape closes modal without minimizing panel
    panelEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(shadow.querySelector('[data-modal-kind="command-palette"]')).toBeNull();
    expect(panelEl.classList.contains('minimized')).toBe(false);

    // '?' opens shortcuts help modal
    panelEl.dispatchEvent(new KeyboardEvent('keydown', { key: '?', bubbles: true }));
    expect(shadow.querySelector('[data-modal-kind="shortcuts-help"]')).not.toBeNull();
    expect(shadow.textContent).toContain('Ctrl+K');
    expect(shadow.textContent).toContain('Alt+← / Alt+→');
  });

  it('renders modernized v9.3 portal HTML with 3-step guide, scenario filters, and preserved technical IDs', () => {
    const html = buildPortalHtml(
      'console.log(1)',
      'javascript:void(0)',
      'javascript:void(0)',
      160000,
    );
    expect(html).toContain('v9.3');
    expect(html).toContain('Passo 1');
    expect(html).toContain('Passo 2');
    expect(html).toContain('Passo 3');
    expect(html).toContain('class="tech-option"');
    expect(html).toContain('data-demo-filter="keyboard"');
    expect(html).toContain('id="loader-url-input"');
    expect(html).toContain('id="loader-bookmarklet-link"');
    expect(html).toContain('id="copy-loader-btn"');
    expect(html).toContain('id="copy-script-btn"');
    expect(html).toContain('id="console-script-box"');
    expect(html).toContain('id="run-demo-btn"');
  });
});
