import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildActionPlan,
  formatActionPlanAsMarkdown,
  formatIssueAsMarkdownTicket,
  inferIssuePageRegion,
} from '../src/analyzers/action-plan-builder';
import { runAccessibilityAudit } from '../src/analyzers/audit-runner';
import { createDefaultManualChecklist } from '../src/analyzers/manual-checklist';
import { AuditReport } from '../src/types/audit';
import { VisualOverlayRenderer } from '../src/ui/overlay-renderer';
import { AuditorPanelRenderer } from '../src/ui/panel-renderer';

function createTriageSampleReport(): AuditReport {
  return {
    url: 'https://portal.gov.local/servicos',
    pageTitle: 'Portal de Serviços',
    documentLang: 'pt-BR',
    auditedAtIso: '2026-12-14T15:00:00.000Z',
    summary: {
      totalIssues: 3,
      errorCount: 2,
      warningCount: 1,
      keyboardIssuesCount: 1,
      contrastIssuesCount: 1,
      screenReaderIssuesCount: 1,
      plainLanguageIssuesCount: 0,
      totalFocusableElements: 4,
      totalContrastChecks: 2,
      passedContrastChecks: 1,
      totalScreenReaderItems: 3,
      totalPlainLanguageFindings: 0,
      meetsMinimumWcagAPlusContrast: false,
      accessibilityScore: {
        score: 78,
        grade: 'B',
        errorPenalty: 20,
        warningPenalty: 2,
      },
    },
    issues: [
      {
        id: 'issue-1',
        ruleId: 'button-name-missing',
        wcagCriterion: '4.1.2 Nome, Função e Valor',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'error',
        title: 'Botão sem nome acessível',
        description: 'Botão apenas com ícone.',
        recommendation: 'Adicione aria-label descritivo.',
        fixExample: {
          before: '<button></button>',
          after: '<button aria-label="Abrir menu"></button>',
        },
        selector: 'header > nav > button#menu-btn',
        snippet: '<button id="menu-btn"></button>',
      },
      {
        id: 'issue-2',
        ruleId: 'color-contrast-minimum',
        wcagCriterion: '1.4.3 Contraste (Mínimo)',
        wcagLevel: 'AA',
        category: 'contrast',
        severity: 'error',
        title: 'Contraste insuficiente',
        description: 'Texto cinza claro.',
        recommendation: 'Escurecer texto.',
        suggestedColorHex: '#595959',
        selector: 'main > p#texto-fraco',
        snippet: '<p id="texto-fraco">Olá</p>',
      },
      {
        id: 'issue-3',
        ruleId: 'portal-search-missing-landmark',
        wcagCriterion: '1.3.1 / 2.4.1 Região de Busca',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'warning',
        title: 'Busca sem landmark search',
        description: 'Falta role="search".',
        recommendation: 'Adicione role="search".',
        selector: 'header > form#busca-topo',
        snippet: '<form id="busca-topo"><input type="search"></form>',
      },
    ],
    keyboardStops: [],
    contrastMeasurements: [],
    screenReaderItems: [],
    linearReadingFlow: [],
    manualChecklist: createDefaultManualChecklist(),
  };
}

