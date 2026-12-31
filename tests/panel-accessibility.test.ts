import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildManualChecklistStorageKey,
  createDefaultManualChecklist,
  loadPersistedManualChecklist,
} from '../src/analyzers/manual-checklist';
import { AuditReport } from '../src/types/audit';
import { VisualOverlayRenderer } from '../src/ui/overlay-renderer';
import { filterAuditIssues } from '../src/ui/panel-filter-bar';
import { AuditorPanelRenderer } from '../src/ui/panel-renderer';
import { DEFAULT_OVERLAY_VISIBILITY } from '../src/ui/panel-toolbar-builder';
import { AUDITOR_SHADOW_STYLES } from '../src/ui/styles';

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

function createSamplePanelReport(): AuditReport {
  return {
    url: 'https://intranet.empresa.local/sistema/tela',
    pageTitle: 'Sistema Teste',
    documentLang: 'pt-BR',
    auditedAtIso: '2026-11-20T12:00:00.000Z',
    summary: {
      totalIssues: 2,
      errorCount: 1,
      warningCount: 1,
      keyboardIssuesCount: 1,
      contrastIssuesCount: 1,
      screenReaderIssuesCount: 0,
      plainLanguageIssuesCount: 0,
      totalFocusableElements: 1,
      totalContrastChecks: 1,
      passedContrastChecks: 0,
      totalScreenReaderItems: 1,
      totalPlainLanguageFindings: 0,
      meetsMinimumWcagAPlusContrast: false,
    },
    issues: [
      {
        id: 'c-1',
        ruleId: 'color-contrast-minimum',
        wcagCriterion: '1.4.3 Contraste (Mínimo)',
        wcagLevel: 'AA',
        category: 'contrast',
        severity: 'error',
        title: 'Contraste insuficiente',
        description: 'Texto cinza claro.',
        recommendation: 'Escurecer texto.',
        suggestedColorHex: '#595959',
        selector: '#texto-fraco',
        snippet: '<p id="texto-fraco">Olá</p>',
      },
      {
        id: 'k-1',
        ruleId: 'positive-tabindex',
        wcagCriterion: '2.4.3 Ordem do Foco',
        wcagLevel: 'A',
        category: 'keyboard',
        severity: 'warning',
        title: 'Uso de tabindex="2" positivo',
        description: 'Altera ordem natural.',
        recommendation: 'Usar tabindex="0".',
        selector: '#btn-tab',
        snippet: '<button id="btn-tab" tabindex="2">Ir</button>',
      },
    ],
    keyboardStops: [],
    contrastMeasurements: [],
    screenReaderItems: [],
    linearReadingFlow: [],
    manualChecklist: createDefaultManualChecklist(),
  };
}

