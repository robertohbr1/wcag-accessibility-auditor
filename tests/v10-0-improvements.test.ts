import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { buildPortalHtml } from '../scripts/portal-template';
import {
  analyzeContentLanguageMismatch,
  detectDominantLanguage,
} from '../src/analyzers/content-language-mismatch-rule';
import { analyzeV10ImplementationQualityRules } from '../src/analyzers/implementation-quality-v10-rules';
import { buildIssueReproductionSteps } from '../src/analyzers/reproduction-steps-builder';
import { analyzeSuppressionCalibration } from '../src/analyzers/suppression-calibrator';
import { runTolerantFormatTest } from '../src/analyzers/tolerant-format-tester';
import type { AuditReport } from '../src/types/audit';
import { buildAnnotatedPageMapSvg } from '../src/ui/annotated-page-screenshot';
import { PAGE_TYPE_PRESETS } from '../src/ui/page-type-presets';
import { ONBOARDING_TOUR_STEPS } from '../src/ui/panel-onboarding-tour';
import { AuditorPanelRenderer } from '../src/ui/panel-renderer';
import { buildSuppressionCalibratorModal } from '../src/ui/panel-suppression-calibrator';
import { DEFAULT_OVERLAY_VISIBILITY } from '../src/ui/panel-toolbar-builder';
import { SessionTimerDetectorController } from '../src/ui/session-timer-detector';

function createDom(html: string, url = 'https://portal.gov.br/servicos'): JSDOM {
  return new JSDOM(`<!doctype html><html lang="pt-BR"><head></head><body>${html}</body></html>`, {
    url,
    pretendToBeVisual: true,
  });
}

function mockRect(el: Element, width: number, height: number): void {
  el.getBoundingClientRect = () => ({
    x: 0,
    y: 0,
    left: 0,
    top: 0,
    width,
    height,
    right: width,
    bottom: height,
    toJSON: () => ({}),
  });
}

describe('v10.0 — 9 regras DOM/CSS + idioma real vs lang', () => {
  it('detects ambiguous repeated button names (>=3)', () => {
    const dom = createDom(`
      <button>Editar</button>
      <button>Editar</button>
      <button>Editar</button>
      <button aria-label="Excluir item 1">Excluir</button>
      <button aria-label="Excluir item 2">Excluir</button>
      <button aria-label="Excluir item 3">Excluir</button>
    `);
    const issues = analyzeV10ImplementationQualityRules(
      dom.window.document,
      dom.window as unknown as Window,
      Array.from(dom.window.document.querySelectorAll('*')),
      { value: 0 },
    );
    const hits = issues.filter((i) => i.ruleId === 'usability-ambiguous-repeated-button-names');
    expect(hits).toHaveLength(1);
    expect(hits[0].title).toContain('3 botões repetidos');
  });

  it('detects CSS :hover-only reveal without :focus/:focus-within counterpart', () => {
    const dom = createDom(`
      <style>
        .drop:hover .menu { display: block; }
        .ok-drop:hover .ok-menu, .ok-drop:focus-within .ok-menu { display: block; }
      </style>
      <div class="drop"><div class="menu">Itens</div></div>
      <div class="ok-drop"><div class="ok-menu">OK</div></div>
    `);
    const issues = analyzeV10ImplementationQualityRules(
      dom.window.document,
      dom.window as unknown as Window,
      Array.from(dom.window.document.querySelectorAll('*')),
      { value: 0 },
    );
    const hits = issues.filter((i) => i.ruleId === 'css-hover-only-reveal-no-focus');
    expect(hits).toHaveLength(1);
    expect(hits[0].title).toContain('.drop:hover .menu');
  });

  it('detects placeholder Lorem ipsum, generic title, restrictive maxlength, blocked copy, scroll-jacking, oversized image, and empty table', () => {
    const dom = createDom(`
      <p>Lorem ipsum dolor sit amet, consectetur adipiscing elit.</p>
      <a href="https://example.com/teste">Link exemplo</a>
      <input id="email" type="email" maxlength="20" />
      <article style="user-select: none;">Este parágrafo informativo longo não pode ser selecionado por usuários de leitura assistida.</article>
      <div onwheel="event.preventDefault()">Área travada</div>
      <img id="huge-img" src="/foto.jpg" alt="Foto" />
      <table id="empty-tbl"><thead><tr><th>Nome</th></tr></thead><tbody></tbody></table>
      <table id="empty-ok"><thead><tr><th>Nome</th></tr></thead><tbody></tbody></table>
      <p role="status">Nenhum registro encontrado.</p>
    `);
    dom.window.document.title = 'React App';
    dom.window.document.body.style.scrollSnapType = 'y mandatory';
    const img = dom.window.document.getElementById('huge-img') as HTMLImageElement;
    Object.defineProperty(img, 'complete', { value: true });
    Object.defineProperty(img, 'naturalWidth', { value: 2400 });
    Object.defineProperty(img, 'naturalHeight', { value: 1600 });
    mockRect(img, 300, 200);

    const issues = analyzeV10ImplementationQualityRules(
      dom.window.document,
      dom.window as unknown as Window,
      Array.from(dom.window.document.querySelectorAll('*')),
      { value: 0 },
    );
    const ruleIds = new Set(issues.map((i) => i.ruleId));
    expect(ruleIds.has('usability-placeholder-lorem-ipsum-content')).toBe(true);
    expect(ruleIds.has('usability-generic-document-title')).toBe(true);
    expect(ruleIds.has('usability-restrictive-maxlength')).toBe(true);
    expect(ruleIds.has('usability-text-selection-or-copy-blocked')).toBe(true);
    expect(ruleIds.has('usability-scroll-jacking')).toBe(true);
    expect(ruleIds.has('usability-oversized-image-asset')).toBe(true);
    const emptyHits = issues.filter((i) => i.ruleId === 'usability-empty-table-without-message');
    expect(emptyHits).toHaveLength(1);
    expect(emptyHits[0].selector).toContain('empty-tbl');
  });

  it('detects html lang mismatch against real visible content language', () => {
    const ptText =
      'Para fazer a consulta dos seus processos no portal, você pode informar o número do protocolo e clicar em pesquisar. Também está disponível para todos os cidadãos um manual completo com instruções antes e depois do envio.';
    expect(detectDominantLanguage(ptText).lang).toBe('pt');

    const badDom = createDom(`<main><p>${ptText}</p></main>`);
    badDom.window.document.documentElement.setAttribute('lang', 'en');
    const issues = analyzeContentLanguageMismatch(
      badDom.window.document,
      badDom.window as unknown as Window,
      { value: 0 },
    );
    expect(issues).toHaveLength(1);
    expect(issues[0].ruleId).toBe('html-lang-content-mismatch');

    const okDom = createDom(`<main><p>${ptText}</p></main>`);
    expect(
      analyzeContentLanguageMismatch(okDom.window.document, okDom.window as unknown as Window, {
        value: 0,
      }),
    ).toHaveLength(0);
  });
});