describe('v8.0 Portal Widgets, Action Plan Triage & Simplified Panel UI', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    document.documentElement.setAttribute('lang', 'pt-BR');
    document.title = 'Intranet Teste';
  });

  it('detects all 6 new portal/intranet widget accessibility issues when non-compliant', () => {
    document.body.innerHTML = `
      <a href="#main-content">Pular para conteúdo</a>
      <header>
        <form action="/busca">
          <input type="search" aria-label="Buscar no portal" placeholder="Buscar">
        </form>
      </header>
      <main id="main-content">
        <h1>Portal Corporativo</h1>
        <div class="carousel" data-autoplay="true">
          <div class="carousel-item">Banner 1</div>
          <div class="carousel-item">Banner 2</div>
          <button type="button">Avançar</button>
        </div>

        <div id="cookie-lgpd-banner" class="cookie-banner">
          Usamos cookies para melhorar sua experiência conforme a LGPD.
          <div onclick="return false;">Aceitar cookies</div>
        </div>

        <div class="dropzone">
          <input type="file" style="display: none;">
          <span>Arraste seu documento PDF aqui</span>
        </div>

        <div id="editor-parecer" contenteditable="true" style="height: 80px;">
          <p>Digite seu parecer</p>
        </div>

        <div class="spinner">Carregando dados...</div>
      </main>
    `;

    const report = runAccessibilityAudit(document, window);
    const rules = new Set(report.issues.map((i) => i.ruleId));

    expect(rules.has('carousel-autoplay-missing-controls')).toBe(true);
    expect(rules.has('cookie-consent-banner-inaccessible')).toBe(true);
    expect(rules.has('file-upload-dropzone-inaccessible')).toBe(true);
    expect(rules.has('rich-text-editor-missing-semantics')).toBe(true);
    expect(rules.has('loading-indicator-not-announced')).toBe(true);
    expect(rules.has('portal-search-missing-landmark')).toBe(true);

    for (const ruleId of [
      'carousel-autoplay-missing-controls',
      'cookie-consent-banner-inaccessible',
      'file-upload-dropzone-inaccessible',
      'rich-text-editor-missing-semantics',
      'loading-indicator-not-announced',
      'portal-search-missing-landmark',
    ]) {
      const issue = report.issues.find((i) => i.ruleId === ruleId);
      expect(issue).toBeDefined();
      expect(issue?.fixExample).toBeDefined();
      expect(issue?.affectedDisabilities?.length).toBeGreaterThan(0);
      expect(issue?.userImpactSummary).toBeTruthy();
    }
  });

  it('does not trigger false positives when portal/intranet widgets follow accessible patterns', () => {
    document.body.innerHTML = `
      <a href="#main-content">Pular para conteúdo</a>
      <header>
        <form role="search" aria-label="Busca global">
          <label for="busca-global">Buscar</label>
          <input id="busca-global" type="search">
        </form>
      </header>
      <main id="main-content">
        <h1>Portal Corporativo</h1>
        <section class="carousel" data-autoplay="true" aria-label="Destaques">
          <div class="carousel-item">Slide 1</div>
          <div class="carousel-item">Slide 2</div>
          <button type="button">Pausar carrossel</button>
          <button type="button" aria-label="Próximo slide">›</button>
        </section>

        <aside role="dialog" aria-label="Preferências de cookies" class="cookie-banner">
          <p>Usamos cookies conforme nossa política de privacidade LGPD.</p>
          <button type="button">Aceitar</button>
          <button type="button">Recusar</button>
        </aside>

        <div class="dropzone">
          <input id="anexo-doc" type="file" class="sr-only">
          <button type="button">Selecionar arquivo</button>
        </div>

        <div contenteditable="true" role="textbox" aria-multiline="true" aria-label="Parecer técnico" style="height: 80px;">
          <p>Texto inicial</p>
        </div>

        <div role="status" aria-live="polite" aria-busy="true">
          <span class="spinner" aria-hidden="true"></span>
          <span>Carregando registros...</span>
        </div>
      </main>
    `;

    const report = runAccessibilityAudit(document, window);
    const rules = new Set(report.issues.map((i) => i.ruleId));

    expect(rules.has('carousel-autoplay-missing-controls')).toBe(false);
    expect(rules.has('cookie-consent-banner-inaccessible')).toBe(false);
    expect(rules.has('file-upload-dropzone-inaccessible')).toBe(false);
    expect(rules.has('rich-text-editor-missing-semantics')).toBe(false);
    expect(rules.has('loading-indicator-not-announced')).toBe(false);
    expect(rules.has('portal-search-missing-landmark')).toBe(false);
  });

  it('builds actionable priority plan, classifies template vs content regions, and exports Markdown tickets', () => {
    const report = createTriageSampleReport();
    const plan = buildActionPlan(report);

    expect(plan.summary.currentScore).toBe(78);
    expect(plan.summary.templateIssuesCount).toBe(2);
    expect(plan.summary.pageIssuesCount).toBe(1);
    expect(plan.summary.quickWinsCount).toBeGreaterThanOrEqual(2);
    expect(plan.summary.quickWinScoreGain).toBe(12);
    expect(plan.summary.projectedScoreAfterQuickWins).toBe(90);

    expect(inferIssuePageRegion('header > nav > button#menu-btn')).toBe('header');
    expect(inferIssuePageRegion('main > p#texto-fraco')).toBe('main');

    const meta1 = plan.issueMetaById['issue-1'];
    expect(meta1.isTemplateWide).toBe(true);
    expect(meta1.regionLabel).toBe('Cabeçalho');

    const ticket = formatIssueAsMarkdownTicket(report.issues[0], meta1);
    expect(ticket).toContain('### [Acessibilidade] Botão sem nome acessível');
    expect(ticket).toContain('Template global');
    expect(ticket).toContain('<!-- Depois -->');

    const fullPlanMd = formatActionPlanAsMarkdown(report, plan);
    expect(fullPlanMd).toContain('# Plano de Ação de Acessibilidade — Portal de Serviços');
    expect(fullPlanMd).toContain('- [ ] **1.');
    expect(fullPlanMd).toContain('button-name-missing');
  });

  it('renders grouped toolbar, "Por onde começar" triage strip, Action Plan view, and reset filters in AuditorPanelRenderer', () => {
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

    const report = createTriageSampleReport();
    panel.render(report);

    // 1. Grupos rotulados na barra de ferramentas
    const groupLabels = Array.from(shadow.querySelectorAll('.toolbar-group-label')).map((el) =>
      (el.textContent || '').trim(),
    );
    expect(groupLabels).toEqual([
      'Auditoria',
      'Camadas na página (Alt+1–5)',
      'Testar & Simular',
      'Testes Ativos',
      'Visão & Layout',
      'Assistivas & Jornada',
    ]);

    // 2. Faixa Por onde começar + filtro rápido de Template Global
    expect(shadow.textContent).toContain('Por onde começar');
    const templateChip = shadow.querySelector(
      '[data-focus-key="triage-template"]',
    ) as HTMLButtonElement;
    expect(templateChip).not.toBeNull();
    expect(templateChip.textContent).toContain('Template Global (2)');
    templateChip.click();

    expect(shadow.querySelectorAll('.item-card')).toHaveLength(2);
    expect(shadow.querySelector('[data-focus-key="filter-reset-all"]')).not.toBeNull();

    // 3. Limpar filtros restaura todas as ocorrências
    (shadow.querySelector('[data-focus-key="filter-reset-all"]') as HTMLButtonElement).click();
    expect(shadow.querySelectorAll('.item-card')).toHaveLength(3);

    // 4. Alternar para modo Plano de Ação
    const planBtn = shadow.querySelector(
      '[data-focus-key="triage-view-plan"]',
    ) as HTMLButtonElement;
    planBtn.click();
    const updatedPlanBtn = shadow.querySelector(
      '[data-focus-key="triage-view-plan"]',
    ) as HTMLButtonElement;
    expect(updatedPlanBtn.getAttribute('aria-pressed')).toBe('true');
    expect(shadow.textContent).toContain('O que alterar:');
    expect(shadow.querySelector('[data-focus-key="card-copy-ticket"]')).not.toBeNull();

    // 5. Hints acessíveis presentes nos novos controles sem title nativo
    for (const key of [
      'triage-urgent',
      'triage-quick-wins',
      'triage-template',
      'triage-view-plan',
      'triage-sort',
      'triage-copy-plan',
      'toggle-triage-section',
      'triage-close',
    ]) {
      const el = shadow.querySelector(`[data-focus-key="${key}"]`) as HTMLElement | null;
      expect(el).not.toBeNull();
      expect((el?.getAttribute('data-hint') || '').length).toBeGreaterThan(20);
      expect(el?.hasAttribute('title')).toBe(false);
    }

    // 6. Fechar e reabrir o quadro "Por onde começar"
    (shadow.querySelector('[data-focus-key="triage-close"]') as HTMLButtonElement).click();
    expect((shadow.getElementById('wcag-triage-region') as HTMLElement).hidden).toBe(true);
    (shadow.querySelector('[data-focus-key="toggle-triage-section"]') as HTMLButtonElement).click();
    expect((shadow.getElementById('wcag-triage-region') as HTMLElement).hidden).toBe(false);
  });
});
