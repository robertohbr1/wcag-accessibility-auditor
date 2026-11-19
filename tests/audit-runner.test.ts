import { beforeEach, describe, expect, it } from 'vitest';
import { runAccessibilityAudit } from '../src/analyzers/audit-runner';
import { AUDITOR_HOST_ID } from '../src/types/audit';

describe('audit-runner integration', () => {
  beforeEach(() => {
    document.documentElement.setAttribute('lang', 'pt-BR');
    document.head.innerHTML = '<title>Sistema Corporativo</title>';
    document.body.innerHTML = '';
  });

  it('passes an accessible page and ignores injected auditor host container', () => {
    document.body.innerHTML = `
      <main id="conteudo">
        <h1 style="color: #0f172a; background-color: #ffffff; font-size: 28px;">Portal Interno</h1>
        <p style="color: #1e293b; background-color: #ffffff; font-size: 16px;">
          Acesse o <a href="/manual" style="color: #1d4ed8; text-decoration: underline;">manual do colaborador</a>.
        </p>
        <label for="busca">Buscar documento</label>
        <input id="busca" type="text">
        <button type="button" style="color: #ffffff; background-color: #1d4ed8;">Pesquisar</button>
      </main>
      <div id="${AUDITOR_HOST_ID}">
        <img src="ignored.png">
        <p style="color: #cccccc; background-color: #ffffff;">Ignorado</p>
      </div>
    `;

    const report = runAccessibilityAudit(document, window);

    expect(report.issues.filter((i) => i.severity === 'error')).toEqual([]);
    expect(report.summary.errorCount).toBe(0);
    expect(report.summary.meetsMinimumWcagAPlusContrast).toBe(true);
    expect(report.summary.totalFocusableElements).toBe(3);
    expect(report.contrastMeasurements.some((m) => m.textSample === 'Ignorado')).toBe(false);
  });

  it('enriches every detected issue with official wcagUrl and before/after fixExample', () => {
    document.body.innerHTML = `
      <main>
        <p style="color: #94a3b8; background-color: #ffffff; font-size: 14px;">Baixo contraste</p>
        <img id="sem-alt" src="logo.png">
        <a id="sem-href">Ação sem href</a>
      </main>
    `;

    const report = runAccessibilityAudit(document, window);

    expect(report.issues.length).toBeGreaterThanOrEqual(3);
    for (const issue of report.issues) {
      expect(issue.wcagUrl).toMatch(/^https:\/\/www\.w3\.org\/WAI\/WCAG22\/Understanding\//);
      expect(issue.fixExample?.before).toBeTruthy();
      expect(issue.fixExample?.after).toBeTruthy();
    }
  });
});
