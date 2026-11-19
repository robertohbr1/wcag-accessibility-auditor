import { beforeEach, describe, expect, it } from 'vitest';
import { analyzeScreenReaderSupport } from '../src/analyzers/screen-reader-analyzer';

describe('screen-reader-analyzer', () => {
  beforeEach(() => {
    document.documentElement.removeAttribute('lang');
    document.title = '';
    document.head.innerHTML = '';
    document.body.innerHTML = '';
  });

  it('validates document title (2.4.2) and html lang (3.1.1)', () => {
    document.body.innerHTML = '<main><h1>Portal</h1></main>';
    const failed = analyzeScreenReaderSupport(document, window);

    expect(failed.issues.some((i) => i.ruleId === 'document-title-missing')).toBe(true);
    expect(failed.issues.some((i) => i.ruleId === 'html-lang-missing')).toBe(true);

    document.documentElement.setAttribute('lang', 'pt-BR');
    document.title = 'Intranet Corporativa';
    const passed = analyzeScreenReaderSupport(document, window);

    expect(passed.issues.some((i) => i.ruleId === 'document-title-missing')).toBe(false);
    expect(passed.issues.some((i) => i.ruleId === 'html-lang-missing')).toBe(false);
  });

  it('flags missing alt, unlabeled form control, empty button, generic link text, and aria-hidden focusable', () => {
    document.documentElement.setAttribute('lang', 'pt-BR');
    document.title = 'Sistema Interno';
    document.body.innerHTML = `
      <main>
        <img id="img-no-alt" src="banner.png">
        <img id="img-decorative" src="spacer.png" alt="">
        <input id="input-no-label" type="text" placeholder="Digite seu CPF">
        <button id="icon-btn" type="button"><svg></svg></button>
        <a id="generic-link" href="/doc">Clique aqui</a>
        <div aria-hidden="true">
          <button id="hidden-focus" type="button">Salvar</button>
        </div>
      </main>
    `;

    const result = analyzeScreenReaderSupport(document, window);
    const ruleIds = new Set(result.issues.map((i) => i.ruleId));

    expect(ruleIds.has('img-alt-missing')).toBe(true);
    expect(ruleIds.has('form-control-label-missing')).toBe(true);
    expect(ruleIds.has('button-name-missing')).toBe(true);
    expect(ruleIds.has('link-generic-text')).toBe(true);
    expect(ruleIds.has('focusable-aria-hidden')).toBe(true);

    // Imagem decorativa (alt="") não deve gerar erro 1.1.1
    expect(result.issues.some((i) => i.selector === '#img-decorative')).toBe(false);
  });

  it('generates accurate screen reader announcement previews for accessible components', () => {
    document.documentElement.setAttribute('lang', 'pt-BR');
    document.title = 'RH Online';
    document.body.innerHTML = `
      <main>
        <h1>Solicitação de Férias</h1>
        <label for="inicio">Data de início</label>
        <input id="inicio" type="text">
        <button type="button">Enviar pedido</button>
        <a href="/politica">Política de férias 2026</a>
      </main>
    `;

    const result = analyzeScreenReaderSupport(document, window);
    expect(result.issues).toHaveLength(0);
    const previews = result.items.map((item) => item.announcementPreview);

    expect(previews).toContain('Cabeçalho nível 1: "Solicitação de Férias"');
    expect(previews).toContain('Campo (Texto): "Data de início"');
    expect(previews).toContain('Botão: "Enviar pedido"');
    expect(previews).toContain('Link: "Política de férias 2026"');
  });
});
