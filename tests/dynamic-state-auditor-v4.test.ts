import { beforeEach, describe, expect, it } from 'vitest';
import {
  discoverInteractiveTriggers,
  runDynamicStateAudit,
} from '../src/analyzers/dynamic-state-auditor';

describe('Dynamic Interactive State Auditor (v4.0)', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = '';
    document.documentElement.setAttribute('lang', 'pt-BR');
    document.title = 'Estados Dinâmicos';
  });

  it('discovers disclosures, details, tabs, modals, and forms and reveals hidden issues + behavioral bugs', () => {
    document.body.innerHTML = `
      <main>
        <h1>Central Interativa</h1>

        <details id="det-1">
          <summary>Mais informações</summary>
          <img src="/diagrama.png">
        </details>

        <button id="broken-acc" type="button" aria-expanded="false">Acordeão Quebrado</button>

        <div role="tablist" aria-label="Abas">
          <button id="tab-1" role="tab" aria-selected="true" type="button">Geral</button>
          <button id="tab-2" role="tab" aria-selected="false" type="button">Detalhes</button>
        </div>
        <div id="panel-2" hidden>
          <button id="empty-in-tab" type="button"><svg></svg></button>
        </div>

        <button id="open-modal" type="button" aria-haspopup="dialog" aria-controls="dlg-1">Abrir Modal</button>
        <div id="dlg-1" role="dialog" aria-modal="true" aria-label="Confirmação" hidden>
          <p>Deseja continuar?</p>
          <button id="dlg-close" type="button">Fechar</button>
        </div>

        <form id="contact-form">
          <label for="nome">Nome</label>
          <input id="nome" type="text" required>
          <button type="submit">Enviar</button>
        </form>
      </main>
    `;

    // Simula comportamento parcial: aba atualiza e revela painel com botão sem nome; modal abre mas não move foco nem fecha com Esc
    const tab1 = document.getElementById('tab-1')!;
    const tab2 = document.getElementById('tab-2')!;
    const panel2 = document.getElementById('panel-2')!;
    tab2.addEventListener('click', () => {
      tab1.setAttribute('aria-selected', 'false');
      tab2.setAttribute('aria-selected', 'true');
      panel2.removeAttribute('hidden');
    });
    tab1.addEventListener('click', () => {
      tab2.setAttribute('aria-selected', 'false');
      tab1.setAttribute('aria-selected', 'true');
      panel2.setAttribute('hidden', '');
    });

    const openModalBtn = document.getElementById('open-modal')!;
    const dlg = document.getElementById('dlg-1')!;
    openModalBtn.addEventListener('click', () => {
      dlg.removeAttribute('hidden');
      // Não move o foco para dentro do modal propositalmente
    });

    const triggers = discoverInteractiveTriggers(document, window, 12);
    expect(triggers.length).toBeGreaterThanOrEqual(5);

    const report = runDynamicStateAudit(document, window, { maxStates: 12 });
    expect(report.testedStatesCount).toBeGreaterThanOrEqual(5);
    expect(report.passed).toBe(false);

    const discoveredRuleIds = new Set(report.discoveredIssues.map((i) => i.ruleId));
    expect(discoveredRuleIds.has('img-alt-missing')).toBe(true);
    expect(discoveredRuleIds.has('button-name-missing')).toBe(true);

    const behavioralRuleIds = new Set(report.behavioralIssues.map((i) => i.ruleId));
    expect(behavioralRuleIds.has('disclosure-aria-expanded-not-toggled')).toBe(true);
    expect(behavioralRuleIds.has('modal-focus-not-moved-on-open')).toBe(true);
    expect(behavioralRuleIds.has('modal-escape-not-closing')).toBe(true);
    expect(behavioralRuleIds.has('form-submit-error-not-announced')).toBe(true);

    // Estado inicial deve ser restaurado
    expect((document.getElementById('det-1') as HTMLDetailsElement).open).toBe(false);
    expect(panel2.hasAttribute('hidden')).toBe(true);
    expect(dlg.hasAttribute('hidden')).toBe(true);
  });

  it('passes when disclosures, tabs, modals, and form validation behave accessibly', () => {
    document.body.innerHTML = `
      <main>
        <h1>Fluxo Acessível</h1>
        <button id="acc-btn" type="button" aria-expanded="false" aria-controls="acc-panel">Ajuda</button>
        <div id="acc-panel" hidden><p>Conteúdo claro de ajuda.</p></div>

        <button id="modal-trigger" type="button" aria-haspopup="dialog" aria-controls="modal-ok">Confirmar</button>
        <div id="modal-ok" role="dialog" aria-modal="true" aria-label="Aviso" hidden tabindex="-1">
          <p>Tudo certo.</p>
          <button id="modal-close" type="button">Fechar</button>
        </div>

        <form id="ok-form">
          <label for="email">E-mail</label>
          <input id="email" type="email" required aria-describedby="form-live">
          <div id="form-live" role="alert"></div>
          <button type="submit">Enviar</button>
        </form>
      </main>
    `;

    const accBtn = document.getElementById('acc-btn')!;
    const accPanel = document.getElementById('acc-panel')!;
    accBtn.addEventListener('click', () => {
      const next = accBtn.getAttribute('aria-expanded') !== 'true';
      accBtn.setAttribute('aria-expanded', String(next));
      accPanel.hidden = !next;
    });

    const trigger = document.getElementById('modal-trigger')!;
    const modal = document.getElementById('modal-ok')!;
    const closeBtn = document.getElementById('modal-close')!;
    trigger.addEventListener('click', () => {
      modal.hidden = false;
      closeBtn.focus();
    });
    modal.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        modal.hidden = true;
        trigger.focus();
      }
    });

    const form = document.getElementById('ok-form')!;
    const emailInput = document.getElementById('email') as HTMLInputElement;
    const live = document.getElementById('form-live')!;
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!emailInput.value) {
        emailInput.setAttribute('aria-invalid', 'true');
        live.textContent = 'Informe seu e-mail.';
        emailInput.focus();
      }
    });

    const report = runDynamicStateAudit(document, window);
    expect(report.testedStatesCount).toBe(3);
    expect(report.behavioralIssues).toHaveLength(0);
    expect(report.discoveredIssues).toHaveLength(0);
    expect(report.passed).toBe(true);
  });
});
