import { beforeEach, describe, expect, it } from 'vitest';
import { analyzeKeyboardNavigation } from '../src/analyzers/keyboard-analyzer';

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

describe('interaction-rules', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('detects clickable non-interactive elements (onclick or cursor:pointer) without keyboard focus', () => {
    document.body.innerHTML = `
      <main>
        <div id="click-div" onclick="abrir()">Abrir</div>
        <span id="pointer-span" style="cursor: pointer;">Ação</span>
        <button id="real-btn" type="button" style="cursor: pointer;"><span id="inner-span">Ok</span></button>
      </main>
    `;

    const result = analyzeKeyboardNavigation(document, window);
    const selectors = result.issues
      .filter((i) => i.ruleId === 'clickable-element-not-focusable')
      .map((i) => i.selector);

    expect(selectors).toContain('#click-div');
    expect(selectors).toContain('#pointer-span');
    expect(selectors).not.toContain('#inner-span');
  });

  it('validates modal dialogs for accessible label, aria-modal, and focusable controls', () => {
    document.body.innerHTML = `
      <main>
        <div id="bad-dialog" role="dialog">Sem título e sem botão</div>
        <dialog id="ok-dialog" open aria-label="Aviso importante">
          <button type="button">Fechar</button>
        </dialog>
      </main>
    `;

    const result = analyzeKeyboardNavigation(document, window);
    expect(
      result.issues.some(
        (i) => i.ruleId === 'dialog-missing-label' && i.selector === '#bad-dialog',
      ),
    ).toBe(true);
    expect(
      result.issues.some(
        (i) => i.ruleId === 'dialog-missing-modal-trap' && i.selector === '#bad-dialog',
      ),
    ).toBe(true);
    expect(result.issues.some((i) => i.selector === '#ok-dialog')).toBe(false);
  });

  it('flags undersized interactive targets (< 24x24px) lacking spacing while allowing isolated or inline prose targets', () => {
    document.body.innerHTML = `
      <main>
        <button id="tiny-1" type="button">1</button>
        <button id="tiny-2" type="button">2</button>
        <button id="tiny-isolated" type="button">3</button>
        <p>Este parágrafo possui texto corrido suficiente para testar um <a id="inline-prose" href="/x">link</a> pequeno.</p>
      </main>
    `;

    mockBox(document.getElementById('tiny-1')!, 10, 10, 16, 16);
    mockBox(document.getElementById('tiny-2')!, 28, 10, 16, 16);
    mockBox(document.getElementById('tiny-isolated')!, 200, 10, 16, 16);
    mockBox(document.getElementById('inline-prose')!, 10, 80, 18, 16);

    const result = analyzeKeyboardNavigation(document, window);
    const smallSelectors = result.issues
      .filter((i) => i.ruleId === 'target-size-minimum')
      .map((i) => i.selector);

    expect(smallSelectors).toContain('#tiny-1');
    expect(smallSelectors).toContain('#tiny-2');
    expect(smallSelectors).not.toContain('#tiny-isolated');
    expect(smallSelectors).not.toContain('#inline-prose');
  });

  it('detects utility outline suppression classes without focus ring replacement', () => {
    document.body.innerHTML = `
      <main>
        <button id="tw-bad" type="button" class="px-4 focus:outline-none">Sem foco</button>
        <button id="tw-ok" type="button" class="px-4 focus:outline-none focus:ring-2">Com anel</button>
      </main>
    `;

    const result = analyzeKeyboardNavigation(document, window);
    const focusWarnings = result.issues
      .filter((i) => i.ruleId === 'focus-outline-suppressed')
      .map((i) => i.selector);

    expect(focusWarnings).toEqual(['#tw-bad']);
  });
});
