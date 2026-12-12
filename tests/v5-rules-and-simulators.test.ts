import { describe, expect, it } from 'vitest';
import { crawlSiteUrls } from '../scripts/url-crawler';
import { runAccessibilityAudit } from '../src/analyzers/audit-runner';
import { analyzeCrossPageConsistency } from '../src/analyzers/cross-page-consistency-analyzer';
import { AUDITOR_HOST_ID } from '../src/types/audit';
import {
  MOTOR_TREMOR_STYLE_ID,
  MotorTremorSimulatorController,
} from '../src/ui/motor-cognitive-simulator';
import { ScreenCurtainController } from '../src/ui/screen-curtain';
import { TUNNEL_VISION_OVERLAY_ID, VisionSimulatorController } from '../src/ui/vision-simulator';
import { VoiceControlSimulatorController } from '../src/ui/voice-control-simulator';

describe('v5.0 Rules (3.2.3, 3.2.4, 2.2.1, 2.2.6, 1.3.6, 3.3.9) & Simulators', () => {
  it('detects WCAG 3.2.3 navigation order divergence and WCAG 3.2.4 inconsistent component labels across pages', async () => {
    const pages: Record<string, string> = {
      'https://portal.local/': `
        <!DOCTYPE html><html lang="pt-BR"><head><title>Início</title></head><body>
          <header><nav>
            <a href="/">Início</a>
            <a href="/servicos">Serviços</a>
            <a href="/contato">Contato</a>
          </nav></header>
          <main><h1>Início</h1><button type="button" data-action="search">Buscar</button></main>
        </body></html>`,
      'https://portal.local/servicos': `
        <!DOCTYPE html><html lang="pt-BR"><head><title>Serviços</title></head><body>
          <header><nav>
            <a href="/servicos">Serviços</a>
            <a href="/">Início</a>
            <a href="/contato">Contato</a>
          </nav></header>
          <main><h1>Serviços</h1><button type="button" data-action="search">Pesquisar</button></main>
        </body></html>`,
    };

    const crawl = await crawlSiteUrls('https://portal.local/', {
      maxPages: 5,
      maxDepth: 1,
      fetcher: async (url) => ({ statusCode: 200, html: pages[url], finalUrl: url }),
    });

    expect(crawl.crossPageConsistency?.navigationDivergences).toBe(1);
    expect(crawl.crossPageConsistency?.identificationDivergences).toBe(1);
    expect(crawl.crossPageIssues?.some((i) => i.ruleId === 'inconsistent-navigation-order')).toBe(
      true,
    );
    expect(
      crawl.crossPageIssues?.some((i) => i.ruleId === 'inconsistent-component-identification'),
    ).toBe(true);

    const single = analyzeCrossPageConsistency([]);
    expect(single.issues).toEqual([]);
  });

  it('detects WCAG 2.2.1 session timeout without extension and passes when an extend button is present', () => {
    document.documentElement.setAttribute('lang', 'pt-BR');
    document.head.innerHTML = '<title>Sessão</title>';
    document.body.innerHTML = `
      <main>
        <h1>Painel</h1>
        <div id="bad-timer" role="timer">Sua sessão vai expirar em 01:30</div>
        <div id="good-timer" role="timer">
          Sua sessão vai expirar em 01:30
          <button type="button">Continuar conectado</button>
        </div>
      </main>
    `;

    const report = runAccessibilityAudit(document, window);
    const timeoutIssues = report.issues.filter(
      (i) => i.ruleId === 'session-timeout-without-extension',
    );
    expect(timeoutIssues).toHaveLength(1);
    expect(timeoutIssues[0].selector).toBe('#bad-timer');
  });

  it('detects WCAG 2.2.6, 1.3.6, and 3.3.9 only when AAA mode is enabled', () => {
    document.documentElement.setAttribute('lang', 'pt-BR');
    document.head.innerHTML = '<title>AAA Cognitivo</title>';
    document.body.innerHTML = `
      <div class="main-nav"><a href="/">Início</a></div>
      <main>
        <h1>Cadastro</h1>
        <form id="long-form" class="wizard-step">
          <label for="f1">Nome</label><input id="f1" type="text">
          <label for="f2">E-mail</label><input id="f2" type="text" placeholder="Seu e-mail">
          <label for="f3">Cidade</label><input id="f3" type="text">
          <label for="f4">Bairro</label><input id="f4" type="text">
          <label for="f5">Obs</label><input id="f5" type="text">
        </form>
        <form id="login-form">
          <label for="pwd">Senha</label>
          <input id="pwd" type="password">
          <div class="g-recaptcha" title="reCAPTCHA"></div>
        </form>
      </main>
    `;

    const aaReport = runAccessibilityAudit(document, window, undefined, { includeAAA: false });
    expect(aaReport.issues.some((i) => i.ruleId === 'timeout-data-loss-warning-missing-aaa')).toBe(
      false,
    );
    expect(
      aaReport.issues.some((i) => i.ruleId === 'purpose-not-programmatically-determinable-aaa'),
    ).toBe(false);
    expect(aaReport.issues.some((i) => i.ruleId === 'auth-cognitive-test-no-exception-aaa')).toBe(
      false,
    );

    const aaaReport = runAccessibilityAudit(document, window, undefined, { includeAAA: true });
    expect(aaaReport.issues.some((i) => i.ruleId === 'timeout-data-loss-warning-missing-aaa')).toBe(
      true,
    );
    expect(
      aaaReport.issues.some((i) => i.ruleId === 'purpose-not-programmatically-determinable-aaa'),
    ).toBe(true);
    expect(aaaReport.issues.some((i) => i.ruleId === 'auth-cognitive-test-no-exception-aaa')).toBe(
      true,
    );
  });

  it('simulates Voice Control, Screen Curtain, Tunnel Vision, Dyslexia, and Motor Tremor cleanly', () => {
    document.body.innerHTML = `
      <main>
        <p id="dyslexia-p">Acessibilidade digital garante autonomia para todas as pessoas.</p>
        <button id="btn-ok" type="button">Salvar</button>
        <button id="btn-mismatch" type="button" aria-label="Confirmar">Enviar</button>
        <button id="btn-empty" type="button"></button>
      </main>
    `;
    const btnOk = document.getElementById('btn-ok')!;
    const btnMismatch = document.getElementById('btn-mismatch')!;
    const btnEmpty = document.getElementById('btn-empty')!;
    for (const [el, x, w] of [
      [btnOk, 10, 80],
      [btnMismatch, 100, 80],
      [btnEmpty, 200, 16],
    ] as const) {
      Object.defineProperty(el, 'getBoundingClientRect', {
        configurable: true,
        value: () => ({ left: x, top: 20, width: w, height: 16, right: x + w, bottom: 36 }),
      });
    }

    const host = document.createElement('div');
    host.id = AUDITOR_HOST_ID;
    const shadow = host.attachShadow({ mode: 'open' });
    document.body.appendChild(host);

    // Voice Control
    const voice = new VoiceControlSimulatorController(document, window, shadow);
    voice.setEnabled(true);
    const cmds = voice.getCommands();
    expect(cmds).toHaveLength(3);
    expect(cmds.find((c) => c.selector === '#btn-ok')?.status).toBe('ok');
    expect(cmds.find((c) => c.selector === '#btn-mismatch')?.status).toBe('name-mismatch');
    expect(cmds.find((c) => c.selector === '#btn-empty')?.status).toBe('missing-name');
    expect(shadow.querySelectorAll('.voice-badge')).toHaveLength(3);
    voice.dispose();
    expect(shadow.querySelector('.voice-overlay-viewport')).toBeNull();

    // Screen Curtain
    const curtain = new ScreenCurtainController(document, window, shadow);
    curtain.setEnabled(true);
    expect(shadow.querySelector('.screen-curtain-mask')).not.toBeNull();
    btnOk.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    expect(curtain.getLatestAnnouncement()).toContain('Salvar');
    curtain.dispose();
    expect(shadow.querySelector('.screen-curtain-mask')).toBeNull();

    // Tunnel Vision & Dyslexia
    const vision = new VisionSimulatorController(document);
    vision.apply('tunnel-vision');
    expect(document.getElementById(TUNNEL_VISION_OVERLAY_ID)).not.toBeNull();
    vision.apply('dyslexia');
    expect(document.getElementById(TUNNEL_VISION_OVERLAY_ID)).toBeNull();
    const pEl = document.getElementById('dyslexia-p')!;
    expect(pEl.textContent).not.toBe(
      'Acessibilidade digital garante autonomia para todas as pessoas.',
    );
    vision.dispose();
    expect(pEl.textContent).toBe('Acessibilidade digital garante autonomia para todas as pessoas.');

    // Motor Tremor
    const tremor = new MotorTremorSimulatorController(document, window, shadow);
    tremor.setEnabled(true);
    tremor.updatePointer(205, 25, btnEmpty);
    expect(document.getElementById(MOTOR_TREMOR_STYLE_ID)).not.toBeNull();
    expect(tremor.getLastPointerState()?.isSmallTarget).toBe(true);
    tremor.dispose();
    expect(document.getElementById(MOTOR_TREMOR_STYLE_ID)).toBeNull();
    expect(shadow.querySelector('.tremor-cursor')).toBeNull();
  });
});
