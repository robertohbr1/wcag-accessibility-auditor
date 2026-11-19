import { describe, expect, it } from 'vitest';
import { runAccessibilityAudit } from '../src/analyzers/audit-runner';
import {
  createDefaultManualChecklist,
  summarizeManualChecklist,
} from '../src/analyzers/manual-checklist';
import { serializeReportToHtml, serializeReportToJson } from '../src/exporters/report-exporter';

describe('manual-checklist & extended report exports', () => {
  it('creates default checklist items and computes accurate status summaries', () => {
    const checklist = createDefaultManualChecklist();
    expect(checklist.length).toBeGreaterThanOrEqual(8);
    expect(summarizeManualChecklist(checklist)).toEqual({
      total: checklist.length,
      passed: 0,
      failed: 0,
      notApplicable: 0,
      pending: checklist.length,
    });

    checklist[0].status = 'pass';
    checklist[1].status = 'fail';
    checklist[2].status = 'not-applicable';

    expect(summarizeManualChecklist(checklist)).toEqual({
      total: checklist.length,
      passed: 1,
      failed: 1,
      notApplicable: 1,
      pending: checklist.length - 3,
    });
  });

  it('serializes linearReadingFlow (without elementRef) and escaped manualChecklist into JSON and HTML', () => {
    document.documentElement.setAttribute('lang', 'pt-BR');
    document.title = 'Portal Teste';
    document.body.innerHTML = `
      <main>
        <h1>Título</h1>
        <p>Parágrafo visível.</p>
        <span aria-hidden="true">Decorativo</span>
      </main>
    `;

    const report = runAccessibilityAudit(document, window);
    expect(report.linearReadingFlow?.length).toBeGreaterThanOrEqual(2);
    expect(report.manualChecklist).toBeDefined();

    report.manualChecklist![0].status = 'pass';
    report.manualChecklist![0].notes = 'Testado com <script>alert(1)</script> & teclado OK';

    const json = JSON.parse(serializeReportToJson(report)) as {
      linearReadingFlow: Array<Record<string, unknown>>;
      manualChecklist: Array<Record<string, unknown>>;
    };
    expect(json.linearReadingFlow.length).toBeGreaterThanOrEqual(2);
    expect(json.linearReadingFlow[0].elementRef).toBeUndefined();
    expect(json.manualChecklist).toHaveLength(report.manualChecklist!.length);

    const html = serializeReportToHtml(report);
    expect(html).toContain('4.1 Fluxo Linear de Leitura');
    expect(html).toContain('data-linear-filter="aria-hidden"');
    expect(html).toContain('5. Checklist de Verificação Manual');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt; &amp; teclado OK');
  });
});
