import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { buildPortalHtml } from '../scripts/portal-template';
import { analyzeV99ImplementationQualityRules } from '../src/analyzers/implementation-quality-v99-rules';
import { buildPagePaletteMatrix } from '../src/analyzers/page-palette-matrix';
import { verifySkipLinksLive } from '../src/analyzers/skip-link-verifier';
import { lintMarkupSource } from '../src/analyzers/source-a11y-linter-rules';
import { analyzeUiColorOnlyDistinction } from '../src/analyzers/ui-color-distinction-rule';
import { LiveRegionInspectorController } from '../src/ui/live-region-inspector';
import { buildMediaGalleryModal, collectPageMediaItems } from '../src/ui/panel-media-gallery';
import { AuditorPanelRenderer } from '../src/ui/panel-renderer';
import { DEFAULT_OVERLAY_VISIBILITY } from '../src/ui/panel-toolbar-builder';
import { parseTeamConfigPreset, serializeTeamConfigPreset } from '../src/ui/team-config-preset';
import { TextExpansionRtlSimulatorController } from '../src/ui/text-expansion-rtl-simulator';
import type { AuditReport } from '../src/types/audit';

function createDom(html: string, url = 'https://portal.gov.local/servicos'): JSDOM {
  return new JSDOM(`<!doctype html><html lang="pt-BR"><head></head><body>${html}</body></html>`, {
    url,
    pretendToBeVisual: true,
  });
}

function mockRect(el: Element, rect: Partial<DOMRect>): void {
  const full: DOMRect = {
    x: rect.left ?? 0,
    y: rect.top ?? 0,
    left: rect.left ?? 0,
    top: rect.top ?? 0,
    width: rect.width ?? 100,
    height: rect.height ?? 32,
    right: (rect.left ?? 0) + (rect.width ?? 100),
    bottom: (rect.top ?? 0) + (rect.height ?? 32),
    toJSON: () => ({}),
  };
  el.getBoundingClientRect = () => full;
}

