import { beforeEach, describe, expect, it } from 'vitest';
import { analyzeAriaValidationRules } from '../src/analyzers/aria-validation-rules';

function runAriaRules(): ReturnType<typeof analyzeAriaValidationRules> {
  const elements = Array.from(document.body.querySelectorAll('*'));
  return analyzeAriaValidationRules(document, window, elements, { value: 0 });
}

describe('aria-structure-rules', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('flags invalid ARIA attribute values while allowing valid WAI-ARIA 1.2 values', () => {
    document.body.innerHTML = `
      <main>
        <button id="exp-bad" type="button" aria-expanded="sim">Menu</button>
        <div id="live-bad" aria-live="high">Status</div>
        <div id="chk-bad" role="checkbox" aria-checked="1" tabindex="0">Item</div>
        <div id="lvl-bad" role="heading" aria-level="0">Título</div>

        <button id="exp-ok" type="button" aria-expanded="false">Menu OK</button>
        <div id="chk-ok" role="checkbox" aria-checked="mixed" tabindex="0">Misto</div>
        <div id="live-ok" aria-live="polite" aria-relevant="additions text">Log</div>
        <div id="slider-ok" role="slider" aria-valuenow="50" tabindex="0">Volume</div>
        <div id="grid-ok" role="grid" aria-colcount="-1">Grid</div>
      </main>
    `;

    const issues = runAriaRules().filter((i) => i.ruleId === 'invalid-aria-attribute-value');
    expect(issues.map((i) => i.selector)).toEqual([
      '#exp-bad',
      '#live-bad',
      '#chk-bad',
      '#lvl-bad',
    ]);
  });

  it('enforces required parent/child ARIA hierarchy including aria-owns and intermediate group', () => {
    document.body.innerHTML = `
      <main>
        <button id="orphan-tab" type="button" role="tab" aria-selected="true">Aba solta</button>
        <div id="orphan-opt" role="option">Opção solta</div>
        <div id="orphan-item" role="menuitem">Item solto</div>

        <div role="tablist">
          <button id="ok-tab" type="button" role="tab" aria-selected="true">Aba OK</button>
        </div>
        <div role="menu">
          <div role="group">
            <div id="ok-item" role="menuitem">Item agrupado OK</div>
          </div>
        </div>
        <div role="listbox" aria-owns="owned-opt"></div>
        <div id="owned-opt" role="option">Opção via aria-owns</div>
      </main>
    `;

    const issues = runAriaRules().filter((i) => i.ruleId === 'aria-required-parent-missing');
    expect(issues.map((i) => i.selector)).toEqual(['#orphan-tab', '#orphan-opt', '#orphan-item']);
  });

  it('detects nested interactive controls while allowing sibling controls and label wrapping', () => {
    document.body.innerHTML = `
      <main>
        <a id="outer-link" href="/perfil">Perfil <button id="inner-btn" type="button">Editar</button></a>
        <button id="outer-btn" type="button"><a id="inner-link" href="/doc">Ajuda</a></button>
        <label for="nome-inp">Nome <input id="nome-inp" type="text"></label>
        <div class="card">
          <a id="sib-link" href="/detalhes">Detalhes</a>
          <button id="sib-btn" type="button">Excluir</button>
        </div>
      </main>
    `;

    const issues = runAriaRules().filter((i) => i.ruleId === 'nested-interactive-control');
    expect(issues.map((i) => i.selector)).toEqual(['#inner-btn', '#inner-link']);
  });
});
