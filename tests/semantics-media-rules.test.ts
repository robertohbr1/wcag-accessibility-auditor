import { beforeEach, describe, expect, it } from 'vitest';
import { analyzeSemanticsAndMediaRules } from '../src/analyzers/semantics-media-rules';

function runSemantics(): ReturnType<typeof analyzeSemanticsAndMediaRules> {
  const elements = Array.from(document.body.querySelectorAll('*'));
  return analyzeSemanticsAndMediaRules(document, window, elements, { value: 0 });
}

describe('semantics-media-rules', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = '';
  });

  it('detects viewport zoom restrictions (user-scalable=no or maximum-scale < 2)', () => {
    document.head.innerHTML =
      '<meta name="viewport" content="width=device-width, user-scalable=no">' +
      '<meta name="viewport" content="width=device-width, maximum-scale=1.0">' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">';

    const issues = runSemantics().filter((i) => i.ruleId === 'viewport-zoom-disabled');
    expect(issues).toHaveLength(2);
  });

  it('flags iframe without title and video/audio without captions or transcript link', () => {
    document.body.innerHTML = `
      <main>
        <h1>Mídia</h1>
        <iframe id="frame-bad" src="/painel"></iframe>
        <iframe id="frame-ok" src="/ok" title="Painel de vendas"></iframe>
        <video id="vid-bad" src="a.mp4"></video>
        <video id="vid-ok" src="b.mp4"><track kind="captions" src="b.vtt"></video>
        <audio id="aud-bad" src="a.mp3"></audio>
        <audio id="aud-ok" src="b.mp3" aria-describedby="transcricao"></audio>
        <p id="transcricao">Texto do áudio</p>
      </main>
    `;

    const issues = runSemantics();
    expect(
      issues.filter((i) => i.ruleId === 'iframe-title-missing').map((i) => i.selector),
    ).toEqual(['#frame-bad']);
    expect(
      issues.filter((i) => i.ruleId === 'media-captions-missing').map((i) => i.selector),
    ).toEqual(['#vid-bad', '#aud-bad']);
  });

  it('flags radio/checkbox groups without fieldset/legend and aria-invalid without linked error message', () => {
    document.body.innerHTML = `
      <main>
        <h1>Cadastro</h1>
        <input id="r1" type="radio" name="plano" value="a">
        <input id="r2" type="radio" name="plano" value="b">

        <fieldset>
          <legend>Modalidade</legend>
          <input id="m1" type="radio" name="mod" value="1">
          <input id="m2" type="radio" name="mod" value="2">
        </fieldset>

        <input id="cpf-bad" type="text" aria-invalid="true">
        <input id="cpf-ok" type="text" aria-invalid="true" aria-describedby="cpf-err">
        <span id="cpf-err">CPF obrigatório</span>
      </main>
    `;

    const issues = runSemantics();
    expect(
      issues
        .filter((i) => i.ruleId === 'radio-checkbox-group-missing-fieldset')
        .map((i) => i.selector),
    ).toEqual(['#r1']);
    expect(
      issues
        .filter((i) => i.ruleId === 'aria-invalid-missing-error-message')
        .map((i) => i.selector),
    ).toEqual(['#cpf-bad']);
  });

  it('flags multiple main landmarks, unlabeled duplicate navs, and missing h1', () => {
    document.body.innerHTML = `
      <nav id="nav-1"><a href="/a">A</a></nav>
      <nav id="nav-2"><a href="/b">B</a></nav>
      <main id="main-1"><p>Conteúdo suficiente para caracterizar uma página real com texto.</p></main>
      <main id="main-2"><p>Outro main</p></main>
    `;

    const issues = runSemantics();
    expect(
      issues.filter((i) => i.ruleId === 'multiple-main-landmarks').map((i) => i.selector),
    ).toEqual(['#main-2']);
    expect(
      issues.filter((i) => i.ruleId === 'duplicate-landmark-missing-label').map((i) => i.selector),
    ).toEqual(['#nav-1', '#nav-2']);
    expect(issues.some((i) => i.ruleId === 'page-missing-h1')).toBe(true);
  });
});