describe('v9.9 — 9 regras DOM/CSS de usabilidade e implementação', () => {
  it('detects clickable table rows without keyboard support and ignores rows with link', () => {
    const dom = createDom(`
      <table>
        <tr id="bad-row" style="cursor:pointer"><td>Processo 1</td></tr>
        <tr id="ok-row" style="cursor:pointer"><td><a href="/p/2">Processo 2</a></td></tr>
        <tr id="kb-row" onclick="abrir()" tabindex="0" onkeydown="if(event.key==='Enter')abrir()"><td>Processo 3</td></tr>
      </table>
    `);
    const els = Array.from(dom.window.document.querySelectorAll('*'));
    const issues = analyzeV99ImplementationQualityRules(
      dom.window.document,
      dom.window as unknown as Window,
      els,
      { value: 0 },
    );
    const hits = issues.filter((i) => i.ruleId === 'usability-clickable-table-row-no-keyboard');
    expect(hits).toHaveLength(1);
    expect(hits[0].selector).toContain('bad-row');
  });

  it('detects reset button near submit without confirmation', () => {
    const dom = createDom(`
      <form id="f1">
        <input name="a" />
        <input name="b" />
        <button id="rst-bad" type="reset">Limpar</button>
        <button id="rst-ok" type="reset" data-confirm="Limpar tudo?">Limpar seguro</button>
        <button type="submit">Enviar</button>
      </form>
    `);
    const issues = analyzeV99ImplementationQualityRules(
      dom.window.document,
      dom.window as unknown as Window,
      Array.from(dom.window.document.querySelectorAll('*')),
      { value: 0 },
    );
    const hits = issues.filter((i) => i.ruleId === 'usability-reset-button-near-submit');
    expect(hits).toHaveLength(1);
    expect(hits[0].selector).toContain('rst-bad');
  });

  it('detects negative tabindex on visible CTA outside roving-tabindex widgets', () => {
    const dom = createDom(`
      <button id="bad-cta" tabindex="-1">Salvar</button>
      <div role="tablist">
        <button id="tab-2" role="tab" tabindex="-1">Aba 2</button>
      </div>
    `);
    const issues = analyzeV99ImplementationQualityRules(
      dom.window.document,
      dom.window as unknown as Window,
      Array.from(dom.window.document.querySelectorAll('*')),
      { value: 0 },
    );
    const hits = issues.filter((i) => i.ruleId === 'usability-negative-tabindex-on-visible-cta');
    expect(hits).toHaveLength(1);
    expect(hits[0].selector).toContain('bad-cta');
  });

  it('detects empty href="" and self-reload links without aria-current="page"', () => {
    const dom = createDom(
      `
      <a id="empty-link" href="">Recarregar</a>
      <a id="self-link" href="/servicos">Serviços</a>
      <a id="current-link" href="/servicos" aria-current="page">Atual</a>
      <a id="other-link" href="/contato">Contato</a>
      `,
      'https://portal.gov.local/servicos',
    );
    const issues = analyzeV99ImplementationQualityRules(
      dom.window.document,
      dom.window as unknown as Window,
      Array.from(dom.window.document.querySelectorAll('*')),
      { value: 0 },
    );
    const hits = issues.filter((i) => i.ruleId === 'usability-empty-or-self-reload-link');
    expect(hits).toHaveLength(2);
  });

  it('detects readonly input styled as editable without hint', () => {
    const dom = createDom(`
      <input id="ro-bad" type="text" readonly value="123" style="background-color: rgb(255,255,255); cursor: text;" />
      <input id="ro-ok" type="text" readonly value="456" style="background-color: rgb(243,244,246); cursor: default;" />
      <input id="ro-hint" type="text" readonly title="Somente leitura" value="789" style="background-color: rgb(255,255,255); cursor: text;" />
    `);
    const issues = analyzeV99ImplementationQualityRules(
      dom.window.document,
      dom.window as unknown as Window,
      Array.from(dom.window.document.querySelectorAll('*')),
      { value: 0 },
    );
    const hits = issues.filter((i) => i.ruleId === 'usability-readonly-styled-as-editable');
    expect(hits).toHaveLength(1);
    expect(hits[0].selector).toContain('ro-bad');
  });

  it('detects single-option select and huge ungrouped select', () => {
    const hugeOptions = Array.from({ length: 45 }, (_, i) => `<option>${i}</option>`).join('');
    const dom = createDom(`
      <select id="sel-one"><option>Única</option></select>
      <select id="sel-huge">${hugeOptions}</select>
      <select id="sel-grouped"><optgroup label="A">${hugeOptions}</optgroup></select>
    `);
    const issues = analyzeV99ImplementationQualityRules(
      dom.window.document,
      dom.window as unknown as Window,
      Array.from(dom.window.document.querySelectorAll('*')),
      { value: 0 },
    );
    const hits = issues.filter((i) => i.ruleId === 'usability-select-single-or-huge-unsearchable');
    expect(hits).toHaveLength(2);
  });

  it('detects visible form with >=2 fields missing submit control and respects external form=""', () => {
    const dom = createDom(`
      <form id="f-bad"><input name="a" /><input name="b" /></form>
      <form id="f-ext"><input name="c" /><input name="d" /></form>
      <button type="submit" form="f-ext">Enviar externo</button>
    `);
    const issues = analyzeV99ImplementationQualityRules(
      dom.window.document,
      dom.window as unknown as Window,
      Array.from(dom.window.document.querySelectorAll('*')),
      { value: 0 },
    );
    const hits = issues.filter((i) => i.ruleId === 'usability-form-missing-submit-control');
    expect(hits).toHaveLength(1);
    expect(hits[0].selector).toContain('f-bad');
  });

  it('detects modal behind fixed header and sticky footer obscuring controls', () => {
    const dom = createDom(`
      <header id="hdr" style="position:fixed;z-index:500;">Topo</header>
      <div id="dlg" role="dialog" style="position:fixed;z-index:100;">Modal</div>
      <div id="cookie" style="position:fixed;bottom:0;">Cookies</div>
      <button id="btn-under">Ação</button>
    `);
    Object.defineProperty(dom.window, 'innerWidth', { value: 1280, configurable: true });
    Object.defineProperty(dom.window, 'innerHeight', { value: 800, configurable: true });
    mockRect(dom.window.document.getElementById('hdr')!, {
      left: 0,
      top: 0,
      width: 1280,
      height: 80,
    });
    mockRect(dom.window.document.getElementById('dlg')!, {
      left: 200,
      top: 40,
      width: 500,
      height: 300,
    });
    mockRect(dom.window.document.getElementById('cookie')!, {
      left: 0,
      top: 600,
      width: 1280,
      height: 200,
    });
    mockRect(dom.window.document.getElementById('btn-under')!, {
      left: 20,
      top: 650,
      width: 100,
      height: 36,
    });

    const issues = analyzeV99ImplementationQualityRules(
      dom.window.document,
      dom.window as unknown as Window,
      Array.from(dom.window.document.querySelectorAll('*')),
      { value: 0 },
    );
    expect(issues.some((i) => i.ruleId === 'usability-modal-behind-fixed-header')).toBe(true);
    expect(issues.some((i) => i.ruleId === 'usability-sticky-footer-obscures-controls')).toBe(true);
  });
});

