import { beforeEach, describe, expect, it } from 'vitest';
import { analyzeKeyboardNavigation } from '../src/analyzers/keyboard-analyzer';

function mockBox(el: Element, left: number, top: number, width = 120, height = 32): void {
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

describe('keyboard-analyzer', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = '';
  });

  it('orders positive tabindex before tabindex=0 in exact browser Tab sequence', () => {
    document.body.innerHTML = `
      <main>
        <a id="link-natural" href="/a">Natural</a>
        <button id="btn-tab2" tabindex="2">Segundo</button>
        <button id="btn-tab1" tabindex="1">Primeiro</button>
        <button id="btn-hidden" tabindex="-1">Ignorado pelo Tab</button>
      </main>
    `;

    const result = analyzeKeyboardNavigation(document, window);
    expect(result.stops.map((s) => s.selector)).toEqual([
      '#btn-tab1',
      '#btn-tab2',
      '#link-natural',
    ]);
    expect(result.issues.filter((i) => i.ruleId === 'positive-tabindex')).toHaveLength(2);
  });

  it('detects spatial visual jump anomalies in focus order (WCAG 2.4.3)', () => {
    document.body.innerHTML = `
      <main>
        <button id="btn-bottom">Inferior</button>
        <button id="btn-top">Superior</button>
      </main>
    `;

    const btnBottom = document.getElementById('btn-bottom') as HTMLElement;
    const btnTop = document.getElementById('btn-top') as HTMLElement;
    mockBox(btnBottom, 40, 320);
    mockBox(btnTop, 40, 60);

    const result = analyzeKeyboardNavigation(document, window);
    expect(result.stops[1].hasOrderAnomaly).toBe(true);
    expect(
      result.issues.some(
        (i) => i.ruleId === 'focus-order-visual-jump' && i.selector === '#btn-top',
      ),
    ).toBe(true);
  });

  it('detects anchors without href and non-focusable ARIA roles (WCAG 2.1.1)', () => {
    document.body.innerHTML = `
      <main>
        <a id="fake-link">Abrir Relatório</a>
        <div id="fake-btn" role="button">Confirmar</div>
      </main>
    `;

    const result = analyzeKeyboardNavigation(document, window);
    expect(
      result.issues.some((i) => i.ruleId === 'anchor-without-href' && i.selector === '#fake-link'),
    ).toBe(true);
    expect(
      result.issues.some(
        (i) => i.ruleId === 'interactive-role-not-focusable' && i.selector === '#fake-btn',
      ),
    ).toBe(true);
  });

  it('detects missing bypass blocks mechanism when page has >= 5 focusable controls without main or skip link', () => {
    document.body.innerHTML = `
      <header>
        <a href="/1">Menu 1</a>
        <a href="/2">Menu 2</a>
        <a href="/3">Menu 3</a>
        <a href="/4">Menu 4</a>
        <a href="/5">Menu 5</a>
      </header>
      <div>Conteúdo sem main</div>
    `;

    const result = analyzeKeyboardNavigation(document, window);
    expect(result.issues.some((i) => i.ruleId === 'bypass-blocks-missing')).toBe(true);
  });

  it('excludes controls inside [inert] subtrees from Tab order and clickable keyboard errors', () => {
    document.body.innerHTML = `
      <main>
        <button id="active-btn" type="button">Ativo</button>
        <div id="background-inert" inert>
          <button id="inert-btn" type="button">Inerte</button>
          <div id="inert-click" onclick="noop()">Inerte clicável</div>
        </div>
      </main>
    `;

    const result = analyzeKeyboardNavigation(document, window);
    expect(result.stops.map((s) => s.selector)).toEqual(['#active-btn']);
    expect(result.issues.some((i) => i.selector === '#inert-click')).toBe(false);
  });
});
