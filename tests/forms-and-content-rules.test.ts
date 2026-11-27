import { beforeEach, describe, expect, it } from 'vitest';
import { analyzeContentAndMediaQualityRules } from '../src/analyzers/content-media-quality-rules';
import { analyzeFormsAndStatusRules } from '../src/analyzers/forms-status-rules';

describe('forms-status-rules & content-media-quality-rules', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = '';
  });

  it('validates WCAG 1.3.5 autocomplete on personal fields without false positives on search/generic inputs', () => {
    document.body.innerHTML = `
      <main>
        <label for="email-bad">E-mail</label>
        <input id="email-bad" type="email">

        <label for="pwd-bad">Senha</label>
        <input id="pwd-bad" type="password">

        <label for="cep-bad">CEP</label>
        <input id="cep-bad" type="text">

        <label for="invalid-ac">Nome</label>
        <input id="invalid-ac" type="text" autocomplete="qualquer-coisa">

        <label for="email-ok">E-mail OK</label>
        <input id="email-ok" type="email" autocomplete="email">

        <label for="cep-ok">CEP OK</label>
        <input id="cep-ok" type="text" autocomplete="section-home shipping postal-code">

        <label for="busca">Buscar</label>
        <input id="busca" type="search">

        <label for="inicio">Data de início</label>
        <input id="inicio" type="text">
      </main>
    `;

    const elements = Array.from(document.body.querySelectorAll('*'));
    const issues = analyzeFormsAndStatusRules(document, window, elements, { value: 0 }).filter(
      (i) => i.ruleId === 'input-autocomplete-missing',
    );

    expect(issues.map((i) => i.selector)).toEqual([
      '#email-bad',
      '#pwd-bad',
      '#cep-bad',
      '#invalid-ac',
    ]);
  });

  it('validates status live regions (4.1.3), inline lang (3.1.2), and complex table scope (1.3.1)', () => {
    document.body.innerHTML = `
      <main>
        <div id="toast-bad" class="toast">Salvo com sucesso.</div>
        <div id="toast-ok" class="toast" role="status">Salvo com anúncio.</div>
        <div aria-live="polite"><div id="toast-parent-ok" class="alert">Aviso herdado.</div></div>

        <span id="lang-bad" lang="pt_BR">Hello</span>
        <span id="lang-empty" lang="">Texto</span>
        <span id="lang-ok" lang="en-US">Hello world</span>

        <table id="complex-bad">
          <thead>
            <tr><th colspan="2">Trimestre</th></tr>
            <tr><th>Jan</th><th>Fev</th></tr>
          </thead>
          <tbody><tr><td>10</td><td>20</td></tr></tbody>
        </table>

        <table id="complex-ok">
          <thead>
            <tr><th scope="colgroup" colspan="2">Trimestre</th></tr>
            <tr><th scope="col">Jan</th><th scope="col">Fev</th></tr>
          </thead>
          <tbody><tr><td>10</td><td>20</td></tr></tbody>
        </table>
      </main>
    `;

    const elements = Array.from(document.body.querySelectorAll('*'));
    const issues = analyzeFormsAndStatusRules(document, window, elements, { value: 0 });

    expect(
      issues
        .filter((i) => i.ruleId === 'status-message-missing-live-region')
        .map((i) => i.selector),
    ).toEqual(['#toast-bad']);
    expect(issues.filter((i) => i.ruleId === 'inline-lang-invalid').map((i) => i.selector)).toEqual(
      ['#lang-bad', '#lang-empty'],
    );
    expect(
      issues.filter((i) => i.ruleId === 'table-complex-missing-scope').map((i) => i.selector),
    ).toEqual(['#complex-bad']);
  });

  it('detects autoplay without muted, meta refresh, marquee, suspect alt, duplicate link labels, and blank targets', () => {
    document.head.innerHTML =
      '<meta id="meta-delay" http-equiv="refresh" content="30">' +
      '<meta id="meta-zero" http-equiv="refresh" content="0;url=/login">';

    const longAlt = 'A'.repeat(160);
    document.body.innerHTML = `
      <main>
        <video id="vid-auto-bad" src="a.mp4" autoplay></video>
        <audio id="aud-auto-bad" src="a.mp3" autoplay></audio>
        <video id="vid-auto-ok" src="b.mp4" autoplay muted controls></video>
        <marquee id="old-marquee">Aviso antigo</marquee>

        <img id="alt-file" src="x.png" alt="IMG_001.png">
        <img id="alt-prefix" src="y.png" alt="Imagem de servidor">
        <img id="alt-long" src="z.png" alt="${longAlt}">
        <img id="alt-ok" src="ok.png" alt="Organograma da diretoria">

        <a id="dup-1" href="/relatorio-2025">Relatório</a>
        <a id="dup-2" href="/relatorio-2026">Relatório</a>
        <a id="same-1" href="/home">Início</a>
        <a id="same-2" href="/home">Início</a>

        <a id="blank-bad" href="https://externo.local" target="_blank">Manual</a>
        <a id="blank-ok" href="https://externo.local/ok" target="_blank">Manual (abre em nova aba)</a>
      </main>
    `;

    const elements = Array.from(document.body.querySelectorAll('*'));
    const issues = analyzeContentAndMediaQualityRules(document, window, elements, { value: 0 });

    expect(
      issues.filter((i) => i.ruleId === 'media-autoplay-without-control').map((i) => i.selector),
    ).toEqual(['#vid-auto-bad', '#aud-auto-bad']);

    const refreshIssues = issues.filter((i) => i.ruleId === 'meta-refresh-or-obsolete-motion');
    expect(refreshIssues.find((i) => i.selector === '#meta-delay')?.severity).toBe('error');
    expect(refreshIssues.find((i) => i.selector === '#meta-zero')?.severity).toBe('warning');
    expect(refreshIssues.find((i) => i.selector === '#old-marquee')?.severity).toBe('error');

    expect(
      issues.filter((i) => i.ruleId === 'img-alt-quality-suspect').map((i) => i.selector),
    ).toEqual(['#alt-file', '#alt-prefix', '#alt-long']);

    expect(
      issues.filter((i) => i.ruleId === 'link-same-text-different-href').map((i) => i.selector),
    ).toEqual(['#dup-1', '#dup-2']);

    expect(
      issues.filter((i) => i.ruleId === 'link-new-window-without-warning').map((i) => i.selector),
    ).toEqual(['#blank-bad']);
  });
});