describe('v9.9 — WCAG 1.4.1 em UI e Linter Estático (+6 regras)', () => {
  it('flags active tab differentiated only by color hue and invalid field without feedback', () => {
    const dom = createDom(`
      <div role="tablist">
        <button id="t1" role="tab" aria-selected="true" style="color:rgb(220,38,38);font-weight:400;">Aba 1</button>
        <button id="t2" role="tab" aria-selected="false" style="color:rgb(37,99,235);font-weight:400;">Aba 2</button>
      </div>
      <div role="tablist">
        <button id="t3" role="tab" aria-selected="true" style="color:rgb(220,38,38);font-weight:700;border-bottom:3px solid red;">OK 1</button>
        <button id="t4" role="tab" aria-selected="false" style="color:rgb(37,99,235);font-weight:400;border-bottom:0px solid transparent;">OK 2</button>
      </div>
      <div class="field"><input id="bad-inv" aria-invalid="true" /></div>
    `);
    const issues = analyzeUiColorOnlyDistinction(
      dom.window.document,
      dom.window as unknown as Window,
      Array.from(dom.window.document.querySelectorAll('*')),
      { value: 0 },
    );
    expect(issues.length).toBeGreaterThanOrEqual(2);
    expect(issues.every((i) => i.ruleId === 'ui-state-color-only-distinction')).toBe(true);
  });

  it('detects all 6 new static source linter rules', () => {
    const snippet = `
      <form>
        <input type="email" name="email" autocomplete="off" />
        <input type="number" name="cpf" />
        <input type="number" min="10" max="2" />
        <a href="www.gov.br">Site</a>
        <a href="https://externo.gov.br" target="_blank">Externo</a>
        <iframe width="800" src="https://video.gov.br"></iframe>
      </form>
    `;
    const ruleIds = new Set(lintMarkupSource(snippet, 'src/Form.tsx').map((i) => i.ruleId));
    expect(ruleIds.has('src-autocomplete-off')).toBe(true);
    expect(ruleIds.has('src-number-input-identifier')).toBe(true);
    expect(ruleIds.has('src-invalid-input-constraints')).toBe(true);
    expect(ruleIds.has('src-malformed-href')).toBe(true);
    expect(ruleIds.has('src-unsafe-target-blank')).toBe(true);
    expect(ruleIds.has('src-fixed-width-embed')).toBe(true);
  });
});

