import { beforeEach, describe, expect, it } from 'vitest';
import { runAccessibilityAudit } from '../src/analyzers/audit-runner';

function mockBox(el: Element, width: number, height: number): void {
  Object.defineProperty(el, 'getBoundingClientRect', {
    configurable: true,
    value: () => ({
      left: 10,
      top: 10,
      width,
      height,
      right: 10 + width,
      bottom: 10 + height,
      x: 10,
      y: 10,
      toJSON: () => ({}),
    }),
  });
}

describe('wcag-aaa-rules (selective AAA opt-in)', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = '';
    document.documentElement.setAttribute('lang', 'pt-BR');
    document.title = 'Teste AAA';
  });

  it('keeps AAA rules disabled by default (AA mode) and activates all 5 AAA rules when includeAAA or wcag22-aaa profile is enabled', () => {
    const longDenseParagraph =
      'Considerando a regulamentação administrativa vigente referente aos procedimentos operacionais extraordinários implementados pela diretoria executiva colegiada em conformidade com os protocolos institucionais estabelecidos anteriormente para fiscalização sistemática de contratos administrativos plurianuais e auditorias contábeis complementares, os colaboradores deverão encaminhar documentação comprobatória detalhada imediatamente após a notificação formal emitida pelo departamento competente responsável pela análise preliminar.';

    document.body.innerHTML = `
      <main>
        <h1 style="color: #0f172a; background-color: #ffffff;">Portal AAA</h1>
        <p id="aa-only-contrast" style="color: #6b7280; background-color: #ffffff; font-size: 16px;">
          Texto que passa em AA (4.8:1) mas falha em AAA (7.0:1).
        </p>
        <button id="btn-30px" type="button" style="color: #0f172a; background-color: #ffffff;">OK</button>
        <section id="sec-no-heading">
          <p>${longDenseParagraph}</p>
          <p>Segundo parágrafo adicional sem cabeçalho de seção estrutural.</p>
          <p>Terceiro parágrafo adicional sem cabeçalho de seção estrutural.</p>
        </section>
        <p>Consulte a norma do <abbr id="abbr-empty">TCU</abbr> e a sigla XYZPDQ sem explicação.</p>
      </main>
    `;

    const btn = document.getElementById('btn-30px')!;
    mockBox(btn, 30, 30);

    const aaReport = runAccessibilityAudit(document, window, undefined, {
      includePlainLanguage: false,
    });
    expect(aaReport.issues.some((i) => i.wcagLevel === 'AAA')).toBe(false);

    const aaaReport = runAccessibilityAudit(document, window, undefined, {
      includePlainLanguage: false,
      includeAAA: true,
    });
    const aaaRuleIds = new Set(aaaReport.issues.map((i) => i.ruleId));

    expect(aaaRuleIds.has('contrast-enhanced-aaa')).toBe(true);
    expect(aaaRuleIds.has('target-size-enhanced-aaa')).toBe(true);
    expect(aaaRuleIds.has('section-headings-missing-aaa')).toBe(true);
    expect(aaaRuleIds.has('abbreviation-expansion-missing-aaa')).toBe(true);
    expect(aaaRuleIds.has('reading-level-complex-aaa')).toBe(true);

    const profileAaaReport = runAccessibilityAudit(document, window, undefined, {
      includePlainLanguage: false,
      profile: 'wcag22-aaa',
    });
    expect(profileAaaReport.issues.some((i) => i.ruleId === 'contrast-enhanced-aaa')).toBe(true);
  });
});
