import { beforeEach, describe, expect, it, vi } from 'vitest';
import { parseAuditConfigJson } from '../src/analyzers/audit-config';
import {
  addLocalSuppression,
  findMatchingLocalSuppression,
  formatSuppressionsForA11yRc,
  loadLocalSuppressions,
  removeLocalSuppression,
  saveLocalSuppressions,
} from '../src/analyzers/local-suppressions';
import {
  createDefaultManualChecklist,
  findIssuesForManualItem,
  findManualItemsForIssue,
} from '../src/analyzers/manual-checklist';
import {
  buildSessionBaselineSnapshot,
  diffReportAgainstSessionBaseline,
  loadSessionBaseline,
  saveSessionBaseline,
} from '../src/analyzers/session-baseline';
import { buildWcagCoverageMatrix } from '../src/analyzers/wcag-coverage-matrix';
import { AuditIssue, AuditReport } from '../src/types/audit';
import { VisualOverlayRenderer } from '../src/ui/overlay-renderer';
import { AuditorPanelRenderer } from '../src/ui/panel-renderer';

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

function makeTestIssues(): AuditIssue[] {
  return [
    {
      id: 'err-alt-1',
      ruleId: 'img-alt-missing',
      wcagCriterion: '1.1.1 Conteúdo Não Textual',
      wcagLevel: 'A',
      category: 'screen-reader',
      severity: 'error',
      confidence: 'certain',
      title: 'Imagem sem alt',
      description: 'Atributo alt ausente.',
      recommendation: 'Adicionar alt.',
      selector: '#hero-img',
      snippet: '<img id="hero-img" src="x.png">',
    },
    {
      id: 'warn-heading-2',
      ruleId: 'heading-or-label-not-descriptive',
      wcagCriterion: '2.4.6 Cabeçalhos e Rótulos',
      wcagLevel: 'AA',
      category: 'screen-reader',
      severity: 'warning',
      confidence: 'needs-review',
      title: 'Cabeçalho genérico',
      description: 'Texto genérico em título.',
      recommendation: 'Descrever seção.',
      selector: 'h2.title',
      snippet: '<h2 class="title">Seção</h2>',
    },
  ];
}

function makePanelTestReport(issues: AuditIssue[] = makeTestIssues()): AuditReport {
  const manualChecklist = createDefaultManualChecklist();
  const baseReport: AuditReport = {
    url: 'https://portal.exemplo.local/dashboard?aba=1',
    pageTitle: 'Painel Inicial',
    documentLang: 'pt-BR',
    auditedAtIso: '2026-12-15T11:00:00.000Z',
    summary: {
      totalIssues: issues.length,
      errorCount: issues.filter((i) => i.severity === 'error').length,
      warningCount: issues.filter((i) => i.severity === 'warning').length,
      keyboardIssuesCount: issues.filter((i) => i.category === 'keyboard').length,
      contrastIssuesCount: issues.filter((i) => i.category === 'contrast').length,
      screenReaderIssuesCount: issues.filter((i) => i.category === 'screen-reader').length,
      totalFocusableElements: 3,
      totalContrastChecks: 4,
      passedContrastChecks: 4,
      totalScreenReaderItems: 5,
      meetsMinimumWcagAPlusContrast: issues.every((i) => i.severity !== 'error'),
    },
    issues,
    keyboardStops: [],
    contrastMeasurements: [],
    screenReaderItems: [],
    linearReadingFlow: [],
    manualChecklist,
    skippedIframes: [
      {
        selector: 'iframe.external',
        src: 'https://cdn.externo.example/embed',
        origin: 'https://cdn.externo.example',
        title: 'Player externo',
        reason: 'cross-origin',
      },
    ],
    performanceProfile: {
      totalDurationMs: 12.4,
      skippedCount: 1,
      analyzers: [
        {
          analyzerId: 'primary-screen-reader',
          category: 'screen-reader',
          durationMs: 4.2,
          issueCount: issues.length,
          skipped: false,
        },
        {
          analyzerId: 'wcag-aaa',
          category: 'multi',
          durationMs: 0,
          issueCount: 0,
          skipped: true,
          skipReason: 'aaa-disabled',
        },
      ],
    },
  };
  baseReport.coverageMatrix = buildWcagCoverageMatrix(baseReport);
  return baseReport;
}

