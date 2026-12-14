import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { runAccessibilityAudit } from '../src/analyzers/audit-runner';
import { simulateColorBlindness } from '../src/analyzers/chart-colorblind-analyzer';

describe('v7.0 rules: DataGrid, Web Components, ColorBlind Charts & Mobile/Cognitive', () => {
  it('detects DataGrid sortable headers, pagination current-page, scrollable table container, and virtualized grid counts', () => {
    const dom = new JSDOM(`
      <!doctype html>
      <html lang="pt-BR">
        <head><title>Portal Contratos</title></head>
        <body>
          <header><a href="/acessibilidade">Acessibilidade</a></header>
          <main>
            <h1>Contratos Públicos</h1>
            <div class="table-responsive">
              <table>
                <thead>
                  <tr>
                    <th data-sort="date"><button type="button">Ordenar Data</button></th>
                    <th aria-sort="ascending"><button type="button">Valor</button></th>
                  </tr>
                </thead>
                <tbody><tr><td>2026-01-01</td><td>R$ 100</td></tr></tbody>
              </table>
            </div>

            <nav aria-label="Paginação de contratos" class="pagination">
              <a href="?page=1">1</a>
              <a href="?page=2">2</a>
              <a href="?page=3">3</a>
            </nav>

            <div role="grid" class="ag-root" data-virtualized="true" aria-label="Grid virtualizada">
              <div role="row"><div role="gridcell">Item 1</div></div>
            </div>
          </main>
        </body>
      </html>
    `);

    try {
      const report = runAccessibilityAudit(dom.window.document, dom.window as unknown as Window);
      const ids = report.issues.map((i) => i.ruleId);

      expect(ids).toContain('datagrid-sortable-header-missing-aria-sort');
      expect(ids).toContain('pagination-missing-current-page');
      expect(ids).toContain('scrollable-table-not-keyboard-focusable');
      expect(ids).toContain('virtualized-grid-missing-aria-counts');
    } finally {
      dom.window.close();
    }
  });

  it('passes compliant DataGrid, pagination, focusable scroll region, and virtualized aria-rowcount', () => {
    const dom = new JSDOM(`
      <!doctype html>
      <html lang="pt-BR">
        <head><title>Portal Conforme</title></head>
        <body>
          <main>
            <h1>Licitações</h1>
            <section class="table-responsive" tabindex="0" role="region" aria-label="Tabela de licitações">
              <table>
                <thead>
                  <tr><th aria-sort="none" data-sort="date"><button type="button">Ordenar</button></th></tr>
                </thead>
                <tbody><tr><td>01</td></tr></tbody>
              </table>
            </section>
            <nav aria-label="Paginação" class="pagination">
              <a href="?p=1" aria-current="page">1</a>
              <a href="?p=2">2</a>
            </nav>
            <div role="grid" data-virtual="true" aria-rowcount="150" aria-label="Licitações">
              <div role="row"><div role="gridcell">01</div></div>
            </div>
          </main>
        </body>
      </html>
    `);

    try {
      const report = runAccessibilityAudit(dom.window.document, dom.window as unknown as Window);
      const ids = report.issues.map((i) => i.ruleId);

      expect(ids).not.toContain('datagrid-sortable-header-missing-aria-sort');
      expect(ids).not.toContain('pagination-missing-current-page');
      expect(ids).not.toContain('scrollable-table-not-keyboard-focusable');
      expect(ids).not.toContain('virtualized-grid-missing-aria-counts');
    } finally {
      dom.window.close();
    }
  });

  it('detects Shadow DOM cross-root ARIA breakage, invalid popovertarget, and interactive Custom Element without semantics', () => {
    const dom = new JSDOM(`
      <!doctype html>
      <html lang="pt-BR">
        <head><title>Web Components</title></head>
        <body>
          <main>
            <h1>Componentes Corporativos</h1>
            <span id="outside-label">Nome completo</span>
            <x-field-host></x-field-host>

            <button type="button" popovertarget="missing-popover">Abrir ajuda</button>
            <x-action-card tabindex="0" onclick="void 0"></x-action-card>
          </main>
        </body>
      </html>
    `);

    try {
      const doc = dom.window.document;
      const host = doc.querySelector('x-field-host')!;
      const shadow = host.attachShadow({ mode: 'open' });
      const innerInput = doc.createElement('input');
      innerInput.type = 'text';
      innerInput.setAttribute('aria-labelledby', 'outside-label');
      shadow.appendChild(innerInput);

      const report = runAccessibilityAudit(doc, dom.window as unknown as Window);
      const ids = report.issues.map((i) => i.ruleId);

      expect(ids).toContain('shadow-dom-cross-root-aria-broken');
      expect(ids).toContain('popover-trigger-missing-accessible-state');
      expect(ids).toContain('custom-element-interactive-no-semantics');
    } finally {
      dom.window.close();
    }
  });

  it('simulates Protanopia/Deuteranopia color blindness and flags SVG charts without patterns or direct labels', () => {
    const simRed = simulateColorBlindness({ r: 220, g: 0, b: 0, a: 1 }, 'protanopia');
    expect(simRed.r).toBeLessThan(150);
    expect(simRed.g).toBeGreaterThan(100);

    const dom = new JSDOM(`
      <!doctype html>
      <html lang="pt-BR">
        <head><title>Gráfico Financeiro</title></head>
        <body>
          <main>
            <h1>Execução Orçamentária</h1>
            <svg id="bad-chart" role="img" aria-label="Comparativo mensal">
              <rect x="0" y="0" width="20" height="80" fill="#cc0000"></rect>
              <rect x="30" y="0" width="20" height="60" fill="#00ff00"></rect>
            </svg>
            <svg id="good-chart" role="img" aria-label="Com padrão acessível">
              <defs><pattern id="hatch" width="4" height="4"></pattern></defs>
              <rect x="0" y="0" width="20" height="80" fill="#cc0000" stroke-dasharray="4 2"></rect>
              <rect x="30" y="0" width="20" height="60" fill="#00ff00"></rect>
            </svg>
          </main>
        </body>
      </html>
    `);

    try {
      const report = runAccessibilityAudit(dom.window.document, dom.window as unknown as Window);
      const chartIssues = report.issues.filter(
        (i) => i.ruleId === 'chart-series-colorblind-indistinguishable',
      );
      expect(chartIssues).toHaveLength(1);
      expect(chartIssues[0].selector).toContain('bad-chart');
    } finally {
      dom.window.close();
    }
  });

  it('detects missing inputmode on mobile numeric inputs and enforces opt-in AAA cognitive/mobile rules', () => {
    const dom = new JSDOM(`
      <!doctype html>
      <html lang="pt-BR">
        <head><title>Cadastro Mobile</title></head>
        <body>
          <header id="sticky-hdr" style="position: fixed; top: 0; left: 0; width: 400px; height: 60px;">Cabeçalho</header>
          <main>
            <nav aria-label="Breadcrumb" class="breadcrumb">
              <a href="/">Início</a> / <span>Detalhes</span>
            </nav>
            <h1>Formulário</h1>
            <label for="cpf">CPF</label>
            <input id="cpf" name="cpf" type="text" />
            <label for="cep">CEP</label>
            <input id="cep" name="cep" type="text" inputmode="numeric" />
            <button id="partially-obscured-btn" type="button" style="pointer-events: none;">Enviar</button>
            <dialog open data-auto-popup="true">Inscreva-se em nossa newsletter promocional!</dialog>
          </main>
        </body>
      </html>
    `);

    try {
      const doc = dom.window.document;
      const sticky = doc.getElementById('sticky-hdr')!;
      const obscuredBtn = doc.getElementById('partially-obscured-btn')!;
      sticky.getBoundingClientRect = () =>
        ({
          top: 0,
          left: 0,
          right: 400,
          bottom: 60,
          width: 400,
          height: 60,
          x: 0,
          y: 0,
          toJSON: () => ({}),
        }) as DOMRect;
      obscuredBtn.getBoundingClientRect = () =>
        ({
          top: 40,
          left: 20,
          right: 120,
          bottom: 80,
          width: 100,
          height: 40,
          x: 20,
          y: 40,
          toJSON: () => ({}),
        }) as DOMRect;

      const aaReport = runAccessibilityAudit(doc, dom.window as unknown as Window);
      const aaIds = aaReport.issues.map((i) => i.ruleId);
      expect(aaIds).toContain('mobile-input-missing-inputmode');
      expect(
        aaReport.issues.filter((i) => i.ruleId === 'mobile-input-missing-inputmode'),
      ).toHaveLength(1);
      expect(aaIds).not.toContain('breadcrumb-missing-current-page');
      expect(aaIds).not.toContain('concurrent-input-locked-aaa');

      const aaaReport = runAccessibilityAudit(doc, dom.window as unknown as Window, undefined, {
        includeAAA: true,
      });
      const aaaIds = aaaReport.issues.map((i) => i.ruleId);
      expect(aaaIds).toContain('breadcrumb-missing-current-page');
      expect(aaaIds).toContain('focus-partially-obscured-aaa');
      expect(aaaIds).toContain('unsolicited-interruptive-popup');
      expect(aaaIds).toContain('concurrent-input-locked-aaa');
    } finally {
      dom.window.close();
    }
  });
});
