import { beforeEach, describe, expect, it, vi } from 'vitest';
import { runAriaApgKeyboardAudit } from '../src/analyzers/aria-apg-keyboard-auditor';
import { runAccessibilityAudit } from '../src/analyzers/audit-runner';
import { runDynamicStateAudit } from '../src/analyzers/dynamic-state-auditor';
import {
  captureSpaRouteSnapshot,
  evaluateSpaRouteTransition,
  SpaRouteTransitionMonitor,
} from '../src/analyzers/spa-route-auditor';
import { assertAccessibleDom, toBeAccessible } from '../src/analyzers/test-matchers';
import { serializeReportToEarlJsonLd } from '../src/exporters/earl-exporter';
import { AccessibleMatcherOptions } from '../src/types/audit';
import { LiveRegionInspectorController } from '../src/ui/live-region-inspector';

declare module 'vitest' {
  interface Assertion {
    toBeAccessible(options?: AccessibleMatcherOptions): void;
  }
}

expect.extend({ toBeAccessible });

describe('v6.0 APG Keyboard, SPA Route Monitor, Live Region Inspector, EARL 1.0 & Matchers', () => {
  beforeEach(() => {
    document.head.innerHTML = '<title>Página Inicial</title>';
    document.body.innerHTML = '';
    document.documentElement.setAttribute('lang', 'pt-BR');
  });

  it('audits WAI-ARIA APG composite widgets (tablist, combobox, slider) and integrates into runDynamicStateAudit', () => {
    document.body.innerHTML = `
      <main>
        <h1>Widgets</h1>
        <div id="broken-tabs" role="tablist" aria-label="Abas quebradas">
          <button id="bt1" role="tab" aria-selected="true" tabindex="0">A</button>
          <button id="bt2" role="tab" aria-selected="false" tabindex="-1">B</button>
        </div>
        <div id="good-tabs" role="tablist" aria-label="Abas boas">
          <button id="gt1" role="tab" aria-selected="true" tabindex="0">Um</button>
          <button id="gt2" role="tab" aria-selected="false" tabindex="-1">Dois</button>
        </div>
        <input id="broken-combo" role="combobox" aria-label="Cidade" aria-expanded="false">
        <div id="broken-slider" role="slider" tabindex="0" aria-label="Volume" aria-valuenow="50" aria-valuemin="0" aria-valuemax="100"></div>
      </main>
    `;

    const goodTabs = document.getElementById('good-tabs')!;
    const gt1 = document.getElementById('gt1')!;
    const gt2 = document.getElementById('gt2')!;
    goodTabs.addEventListener('keydown', (e) => {
      if ((e as KeyboardEvent).key === 'ArrowRight') {
        gt1.setAttribute('tabindex', '-1');
        gt2.setAttribute('tabindex', '0');
        gt2.focus();
      }
    });

    const apg = runAriaApgKeyboardAudit(document, window);
    expect(apg.testedWidgetsCount).toBe(4);
    expect(apg.widgets.find((w) => w.selector === '#good-tabs')?.passed).toBe(true);
    expect(apg.issues.some((i) => i.ruleId === 'apg-composite-arrow-nav-broken')).toBe(true);
    expect(apg.issues.some((i) => i.ruleId === 'apg-combobox-keyboard-broken')).toBe(true);
    expect(apg.issues.some((i) => i.ruleId === 'apg-slider-keyboard-broken')).toBe(true);

    const dyn = runDynamicStateAudit(document, window);
    expect(dyn.apgKeyboard?.testedWidgetsCount).toBe(4);
    expect(dyn.behavioralIssues.some((i) => i.ruleId === 'apg-combobox-keyboard-broken')).toBe(
      true,
    );
  });

  it('detects SPA route transition missing <title> update and missing focus management', async () => {
    vi.useFakeTimers();
    try {
      document.body.innerHTML = '<main><h1>Início</h1><button id="go">Ir</button></main>';
      const before = captureSpaRouteSnapshot(document, window);

      const received: string[] = [];
      const monitor = new SpaRouteTransitionMonitor(
        document,
        window,
        (res) => {
          for (const issue of res.issues) {
            received.push(issue.ruleId);
          }
        },
        50,
      );
      monitor.setEnabled(true);

      history.pushState({}, '', '/servicos');
      document.body.innerHTML = '<main><h1>Serviços Digitais</h1></main>';
      vi.advanceTimersByTime(60);

      expect(received).toContain('spa-route-title-not-updated');
      expect(received).toContain('spa-route-focus-not-managed');

      const after = captureSpaRouteSnapshot(document, window);
      const directEval = evaluateSpaRouteTransition(before, after, document);
      expect(directEval.titleUpdated).toBe(false);
      expect(directEval.focusManaged).toBe(false);

      monitor.dispose();
    } finally {
      vi.useRealTimers();
    }
  });

  it('monitors aria-live updates and flags injected-with-content and assertive overuse', async () => {
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    document.body.appendChild(host);

    const inspector = new LiveRegionInspectorController(document, shadow);
    inspector.setEnabled(true);

    // 1. Inserir live region já com texto (anti-pattern)
    const toast = document.createElement('div');
    toast.setAttribute('role', 'status');
    toast.textContent = 'Registro salvo com sucesso';
    document.body.appendChild(toast);

    // 2. Disparar 3 alertas assertivos rápidos em região pré-montada
    const alertRegion = document.createElement('div');
    alertRegion.setAttribute('aria-live', 'assertive');
    document.body.appendChild(alertRegion);

    await Promise.resolve();
    alertRegion.textContent = 'Erro 1';
    await Promise.resolve();
    alertRegion.textContent = 'Erro 2';
    await Promise.resolve();
    alertRegion.textContent = 'Erro 3';
    await Promise.resolve();

    const summary = inspector.getSummary();
    expect(summary.totalAnnouncements).toBeGreaterThanOrEqual(4);
    expect(summary.issues.some((i) => i.ruleId === 'live-region-injected-with-content')).toBe(true);
    expect(summary.issues.some((i) => i.ruleId === 'live-region-assertive-overuse')).toBe(true);

    inspector.dispose();
  });

  it('serializes report to valid W3C EARL 1.0 JSON-LD and exposes toBeAccessible / assertAccessibleDom', () => {
    document.body.innerHTML = `
      <main>
        <h1>Portal Acessível</h1>
        <p>Conteúdo claro e bem estruturado.</p>
        <button type="button">Consultar</button>
      </main>
    `;
    const okResult = assertAccessibleDom(document);
    expect(okResult.pass).toBe(true);
    expect(document).toBeAccessible();

    const earlOk = JSON.parse(serializeReportToEarlJsonLd(okResult.report)) as {
      '@context': Record<string, string>;
      '@graph': Array<Record<string, unknown>>;
    };
    expect(earlOk['@context'].earl).toBe('http://www.w3.org/ns/earl#');
    expect(earlOk['@graph'].some((n) => n['@type'] === 'earl:Assertion')).toBe(true);

    const badImg = document.createElement('img');
    badImg.setAttribute('src', 'logo.png');
    document.querySelector('main')!.appendChild(badImg);

    const failReport = runAccessibilityAudit(document, window, undefined, {
      includePlainLanguage: false,
    });
    const earlFail = serializeReportToEarlJsonLd(failReport, { profile: 'emag-3.1' });
    expect(earlFail).toContain('earl:failed');
    expect(earlFail).toContain('img-alt-missing');

    const failCheck = assertAccessibleDom(document);
    expect(failCheck.pass).toBe(false);
    expect(failCheck.message()).toContain('img-alt-missing');
  });
});