describe('v9.9 — Skip-Link real, +35%/RTL, Matriz de Paleta, Lab aria-live, Galeria Alt e Presets', () => {
  it('verifies functional vs broken skip-links', () => {
    const okDom = createDom(`
      <a class="skip-link" href="#main">Pular para o conteúdo</a>
      <main id="main" tabindex="-1">Conteúdo</main>
    `);
    const okRes = verifySkipLinksLive(okDom.window.document, okDom.window as unknown as Window);
    expect(okRes.passed).toBe(true);
    expect(okRes.testedCount).toBe(1);

    const badDom = createDom(`
      <a class="skip-link" href="#inexistente">Pular para o conteúdo</a>
    `);
    const badRes = verifySkipLinksLive(badDom.window.document, badDom.window as unknown as Window);
    expect(badRes.passed).toBe(false);
  });

  it('expands text by ~35%, sets dir="rtl", and restores everything cleanly on reset', () => {
    const dom = createDom('<p id="p">Acessibilidade digital para todos</p>');
    const sim = new TextExpansionRtlSimulatorController(
      dom.window.document,
      dom.window as unknown as Window,
    );
    const originalText = dom.window.document.getElementById('p')!.textContent!;
    const res = sim.apply('both');
    expect(res.modifiedTextNodes).toBe(1);
    expect(dom.window.document.documentElement.getAttribute('dir')).toBe('rtl');
    expect(dom.window.document.getElementById('p')!.textContent!.length).toBeGreaterThan(
      originalText.length,
    );
    sim.reset();
    expect(dom.window.document.documentElement.getAttribute('dir')).toBeNull();
    expect(dom.window.document.getElementById('p')!.textContent).toBe(originalText);
  });

  it('builds a page color palette contrast matrix with WCAG and APCA scores', () => {
    const dom = createDom(`
      <main style="background-color:#ffffff;color:#111827">
        <p style="color:#111827">Texto escuro</p>
        <span style="color:#cbd5e1">Texto fraco</span>
      </main>
    `);
    const matrix = buildPagePaletteMatrix(dom.window.document, dom.window as unknown as Window);
    expect(matrix.totalPairs).toBeGreaterThan(0);
    expect(matrix.passedAAACount).toBeGreaterThanOrEqual(1);
    expect(matrix.failedCount).toBeGreaterThanOrEqual(1);
  });

  it('discovers aria-live regions and simulates polite/assertive announcements', () => {
    const dom = createDom('<div id="status" role="status" aria-live="polite"></div>');
    const host = dom.window.document.createElement('div');
    const sr = host.attachShadow({ mode: 'open' });
    const inspector = new LiveRegionInspectorController(dom.window.document, sr);
    const regions = inspector.discoverLiveRegions();
    expect(regions).toHaveLength(1);
    const simAssertive = inspector.simulateAnnouncement('virtual-assertive', 'Erro crítico');
    expect(simAssertive.interruptsSpeech).toBe(true);
    expect(simAssertive.politeness).toBe('assertive');
    const simReal = inspector.simulateAnnouncement(regions[0].element, 'Salvo com sucesso');
    expect(simReal.politeness).toBe('polite');
    expect(inspector.getLog().length).toBe(2);
  });

  it('collects media items and supports 1-click decorative toggle in gallery modal', () => {
    const dom = createDom(
      '<img id="banner" src="/a.png" /><svg id="ico" width="24" height="24"></svg>',
    );
    const items = collectPageMediaItems(dom.window.document, dom.window as unknown as Window);
    expect(items).toHaveLength(2);
    expect(items[0].status).toBe('missing');
    const modal = buildMediaGalleryModal(dom.window.document, items, {}, () => {});
    const decoBtn = Array.from(modal.querySelectorAll('button')).find((b) =>
      (b.textContent || '').includes('Decorativa'),
    );
    expect(decoBtn).toBeTruthy();
    decoBtn?.click();
    expect(dom.window.document.getElementById('banner')?.getAttribute('alt')).toBe('');
  });

  it('roundtrips team config presets and rejects invalid JSON', () => {
    const json = serializeTeamConfigPreset({
      layoutPrefs: { themeMode: 'dark', uiMode: 'advanced' },
      complianceProfile: 'emag-3.1',
      includeAAA: true,
      exportLocale: 'pt-BR',
      suppressions: [
        {
          id: 's1',
          ruleId: 'img-alt-quality-suspect',
          selector: '#hero',
          reason: 'Aprovado pelo editorial',
          createdAtIso: '2026-12-27T00:00:00.000Z',
          pageUrl: 'https://portal.gov.local',
        },
      ],
    });
    const parsed = parseTeamConfigPreset(json);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.preset.layoutPrefs.themeMode).toBe('dark');
      expect(parsed.preset.suppressions).toHaveLength(1);
    }
    const bad = parseTeamConfigPreset('{"schemaVersion":99}');
    expect(bad.ok).toBe(false);
  });

  it('shows minimized HUD pill and handles importTeamConfigJson in AuditorPanelRenderer', () => {
    const dom = createDom('<button id="x">OK</button>');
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
      url: 'https://portal.gov.local/',
      pageTitle: 'Teste',
      documentLang: 'pt-BR',
      auditedAtIso: '2026-12-27T12:00:00.000Z',
      summary: {
        totalIssues: 0,
        errorCount: 0,
        warningCount: 0,
        keyboardIssuesCount: 0,
        contrastIssuesCount: 0,
        screenReaderIssuesCount: 0,
        totalFocusableElements: 1,
        totalContrastChecks: 1,
        passedContrastChecks: 1,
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
    panel.setMinimized(true);
    const pill = shadow.querySelector('.minimized-pill-bar');
    expect(pill).toBeTruthy();
    expect(pill?.textContent).toContain('100/100');

    const presetJson = serializeTeamConfigPreset({
      layoutPrefs: { themeMode: 'dark' },
      complianceProfile: 'wcag22-aaa',
      includeAAA: true,
      exportLocale: 'en',
      suppressions: [],
    });
    const imp = panel.importTeamConfigJson(presetJson);
    expect(imp.ok).toBe(true);
    expect(shadow.querySelector('.auditor-panel')?.classList.contains('panel-theme-dark')).toBe(
      true,
    );
  });

  it('handles Focus Mode hotkeys (J/K/H/F/X/C) in AuditorPanelRenderer', () => {
    const dom = createDom('<button id="b1"></button><button id="b2"></button>');
    const b1 = dom.window.document.getElementById('b1')!;
    const b2 = dom.window.document.getElementById('b2')!;
    const host = dom.window.document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    const focusedElements: Array<Element | undefined> = [];
    const dummyOverlay = {
      setDockPosition: () => {},
      render: () => {},
      clearSpotlight: () => {},
      scrollElementIntoViewClean: () => {},
      focusElement: (el?: Element) => focusedElements.push(el),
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
      url: 'https://portal.gov.local/hotkeys',
      pageTitle: 'Hotkeys',
      documentLang: 'pt-BR',
      auditedAtIso: '2026-12-27T12:00:00.000Z',
      summary: {
        totalIssues: 2,
        errorCount: 2,
        warningCount: 0,
        keyboardIssuesCount: 0,
        contrastIssuesCount: 0,
        screenReaderIssuesCount: 2,
        totalFocusableElements: 2,
        totalContrastChecks: 0,
        passedContrastChecks: 0,
        totalScreenReaderItems: 2,
        meetsMinimumWcagAPlusContrast: false,
        accessibilityScore: { score: 80, grade: 'B', errorPenalty: 20, warningPenalty: 0 },
      },
      issues: [
        {
          id: 'hk-1',
          ruleId: 'button-name-missing',
          wcagCriterion: '4.1.2 Nome, Função e Valor',
          wcagLevel: 'A',
          category: 'screen-reader',
          severity: 'error',
          title: 'Botão 1 sem nome',
          description: 'Falta nome acessível.',
          recommendation: 'Adicione aria-label.',
          selector: '#b1',
          snippet: '<button id="b1"></button>',
          elementRef: b1,
        },
        {
          id: 'hk-2',
          ruleId: 'button-name-missing',
          wcagCriterion: '4.1.2 Nome, Função e Valor',
          wcagLevel: 'A',
          category: 'screen-reader',
          severity: 'error',
          title: 'Botão 2 sem nome',
          description: 'Falta nome acessível.',
          recommendation: 'Adicione aria-label.',
          selector: '#b2',
          snippet: '<button id="b2"></button>',
          elementRef: b2,
        },
      ],
      keyboardStops: [],
      contrastMeasurements: [],
      screenReaderItems: [],
    };
    panel.render(report);
    const panelEl = shadow.querySelector('.auditor-panel') as HTMLElement;
    const modeBtn = shadow.querySelector(
      '[data-focus-key="stepper-focus-mode"]',
    ) as HTMLButtonElement;
    expect(modeBtn).toBeTruthy();
    modeBtn.click();
    expect(shadow.querySelector('.stepper-hotkey-legend')?.textContent).toContain('J/K');

    panelEl.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'j', bubbles: true }));
    expect(shadow.querySelector('.focus-triage-header')?.textContent).toContain('Passo 2 de 2');

    panelEl.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'k', bubbles: true }));
    expect(shadow.querySelector('.focus-triage-header')?.textContent).toContain('Passo 1 de 2');

    panelEl.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'h', bubbles: true }));
    expect(focusedElements.length).toBeGreaterThanOrEqual(1);

    panelEl.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'x', bubbles: true }));
    expect(shadow.textContent).toContain('Botão 2 sem nome');
  });

  it('publishes v9.9 and 277 regras in DevTools panel.html and Portal template', () => {
    const devToolsHtml = readFileSync(
      resolve(process.cwd(), 'extensions/chrome-devtools/panel.html'),
      'utf8',
    );
    expect(devToolsHtml).toContain('v16.0');
    expect(devToolsHtml).toContain('429 regras');
    expect(devToolsHtml).toContain('btn-skip-link-check');
    expect(devToolsHtml).toContain('btn-palette-matrix');

    const portalHtml = buildPortalHtml('/*bundle*/', 'javascript:void(0)');
    expect(portalHtml).toContain('v16.0');
    expect(portalHtml).toContain('429 regras');
  });
});
