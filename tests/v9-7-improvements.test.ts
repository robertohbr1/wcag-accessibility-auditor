import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildBrokenAssetIssues } from '../src/analyzers/broken-asset-analyzer';
import { runFormValidationAccessibilityTest } from '../src/analyzers/form-validation-tester';
import { analyzeV97ImplementationQualityRules } from '../src/analyzers/implementation-quality-v97-rules';
import { computeResilientIssueFingerprint } from '../src/analyzers/issue-fingerprint';
import {
  addLocalSuppression,
  findMatchingLocalSuppression,
} from '../src/analyzers/local-suppressions';
import { compareAuditReports } from '../src/exporters/report-comparison';
import { buildPortalHtml } from '../scripts/portal-template';
import { AuditIssue, AuditReport } from '../src/types/audit';
import {
  buildScreenReaderPreviewFromElement,
  inspectElementInteractiveStates,
} from '../src/ui/element-state-inspector';
import { buildScrimCssRule, evaluateScrimContrast } from '../src/ui/live-contrast-tuner';
import { buildSuggestedLiveDraft, hasAutoFixCandidate } from '../src/ui/live-fix-draft-builder';
import {
  computeInlineHtmlDiffTokens,
  LiveHtmlPreviewController,
} from '../src/ui/live-html-preview';
import {
  getQuickFieldSpecForRule,
  resolveQuickFieldSuggestions,
} from '../src/ui/live-quick-fields';
import { VisualOverlayRenderer } from '../src/ui/overlay-renderer';
import { evaluatePageReadiness } from '../src/ui/panel-readiness';
import { discoverAuditableRegions } from '../src/ui/panel-region-scope';
import { AuditorPanelRenderer } from '../src/ui/panel-renderer';

function mockBox(el: Element, left: number, top: number, width: number, height: number): void {
  el.getBoundingClientRect = () =>
    ({
      left,
      top,
      width,
      height,
      right: left + width,
      bottom: top + height,
      x: left,
      y: top,
      toJSON: () => ({}),
    }) as DOMRect;
}

function makeReport(issues: AuditIssue[] = [], overrides: Partial<AuditReport> = {}): AuditReport {
  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  return {
    url: 'https://portal.gov.local/teste',
    pageTitle: 'Portal v9.7',
    documentLang: 'pt-BR',
    auditedAtIso: '2026-12-25T20:00:00.000Z',
    summary: {
      totalIssues: issues.length,
      errorCount,
      warningCount,
      keyboardIssuesCount: issues.filter((i) => i.category === 'keyboard').length,
      contrastIssuesCount: issues.filter((i) => i.category === 'contrast').length,
      screenReaderIssuesCount: issues.filter((i) => i.category === 'screen-reader').length,
      usabilityIssuesCount: issues.filter((i) => i.category === 'usability').length,
      totalFocusableElements: 2,
      totalContrastChecks: 2,
      passedContrastChecks: 2,
      totalScreenReaderItems: 2,
      meetsMinimumWcagAPlusContrast: errorCount === 0,
      accessibilityScore: {
        score: errorCount > 0 ? 75 : 95,
        grade: errorCount > 0 ? 'C' : 'A',
        errorPenalty: errorCount * 10,
        warningPenalty: warningCount * 2,
      },
    },
    issues,
    keyboardStops: [
      {
        order: 1,
        tabIndex: 0,
        tagName: 'button',
        role: 'button',
        accessibleName: 'OK',
        selector: '#ok',
        snippet: '<button id="ok">OK</button>',
        box: { left: 10, top: 10, width: 80, height: 32, right: 90, bottom: 42 },
        hasOrderAnomaly: false,
        hasFocusIndicatorWarning: false,
      },
    ],
    contrastMeasurements: [],
    screenReaderItems: [
      {
        order: 1,
        category: 'button',
        role: 'button',
        accessibleName: 'Enviar',
        announcementPreview: 'botão Enviar',
        selector: '#ok',
        snippet: '<button id="ok">Enviar</button>',
        box: { left: 10, top: 10, width: 80, height: 32, right: 90, bottom: 42 },
        hasIssue: false,
      },
    ],
    ...overrides,
  };
}

