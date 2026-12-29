import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { runAccessibilityAudit } from '../src/analyzers/audit-runner';
import {
  buildDeadButtonIssues,
  isPotentiallyDeadButtonElement,
} from '../src/analyzers/dead-button-analyzer';
import { runDynamicStateAudit } from '../src/analyzers/dynamic-state-auditor';
import { buildInteractiveHtmlReport } from '../src/exporters/report-html-template';
import { LiveColorPreviewController } from '../src/ui/live-color-preview';
import { buildSuggestedLiveDraft, hasAutoFixCandidate } from '../src/ui/live-fix-draft-builder';
import { LiveHtmlPreviewController } from '../src/ui/live-html-preview';
import {
  buildHtmlFromQuickFieldValue,
  getQuickFieldSpecForRule,
  resolveQuickFieldSuggestions,
} from '../src/ui/live-quick-fields';
import { buildLiveFixesBanner } from '../src/ui/panel-banners';
import {
  buildPageStructureSummary,
  renderStructureTabContent,
} from '../src/ui/panel-structure-renderer';
import { detectVisualVsDomOrderMismatches } from '../src/ui/structure-visual-order';
import { runRealBrowserAudit } from '../scripts/browser-audit-runner';
import { buildPortalHtml } from '../scripts/portal-template';

function mockVisibleRect(el: Element, width = 120, height = 32): void {
  Object.defineProperty(el, 'getBoundingClientRect', {
    configurable: true,
    value: () => ({
      left: 10,
      top: 10,
      right: 10 + width,
      bottom: 10 + height,
      width,
      height,
      x: 10,
      y: 10,
      toJSON: () => ({}),
    }),
  });
}

