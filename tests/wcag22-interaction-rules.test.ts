import { beforeEach, describe, expect, it } from 'vitest';
import { runAccessibilityAudit } from '../src/analyzers/audit-runner';

describe('wcag22-interaction-rules', () => {
  beforeEach(() => {
    document.documentElement.setAttribute('lang', 'pt-BR');
    document.head.innerHTML = '<title>Teste WCAG 2.2</title>';
    document.body.innerHTML = '';
  });

  it('flags password paste blocking, autocomplete="off", visual CAPTCHA, and redundant entry (3.3.8 / 3.3.7)', () => {
    document.body.innerHTML = `
      <main>
        <h1>Acesso e Cadastro</h1>
        <form>
          <label for="user-login">Usuário</label>
          <input id="user-login" type="text" autocomplete="off">
          <label for="pwd-login">Senha</label>
          <input id="pwd-login" type="password" onpaste="return false">
          <div class="g-recaptcha" id="captcha-box"></div>
        </form>
        <form>
          <label for="mail-1">E-mail principal</label>
          <input id="mail-1" type="email" autocomplete="email">
          <label for="mail-2">E-mail de contato</label>
          <input id="mail-2" type="email" autocomplete="email">
          <label for="mail-confirm">Confirme seu e-mail</label>
          <input id="mail-confirm" type="email">
        </form>
      </main>
    `;

    const report = runAccessibilityAudit(document, window);
    const ruleIds = report.issues.map((i) => i.ruleId);

    expect(ruleIds).toContain('auth-paste-blocked-or-no-autocomplete');
    expect(ruleIds).toContain('redundant-entry-duplicate-field');
    const redundantIssues = report.issues.filter(
      (i) => i.ruleId === 'redundant-entry-duplicate-field',
    );
    expect(redundantIssues).toHaveLength(1);
    expect(redundantIssues[0].selector).toContain('#mail-2');
  });

  it('flags dragging without alternative (2.5.7), hover-only tooltips (1.4.13), gestures (2.5.1), and mousedown-only controls (2.5.2)', () => {
    document.head.innerHTML = `
      <title>Teste Interação</title>
      <style>
        .card-menu .dropdown { display: none; }
        .card-menu:hover .dropdown { display: block; }
      </style>
    `;
    document.body.innerHTML = `
      <main>
        <h1>Interação</h1>
        <div id="drag-card" draggable="true">Arraste este cartão</div>
        <div id="drag-ok" draggable="true">Card OK <button type="button">Mover acima</button></div>
        <button id="tip-btn" type="button" data-tooltip="Ajuda rápida">?</button>
        <div class="card-menu"><button type="button">Menu</button><div class="dropdown">Opção</div></div>
        <div class="swipeable" ontouchmove="next()">Galeria por deslize</div>
        <button id="down-btn" type="button" onmousedown="send()">Enviar</button>
      </main>
    `;

    const report = runAccessibilityAudit(document, window);
    const ruleIds = report.issues.map((i) => i.ruleId);

    expect(ruleIds).toContain('dragging-without-alternative');
    expect(
      report.issues
        .filter((i) => i.ruleId === 'dragging-without-alternative')
        .map((i) => i.selector),
    ).toEqual(['#drag-card']);
    expect(ruleIds).toContain('hover-focus-content-not-dismissible');
    expect(ruleIds).toContain('pointer-gesture-without-alternative');
    expect(ruleIds).toContain('pointer-down-event-cancellation');
  });

  it('flags context change on focus/input (3.2.1/3.2.2), orientation lock (1.3.4), generic error suggestion (3.3.3), destructive action (3.3.4), and missing help (3.2.6)', () => {
    document.head.innerHTML = `
      <title>Formulário Crítico</title>
      <style>
        @media (orientation: portrait) {
          main { display: none; }
        }
      </style>
    `;
    const manyItems = Array.from({ length: 24 }, (_, idx) => `<li>Item ${idx + 1}</li>`).join('');
    document.body.innerHTML = `
      <header><nav aria-label="Principal"><a href="#home">Início</a></nav></header>
      <main>
        <h1>Configurações</h1>
        <select id="auto-nav" onchange="this.form.submit()">
          <option value="1">Opção 1</option>
        </select>
        <button id="jump-btn" type="button" onfocus="window.location='/outra'">Ir</button>
        <label for="cpf">CPF</label>
        <input id="cpf" type="text" aria-invalid="true" aria-errormessage="cpf-err">
        <span id="cpf-err">Campo inválido</span>
        <form>
          <button type="submit">Excluir conta</button>
        </form>
        <ul>${manyItems}</ul>
      </main>
      <footer><p>© Corporativo</p></footer>
    `;

    const report = runAccessibilityAudit(document, window);
    const ruleIds = report.issues.map((i) => i.ruleId);

    expect(ruleIds).toContain('unexpected-context-change-on-focus-or-input');
    expect(ruleIds).toContain('orientation-lock-detected');
    expect(ruleIds).toContain('form-error-suggestion-missing');
    expect(ruleIds).toContain('destructive-action-missing-confirmation');
    expect(ruleIds).toContain('consistent-help-missing-contact');
  });
});