describe('local suppressions, session baseline, manual checklist linking & guided review UI', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  it('persists local suppressions and exports valid .a11yrc.json snippet accepted by parseAuditConfigJson', () => {
    const storage = createMemoryStorage();
    const url = 'https://portal.exemplo.local/dashboard?param=ignored';

    let entries = loadLocalSuppressions(url, storage);
    expect(entries).toEqual([]);

    entries = addLocalSuppression(entries, {
      ruleId: 'img-alt-missing',
      selector: '#hero-img',
      reason: 'Imagem puramente decorativa em revisão de design',
      owner: 'equipe-ux@org.gov.br',
      expiresAt: '2099-12-31',
      pageUrl: url,
    });
    entries = addLocalSuppression(entries, {
      ruleId: 'positive-tabindex',
      selector: '#expired-item',
      reason: 'Supressão vencida',
      expiresAt: '2020-01-01',
      pageUrl: url,
    });
    saveLocalSuppressions(url, entries, storage);

    const reloaded = loadLocalSuppressions(
      'https://portal.exemplo.local/dashboard?other=2',
      storage,
    );
    expect(reloaded).toHaveLength(2);
    expect(reloaded[0]?.owner).toBe('equipe-ux@org.gov.br');

    const activeMatch = findMatchingLocalSuppression(
      { ruleId: 'img-alt-missing', selector: '#hero-img' },
      reloaded,
    );
    expect(activeMatch?.reason).toContain('decorativa');

    const expiredMatch = findMatchingLocalSuppression(
      { ruleId: 'positive-tabindex', selector: '#expired-item' },
      reloaded,
      Date.parse('2026-12-15T00:00:00.000Z'),
    );
    expect(expiredMatch).toBeUndefined();

    const rcJson = formatSuppressionsForA11yRc(reloaded);
    const parsedConfig = parseAuditConfigJson(rcJson);
    expect(parsedConfig.suppressions).toHaveLength(2);
    expect(parsedConfig.suppressions?.[0]).toMatchObject({
      ruleId: 'img-alt-missing',
      selector: '#hero-img',
      owner: 'equipe-ux@org.gov.br',
      expiresAt: '2099-12-31',
    });

    const trimmed = removeLocalSuppression(reloaded, reloaded[1]!.id);
    expect(trimmed).toHaveLength(1);
  });

  it('computes session baseline snapshots and diffs per origin+pathname', () => {
    const storage = createMemoryStorage();
    const initialReport = makePanelTestReport();
    const snapshot = buildSessionBaselineSnapshot(initialReport);
    saveSessionBaseline(snapshot, storage);

    const loaded = loadSessionBaseline('https://portal.exemplo.local/dashboard?tab=other', storage);
    expect(loaded).not.toBeNull();

    const nextReport = makePanelTestReport([
      makeTestIssues()[0]!,
      {
        id: 'new-contrast-3',
        ruleId: 'color-contrast-minimum',
        wcagCriterion: '1.4.3 Contraste (Mínimo)',
        wcagLevel: 'AA',
        category: 'contrast',
        severity: 'error',
        title: 'Novo erro de contraste',
        description: 'Contraste abaixo de 4.5:1.',
        recommendation: 'Ajustar cor.',
        selector: '#novo-texto',
        snippet: '<p id="novo-texto">Novo</p>',
      },
    ]);

    const diff = diffReportAgainstSessionBaseline(nextReport, loaded);
    expect(diff.hasBaseline).toBe(true);
    expect(diff.knownIssueIds).toEqual(['err-alt-1']);
    expect(diff.newIssueIds).toEqual(['new-contrast-3']);
    expect(diff.resolvedCount).toBe(1);
  });

  it('links manual checklist items bidirectionally with findings', () => {
    const checklist = createDefaultManualChecklist();
    const issues = makeTestIssues();
    const matches = findManualItemsForIssue(
      { wcagCriterion: '2.1.1 / 2.4.3 Teclado e Ordem de Foco' },
      checklist,
    );
    expect(matches.length).toBeGreaterThanOrEqual(1);

    const matchingIssues = findIssuesForManualItem(
      { wcagCriterion: '1.1.1 / 2.4.6 Conteúdo e Rótulos' },
      issues,
    );
    expect(matchingIssues.map((i) => i.id)).toContain('err-alt-1');
  });

  it('renders inline suppression form (no window.prompt), baseline diff, coverage tab, and guided review in AuditorPanelRenderer', () => {
    vi.spyOn(window, 'prompt').mockImplementation(() => {
      throw new Error('window.prompt should never be called for inline suppression');
    });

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

    const report = makePanelTestReport();
    panel.render(report);

    // 1. Skipped iframes alert banner visible
    expect(shadow.textContent).toContain('Player externo');
    expect(shadow.textContent).toContain('cross-origin');

    // 2. Inline suppression flow without window.prompt
    const suppressBtn = shadow.querySelector(
      '[data-focus-key="suppress-err-alt-1"]',
    ) as HTMLButtonElement;
    expect(suppressBtn).not.toBeNull();
    suppressBtn.click();

    const form = shadow.querySelector('.suppression-inline-form') as HTMLFormElement;
    expect(form).not.toBeNull();
    const reasonInput = form.querySelector('input[type="text"]') as HTMLInputElement;
    const inputs = form.querySelectorAll('input[type="text"]');
    const ownerInput = inputs[1] as HTMLInputElement;
    reasonInput.value = 'Logo institucional apenas decorativa no mockup';
    ownerInput.value = 'qa@org.gov.br';
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    // Active issues list hides suppressed item; counter reveals "Mostrar suprimidos"
    expect(shadow.textContent).not.toContain('Imagem sem alt');
    const showSuppressedBtn = shadow.querySelector(
      '[data-focus-key="filter-show-suppressed"]',
    ) as HTMLButtonElement;
    expect(showSuppressedBtn).not.toBeNull();
    showSuppressedBtn.click();
    expect(shadow.textContent).toContain('Imagem sem alt');
    expect(shadow.textContent).toContain('SUPRIMIDO');

    // Reset back to active view and verify session baseline pinning & "Só novos"
    (
      shadow.querySelector('[data-focus-key="filter-show-suppressed"]') as HTMLButtonElement
    ).click();
    const pinBtn = shadow.querySelector(
      '[data-focus-key="pin-session-baseline"]',
    ) as HTMLButtonElement;
    expect(pinBtn).not.toBeNull();
    pinBtn.click();

    const updatedReport = makePanelTestReport([
      ...makeTestIssues(),
      {
        id: 'new-link-3',
        ruleId: 'link-name-missing',
        wcagCriterion: '2.4.4 / 4.1.2 Propósito do Link',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'error',
        confidence: 'certain',
        title: 'Link sem nome acessível',
        description: 'Link vazio.',
        recommendation: 'Adicionar texto.',
        selector: '#novo-link',
        snippet: '<a id="novo-link" href="/x"></a>',
      },
    ]);
    panel.render(updatedReport);

    expect(shadow.textContent).toContain('🆕 NOVO');
    const onlyNewBtn = shadow.querySelector(
      '[data-focus-key="filter-only-new"]',
    ) as HTMLButtonElement;
    expect(onlyNewBtn).not.toBeNull();
    onlyNewBtn.click();
    expect(shadow.textContent).toContain('Link sem nome acessível');
    expect(shadow.textContent).not.toContain('Cabeçalho genérico');

    // 3. Cobertura tab renders WCAG matrix & analyzer timings while #wcag-tab-manual remains last
    const tabs = Array.from(shadow.querySelectorAll('[role="tab"]'));
    expect(tabs[tabs.length - 1]?.id).toBe('wcag-tab-manual');
    const coverageTab = shadow.getElementById('wcag-tab-coverage') as HTMLButtonElement;
    expect(coverageTab).not.toBeNull();
    coverageTab.click();
    expect(shadow.textContent).toContain('Automatizados:');
    expect(shadow.textContent).toContain('primary-screen-reader');

    // 4. Manual tab + Revisão Guiada stepper
    const manualTab = shadow.getElementById('wcag-tab-manual') as HTMLButtonElement;
    manualTab.click();
    const guidedStartBtn = shadow.querySelector(
      '[data-focus-key="guided-review-start"]',
    ) as HTMLButtonElement;
    expect(guidedStartBtn).not.toBeNull();
    guidedStartBtn.click();

    expect(shadow.querySelector('.guided-review-box')).not.toBeNull();
    expect(shadow.textContent).toContain('Passo 1 de');
    expect(shadow.textContent).toContain('Cabeçalho genérico');
  });
});
