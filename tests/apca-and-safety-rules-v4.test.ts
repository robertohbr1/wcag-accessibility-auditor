import { beforeEach, describe, expect, it } from 'vitest';
import {
  computeApcaLc,
  evaluateApcaContrast,
  getRequiredApcaLc,
} from '../src/analyzers/apca-contrast';
import { runAccessibilityAudit } from '../src/analyzers/audit-runner';

describe('APCA Contrast & v4.0 Safety / Forced-Colors / Focus-Appearance Rules', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = '';
    document.documentElement.setAttribute('lang', 'pt-BR');
    document.title = 'Teste Segurança e APCA';
  });

  it('computes APCA Lc perceptual contrast accurately for normal and reverse polarity', () => {
    const darkOnWhite = computeApcaLc({ r: 0, g: 0, b: 0, a: 1 }, { r: 255, g: 255, b: 255, a: 1 });
    const whiteOnDark = computeApcaLc(
      { r: 255, g: 255, b: 255, a: 1 },
      { r: 15, g: 23, b: 42, a: 1 },
    );

    expect(darkOnWhite).toBeGreaterThan(100);
    expect(whiteOnDark).toBeLessThan(-95);
    expect(getRequiredApcaLc(24, 400)).toBe(45);
    expect(getRequiredApcaLc(18, 400)).toBe(60);
    expect(getRequiredApcaLc(16, 400)).toBe(75);
    expect(getRequiredApcaLc(12, 400)).toBe(90);

    const lowEval = evaluateApcaContrast(
      { r: 148, g: 163, b: 184, a: 1 },
      { r: 255, g: 255, b: 255, a: 1 },
      14,
      400,
    );
    expect(lowEval.apcaPassed).toBe(false);
    expect(lowEval.polarity).toBe('dark-on-light');
  });

  it('populates APCA metrics inside ContrastMeasurement during page audit', () => {
    document.body.innerHTML = `
      <main>
        <h1 style="color: #0f172a; background-color: #ffffff; font-size: 26px;">Título Claro</h1>
        <p style="color: #334155; background-color: #ffffff; font-size: 16px;">Parágrafo legível.</p>
      </main>
    `;

    const report = runAccessibilityAudit(document, window, undefined, {
      includePlainLanguage: false,
    });
    expect(report.contrastMeasurements.length).toBeGreaterThanOrEqual(2);
    for (const m of report.contrastMeasurements) {
      expect(typeof m.apcaLc).toBe('number');
      expect(typeof m.apcaRequiredLc).toBe('number');
      expect(typeof m.apcaPassed).toBe('boolean');
    }
  });

  it('flags flashing animations (2.3.1), single-char shortcuts (2.1.4), motion actuation (2.5.4), forced-colors focus (2.4.7) and thin AAA focus (2.4.13)', () => {
    document.head.innerHTML = `
      <style>
        @keyframes rapidBlink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0; }
        }
        .flasher {
          animation-name: rapidBlink;
          animation-duration: 0.2s;
          animation-iteration-count: infinite;
        }
        .shadow-only-btn:focus {
          outline: none;
          box-shadow: 0 0 0 3px #2563eb;
        }
        .thin-focus-btn:focus-visible {
          outline: 1px solid #1d4ed8;
        }
      </style>
    `;

    document.body.innerHTML = `
      <main>
        <h1>Painel Interativo</h1>
        <div class="flasher">Alerta piscante</div>
        <button type="button" class="shadow-only-btn" aria-keyshortcuts="s">Salvar</button>
        <button type="button" class="thin-focus-btn" aria-keyshortcuts="Alt+K">Atalho Seguro</button>
        <section id="shake-box" data-shake-action="undo">
          <p>Agite o aparelho para desfazer a última alteração.</p>
        </section>
      </main>
    `;

    const aaReport = runAccessibilityAudit(document, window, undefined, {
      includePlainLanguage: false,
    });
    const aaRules = new Set(aaReport.issues.map((i) => i.ruleId));

    expect(aaRules.has('flashing-animation-seizure-risk')).toBe(true);
    expect(aaRules.has('single-char-shortcut-risk')).toBe(true);
    expect(aaRules.has('motion-actuation-no-ui-fallback')).toBe(true);
    expect(aaRules.has('forced-colors-outline-none')).toBe(true);
    expect(aaRules.has('focus-appearance-aaa')).toBe(false);

    const aaaReport = runAccessibilityAudit(document, window, undefined, {
      includePlainLanguage: false,
      includeAAA: true,
    });
    expect(aaaReport.issues.some((i) => i.ruleId === 'focus-appearance-aaa')).toBe(true);
  });
});
