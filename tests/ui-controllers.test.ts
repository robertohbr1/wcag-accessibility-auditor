import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUDITOR_HOST_ID } from '../src/types/audit';
import { runDynamicFocusTrapTest } from '../src/ui/dynamic-focus-tester';
import { ElementPickerController, inspectElementDetails } from '../src/ui/element-picker';
import { FocusLiveTrackerController } from '../src/ui/focus-live-tracker';
import { COLOR_PREVIEW_STYLE_ID, LiveColorPreviewController } from '../src/ui/live-color-preview';
import { VisualOverlayRenderer } from '../src/ui/overlay-renderer';
import { SpaMutationWatcher } from '../src/ui/spa-mutation-watcher';
import {
  TEXT_SPACING_STYLE_ID,
  TextSpacingSimulatorController,
} from '../src/ui/text-spacing-simulator';
import { VIEWPORT_SIM_STYLE_ID, ViewportSimulatorController } from '../src/ui/viewport-simulator';
import {
  KEYBOARD_ONLY_STYLE_ID,
  REDUCED_MOTION_STYLE_ID,
  VISION_THEME_STYLE_ID,
  VisionSimulatorController,
} from '../src/ui/vision-simulator';

function mockRect(el: Element, left: number, top: number, width: number, height: number): void {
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

describe('ui-controllers', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = '';
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('simulates WCAG 1.4.12 text spacing and detects clipped containers', () => {
    document.body.innerHTML = `
      <main>
        <div id="clip" style="height: 20px; overflow: hidden;">Conteúdo que será recortado</div>
      </main>
    `;
    const clip = document.getElementById('clip')!;
    Object.defineProperty(clip, 'clientHeight', { configurable: true, value: 20 });
    Object.defineProperty(clip, 'scrollHeight', { configurable: true, value: 48 });

    const controller = new TextSpacingSimulatorController(document, window);
    const clipped = controller.apply();

    expect(controller.isActive()).toBe(true);
    expect(document.getElementById(TEXT_SPACING_STYLE_ID)).not.toBeNull();
    expect(clipped.map((entry) => entry.selector)).toEqual(['#clip']);

    controller.dispose();
    expect(controller.isActive()).toBe(false);
    expect(document.getElementById(TEXT_SPACING_STYLE_ID)).toBeNull();
  });

  it('tracks live focus states, fixed-bar obstruction, and lost focus on body', () => {
    document.body.innerHTML = `
      <header id="fixed-hdr" style="position: fixed; top: 0; left: 0;">Topo</header>
      <main>
        <button id="menu-btn" type="button" aria-expanded="true">Menu</button>
      </main>
    `;
    const fixedHdr = document.getElementById('fixed-hdr')!;
    const menuBtn = document.getElementById('menu-btn')!;
    mockRect(fixedHdr, 0, 0, 800, 60);
    mockRect(menuBtn, 10, 10, 100, 32);

    const host = document.createElement('div');
    host.id = AUDITOR_HOST_ID;
    const shadow = host.attachShadow({ mode: 'open' });
    document.body.appendChild(host);

    const highlighted: Array<Element | null> = [];
    const tracker = new FocusLiveTrackerController(document, window, shadow, (el) =>
      highlighted.push(el),
    );
    tracker.setEnabled(true);

    menuBtn.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    const snap1 = tracker.getLatestSnapshot();
    expect(snap1?.accessibleName).toBe('Menu');
    expect(snap1?.states).toEqual(['aria-expanded=true']);
    expect(snap1?.isObscuredByFixed).toBe(true);
    expect(snap1?.obscuredBySelector).toBe('#fixed-hdr');
    expect(highlighted[highlighted.length - 1]).toBe(menuBtn);

    document.body.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    const snap2 = tracker.getLatestSnapshot();
    expect(snap2?.isFocusLostToBody).toBe(true);
    expect(highlighted[highlighted.length - 1]).toBeNull();

    tracker.dispose();
    expect(shadow.querySelector('.focus-live-hud')).toBeNull();
  });

  it('inspects element details and intercepts clicks in ElementPickerController without firing page click handlers', () => {
    document.body.innerHTML = `
      <main style="background-color: #ffffff;">
        <button id="target-btn" type="button" aria-pressed="false" style="color: #94a3b8; background-color: #ffffff;">Salvar</button>
      </main>
    `;
    const btn = document.getElementById('target-btn')!;
    const details = inspectElementDetails(btn, document, window);
    expect(details.role).toBe('button');
    expect(details.accessibleName).toBe('Salvar');
    expect(details.ariaAttributes).toEqual([{ name: 'aria-pressed', value: 'false' }]);
    expect(details.isFocusable).toBe(true);
    expect(details.contrastRatio).toBeLessThan(4.5);

    const pageClicked = vi.fn();
    btn.addEventListener('click', pageClicked);

    const picker = new ElementPickerController(document, window, () => undefined);
    const onPicked = vi.fn();
    const onCancel = vi.fn();
    picker.start(onPicked, onCancel);

    btn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    expect(pageClicked).not.toHaveBeenCalled();
    expect(onPicked).toHaveBeenCalledTimes(1);
    expect(picker.isActive()).toBe(false);

    picker.start(onPicked, onCancel);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(picker.isActive()).toBe(false);
  });

  it('toggles live color previews (text, border, icon, placeholder) and restores original styles', () => {
    document.body.innerHTML = `
      <p id="p-low" style="color: rgb(148, 163, 184);">Texto</p>
      <input id="inp-ph" type="text" placeholder="Digite">
      <svg id="svg-ico" style="fill: #cbd5e1;"></svg>
    `;
    const pLow = document.getElementById('p-low') as HTMLElement;
    const inpPh = document.getElementById('inp-ph') as HTMLElement;
    const svgIco = document.getElementById('svg-ico') as unknown as SVGElement;

    const preview = new LiveColorPreviewController(document);
    expect(preview.togglePreview(pLow, 'color-contrast-minimum', '#334155')).toBe(true);
    expect(preview.isPreviewActive(pLow, 'color-contrast-minimum')).toBe(true);
    expect(pLow.style.color).toBe('rgb(51, 65, 85)');

    expect(preview.togglePreview(inpPh, 'color-contrast-placeholder', '#595959')).toBe(true);
    expect(document.getElementById(COLOR_PREVIEW_STYLE_ID)?.textContent).toContain('#595959');

    expect(preview.togglePreview(svgIco, 'non-text-contrast-icon', '#64748b')).toBe(true);
    expect(svgIco.style.fill).toBe('#64748b');

    preview.dispose();
    expect(pLow.style.color).toBe('rgb(148, 163, 184)');
    expect(svgIco.style.fill).toBe('#cbd5e1');
    expect(inpPh.hasAttribute('data-wcag-ph-preview')).toBe(false);
    expect(document.getElementById(COLOR_PREVIEW_STYLE_ID)).toBeNull();
  });

  it('debounces external SPA DOM mutations while ignoring internal auditor nodes', async () => {
    vi.useFakeTimers();
    document.body.innerHTML = `
      <div id="app"></div>
      <div id="${AUDITOR_HOST_ID}"></div>
    `;
    const onMutation = vi.fn();
    const watcher = new SpaMutationWatcher(document, onMutation, 300);
    watcher.setEnabled(true);

    const internalChild = document.createElement('span');
    document.getElementById(AUDITOR_HOST_ID)!.appendChild(internalChild);
    await Promise.resolve();
    vi.advanceTimersByTime(400);
    expect(onMutation).not.toHaveBeenCalled();

    const externalChild = document.createElement('p');
    externalChild.textContent = 'Nova rota';
    document.getElementById('app')!.appendChild(externalChild);
    await Promise.resolve();
    vi.advanceTimersByTime(350);
    expect(onMutation).toHaveBeenCalledTimes(1);

    watcher.dispose();
  });

  it('supports low-vision, low-contrast, and reduced-motion simulation modes in VisionSimulatorController', () => {
    document.body.innerHTML = `<main id="app-root">Conteúdo</main>`;
    const simulator = new VisionSimulatorController(document);
    const root = document.getElementById('app-root') as HTMLElement;

    simulator.apply('low-vision-blur');
    expect(root.style.filter).toContain('blur(');

    simulator.apply('low-contrast');
    expect(root.style.filter).toContain('contrast(');

    simulator.setReducedMotionPreview(true);
    expect(document.getElementById(REDUCED_MOTION_STYLE_ID)).not.toBeNull();

    simulator.dispose();
    expect(root.style.filter).toBe('');
    expect(document.getElementById(REDUCED_MOTION_STYLE_ID)).toBeNull();
  });

  it('supports forced-colors, dark-mode, high-contrast, keyboard-only mode, viewport zoom/320px, dynamic focus test, and target area overlay', () => {
    document.body.innerHTML = `
      <main id="app">
        <button id="b-ok" type="button">OK</button>
        <button id="b-trap" type="button">Trap</button>
      </main>
    `;
    const bOk = document.getElementById('b-ok')!;
    const bTrap = document.getElementById('b-trap')!;
    bTrap.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') {
        e.preventDefault();
      }
    });

    const vision = new VisionSimulatorController(document);
    vision.apply('forced-colors');
    expect(document.getElementById(VISION_THEME_STYLE_ID)?.textContent).toContain('#000');
    vision.apply('dark-mode');
    expect(document.getElementById(VISION_THEME_STYLE_ID)?.textContent).toContain('#0f172a');
    vision.apply('high-contrast');
    expect(document.getElementById(VISION_THEME_STYLE_ID)?.textContent).toContain('#0000ee');
    vision.setKeyboardOnlyMode(true);
    expect(document.getElementById(KEYBOARD_ONLY_STYLE_ID)).not.toBeNull();
    vision.dispose();
    expect(document.getElementById(VISION_THEME_STYLE_ID)).toBeNull();
    expect(document.getElementById(KEYBOARD_ONLY_STYLE_ID)).toBeNull();

    const viewport = new ViewportSimulatorController(document, window);
    const simResult = viewport.apply('mobile-320');
    expect(simResult.clientWidth).toBe(320);
    expect(document.getElementById(VIEWPORT_SIM_STYLE_ID)).not.toBeNull();
    viewport.dispose();
    expect(document.getElementById(VIEWPORT_SIM_STYLE_ID)).toBeNull();

    const focusAudit = runDynamicFocusTrapTest(document, window, [
      {
        order: 1,
        tabIndex: 0,
        tagName: 'button',
        role: 'button',
        accessibleName: 'OK',
        selector: '#b-ok',
        snippet: '<button id="b-ok">OK</button>',
        box: { top: 0, left: 0, width: 40, height: 30, right: 40, bottom: 30 },
        hasOrderAnomaly: false,
        hasFocusIndicatorWarning: false,
        elementRef: bOk,
      },
      {
        order: 2,
        tabIndex: 0,
        tagName: 'button',
        role: 'button',
        accessibleName: 'Trap',
        selector: '#b-trap',
        snippet: '<button id="b-trap">Trap</button>',
        box: { top: 0, left: 50, width: 18, height: 18, right: 68, bottom: 18 },
        hasOrderAnomaly: false,
        hasFocusIndicatorWarning: false,
        elementRef: bTrap,
      },
    ]);
    expect(focusAudit.passed).toBe(false);
    expect(focusAudit.trappedSelectors).toEqual(['#b-trap']);

    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    document.body.appendChild(host);
    const overlay = new VisualOverlayRenderer(document, window, shadow);
    overlay.render(
      {
        url: 'https://local.test',
        pageTitle: 'Teste',
        documentLang: 'pt-BR',
        auditedAtIso: '2026-12-10T10:00:00.000Z',
        summary: {
          totalIssues: 0,
          errorCount: 0,
          warningCount: 0,
          keyboardIssuesCount: 0,
          contrastIssuesCount: 0,
          screenReaderIssuesCount: 0,
          totalFocusableElements: 2,
          totalContrastChecks: 0,
          passedContrastChecks: 0,
          totalScreenReaderItems: 0,
          meetsMinimumWcagAPlusContrast: true,
        },
        issues: [],
        keyboardStops: [
          {
            order: 1,
            tabIndex: 0,
            tagName: 'button',
            role: 'button',
            accessibleName: 'OK',
            selector: '#b-ok',
            snippet: '<button id="b-ok">OK</button>',
            box: { top: 0, left: 0, width: 40, height: 30, right: 40, bottom: 30 },
            hasOrderAnomaly: false,
            hasFocusIndicatorWarning: false,
          },
          {
            order: 2,
            tabIndex: 0,
            tagName: 'button',
            role: 'button',
            accessibleName: 'Small',
            selector: '#b-trap',
            snippet: '<button id="b-trap">S</button>',
            box: { top: 0, left: 50, width: 18, height: 18, right: 68, bottom: 18 },
            hasOrderAnomaly: false,
            hasFocusIndicatorWarning: false,
          },
        ],
        contrastMeasurements: [],
        screenReaderItems: [],
      },
      {
        showKeyboardOrder: false,
        showIssueHighlights: false,
        showScreenReaderBadges: false,
        showTargetAreas: true,
      },
    );
    expect(shadow.querySelectorAll('.target-area-box')).toHaveLength(2);
    expect(shadow.querySelectorAll('.target-area-small')).toHaveLength(1);
  });
});