describe('panel-accessibility & persistence', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('implements ARIA tablist keyboard navigation (ArrowRight/Left/Home/End), aria-live, and focus preservation', () => {
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    document.body.appendChild(host);

    const storage = createMemoryStorage();
    const overlay = new VisualOverlayRenderer(document, window, shadow);
    const panel = new AuditorPanelRenderer(
      document,
      shadow,
      overlay,
      {
        showKeyboardOrder: true,
        showIssueHighlights: true,
        showScreenReaderBadges: false,
        showLandmarksAndHeadings: false,
      },
      {
        onRevalidate: vi.fn(),
        onClose: vi.fn(),
        onVisibilityChange: vi.fn(),
        onVisionModeChange: vi.fn(),
      },
      storage,
    );

    const report = createSamplePanelReport();
    panel.render(report);

    const firstTab = shadow.getElementById('wcag-tab-issues') as HTMLButtonElement;
    expect(firstTab.getAttribute('aria-selected')).toBe('true');
    expect(firstTab.getAttribute('aria-controls')).toBe('wcag-tabpanel-issues');
    expect(firstTab.tabIndex).toBe(0);

    const tabPanel = shadow.querySelector('[role="tabpanel"]') as HTMLElement;
    expect(tabPanel.getAttribute('aria-labelledby')).toBe('wcag-tab-issues');

    firstTab.focus();
    firstTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(shadow.activeElement?.id).toBe('wcag-tab-keyboard');
    expect(shadow.getElementById('wcag-tab-keyboard')?.getAttribute('aria-selected')).toBe('true');

    shadow
      .getElementById('wcag-tab-keyboard')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    expect(shadow.activeElement?.id).toBe('wcag-tab-manual');

    shadow
      .getElementById('wcag-tab-manual')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    expect(shadow.activeElement?.id).toBe('wcag-tab-issues');

    const searchInput = shadow.querySelector('[data-focus-key="issue-search"]') as HTMLInputElement;
    searchInput.focus();
    searchInput.value = 'tabindex';
    searchInput.dispatchEvent(new Event('input', { bubbles: true }));

    expect(shadow.activeElement?.getAttribute('data-focus-key')).toBe('issue-search');
    expect(shadow.querySelectorAll('.item-card')).toHaveLength(1);
    expect(shadow.textContent).toContain('#btn-tab');
  });

  it('supports dock cycling, Escape minimize with aria-expanded, rule muting, and manual checklist localStorage persistence', () => {
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    document.body.appendChild(host);

    const storage = createMemoryStorage();
    const overlay = new VisualOverlayRenderer(document, window, shadow);
    const panel = new AuditorPanelRenderer(
      document,
      shadow,
      overlay,
      {
        showKeyboardOrder: true,
        showIssueHighlights: true,
        showScreenReaderBadges: false,
        showLandmarksAndHeadings: false,
      },
      {
        onRevalidate: vi.fn(),
        onClose: vi.fn(),
        onVisibilityChange: vi.fn(),
        onVisionModeChange: vi.fn(),
      },
      storage,
    );

    const report = createSamplePanelReport();
    panel.render(report);

    const panelEl = shadow.querySelector('.auditor-panel') as HTMLElement;
    const dockBtn = shadow.querySelector('[data-focus-key="panel-dock"]') as HTMLButtonElement;
    const minBtn = shadow.querySelector('[data-focus-key="panel-minimize"]') as HTMLButtonElement;
    const liveRegion = shadow.querySelector('[aria-live="polite"]') as HTMLElement;

    dockBtn.click();
    expect(panelEl.classList.contains('dock-left')).toBe(true);
    expect(liveRegion.textContent).toContain('esquerda');

    dockBtn.click();
    expect(panelEl.classList.contains('dock-bottom')).toBe(true);

    panelEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(minBtn.getAttribute('aria-expanded')).toBe('false');
    expect(panelEl.classList.contains('minimized')).toBe(true);

    panelEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(minBtn.getAttribute('aria-expanded')).toBe('true');

    const muteBtn = shadow.querySelector(
      'button[aria-label="Silenciar regra color-contrast-minimum"]',
    ) as HTMLButtonElement;
    muteBtn.click();
    expect(shadow.querySelector('[data-focus-key="restore-muted-rules"]')).not.toBeNull();
    expect(shadow.querySelectorAll('.item-card')).toHaveLength(1);

    (shadow.getElementById('wcag-tab-manual') as HTMLButtonElement).click();
    const okBtn = shadow.querySelector(
      '[data-focus-key="manual-manual-keyboard-flow-pass"]',
    ) as HTMLButtonElement;
    okBtn.click();
    const notes = shadow.querySelector(
      '[data-focus-key="manual-notes-manual-keyboard-flow"]',
    ) as HTMLTextAreaElement;
    notes.value = 'Validado com NVDA';
    notes.dispatchEvent(new Event('input', { bubbles: true }));

    const key = buildManualChecklistStorageKey(window.location.href);
    expect(storage.getItem(key)).toContain('Validado com NVDA');
    const reloaded = loadPersistedManualChecklist(window.location.href, storage);
    expect(reloaded[0].status).toBe('pass');
    expect(reloaded[0].notes).toBe('Validado com NVDA');
  });

  it('filters issues accurately by severity, WCAG level, query, and mutedRuleIds', () => {
    const report = createSamplePanelReport();
    const filtered = filterAuditIssues(report.issues, {
      category: 'all',
      severity: 'warning',
      wcagLevel: 'A',
      query: 'tabindex',
      groupByRule: false,
      mutedRuleIds: new Set(['color-contrast-minimum']),
    });
    expect(filtered.map((i) => i.id)).toEqual(['k-1']);
  });

  it('renders Linguagem tab with Versão Atual vs Versão Sugerida and kind sub-filters', () => {
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    document.body.appendChild(host);

    const storage = createMemoryStorage();
    const overlay = new VisualOverlayRenderer(document, window, shadow);
    const panel = new AuditorPanelRenderer(
      document,
      shadow,
      overlay,
      {
        showKeyboardOrder: true,
        showIssueHighlights: true,
        showScreenReaderBadges: false,
        showLandmarksAndHeadings: false,
      },
      {
        onRevalidate: vi.fn(),
        onClose: vi.fn(),
        onVisibilityChange: vi.fn(),
        onVisionModeChange: vi.fn(),
      },
      storage,
    );

    const report = createSamplePanelReport();
    report.summary.plainLanguageIssuesCount = 3;
    report.summary.totalPlainLanguageFindings = 3;
    report.plainLanguageFindings = [
      {
        id: 'lang-plain-language-1',
        kind: 'plain-language',
        ruleId: 'plain-language-complex-text',
        title: 'Texto fora do formato de Linguagem Simples',
        reasons: ['Termo jurídico pouco acessível: outrossim.'],
        currentText: 'Outrossim, aguarde.',
        suggestedText: 'Além disso, aguarde.',
        readabilityScore: 42,
        selector: '#msg-juridica',
        snippet: '<p id="msg-juridica">Outrossim, aguarde.</p>',
        box: { top: 10, left: 10, width: 200, height: 24, right: 210, bottom: 34 },
      },
      {
        id: 'lang-gender-neutral-2',
        kind: 'gender-neutral',
        ruleId: 'gender-neutral-language',
        title: 'Sugestão de linguagem sem gênero (masculino genérico)',
        reasons: ['Masculino genérico (O aluno).'],
        currentText: 'O aluno deve aguardar.',
        suggestedText: 'A pessoa estudante deve aguardar.',
        selector: '#msg-aluno',
        snippet: '<p id="msg-aluno">O aluno deve aguardar.</p>',
        box: { top: 40, left: 10, width: 200, height: 24, right: 210, bottom: 64 },
      },
      {
        id: 'lang-ambiguous-text-3',
        kind: 'ambiguous-text',
        ruleId: 'ambiguous-text-clarity',
        title: 'Texto potencialmente dúbio ou vago',
        reasons: ['Prazo vago ("em tempo hábil").'],
        currentText: 'Envie em tempo hábil.',
        suggestedText: 'Envie no prazo definido ([informar quantos dias úteis]).',
        selector: '#msg-dubio',
        snippet: '<p id="msg-dubio">Envie em tempo hábil.</p>',
        box: { top: 70, left: 10, width: 200, height: 24, right: 210, bottom: 94 },
      },
    ];

    panel.render(report);

    const langTab = shadow.getElementById('wcag-tab-language') as HTMLButtonElement;
    expect(langTab).not.toBeNull();
    expect(langTab.textContent).toContain('Linguagem (3)');
    langTab.click();

    expect(shadow.textContent).toContain('Versão Atual:');
    expect(shadow.textContent).toContain('Versão Sugerida:');
    expect(shadow.querySelectorAll('.item-card')).toHaveLength(3);

    const allFilter = shadow.querySelector(
      '[data-focus-key="lang-filter-all"]',
    ) as HTMLButtonElement;
    expect(allFilter.textContent).toContain('Todos (3)');

    (
      shadow.querySelector('[data-focus-key="lang-filter-plain-language"]') as HTMLButtonElement
    ).click();
    expect(shadow.querySelectorAll('.item-card')).toHaveLength(1);
    expect(shadow.querySelector('.pill-lang')?.textContent).toBe('Linguagem Simples');

    (
      shadow.querySelector('[data-focus-key="lang-filter-gender-neutral"]') as HTMLButtonElement
    ).click();
    expect(shadow.querySelectorAll('.item-card')).toHaveLength(1);
    expect(shadow.querySelector('.pill-lang')?.textContent).toBe('Sem Gênero');

    (
      shadow.querySelector('[data-focus-key="lang-filter-ambiguous-text"]') as HTMLButtonElement
    ).click();
    expect(shadow.querySelectorAll('.item-card')).toHaveLength(1);
    expect(shadow.querySelector('.pill-lang')?.textContent).toBe('Texto Dúbio');
  });

  it('allows collapsing and expanding both toolbar and filter-bar regions independently and together to expand errors list', () => {
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    document.body.appendChild(host);

    const overlay = new VisualOverlayRenderer(document, window, shadow);
    const panel = new AuditorPanelRenderer(
      document,
      shadow,
      overlay,
      {
        showKeyboardOrder: true,
        showIssueHighlights: true,
        showScreenReaderBadges: false,
        showLandmarksAndHeadings: false,
      },
      {
        onRevalidate: vi.fn(),
        onClose: vi.fn(),
        onVisibilityChange: vi.fn(),
        onVisionModeChange: vi.fn(),
      },
    );

    const report = createSamplePanelReport();
    panel.render(report);

    const liveRegion = shadow.querySelector('[aria-live="polite"]') as HTMLElement;
    expect((shadow.getElementById('wcag-toolbar-region') as HTMLElement).hidden).toBe(true);
    expect(
      shadow
        .querySelector('[data-focus-key="toggle-toolbar-section"]')
        ?.getAttribute('aria-expanded'),
    ).toBe('false');
    expect((shadow.getElementById('wcag-filter-region') as HTMLElement).hidden).toBe(false);
    expect((shadow.getElementById('wcag-triage-region') as HTMLElement).hidden).toBe(false);

    // 1. Expandir e ocultar novamente ferramentas/simuladores
    const toggleToolbarBtn = shadow.querySelector(
      '[data-focus-key="toggle-toolbar-section"]',
    ) as HTMLButtonElement;
    toggleToolbarBtn.focus();
    toggleToolbarBtn.click();
    const toolbarRegion = shadow.getElementById('wcag-toolbar-region') as HTMLElement;
    expect(toolbarRegion.hidden).toBe(false);
    expect(toolbarRegion.getAttribute('role')).toBe('region');
    expect(toolbarRegion.getAttribute('aria-label')).toBe('Ferramentas e simuladores');
    expect(toolbarRegion.tabIndex).toBe(0);
    expect(AUDITOR_SHADOW_STYLES).toMatch(/\.panel-body\{[^}]*overflow-y:auto[^}]*\}/);
    expect(AUDITOR_SHADOW_STYLES).toMatch(/\.toolbar\{[^}]*overflow-y:auto[^}]*\}/);
    expect(AUDITOR_SHADOW_STYLES).toMatch(/\.toolbar\{[^}]*max-height:55vh[^}]*\}/);
    expect(AUDITOR_SHADOW_STYLES).toMatch(/\.toolbar\{[^}]*flex:0 0 auto[^}]*\}/);
    expect(AUDITOR_SHADOW_STYLES).not.toMatch(/\.toolbar\{[^}]*flex-shrink:1[^}]*\}/);
    expect(AUDITOR_SHADOW_STYLES).toContain('.auditor-panel.dock-bottom .toolbar{max-height:36vh}');
    expect(AUDITOR_SHADOW_STYLES).toMatch(/\.filter-bar\{[^}]*flex:0 0 auto[^}]*\}/);
    expect(AUDITOR_SHADOW_STYLES).toMatch(/\.filter-bar\{[^}]*overflow-y:auto[^}]*\}/);
    expect(
      shadow
        .querySelector('[data-focus-key="toggle-toolbar-section"]')
        ?.getAttribute('aria-expanded'),
    ).toBe('true');
    expect(shadow.activeElement?.getAttribute('data-focus-key')).toBe('toggle-toolbar-section');

    (
      shadow.querySelector('[data-focus-key="toggle-toolbar-section"]') as HTMLButtonElement
    ).click();
    expect((shadow.getElementById('wcag-toolbar-region') as HTMLElement).hidden).toBe(true);
    expect(liveRegion.textContent).toContain('Barra de ferramentas');

    // 2. Aplicar filtro e ocultar barra de filtros (resumo exibe contagem ativa)
    (shadow.querySelector('[data-focus-key="filter-sev-error"]') as HTMLButtonElement).click();
    const toggleFilterBtn = shadow.querySelector(
      '[data-focus-key="toggle-filter-section"]',
    ) as HTMLButtonElement;
    toggleFilterBtn.click();
    expect((shadow.getElementById('wcag-filter-region') as HTMLElement).hidden).toBe(true);
    expect(
      shadow
        .querySelector('[data-focus-key="toggle-filter-section"]')
        ?.getAttribute('aria-expanded'),
    ).toBe('false');
    expect(shadow.textContent).toContain('1/2 · 1 filtro(s)');
    expect(shadow.querySelectorAll('.item-card')).toHaveLength(1);

    // 3. Fechar "Por onde começar" pelo botão × (move foco para o botão de reabrir e mantém resumo)
    (shadow.querySelector('[data-focus-key="triage-close"]') as HTMLButtonElement).click();
    expect((shadow.getElementById('wcag-triage-region') as HTMLElement).hidden).toBe(true);
    expect(
      shadow
        .querySelector('[data-focus-key="toggle-triage-section"]')
        ?.getAttribute('aria-expanded'),
    ).toBe('false');
    expect(shadow.activeElement?.getAttribute('data-focus-key')).toBe('toggle-triage-section');
    expect(shadow.textContent).toContain('urgente(s)');

    // 4. Botão redundante "Ampliar erros / Mostrar filtros" foi removido; alternância continua disponível via método público
    expect(shadow.querySelector('[data-focus-key="toggle-expand-errors"]')).toBeNull();
    panel.toggleExpandErrorsView();
    expect((shadow.getElementById('wcag-toolbar-region') as HTMLElement).hidden).toBe(false);
    expect((shadow.getElementById('wcag-filter-region') as HTMLElement).hidden).toBe(false);
    expect((shadow.getElementById('wcag-triage-region') as HTMLElement).hidden).toBe(false);

    panel.toggleExpandErrorsView();
    expect((shadow.getElementById('wcag-toolbar-region') as HTMLElement).hidden).toBe(true);
    expect((shadow.getElementById('wcag-filter-region') as HTMLElement).hidden).toBe(true);
    expect((shadow.getElementById('wcag-triage-region') as HTMLElement).hidden).toBe(true);
    expect(liveRegion.textContent).toContain('ampliar a lista de erros');
  });

  it('attaches non-redundant explanatory hints to specialized accessibility controls and filters', () => {
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    document.body.appendChild(host);

    const overlay = new VisualOverlayRenderer(document, window, shadow);
    const panel = new AuditorPanelRenderer(
      document,
      shadow,
      overlay,
      {
        showKeyboardOrder: true,
        showIssueHighlights: true,
        showScreenReaderBadges: false,
        showLandmarksAndHeadings: false,
      },
      {
        onRevalidate: vi.fn(),
        onClose: vi.fn(),
        onVisibilityChange: vi.fn(),
        onVisionModeChange: vi.fn(),
        onRunDynamicStateAudit: vi.fn(),
        onToggleMagnifier: vi.fn(),
        onToggleVoiceControl: vi.fn(),
        onToggleScreenCurtain: vi.fn(),
        onToggleMotorTremor: vi.fn(),
        onToggleIncludeAaa: vi.fn(),
      },
    );

    panel.render(createSamplePanelReport());

    const technicalKeys = [
      'quick-export-toggle',
      'quick-presets-toggle',
      'overlay-landmarks',
      'overlay-targets',
      'sim-text-spacing',
      'sim-voice-control',
      'sim-screen-curtain',
      'sim-motor-tremor',
      'sim-include-aaa',
      'toolbar-dynamic-focus-test',
      'toolbar-dynamic-states-test',
      'filter-lvl-AAA',
      'filter-group-rule',
      'filter-disability',
      'toggle-toolbar-section',
    ];

    for (const key of technicalKeys) {
      const el = shadow.querySelector(`[data-focus-key="${key}"]`) as HTMLElement | null;
      expect(el).not.toBeNull();
      const hint = el?.getAttribute('data-hint') || '';
      const hintTitle = el?.getAttribute('data-hint-title') || '';
      expect(hint.length).toBeGreaterThan(20);
      expect(hintTitle.length).toBeGreaterThan(3);
      expect(hint.toLowerCase()).not.toBe((el?.textContent || '').trim().toLowerCase());
      expect(el?.hasAttribute('title')).toBe(false);
    }

    (shadow.getElementById('wcag-tab-screen-reader') as HTMLButtonElement).click();
    const ariaHiddenFilter = shadow.querySelector(
      '[data-focus-key="linear-filter-linear-hidden"]',
    ) as HTMLElement | null;
    expect(ariaHiddenFilter?.getAttribute('data-hint-title')).toContain('aria-hidden');
    expect(ariaHiddenFilter?.getAttribute('data-hint')).toContain('leitores de tela');
  });

  it('displays WCAG 1.4.13 accessible tooltip on focus/hover and dismisses on Escape before minimizing', () => {
    vi.useFakeTimers();
    try {
      const host = document.createElement('div');
      const shadow = host.attachShadow({ mode: 'open' });
      document.body.appendChild(host);

      const overlay = new VisualOverlayRenderer(document, window, shadow);
      const panel = new AuditorPanelRenderer(
        document,
        shadow,
        overlay,
        {
          showKeyboardOrder: true,
          showIssueHighlights: true,
          showScreenReaderBadges: false,
          showLandmarksAndHeadings: false,
        },
        {
          onRevalidate: vi.fn(),
          onClose: vi.fn(),
          onVisibilityChange: vi.fn(),
          onVisionModeChange: vi.fn(),
        },
      );

      panel.setHintMode('auto-3s');
      panel.render(createSamplePanelReport());

      const panelEl = shadow.querySelector('.auditor-panel') as HTMLElement;
      const tooltipEl = shadow.getElementById('wcag-panel-hint-tooltip') as HTMLElement;
      const sarifBtn = shadow.querySelector(
        '[data-focus-key="quick-export-toggle"]',
      ) as HTMLElement;

      expect(tooltipEl).not.toBeNull();
      expect(tooltipEl.getAttribute('role')).toBe('tooltip');
      expect(tooltipEl.hidden).toBe(true);

      // 1. Focus exibe tooltip e associa aria-describedby
      sarifBtn.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
      expect(tooltipEl.hidden).toBe(false);
      expect(tooltipEl.textContent).toContain('exportação');
      expect(sarifBtn.getAttribute('aria-describedby')).toBe('wcag-panel-hint-tooltip');

      // 2. Primeiro Escape dispensa apenas o tooltip (sem minimizar o painel)
      panelEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      expect(tooltipEl.hidden).toBe(true);
      expect(sarifBtn.hasAttribute('aria-describedby')).toBe(false);
      expect(panelEl.classList.contains('minimized')).toBe(false);

      // 3. Segundo Escape com tooltip já fechado minimiza o painel normalmente
      panelEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      expect(panelEl.classList.contains('minimized')).toBe(true);
      expect(tooltipEl.hidden).toBe(true);

      // Restaurar painel e validar hover/focusout
      panelEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      expect(panelEl.classList.contains('minimized')).toBe(false);

      const vpatBtn = shadow.querySelector(
        '[data-focus-key="quick-presets-toggle"]',
      ) as HTMLElement;
      vpatBtn.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      expect(tooltipEl.hidden).toBe(false);
      expect(tooltipEl.textContent).toContain('Pacotes');

      vpatBtn.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: panelEl }));
      vi.advanceTimersByTime(150);
      expect(tooltipEl.hidden).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('supports hint display modes (off default, auto-3s, sticky), closes on click, and persists mode in Storage', () => {
    vi.useFakeTimers();
    try {
      const host = document.createElement('div');
      const shadow = host.attachShadow({ mode: 'open' });
      document.body.appendChild(host);

      const storage = createMemoryStorage();
      const overlay = new VisualOverlayRenderer(document, window, shadow);
      const panel = new AuditorPanelRenderer(
        document,
        shadow,
        overlay,
        {
          showKeyboardOrder: true,
          showIssueHighlights: true,
          showScreenReaderBadges: false,
          showLandmarksAndHeadings: false,
        },
        {
          onRevalidate: vi.fn(),
          onClose: vi.fn(),
          onVisibilityChange: vi.fn(),
          onVisionModeChange: vi.fn(),
        },
        storage,
      );

      panel.render(createSamplePanelReport());

      const tooltipEl = shadow.getElementById('wcag-panel-hint-tooltip') as HTMLElement;
      const hintSelect = shadow.querySelector(
        '[data-focus-key="toolbar-hints-select"]',
      ) as HTMLSelectElement;

      // 1. Padrão é Sem Hints (off): não exibe em hover nem foco
      expect(hintSelect.value).toBe('off');
      const vpatBtnOff = shadow.querySelector(
        '[data-focus-key="quick-presets-toggle"]',
      ) as HTMLElement;
      vpatBtnOff.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      vpatBtnOff.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
      expect(tooltipEl.hidden).toBe(true);

      // 2. Modo Hints (3s): abre, permanece aos 2900ms e fecha automaticamente aos 3000ms; persiste no Storage
      hintSelect.value = 'auto-3s';
      hintSelect.dispatchEvent(new Event('change', { bubbles: true }));
      expect(storage.getItem('wcag-auditor-hint-mode')).toBe('auto-3s');

      const sarifBtn = shadow.querySelector(
        '[data-focus-key="quick-export-toggle"]',
      ) as HTMLElement;
      sarifBtn.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      expect(tooltipEl.hidden).toBe(false);
      vi.advanceTimersByTime(2900);
      expect(tooltipEl.hidden).toBe(false);
      vi.advanceTimersByTime(100);
      expect(tooltipEl.hidden).toBe(true);

      // Pausa auto-hide quando o ponteiro entra no tooltip e fecha ao clicar no trigger
      const revalBtn = shadow.querySelector(
        '[data-focus-key="quick-revalidate"]',
      ) as HTMLButtonElement;
      revalBtn.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      expect(tooltipEl.hidden).toBe(false);
      tooltipEl.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
      vi.advanceTimersByTime(4000);
      expect(tooltipEl.hidden).toBe(false);
      revalBtn.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      expect(tooltipEl.hidden).toBe(true);

      // 3. Modo Hints Fixos (sticky): permanece aberto mesmo após 10000ms e persiste entre instâncias
      const updatedSelect = shadow.querySelector(
        '[data-focus-key="toolbar-hints-select"]',
      ) as HTMLSelectElement;
      updatedSelect.value = 'sticky';
      updatedSelect.dispatchEvent(new Event('change', { bubbles: true }));
      expect(storage.getItem('wcag-auditor-hint-mode')).toBe('sticky');

      const vpatBtnSticky = shadow.querySelector(
        '[data-focus-key="quick-presets-toggle"]',
      ) as HTMLElement;
      vpatBtnSticky.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      expect(tooltipEl.hidden).toBe(false);
      vi.advanceTimersByTime(10000);
      expect(tooltipEl.hidden).toBe(false);

      // Nova instância carrega preferência persistida ('sticky')
      const host2 = document.createElement('div');
      const shadow2 = host2.attachShadow({ mode: 'open' });
      document.body.appendChild(host2);
      const panel2 = new AuditorPanelRenderer(
        document,
        shadow2,
        new VisualOverlayRenderer(document, window, shadow2),
        {
          showKeyboardOrder: true,
          showIssueHighlights: true,
          showScreenReaderBadges: false,
          showLandmarksAndHeadings: false,
        },
        {
          onRevalidate: vi.fn(),
          onClose: vi.fn(),
          onVisibilityChange: vi.fn(),
          onVisionModeChange: vi.fn(),
        },
        storage,
      );
      panel2.render(createSamplePanelReport());
      const select2 = shadow2.querySelector(
        '[data-focus-key="toolbar-hints-select"]',
      ) as HTMLSelectElement;
      expect(select2.value).toBe('sticky');
    } finally {
      vi.useRealTimers();
    }
  });

  it('defaults overlay visibility to off for Ordem Tab and Destaques Erro', () => {
    expect(DEFAULT_OVERLAY_VISIBILITY.showKeyboardOrder).toBe(false);
    expect(DEFAULT_OVERLAY_VISIBILITY.showIssueHighlights).toBe(false);

    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    document.body.appendChild(host);

    const panel = new AuditorPanelRenderer(
      document,
      shadow,
      new VisualOverlayRenderer(document, window, shadow),
      DEFAULT_OVERLAY_VISIBILITY,
      {
        onRevalidate: vi.fn(),
        onClose: vi.fn(),
        onVisibilityChange: vi.fn(),
        onVisionModeChange: vi.fn(),
      },
      createMemoryStorage(),
    );
    panel.render(createSamplePanelReport());

    const tabToggle = shadow.querySelector('[data-focus-key="overlay-tab"]') as HTMLInputElement;
    const issuesToggle = shadow.querySelector(
      '[data-focus-key="overlay-issues"]',
    ) as HTMLInputElement;
    expect(tabToggle.checked).toBe(false);
    expect(issuesToggle.checked).toBe(false);
  });

  it('stacks card footer selector above wrapping action buttons without squishing code or overflowing', () => {
    expect(AUDITOR_SHADOW_STYLES).toContain(
      '.card-footer{display:flex;flex-direction:column;align-items:stretch;gap:6px;margin-top:6px}',
    );
    expect(AUDITOR_SHADOW_STYLES).toContain(
      '.card-footer-actions{display:flex;align-items:center;gap:5px;flex-wrap:wrap;min-width:0;max-width:100%}',
    );
    expect(AUDITOR_SHADOW_STYLES).toContain('overflow-wrap:anywhere;word-break:break-word');
    expect(AUDITOR_SHADOW_STYLES).not.toContain('word-break:break-all;flex:1');
  });

  it('guarantees data-hint on 100% of main Panel controls and DevTools panel.html buttons', () => {
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    document.body.appendChild(host);
    const overlay = new VisualOverlayRenderer(document, window, shadow);
    const panel = new AuditorPanelRenderer(
      document,
      shadow,
      overlay,
      DEFAULT_OVERLAY_VISIBILITY,
      {
        onRevalidate: vi.fn(),
        onClose: vi.fn(),
        onVisibilityChange: vi.fn(),
        onVisionModeChange: vi.fn(),
        onToggleNoCss: vi.fn(),
        onRunSkipLinkCheck: vi.fn(),
        onRunTolerantFormatTest: vi.fn(),
        onRunFormValidationTest: vi.fn(),
        onRunQuickMatrix: vi.fn(),
        onRunPrintAudit: vi.fn(),
      },
      createMemoryStorage(),
    );
    panel.render(createSamplePanelReport());
    panel.setToolbarCollapsed(false);

    const regions = shadow.querySelectorAll(
      '.panel-header button, .status-strip button, .quick-action-bar button, #wcag-toolbar-region button',
    );
    expect(regions.length).toBeGreaterThan(20);
    const missingPanel: string[] = [];
    for (const btn of Array.from(regions)) {
      const hint = btn.getAttribute('data-hint')?.trim();
      if (!hint) {
        missingPanel.push((btn.textContent || btn.getAttribute('aria-label') || '').trim());
      }
    }
    expect(missingPanel).toEqual([]);

    const devToolsHtml = readFileSync(
      resolve(process.cwd(), 'extensions/chrome-devtools/panel.html'),
      'utf8',
    );
    const parsedDoc = new window.DOMParser().parseFromString(devToolsHtml, 'text/html');
    const dtButtons = Array.from(parsedDoc.querySelectorAll('button'));
    expect(dtButtons.length).toBeGreaterThan(30);
    const missingDt = dtButtons
      .filter((btn) => !btn.getAttribute('data-hint')?.trim())
      .map((btn) => btn.id || (btn.textContent || '').trim());
    expect(missingDt).toEqual([]);
  });
});