describe('v9.7.0 improvements', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = '';
    document.body.style.cssText = '';
    document.documentElement.style.cssText = '';
  });

  it('detects all 9 new DOM/CSS usability and implementation rules accurately', () => {
    document.body.innerHTML = `
      <p id="tpl">Olá, {{usuario.nome}}</p>
      <p id="i18n">common.buttons.save</p>
      <form id="f1">
        <input id="hid-req" type="text" required style="display:none">
        <input id="cpf" type="number" name="cpf">
        <input id="only-ph" type="text" placeholder="Digite seu e-mail">
      </form>
      <button id="orphan-sub" type="submit" form="inexistente">Enviar</button>
      <a id="bad-href" href="/item/undefined">Abrir</a>
      <td id="unbreak">https://portal.gov.br/protocolo/000011112222333344445555</td>
      <div id="clip" style="height:60px;overflow-y:hidden">
        <p>Este texto interno é propositalmente longo o suficiente para ultrapassar a altura visível do container e ficar cortado sem controle.</p>
        <button type="button">Ação oculta</button>
      </div>
      <div id="ok-box">
        <label for="ok-email">E-mail</label>
        <input id="ok-email" type="email" placeholder="a@b.gov.br">
        <a href="https://portal.gov.br/ok">OK</a>
      </div>
    `;

    document.body.style.overflow = 'hidden';
    Object.defineProperty(document.body, 'scrollHeight', { configurable: true, value: 1200 });
    Object.defineProperty(document.documentElement, 'clientHeight', {
      configurable: true,
      value: 600,
    });

    for (const id of [
      'tpl',
      'i18n',
      'f1',
      'cpf',
      'only-ph',
      'orphan-sub',
      'bad-href',
      'clip',
      'ok-box',
      'ok-email',
    ]) {
      const el = document.getElementById(id)!;
      mockBox(el, 10, 10, 180, 40);
    }
    const unbreak = document.createElement('div');
    unbreak.id = 'unbreak-div';
    unbreak.textContent = 'https://portal.gov.br/protocolo/000011112222333344445555';
    document.body.appendChild(unbreak);
    mockBox(unbreak, 10, 10, 100, 24);
    Object.defineProperty(unbreak, 'clientWidth', { configurable: true, value: 100 });
    Object.defineProperty(unbreak, 'scrollWidth', { configurable: true, value: 320 });

    const clip = document.getElementById('clip')!;
    Object.defineProperty(clip, 'clientHeight', { configurable: true, value: 60 });
    Object.defineProperty(clip, 'scrollHeight', { configurable: true, value: 180 });

    const allEls = Array.from(document.querySelectorAll('*'));
    const issues = analyzeV97ImplementationQualityRules(document, window, allEls, { value: 0 });
    const ruleIds = new Set(issues.map((i) => i.ruleId));

    expect(ruleIds.has('usability-unrendered-template-or-i18n-key')).toBe(true);
    expect(ruleIds.has('usability-hidden-required-blocks-submit')).toBe(true);
    expect(ruleIds.has('usability-orphan-submit-or-broken-form-attr')).toBe(true);
    expect(ruleIds.has('usability-body-scroll-locked-no-modal')).toBe(true);
    expect(ruleIds.has('usability-number-input-for-identifier')).toBe(true);
    expect(ruleIds.has('usability-malformed-link-href')).toBe(true);
    expect(ruleIds.has('usability-placeholder-as-only-label')).toBe(true);
    expect(ruleIds.has('usability-unbreakable-text-overflow')).toBe(true);
    expect(ruleIds.has('usability-clipped-scrollable-container')).toBe(true);

    // Sem falso positivo no input com <label for> visível
    const phIssues = issues.filter((i) => i.ruleId === 'usability-placeholder-as-only-label');
    expect(phIssues.some((i) => i.selector.includes('ok-email'))).toBe(false);
  });

  it('correlates HTTP 404 assets with stylesheet links, background-image and fonts', () => {
    document.head.innerHTML = `<link rel="stylesheet" href="https://portal.gov.local/css/broken.css">`;
    document.body.innerHTML = `<div id="hero" style="background-image: url(https://portal.gov.local/img/hero.png);">Hero</div>`;
    mockBox(document.getElementById('hero')!, 0, 0, 200, 100);

    const issues = buildBrokenAssetIssues(document, window, [
      { url: 'https://portal.gov.local/css/broken.css', status: 404 },
      { url: 'https://portal.gov.local/img/hero.png', status: 404 },
      { url: 'https://portal.gov.local/fonts/icons.woff2', status: 404 },
    ]);
    expect(issues.length).toBe(3);
    expect(issues.every((i) => i.ruleId === 'usability-broken-css-or-font-asset')).toBe(true);
  });

  it('provides 1-click autofixes and dynamic quick fields for v9.7 rules', () => {
    document.body.innerHTML = `
      <form id="form-principal">
        <input id="cpf-field" type="number" name="cpf">
      </form>
      <input id="ph-field" type="text" placeholder="Seu nome">
      <button id="sub-btn" type="submit" form="missing">Enviar</button>
    `;
    const cpfEl = document.getElementById('cpf-field')!;
    const subEl = document.getElementById('sub-btn')!;
    const phEl = document.getElementById('ph-field')!;

    expect(
      hasAutoFixCandidate({
        ruleId: 'usability-number-input-for-identifier',
        selector: '#cpf-field',
        snippet: cpfEl.outerHTML,
        elementRef: cpfEl,
      }),
    ).toBe(true);
    const cpfDraft = buildSuggestedLiveDraft(cpfEl, {
      ruleId: 'usability-number-input-for-identifier',
      selector: '#cpf-field',
      snippet: cpfEl.outerHTML,
    });
    expect(cpfDraft.draft).toContain('type="text"');
    expect(cpfDraft.draft).toContain('inputmode="numeric"');

    const subSpec = getQuickFieldSpecForRule('usability-orphan-submit-or-broken-form-attr')!;
    expect(resolveQuickFieldSuggestions(subEl, subSpec)).toContain('form-principal');

    const phDraft = buildSuggestedLiveDraft(phEl, {
      ruleId: 'usability-placeholder-as-only-label',
      selector: '#ph-field',
      snippet: phEl.outerHTML,
    });
    expect(phDraft.draft).toContain('<label for="ph-field">Seu nome</label>');
  });

  it('runs simulated form validation without submitting and restores field values', () => {
    document.body.innerHTML = `
      <form id="signup">
        <input id="email" type="email" required value="user@gov.br">
        <button type="submit">Enviar</button>
      </form>
    `;
    const form = document.getElementById('signup') as HTMLFormElement;
    const email = document.getElementById('email') as HTMLInputElement;
    mockBox(form, 0, 0, 300, 120);
    mockBox(email, 0, 0, 200, 32);

    const res = runFormValidationAccessibilityTest(document, window, form);
    expect(res.testedFormsCount).toBe(1);
    expect(res.failedFormsCount).toBe(1);
    expect(res.issues.some((i) => i.ruleId === 'form-submit-error-not-announced')).toBe(true);
    expect(email.value).toBe('user@gov.br');
  });

  it('inspects Rest / :hover / :focus-visible states and builds silent SR preview', () => {
    const style = document.createElement('style');
    style.textContent = `
      #cta { color: #0f172a; background-color: #ffffff; outline: none; }
      #cta:hover { color: #ffffff; background-color: #1d4ed8; }
      #cta:focus-visible { outline: 3px solid #1d4ed8; }
    `;
    document.head.appendChild(style);
    document.body.innerHTML = `<button id="cta" type="button">Salvar</button>`;
    const cta = document.getElementById('cta')!;

    const states = inspectElementInteractiveStates(cta, document, window);
    expect(states.rest.hasFocusIndicator).toBe(false);
    expect(states.hover.matchedCssRule).toBe(true);
    expect(states.hover.contrastRatio).toBeGreaterThan(4.5);
    expect(states.focus.hasFocusIndicator).toBe(true);

    const report = makeReport();
    report.screenReaderItems[0].elementRef = cta;
    const preview = buildScreenReaderPreviewFromElement(cta, report, 5);
    expect(preview).toHaveLength(1);
    expect(preview[0].isCurrent).toBe(true);
  });

  it('evaluates scrim contrast and builds scrim CSS', () => {
    const withoutScrim = evaluateScrimContrast('#ffffff', '#cbd5e1', 0);
    const withScrim = evaluateScrimContrast('#ffffff', '#cbd5e1', 0.7);
    expect(withScrim.ratio).toBeGreaterThan(withoutScrim.ratio);
    expect(withScrim.passesAa).toBe(true);
    expect(buildScrimCssRule('.hero', 0.65, '#ffffff')).toContain('background-blend-mode: darken');
  });

  it('matches suppressions and SPA report comparisons via resilient fingerprint', () => {
    const baseIssue: AuditIssue = {
      id: 'i-1',
      ruleId: 'button-name-missing',
      wcagCriterion: '4.1.2',
      wcagLevel: 'A',
      category: 'screen-reader',
      severity: 'error',
      title: 'Botão sem nome',
      description: 'Desc',
      recommendation: 'Rec',
      selector: 'div:nth-child(1) > button',
      snippet: '<button data-testid="save-btn"></button>',
    };
    const movedIssue: AuditIssue = {
      ...baseIssue,
      id: 'i-2',
      selector: 'div:nth-child(4) > button',
    };
    const fp = computeResilientIssueFingerprint(baseIssue);
    expect(fp).toBe('button-name-missing|testid:save-btn');

    const sups = addLocalSuppression([], {
      ruleId: baseIssue.ruleId,
      selector: baseIssue.selector,
      fingerprint: fp,
      reason: 'Aceito temporariamente',
      pageUrl: 'https://portal.gov.local',
    });
    expect(findMatchingLocalSuppression(movedIssue, sups)).toBeDefined();

    const cmp = compareAuditReports(makeReport([baseIssue]), makeReport([movedIssue]));
    expect(cmp.newIssues).toHaveLength(0);
    expect(cmp.resolvedIssues).toHaveLength(0);
    expect(cmp.persistingIssues).toHaveLength(1);
  });

  it('computes readiness verdict, discovers regions, supports undo/redo, diff tokens, dead zones, focus mode and portal sandbox CSS', () => {
    const errIssue: AuditIssue = {
      id: 'e1',
      ruleId: 'clickable-element-not-focusable',
      wcagCriterion: '2.1.1',
      wcagLevel: 'A',
      category: 'keyboard',
      severity: 'error',
      title: 'Div clicável',
      description: 'Sem Tab',
      recommendation: 'Use button',
      selector: '#dead-div',
      snippet: '<div id="dead-div">Ir</div>',
      box: { left: 10, top: 20, width: 60, height: 24, right: 70, bottom: 44 },
    };
    const r = makeReport([errIssue]);
    expect(evaluatePageReadiness(r).status).toBe('blocked');
    expect(evaluatePageReadiness(r, new Set(['e1'])).status).toBe('ready');

    document.body.innerHTML = `<main id="m"><form id="f"><button id="b" type="button">OK</button></form></main><div id="dead-div">Ir</div>`;
    mockBox(document.getElementById('m')!, 0, 0, 400, 300);
    mockBox(document.getElementById('f')!, 0, 0, 300, 100);
    const regions = discoverAuditableRegions(document, window);
    expect(regions.some((x) => x.label.includes('Conteúdo'))).toBe(true);
    expect(regions.some((x) => x.label.includes('Formulário'))).toBe(true);

    // Undo/Redo + diff tokens
    const preview = new LiveHtmlPreviewController(document);
    const btn = document.getElementById('b')!;
    preview.applyHtmlEdit(
      'i1',
      btn,
      '<button id="b" type="button" aria-label="Salvar">OK</button>',
    );
    expect(preview.canUndo()).toBe(true);
    expect(preview.undoLastEdit()).toBe(true);
    expect(preview.isEditActive('i1')).toBe(false);
    expect(preview.redoLastEdit()).toBe(true);
    expect(preview.isEditActive('i1')).toBe(true);
    const toks = computeInlineHtmlDiffTokens(
      '<button>OK</button>',
      '<button aria-label="Salvar">OK</button>',
    );
    expect(toks.some((t) => t.kind === 'added')).toBe(true);

    // Dead zones overlay + Focus Mode while keeping all 8 ARIA tabs
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    document.body.appendChild(host);
    const overlay = new VisualOverlayRenderer(document, window, shadow);
    overlay.render(r, {
      showKeyboardOrder: true,
      showIssueHighlights: false,
      showScreenReaderBadges: false,
      showLandmarksAndHeadings: false,
    });
    expect(shadow.querySelectorAll('.kb-dead-zone-box').length).toBe(1);

    const panel = new AuditorPanelRenderer(
      document,
      shadow,
      overlay,
      {
        showKeyboardOrder: false,
        showIssueHighlights: false,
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
    panel.render(r);
    expect(shadow.querySelectorAll('[role="tab"]').length).toBe(8);
    expect(shadow.querySelector('.readiness-blocked')).not.toBeNull();
    (shadow.querySelector('[data-focus-key="stepper-focus-mode"]') as HTMLButtonElement).click();
    expect(shadow.querySelector('.focus-triage-workspace')).not.toBeNull();

    // Portal HTML+CSS sandbox & presets
    const portal = buildPortalHtml(
      'console.log(1)',
      'javascript:void(0)',
      'javascript:void(0)',
      18,
    );
    expect(portal).toContain('html-sandbox-css');
    expect(portal).toContain('data-sandbox-preset="overflow"');
    expect(portal).toContain('v13.0');
  });
});
