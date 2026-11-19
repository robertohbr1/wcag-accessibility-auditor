import { beforeEach, describe, expect, it } from 'vitest';
import { analyzeAriaValidationRules } from '../src/analyzers/aria-validation-rules';
import { analyzeScreenReaderSupport } from '../src/analyzers/screen-reader-analyzer';

function runAriaOnly(): ReturnType<typeof analyzeAriaValidationRules> {
  const elements = Array.from(document.body.querySelectorAll('*'));
  return analyzeAriaValidationRules(document, window, elements, { value: 0 });
}

describe('aria-validation-rules', () => {
  beforeEach(() => {
    document.documentElement.setAttribute('lang', 'pt-BR');
    document.title = 'Portal ARIA';
    document.head.innerHTML = '';
    document.body.innerHTML = '';
  });

  it('flags broken ID references in label[for], aria-labelledby, and aria-describedby while passing valid references', () => {
    document.body.innerHTML = `
      <main>
        <h1>Formulário</h1>
        <label id="lbl-ok" for="campo-ok">Nome</label>
        <input id="campo-ok" type="text" aria-describedby="dica-ok">
        <span id="dica-ok">Nome completo</span>

        <label id="lbl-bad" for="nao-existe">CPF</label>
        <button id="btn-bad" type="button" aria-labelledby="titulo-fantasma" aria-describedby="dica-fantasma">Enviar</button>
      </main>
    `;

    const issues = runAriaOnly().filter((i) => i.ruleId === 'broken-aria-reference');
    expect(issues.some((i) => i.selector === '#lbl-bad')).toBe(true);
    expect(
      issues.some((i) => i.selector === '#btn-bad' && i.description.includes('titulo-fantasma')),
    ).toBe(true);
    expect(
      issues.some((i) => i.selector === '#btn-bad' && i.description.includes('dica-fantasma')),
    ).toBe(true);
    expect(issues.some((i) => i.selector === '#lbl-ok' || i.selector === '#campo-ok')).toBe(false);
  });

  it('flags invalid and abstract WAI-ARIA roles while allowing concrete roles', () => {
    document.body.innerHTML = `
      <div id="role-bad" role="botao">Salvar</div>
      <div id="role-abstract" role="widget">Widget</div>
      <div id="role-ok" role="dialog" aria-label="Aviso">Conteúdo</div>
    `;

    const issues = runAriaOnly().filter((i) => i.ruleId === 'invalid-aria-role');
    expect(issues.map((i) => i.selector)).toEqual(['#role-bad', '#role-abstract']);
  });

  it('flags invalid aria-* attribute typos while allowing valid WAI-ARIA 1.2 attributes', () => {
    document.body.innerHTML = `
      <div id="attr-bad" aria-hiden="true">Texto</div>
      <div id="attr-ok" aria-live="polite" aria-atomic="true">Status</div>
    `;

    const issues = runAriaOnly().filter((i) => i.ruleId === 'invalid-aria-attribute');
    expect(issues).toHaveLength(1);
    expect(issues[0].selector).toBe('#attr-bad');
    expect(issues[0].title).toContain('aria-hiden');
  });

  it('flags missing required ARIA state attributes per role without flagging native HTML controls', () => {
    document.body.innerHTML = `
      <div id="cb-missing" role="checkbox" tabindex="0">Aceito</div>
      <div id="slider-missing" role="slider" tabindex="0">Volume</div>
      <button id="tab-missing" type="button" role="tab">Aba 1</button>
      <input id="native-cb" type="checkbox" role="checkbox">
      <div id="cb-ok" role="checkbox" aria-checked="false" tabindex="0">Ok</div>
    `;

    const issues = runAriaOnly().filter((i) => i.ruleId === 'aria-required-attr-missing');
    expect(issues.find((i) => i.selector === '#cb-missing')?.severity).toBe('error');
    expect(issues.find((i) => i.selector === '#slider-missing')?.severity).toBe('error');
    expect(issues.find((i) => i.selector === '#tab-missing')?.severity).toBe('warning');
    expect(issues.some((i) => i.selector === '#native-cb' || i.selector === '#cb-ok')).toBe(false);
  });

  it('enforces WCAG 2.5.3 Label in Name for controls with visible text vs aria-label', () => {
    document.body.innerHTML = `
      <main>
        <h1>Ações</h1>
        <button id="mismatch" type="button" aria-label="Enviar">Salvar</button>
        <button id="match-ok" type="button" aria-label="Salvar rascunho">Salvar</button>
        <button id="icon-ok" type="button" aria-label="Fechar"><span aria-hidden="true">×</span></button>
      </main>
    `;

    const result = analyzeScreenReaderSupport(document, window);
    const labelIssues = result.issues.filter((i) => i.ruleId === 'label-in-name-mismatch');

    expect(labelIssues).toHaveLength(1);
    expect(labelIssues[0].selector).toBe('#mismatch');
  });
});