describe('v10.0 — Formatos tolerantes, timers de sessão, reprodução 30s, calibração, mapa anotado, presets e tour', () => {
  it('flags rigid phone/cpf fields in runTolerantFormatTest and restores original values', () => {
    const dom = createDom(`
      <form>
        <input id="tel-bad" type="tel" pattern="^[0-9]{11}$" value="51999999999" />
        <input id="cpf-ok" name="cpf" value="123" />
      </form>
    `);
    const report = runTolerantFormatTest(dom.window.document, dom.window as unknown as Window);
    expect(report.testedFields).toBe(2);
    expect(report.passed).toBe(false);
    expect(report.rejectedCount).toBeGreaterThanOrEqual(1);
    expect((dom.window.document.getElementById('tel-bad') as HTMLInputElement).value).toBe(
      '51999999999',
    );
  });

  it('detects long session expiration timers without warning and restores setTimeout on dispose', () => {
    const dom = createDom('<main><p>Área autenticada</p></main>');
    const win = dom.window as unknown as Window;
    const origTimeout = win.setTimeout;
    const detector = new SessionTimerDetectorController(dom.window.document, win);
    detector.install();
    const id = win.setTimeout(() => {
      const logout = true;
      return logout;
    }, 900_000);
    win.clearTimeout(id);
    const snap = detector.getSnapshot();
    expect(snap.timers).toHaveLength(1);
    expect(snap.unwarnedCount).toBe(1);
    expect(snap.timers[0].durationLabel).toBe('15 min');
    detector.dispose();
    expect(win.setTimeout).toBe(origTimeout);
  });

  it('builds 30s reproduction steps, calibration report (.a11yrc.json), and annotated SVG page map', () => {
    const steps = buildIssueReproductionSteps({
      ruleId: 'css-hover-only-reveal-no-focus',
      category: 'keyboard',
      wcagCriterion: '2.1.1 Teclado',
      selector: '.menu',
      title: 'Hover sem foco',
      snippet: '.menu:hover .sub { display: block; }',
    });
    expect(steps).toHaveLength(3);
    expect(steps[0]).toContain('.menu');

    const cal = analyzeSuppressionCalibration([
      {
        id: '1',
        ruleId: 'img-alt-quality-suspect',
        reason: 'Decorativa',
        createdAtIso: '',
        pageUrl: '',
      },
      {
        id: '2',
        ruleId: 'img-alt-quality-suspect',
        reason: 'Decorativa',
        createdAtIso: '',
        pageUrl: '',
      },
      {
        id: '3',
        ruleId: 'img-alt-quality-suspect',
        reason: 'Banner',
        createdAtIso: '',
        pageUrl: '',
      },
      {
        id: '4',
        ruleId: 'link-generic-text',
        reason: 'Contexto ok',
        createdAtIso: '',
        pageUrl: '',
      },
    ]);
    expect(cal.suggestedIgnoredRuleIds).toEqual(['img-alt-quality-suspect']);
    const parsedRc = JSON.parse(cal.a11yRcJson) as {
      ignoredRuleIds: string[];
      suppressions: unknown[];
    };
    expect(parsedRc.ignoredRuleIds).toEqual(['img-alt-quality-suspect']);
    expect(parsedRc.suppressions).toHaveLength(1);

    const dom = createDom('<div></div>');
    const modal = buildSuppressionCalibratorModal(dom.window.document, cal, () => {});
    expect(modal.textContent).toContain('img-alt-quality-suspect');

    const report: AuditReport = {
      url: 'https://portal.gov.br/',
      pageTitle: 'Portal Teste',
      documentLang: 'pt-BR',
      auditedAtIso: '2026-12-28T12:00:00.000Z',
      summary: {
        totalIssues: 1,
        errorCount: 1,
        warningCount: 0,
        keyboardIssuesCount: 0,
        contrastIssuesCount: 0,
        screenReaderIssuesCount: 1,
        totalFocusableElements: 1,
        totalContrastChecks: 0,
        passedContrastChecks: 0,
        totalScreenReaderItems: 1,
        meetsMinimumWcagAPlusContrast: false,
        accessibilityScore: { score: 90, grade: 'A', errorPenalty: 10, warningPenalty: 0 },
      },
      issues: [
        {
          id: 'm1',
          ruleId: 'img-alt-missing',
          wcagCriterion: '1.1.1 Conteúdo Não Textual',
          wcagLevel: 'A',
          category: 'screen-reader',
          severity: 'error',
          title: 'Imagem sem alt',
          description: 'Falta alt.',
          recommendation: 'Adicione alt.',
          selector: '#logo',
          snippet: '<img id="logo">',
          box: { left: 20, top: 30, width: 120, height: 60, right: 140, bottom: 90 },
        },
      ],
      keyboardStops: [],
      contrastMeasurements: [],
      screenReaderItems: [],
    };
    const svg = buildAnnotatedPageMapSvg(report);
    expect(svg).toContain('<svg');
    expect(svg).toContain('Imagem sem alt');
    expect(svg).toContain('Legenda numerada');
  });

  it('supports page-type presets, onboarding tour, and calibrator modal in AuditorPanelRenderer', () => {
    expect(PAGE_TYPE_PRESETS.length).toBe(5);
    expect(ONBOARDING_TOUR_STEPS.length).toBe(5);

    const dom = createDom('<button>OK</button>');
    const host = dom.window.document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    const dummyOverlay = {
      setDockPosition: () => {},
      render: () => {},
      clearSpotlight: () => {},
      scrollElementIntoViewClean: () => {},
      focusElement: () => {},
    };
    const panel = new AuditorPanelRenderer(
      dom.window.document,
      shadow,
      dummyOverlay as never,
      { ...DEFAULT_OVERLAY_VISIBILITY },
      {
        onRevalidate: () => {},
        onClose: () => {},
        onVisibilityChange: () => {},
        onVisionModeChange: () => {},
      },
    );
    const report: AuditReport = {
      url: 'https://portal.gov.br/',
      pageTitle: 'Portal',
      documentLang: 'pt-BR',
      auditedAtIso: '2026-12-28T12:00:00.000Z',
      summary: {
        totalIssues: 0,
        errorCount: 0,
        warningCount: 0,
        keyboardIssuesCount: 0,
        contrastIssuesCount: 0,
        screenReaderIssuesCount: 0,
        totalFocusableElements: 1,
        totalContrastChecks: 0,
        passedContrastChecks: 0,
        totalScreenReaderItems: 1,
        meetsMinimumWcagAPlusContrast: true,
        accessibilityScore: { score: 100, grade: 'A', errorPenalty: 0, warningPenalty: 0 },
      },
      issues: [],
      keyboardStops: [],
      contrastMeasurements: [],
      screenReaderItems: [],
    };
    panel.render(report);
    panel.startOnboardingTour();
    expect(shadow.querySelector('.onboarding-tour-banner')?.textContent).toContain('1/5');

    panel.openSuppressionCalibrator();
    expect(shadow.querySelector('.calibrator-modal')).toBeTruthy();

    panel.applyPageTypePreset('form-login');
    expect(shadow.textContent).toContain('v14.0');
  });

  it('publishes v11.0 and 327 regras in DevTools panel.html and Portal template', () => {
    const devToolsHtml = readFileSync(
      resolve(process.cwd(), 'extensions/chrome-devtools/panel.html'),
      'utf8',
    );
    expect(devToolsHtml).toContain('v14.0');
    expect(devToolsHtml).toContain('388 regras');
    expect(devToolsHtml).toContain('btn-tolerant-formats');

    const portalHtml = buildPortalHtml('/*bundle*/', 'javascript:void(0)');
    expect(portalHtml).toContain('v14.0');
    expect(portalHtml).toContain('388 regras');
  });
});