describe('v9.6.0 improvements', () => {
  it('detects the 7 new DOM/CSS usability and implementation rules', () => {
    const dom =
      new JSDOM(`<!DOCTYPE html><html lang="pt-BR"><head><title>Teste v9.6</title></head><body>
      <main>
        <h1>Formulário</h1>
        <form id="f1">
          <label for="p1">Protocolo A</label>
          <input id="p1" type="text" name="protocolo">
          <label for="p2">Protocolo B</label>
          <input id="p2" type="text" name="protocolo">
          <label for="pwd">Senha</label>
          <input id="pwd" type="password">
          <label for="mail">E-mail</label>
          <input id="mail" type="text" name="email_servidor" placeholder="a@b.gov.br">
          <button type="submit">Enviar</button>
        </form>
        <button id="icon-zero" type="button" aria-label="Abrir"><svg id="zsvg" width="0" height="0"></svg></button>
        <p id="tiny" style="font-size: 10px;">Texto pequeno demais para ler</p>
        <p id="caps" style="text-transform: uppercase;">Este parágrafo propositalmente longo em caixa alta demonstra como blocos extensos integralmente em maiúsculas prejudicam a leitura e leitores de tela em portais públicos.</p>
        <div id="anim" style="animation-name: pulse; animation-iteration-count: infinite; animation-play-state: running;">Aviso piscando</div>
      </main>
    </body></html>`);
    const { document, window } = dom.window;
    for (const el of Array.from(document.querySelectorAll('main, form, input, button, p, div'))) {
      mockVisibleRect(el);
    }
    const zsvg = document.getElementById('zsvg')!;
    mockVisibleRect(zsvg, 0, 0);

    const report = runAccessibilityAudit(document, window as unknown as Window);
    const rules = new Set(report.issues.map((i) => i.ruleId));

    expect(rules.has('usability-duplicate-form-field-name')).toBe(true);
    expect(rules.has('usability-broken-svg-zero-size')).toBe(true);
    expect(rules.has('usability-password-no-visibility-toggle')).toBe(true);
    expect(rules.has('usability-input-generic-text-type')).toBe(true);
    expect(rules.has('usability-tiny-font-size')).toBe(true);
    expect(rules.has('usability-long-all-caps-text')).toBe(true);
    expect(rules.has('usability-infinite-css-animation')).toBe(true);
  });

  it('detects modal opened without inert/aria-hidden background in dynamic state audit', () => {
    const dom = new JSDOM(`<!DOCTYPE html><html lang="pt-BR"><head><title>Modal</title></head><body>
      <main id="bg-content"><a href="#x">Link no fundo</a></main>
      <button id="open-modal" type="button" aria-haspopup="dialog" aria-controls="my-modal">Abrir modal</button>
      <div id="my-modal" role="dialog" aria-label="Confirmação" hidden><button type="button">OK</button></div>
    </body></html>`);
    const { document, window } = dom.window;
    const trigger = document.getElementById('open-modal')!;
    const modal = document.getElementById('my-modal')!;
    const bg = document.getElementById('bg-content')!;
    mockVisibleRect(trigger);
    mockVisibleRect(bg);
    mockVisibleRect(modal);
    trigger.addEventListener('click', () => {
      modal.removeAttribute('hidden');
      (modal.querySelector('button') as HTMLButtonElement).focus();
    });

    const result = runDynamicStateAudit(document, window as unknown as Window);
    const allRules = result.behavioralIssues.map((i) => i.ruleId);
    expect(allRules).toContain('usability-modal-missing-background-inert');
  });

  it('evaluates dead button candidates safely and builds enriched issues', () => {
    const dom = new JSDOM(`<!DOCTYPE html><html lang="pt-BR"><body>
      <button id="dead" type="button">Salvar</button>
      <button id="inline-btn" type="button" onclick="alert(1)">Inline</button>
      <button id="react-btn" type="button">React</button>
      <form><button id="form-submit">Enviar</button></form>
    </body></html>`);
    const { document, window } = dom.window;
    const dead = document.getElementById('dead')!;
    const inlineBtn = document.getElementById('inline-btn')!;
    const reactBtn = document.getElementById('react-btn')!;
    const formSubmit = document.getElementById('form-submit')!;
    (reactBtn as unknown as Record<string, unknown>).__reactProps$abc = {};
    for (const el of [dead, inlineBtn, reactBtn, formSubmit]) {
      mockVisibleRect(el);
    }

    expect(isPotentiallyDeadButtonElement(dead, window as unknown as Window)).toBe(true);
    expect(isPotentiallyDeadButtonElement(inlineBtn, window as unknown as Window)).toBe(false);
    expect(isPotentiallyDeadButtonElement(reactBtn, window as unknown as Window)).toBe(false);
    expect(isPotentiallyDeadButtonElement(formSubmit, window as unknown as Window)).toBe(false);

    const issues = buildDeadButtonIssues([
      {
        selector: '#dead',
        snippet: dead.outerHTML,
        text: 'Salvar',
        tagName: 'button',
      },
    ]);
    expect(issues).toHaveLength(1);
    expect(issues[0].ruleId).toBe('usability-dead-button-no-listener');
    expect(issues[0].fixExample?.after).toContain('onclick');
  });

  it('merges CDP dead-button candidates inside runRealBrowserAudit', async () => {
    const mockReport = {
      url: 'https://example.test',
      pageTitle: 'Teste CDP',
      documentLang: 'pt-BR',
      auditedAtIso: '2026-12-23T12:00:00.000Z',
      summary: {
        totalIssues: 0,
        errorCount: 0,
        warningCount: 0,
        keyboardIssuesCount: 0,
        contrastIssuesCount: 0,
        screenReaderIssuesCount: 0,
        usabilityIssuesCount: 0,
        totalFocusableElements: 1,
        totalContrastChecks: 0,
        passedContrastChecks: 0,
        totalScreenReaderItems: 1,
        meetsMinimumWcagAPlusContrast: true,
      },
      issues: [],
      keyboardStops: [],
      contrastMeasurements: [],
      screenReaderItems: [],
    };
    const result = await runRealBrowserAudit('https://example.test', {
      adapter: {
        engine: 'playwright',
        openPage: async () => ({
          goto: async () => {},
          setViewportSize: async () => {},
          addScriptTag: async () => {},
          addStyleTag: async () => {},
          evaluate: async <T>() => mockReport as unknown as T,
          pressKey: async () => {},
          detectDeadButtonsViaCdp: async () => [
            {
              selector: '#btn-morto',
              snippet: '<button id="btn-morto" type="button">Enviar</button>',
              text: 'Enviar',
              tagName: 'button',
            },
          ],
          screenshot: async () => new Uint8Array(),
          close: async () => {},
        }),
      },
    });

    expect(result.report.issues).toHaveLength(1);
    expect(result.report.issues[0].ruleId).toBe('usability-dead-button-no-listener');
    expect(result.report.summary.totalIssues).toBe(1);
    expect(result.report.summary.usabilityIssuesCount).toBe(1);
    expect(result.report.summary.usabilityScore).toBeDefined();
  });

  it('provides 1-click auto-fixes and smart dynamic quick fields for v9.4-v9.6 rules', () => {
    const dom = new JSDOM(`<!DOCTYPE html><html lang="pt-BR"><body>
      <main id="conteudo">
        <label id="lbl" for="missing">CPF</label>
        <input id="cpf-real" type="text" placeholder="000.000.000-00" maxlength="11">
        <input id="mail-real" type="text" name="email_user" placeholder="x@y.com">
        <a id="dead-a" href="#" class="btn">Ação</a>
        <a id="ext-a" href="http://example.org" target="_blank">Externo</a>
        <button id="btn-notype">Cancelar</button>
        <span id="trunc">Texto completo importante</span>
        <div id="fake-ptr" style="cursor: pointer;">Texto</div>
        <p id="tiny" style="font-size: 10px;">Pequeno</p>
      </main>
    </body></html>`);
    const { document } = dom.window;

    const btn = document.getElementById('btn-notype')!;
    expect(
      hasAutoFixCandidate({
        ruleId: 'usability-button-missing-type-in-form',
        selector: '#btn-notype',
        snippet: btn.outerHTML,
        elementRef: btn,
      }),
    ).toBe(true);
    expect(
      buildSuggestedLiveDraft(btn, {
        ruleId: 'usability-button-missing-type-in-form',
        selector: '#btn-notype',
        snippet: btn.outerHTML,
      }).draft,
    ).toContain('type="button"');

    const extA = document.getElementById('ext-a')!;
    const extDraft = buildSuggestedLiveDraft(extA, {
      ruleId: 'usability-unsafe-blank-or-mixed-content',
      selector: '#ext-a',
      snippet: extA.outerHTML,
    }).draft;
    expect(extDraft).toContain('rel="noopener noreferrer"');
    expect(extDraft).toContain('https://example.org');

    const cpf = document.getElementById('cpf-real')!;
    expect(
      buildSuggestedLiveDraft(cpf, {
        ruleId: 'usability-mask-maxlength-conflict',
        selector: '#cpf-real',
        snippet: cpf.outerHTML,
      }).draft,
    ).toContain('maxlength="14"');

    const deadA = document.getElementById('dead-a')!;
    expect(
      buildSuggestedLiveDraft(deadA, {
        ruleId: 'usability-dead-hash-link',
        selector: '#dead-a',
        snippet: deadA.outerHTML,
      }).draft,
    ).toContain('<button type="button"');

    const trunc = document.getElementById('trunc')!;
    expect(
      buildSuggestedLiveDraft(trunc, {
        ruleId: 'usability-truncated-text-no-tooltip',
        selector: '#trunc',
        snippet: trunc.outerHTML,
      }).draft,
    ).toContain('title="Texto completo importante"');

    const fakePtr = document.getElementById('fake-ptr')!;
    expect(
      buildSuggestedLiveDraft(fakePtr, {
        ruleId: 'usability-false-affordance-pointer',
        selector: '#fake-ptr',
        snippet: fakePtr.outerHTML,
      }).kind,
    ).toBe('css');

    const mail = document.getElementById('mail-real')!;
    expect(
      buildSuggestedLiveDraft(mail, {
        ruleId: 'usability-input-generic-text-type',
        selector: '#mail-real',
        snippet: mail.outerHTML,
      }).draft,
    ).toContain('type="email"');

    const lblSpec = getQuickFieldSpecForRule('usability-label-for-broken')!;
    const formIds = resolveQuickFieldSuggestions(document.getElementById('lbl')!, lblSpec);
    expect(formIds).toContain('cpf-real');

    const anchorSpec = getQuickFieldSpecForRule('usability-broken-internal-anchor')!;
    const anchorIds = resolveQuickFieldSuggestions(deadA, anchorSpec);
    expect(anchorIds).toContain('#conteudo');

    const hintSpec = getQuickFieldSpecForRule('usability-formatted-input-missing-hint')!;
    const hintHtml = buildHtmlFromQuickFieldValue(
      cpf,
      hintSpec,
      'Formato: 000.000.000-00',
      'usability-formatted-input-missing-hint',
    );
    expect(hintHtml).toContain('aria-describedby="cpf-real-hint"');
    expect(hintHtml).toContain('<small id="cpf-real-hint">Formato: 000.000.000-00</small>');
  });

  it('suspends and resumes live HTML, CSS and color edits for hold-to-compare preview', () => {
    const dom = new JSDOM(`<!DOCTYPE html><html lang="pt-BR"><head></head><body>
      <img id="logo" src="a.png">
      <p id="txt" style="color: rgb(148, 163, 184);">Texto</p>
    </body></html>`);
    const { document } = dom.window;
    const htmlCtrl = new LiveHtmlPreviewController(document);
    const colorCtrl = new LiveColorPreviewController(document);

    const img = document.getElementById('logo')!;
    const txt = document.getElementById('txt')! as HTMLElement;
    htmlCtrl.applyHtmlEdit('i-html', img, '<img id="logo" src="a.png" alt="Logo Oficial">');
    htmlCtrl.applyHtmlEdit('i-css', txt, '#txt { font-size: 16px; }');
    colorCtrl.togglePreview(txt, 'color-contrast-minimum', '#1e293b');

    expect(document.getElementById('logo')?.getAttribute('alt')).toBe('Logo Oficial');
    expect(txt.style.color).toBe('rgb(30, 41, 59)');

    htmlCtrl.suspendAllForComparison();
    colorCtrl.suspendAllForComparison();
    expect(htmlCtrl.isSuspendedForComparison()).toBe(true);
    expect(document.getElementById('logo')?.hasAttribute('alt')).toBe(false);
    expect(
      (document.querySelector('[data-wcag-live-css="i-css"]') as HTMLStyleElement).disabled,
    ).toBe(true);
    expect(txt.style.color).toBe('rgb(148, 163, 184)');

    htmlCtrl.resumeSuspendedEdits();
    colorCtrl.resumeSuspendedPreviews();
    expect(htmlCtrl.isSuspendedForComparison()).toBe(false);
    expect(document.getElementById('logo')?.getAttribute('alt')).toBe('Logo Oficial');
    expect(
      (document.querySelector('[data-wcag-live-css="i-css"]') as HTMLStyleElement).disabled,
    ).toBe(false);
    expect(txt.style.color).toBe('rgb(30, 41, 59)');

    const banner = buildLiveFixesBanner(document, {
      activeCount: 2,
      pendingAutoFixCount: 0,
      onHoldCompareOriginal: () => {},
    });
    expect(banner?.textContent).toContain('Segurar p/ original');
  });

  it('supports structure search, only-problems filter, quick fix and visual vs DOM detection', () => {
    const dom =
      new JSDOM(`<!DOCTYPE html><html lang="pt-BR"><head><title>Estrutura</title></head><body>
      <main>
        <h1>Título Principal</h1>
        <h4 id="salto">Seção Pulada</h4>
        <button id="empty-btn" type="button"></button>
        <div id="rev" style="display: flex; flex-direction: row-reverse;">
          <button id="first-dom" type="button">Primeiro no DOM</button>
          <button id="second-dom" type="button">Segundo no DOM</button>
        </div>
      </main>
    </body></html>`);
    const { document, window } = dom.window;
    for (const el of Array.from(document.querySelectorAll('main, h1, h4, button, div'))) {
      mockVisibleRect(el);
    }

    const mismatches = detectVisualVsDomOrderMismatches(document, window as unknown as Window);
    expect(mismatches.length).toBeGreaterThanOrEqual(2);
    expect(mismatches[0].reason).toContain('row-reverse');

    const report = runAccessibilityAudit(document, window as unknown as Window);
    const summary = buildPageStructureSummary(report);
    expect(summary.skippedHeadingCount).toBe(1);

    const mount = document.createElement('div');
    renderStructureTabContent(document, mount, report, 'headings', {
      onFocusTarget: () => {},
      onApplyHtmlEdit: () => ({ ok: true, primaryElement: null }),
      onQueryChange: () => {},
      onToggleOnlyProblems: () => {},
      query: 'pulada',
      onlyProblems: true,
    });
    expect(mount.textContent).toContain('Seção Pulada');
    expect(mount.textContent).toContain('Virar H2');
    expect(mount.textContent).not.toContain('Título Principal');
  });

  it('renders searchable HTML report with personas, executive summary and copy ticket button', () => {
    const dom = new JSDOM(`<!DOCTYPE html><html lang="pt-BR"><head><title>Rel</title></head><body>
      <main><h1>Página</h1><img src="x.png"></main>
    </body></html>`);
    const report = runAccessibilityAudit(dom.window.document, dom.window as unknown as Window);
    const html = buildInteractiveHtmlReport(report);

    expect(html).toContain('id="issue-search-input"');
    expect(html).toContain('data-report-persona="dev"');
    expect(html).toContain('data-report-persona="content"');
    expect(html).toContain('data-report-persona="manager"');
    expect(html).toContain('id="toggle-executive-btn"');
    expect(html).toContain('class="exec-hide"');
    expect(html).toContain('class="copy-ticket-btn"');
    expect(html).toContain('data-ticket=');
  });

  it('renders portal v9.6 with guide, CLI generator, HTML sandbox and section 7 implementation demo', () => {
    const html = buildPortalHtml(
      'console.log(1);',
      'javascript:void(0)',
      'javascript:void(0)',
      100,
    );
    expect(html).toContain('v11.0');
    expect(html).toContain('327 regras');
    expect(html).toContain('Qual modo usar?');
    expect(html).toContain('id="cli-mode-select"');
    expect(html).toContain('id="html-sandbox-section"');
    expect(html).toContain('id="sandbox-audit-btn"');
    expect(html).toContain('data-demo-filter="implementation"');
    expect(html).toContain('data-demo-category="implementation"');
    expect(html).toContain('campo-que-nao-existe');
  });
});
