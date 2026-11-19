import { beforeEach, describe, expect, it } from 'vitest';
import { analyzeDecorativeAndRedundancyRules } from '../src/analyzers/decorative-and-redundancy-rules';

function runDecorativeRules(): ReturnType<typeof analyzeDecorativeAndRedundancyRules> {
  const elements = Array.from(document.body.querySelectorAll('*'));
  return analyzeDecorativeAndRedundancyRules(document, window, elements, { value: 0 });
}

describe('decorative-and-redundancy-rules', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('flags decorative <svg> inside labeled button/link missing aria-hidden="true"', () => {
    document.body.innerHTML = `
      <button id="btn-svg-bad" type="button"><svg id="svg-bad"></svg> Baixar</button>
      <button id="btn-svg-ok" type="button"><svg id="svg-ok" aria-hidden="true"></svg> Baixar</button>
    `;

    const issues = runDecorativeRules().filter(
      (i) => i.ruleId === 'decorative-svg-missing-aria-hidden',
    );
    expect(issues.map((i) => i.selector)).toEqual(['#svg-bad']);
  });

  it('flags icon-font <i> and <span> candidates missing aria-hidden="true"', () => {
    document.body.innerHTML = `
      <button type="button"><i id="fa-bad" class="fa fa-trash"></i> Excluir</button>
      <button type="button">Fechar <span id="mat-bad" class="material-icons">close</span></button>
      <button type="button"><i id="fa-ok" class="fa fa-trash" aria-hidden="true"></i> Excluir</button>
      <button type="button">Fechar <span id="mat-ok" class="material-icons" aria-hidden="true">close</span></button>
    `;

    const issues = runDecorativeRules().filter((i) => i.ruleId === 'icon-font-missing-aria-hidden');
    expect(issues.map((i) => i.selector)).toEqual(['#fa-bad', '#mat-bad']);
  });

  it('flags visual symbolic separators in navigation/breadcrumbs missing aria-hidden="true"', () => {
    document.body.innerHTML = `
      <nav aria-label="Breadcrumb">
        <a href="/">Início</a>
        <span id="sep-bad">/</span>
        <a href="/rh">RH</a>
        <span id="sep-ok" aria-hidden="true">/</span>
        <a href="/ferias">Férias</a>
      </nav>
    `;

    const issues = runDecorativeRules().filter(
      (i) => i.ruleId === 'decorative-separator-missing-aria-hidden',
    );
    expect(issues.map((i) => i.selector)).toEqual(['#sep-bad']);
  });

  it('flags redundant title attributes that duplicate accessible text while allowing distinct titles', () => {
    document.body.innerHTML = `
      <a id="dup-link" href="/doc" title="Manual">Manual</a>
      <a id="extra-link" href="/doc" title="Abrir em nova aba">Manual</a>
      <a id="sole-title" href="/acao" title="Configurações"></a>
    `;

    const issues = runDecorativeRules().filter((i) => i.ruleId === 'redundant-title-attribute');
    expect(issues.map((i) => i.selector)).toEqual(['#dup-link']);
  });
});
