import { describe, expect, it } from 'vitest';
import { runAccessibilityAudit } from '../src/analyzers/audit-runner';

describe('v9.0 P4: Extra WCAG AAA opt-in rules (3.2.5, 3.1.3, 3.3.5, 2.4.9, 2.2.5, 1.4.7)', () => {
  const fixtureHtml = `
    <main>
      <h1>Serviço Especializado</h1>
      <a href="/guia" target="_blank">Guia do servidor</a>
      <a href="/detalhes">Saiba mais</a>
      <p>Indeferimos o pleito em razão de petição intempestiva.</p>
      <form>
        <label for="nit">NIT</label>
        <input id="nit" type="text">
      </form>
      <div role="alert">Sua sessão expirou. Faça login novamente.</div>
      <audio src="ambiente.mp3" autoplay loop></audio>
    </main>
  `;

  it('keeps all 6 extra AAA rules disabled in standard AA mode', () => {
    document.documentElement.setAttribute('lang', 'pt-BR');
    document.head.innerHTML = '<title>AAA Teste</title><meta http-equiv="refresh" content="30">';
    document.body.innerHTML = fixtureHtml;

    const report = runAccessibilityAudit(document, window, undefined, { includeAAA: false });
    const ruleIds = new Set(report.issues.map((i) => i.ruleId));

    expect(ruleIds.has('context-change-on-request-aaa')).toBe(false);
    expect(ruleIds.has('unusual-words-without-glossary-aaa')).toBe(false);
    expect(ruleIds.has('contextual-help-missing-aaa')).toBe(false);
    expect(ruleIds.has('link-purpose-link-only-aaa')).toBe(false);
    expect(ruleIds.has('reauthentication-data-loss-aaa')).toBe(false);
    expect(ruleIds.has('background-audio-not-controllable-aaa')).toBe(false);
  });

  it('activates all 6 extra AAA rules when includeAAA is true', () => {
    document.documentElement.setAttribute('lang', 'pt-BR');
    document.head.innerHTML = '<title>AAA Teste</title><meta http-equiv="refresh" content="30">';
    document.body.innerHTML = fixtureHtml;

    const report = runAccessibilityAudit(document, window, undefined, { includeAAA: true });
    const ruleIds = new Set(report.issues.map((i) => i.ruleId));

    expect(ruleIds.has('context-change-on-request-aaa')).toBe(true);
    expect(ruleIds.has('unusual-words-without-glossary-aaa')).toBe(true);
    expect(ruleIds.has('contextual-help-missing-aaa')).toBe(true);
    expect(ruleIds.has('link-purpose-link-only-aaa')).toBe(true);
    expect(ruleIds.has('reauthentication-data-loss-aaa')).toBe(true);
    expect(ruleIds.has('background-audio-not-controllable-aaa')).toBe(true);
  });
});
