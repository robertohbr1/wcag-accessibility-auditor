import { beforeEach, describe, expect, it } from 'vitest';
import { runAccessibilityAudit } from '../src/analyzers/audit-runner';
import { analyzeSensoryCharacteristics } from '../src/analyzers/sensory-characteristics-rule';

describe('semantic-structure-rules & sensory-characteristics', () => {
  beforeEach(() => {
    document.documentElement.setAttribute('lang', 'pt-BR');
    document.head.innerHTML = '<title>Estrutura Semântica</title>';
    document.body.innerHTML = '';
  });

  it('flags broken skip link target, duplicate accesskey, invalid list children, fake lists, and fake headings', () => {
    document.body.innerHTML = `
      <a class="skip-link" href="#nao-existe">Pular para o conteúdo principal</a>
      <main>
        <h1>Página Principal</h1>
        <button type="button" accesskey="s">Salvar</button>
        <button type="button" accesskey="S">Submeter</button>
        <ul>
          <div>Filho inválido</div>
          <li>Item válido</li>
        </ul>
        <p>• Primeiro item<br>• Segundo item<br>• Terceiro item</p>
        <p id="falso-titulo" style="font-size: 24px; font-weight: 700;">Seção Simulada</p>
      </main>
    `;

    const report = runAccessibilityAudit(document, window);
    const ruleIds = report.issues.map((i) => i.ruleId);

    expect(ruleIds).toContain('skip-link-broken-target');
    expect(ruleIds).toContain('duplicate-accesskey');
    expect(ruleIds).toContain('list-invalid-children');
    expect(ruleIds).toContain('fake-list-detected');
    expect(ruleIds).toContain('fake-heading-detected');
  });

  it('flags layout table semantic conflicts, images of text (1.4.5), and generic/duplicate headings and labels (2.4.6)', () => {
    document.body.innerHTML = `
      <main>
        <h1>Cadastro</h1>
        <h2>Seção</h2>
        <table role="presentation">
          <thead><tr><th>Coluna</th></tr></thead>
          <tbody><tr><td>Dado</td></tr></tbody>
        </table>
        <table id="layout-form">
          <tr><td><input type="text" aria-label="Busca rápida"></td></tr>
        </table>
        <img class="banner-texto" src="promo.png" alt="Aproveite descontos especiais esta semana">
        <form>
          <label for="a1">Nome</label><input id="a1" type="text">
          <label for="a2">Nome</label><input id="a2" type="text">
        </form>
      </main>
    `;

    const report = runAccessibilityAudit(document, window);
    const ruleIds = report.issues.map((i) => i.ruleId);

    expect(ruleIds).toContain('layout-table-semantic-conflict');
    expect(ruleIds).toContain('image-of-text-suspect');
    expect(ruleIds).toContain('heading-or-label-not-descriptive');
  });

  it('detects sensory-only instructions (1.3.3) without flagging instructions that name the target label', () => {
    const bad = analyzeSensoryCharacteristics('Clique no botão vermelho à direita para continuar.');
    expect(bad.hasSensoryReference).toBe(true);
    expect(bad.reasons.length).toBeGreaterThanOrEqual(2);

    const good = analyzeSensoryCharacteristics(
      'Clique em "Confirmar pedido" à direita para continuar.',
    );
    expect(good.hasSensoryReference).toBe(false);

    document.body.innerHTML = `
      <main>
        <h1>Instruções</h1>
        <p>Selecione o botão verde abaixo para enviar o formulário.</p>
      </main>
    `;
    const report = runAccessibilityAudit(document, window);
    expect(report.issues.some((i) => i.ruleId === 'sensory-characteristics-instruction')).toBe(
      true,
    );
  });
});
