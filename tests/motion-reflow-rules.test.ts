import { beforeEach, describe, expect, it } from 'vitest';
import { analyzeKeyboardNavigation } from '../src/analyzers/keyboard-analyzer';
import { analyzeMotionAndReflowRules } from '../src/analyzers/motion-reflow-rules';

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

describe('motion-reflow-rules & focus-indicator-low-contrast', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = '';
    document.body.style.backgroundColor = '#ffffff';
  });

  it('flags focusable controls obscured by fixed/sticky headers (WCAG 2.4.11)', () => {
    document.body.innerHTML = `
      <header id="sticky-bar" style="position: fixed; top: 0; left: 0;">Menu</header>
      <main>
        <button id="covered-btn" type="button">Ação oculta</button>
        <button id="clear-btn" type="button">Ação livre</button>
      </main>
    `;

    const stickyBar = document.getElementById('sticky-bar')!;
    const coveredBtn = document.getElementById('covered-btn')!;
    const clearBtn = document.getElementById('clear-btn')!;
    mockBox(stickyBar, 0, 0, 1000, 80);
    mockBox(coveredBtn, 20, 10, 120, 40);
    mockBox(clearBtn, 20, 140, 120, 40);

    const kbd = analyzeKeyboardNavigation(document, window);
    const elements = Array.from(document.body.querySelectorAll('*'));
    const issues = analyzeMotionAndReflowRules(document, window, elements, kbd.stops, {
      value: 0,
    });

    const obscured = issues.filter((i) => i.ruleId === 'focus-obscured-by-fixed');
    expect(obscured.map((i) => i.selector)).toEqual(['#covered-btn']);
    expect(obscured[0].description).toContain('#sticky-bar');
  });

  it('detects horizontal reflow overflow (1.4.10) and clipped overflow text containers', () => {
    document.body.innerHTML = `
      <main>
        <div id="clipped-box" style="height: 24px; overflow: hidden;">Texto longo recortado</div>
        <div id="ok-box" style="height: 24px; overflow: visible;">Texto normal</div>
      </main>
    `;

    const clipped = document.getElementById('clipped-box')!;
    Object.defineProperty(clipped, 'clientHeight', { configurable: true, value: 24 });
    Object.defineProperty(clipped, 'scrollHeight', { configurable: true, value: 72 });

    Object.defineProperty(document.documentElement, 'scrollWidth', {
      configurable: true,
      value: 1400,
    });
    const prevInnerWidth = window.innerWidth;
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 });

    try {
      const elements = Array.from(document.body.querySelectorAll('*'));
      const issues = analyzeMotionAndReflowRules(document, window, elements, [], { value: 0 });
      expect(issues.some((i) => i.ruleId === 'reflow-horizontal-overflow')).toBe(true);
      expect(
        issues.filter((i) => i.ruleId === 'text-overflow-clipped').map((i) => i.selector),
      ).toEqual(['#clipped-box']);
    } finally {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: prevInnerWidth });
      Object.defineProperty(document.documentElement, 'scrollWidth', {
        configurable: true,
        value: 0,
      });
    }
  });

  it('detects infinite CSS animations lacking prefers-reduced-motion: reduce coverage', () => {
    document.head.innerHTML = `
      <style>
        @media (prefers-reduced-motion: reduce) {
          .safe-anim { animation: none; }
        }
      </style>
    `;
    document.body.innerHTML = `
      <main>
        <div id="bad-anim" style="animation-name: spin; animation-duration: 1s; animation-iteration-count: infinite;">Carregando</div>
        <div id="ok-anim" class="safe-anim" style="animation-name: spin; animation-duration: 1s; animation-iteration-count: infinite;">Seguro</div>
      </main>
    `;

    const elements = Array.from(document.body.querySelectorAll('*'));
    const issues = analyzeMotionAndReflowRules(document, window, elements, [], { value: 0 });
    expect(
      issues.filter((i) => i.ruleId === 'animation-ignores-reduced-motion').map((i) => i.selector),
    ).toEqual(['#bad-anim']);
  });

  it('flags low-contrast custom :focus-visible outline/box-shadow indicators (< 3.0:1)', () => {
    document.head.innerHTML = `
      <style>
        #weak-focus:focus-visible { outline: 2px solid #cbd5e1; }
        #strong-focus:focus-visible { outline: 2px solid #1d4ed8; }
      </style>
    `;
    document.body.innerHTML = `
      <main style="background-color: #ffffff;">
        <button id="weak-focus" type="button">Fraco</button>
        <button id="strong-focus" type="button">Forte</button>
      </main>
    `;

    const result = analyzeKeyboardNavigation(document, window);
    const focusContrastIssues = result.issues.filter(
      (i) => i.ruleId === 'focus-indicator-low-contrast',
    );
    expect(focusContrastIssues).toHaveLength(1);
    expect(focusContrastIssues[0].selector).toBe('#weak-focus');
    expect(focusContrastIssues[0].suggestedColorHex).toMatch(/^#[0-9A-F]{6}$/);
  });
});
