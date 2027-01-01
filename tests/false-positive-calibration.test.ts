import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { JSDOM } from 'jsdom';
import { describe, expect, it, vi } from 'vitest';
import { runCoreAccessibilityAudit } from '../src/analyzers/core-audit-runner';
import {
  buildRouteHistoryChartSvg,
  clearRouteAuditHistory,
  loadRouteAuditHistory,
  recordRouteAuditHistory,
} from '../src/analyzers/route-audit-history';
import { VisualOverlayRenderer } from '../src/ui/overlay-renderer';
import { AuditorPanelRenderer } from '../src/ui/panel-renderer';
import { DEFAULT_OVERLAY_VISIBILITY } from '../src/ui/panel-toolbar-builder';
import {
  buildSimpleIssueKey,
  extractWcagCriterionCode,
  getAssociatedFormLabelText,
  hasDirectReadableText,
  isLocalHostname,
  roundMs,
} from '../src/utils/shared-helpers';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k: string) => map.get(k) ?? null,
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    removeItem: (k: string) => {
      map.delete(k);
    },
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };
}

function auditFixture(fileName: string) {
  const html = readFileSync(resolve(process.cwd(), 'tests/fixtures', fileName), 'utf8');
  const dom = new JSDOM(html, { url: 'https://portal.exemplo.gov.br/' });
  return runCoreAccessibilityAudit(dom.window.document, dom.window as unknown as Window);
}

describe('Calibração anti-falsos-positivos, helpers compartilhados e Histórico da Rota', () => {
  it('não gera nenhum erro falso positivo no portal institucional acessível de referência', () => {
    const report = auditFixture('clean-accessible-portal.html');
    const errors = report.issues.filter((i) => i.severity === 'error');
    expect(errors, errors.map((e) => `${e.ruleId}: ${e.title}`).join('\n')).toEqual([]);
    expect(report.summary.errorCount).toBe(0);
  });

  it('não gera nenhum erro falso positivo no formulário complexo acessível de referência', () => {
    const report = auditFixture('accessible-spa-form.html');
    const errors = report.issues.filter((i) => i.severity === 'error');
    expect(errors, errors.map((e) => `${e.ruleId}: ${e.title}`).join('\n')).toEqual([]);
    expect(report.summary.errorCount).toBe(0);
  });

  it('valida comportamento dos 6 helpers consolidados em src/utils/shared-helpers.ts', () => {
    expect(roundMs(12.3456)).toBe(12.35);
    expect(extractWcagCriterionCode('1.4.3 Contraste (Mínimo)')).toBe('1.4.3');
    expect(extractWcagCriterionCode('sem codigo')).toBeUndefined();
    expect(isLocalHostname('localhost')).toBe(true);
    expect(isLocalHostname('127.0.0.1')).toBe(true);
    expect(isLocalHostname('::1')).toBe(true);
    expect(isLocalHostname('portal.gov.br', 'file:')).toBe(true);
    expect(isLocalHostname('portal.gov.br', 'https:')).toBe(false);
    expect(buildSimpleIssueKey({ ruleId: 'img-alt-missing', selector: '#logo' })).toBe(
      'img-alt-missing::#logo',
    );

    const dom = new JSDOM(
      `<div id="t1">Texto direto</div><div id="t2"><span>Só filho</span></div>
       <label for="cpf:1">CPF do cidadão</label><input id="cpf:1" type="text" />
       <input id="sem-label" aria-label="Busca rápida" />`,
    );
    const doc = dom.window.document;
    expect(hasDirectReadableText(doc.getElementById('t1')!)).toBe(true);
    expect(hasDirectReadableText(doc.getElementById('t2')!)).toBe(false);
    expect(getAssociatedFormLabelText(doc, doc.getElementById('cpf:1')!)).toBe('CPF do cidadão');
    expect(getAssociatedFormLabelText(doc, doc.getElementById('sem-label')!)).toBe('');
    expect(
      getAssociatedFormLabelText(doc, doc.getElementById('sem-label')!, {
        includeAriaLabel: true,
      }),
    ).toBe('Busca rápida');
  });

  it('abre modal Histórico da Rota com gráfico SVG, tabela cronológica, hints e limpeza', () => {
    const storage = createMemoryStorage();
    const baseReport = auditFixture('clean-accessible-portal.html');
    recordRouteAuditHistory(
      {
        ...baseReport,
        auditedAtIso: '2027-01-01T10:00:00.000Z',
        summary: {
          ...baseReport.summary,
          errorCount: 3,
          accessibilityScore: {
            ...baseReport.summary.accessibilityScore!,
            score: 68,
          },
        },
      },
      storage,
    );
    const secondReport = {
      ...baseReport,
      auditedAtIso: '2027-01-01T11:00:00.000Z',
      summary: {
        ...baseReport.summary,
        errorCount: 0,
        accessibilityScore: {
          ...baseReport.summary.accessibilityScore!,
          score: 96,
        },
      },
    };
    const entries = recordRouteAuditHistory(secondReport, storage);
    expect(entries.length).toBe(2);
    expect(buildRouteHistoryChartSvg(entries)).toContain('<svg class="history-trend-chart"');

    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    document.body.appendChild(host);
    const panel = new AuditorPanelRenderer(
      document,
      shadow,
      new VisualOverlayRenderer(document, window, shadow),
      DEFAULT_OVERLAY_VISIBILITY,
      {
        onRevalidate: vi.fn(),
        onClose: vi.fn(),
        onVisibilityChange: vi.fn(),
        onVisionModeChange: vi.fn(),
      },
      storage,
    );
    panel.render(secondReport);
    panel.setToolbarCollapsed(false);

    const historyBtn = shadow.querySelector(
      '[data-focus-key="toolbar-route-history"]',
    ) as HTMLButtonElement;
    expect(historyBtn).toBeTruthy();
    expect(historyBtn.getAttribute('data-hint')).toBeTruthy();
    historyBtn.click();

    const modal = shadow.querySelector('.route-history-modal');
    expect(modal).toBeTruthy();
    expect(modal!.querySelector('svg.history-trend-chart')).toBeTruthy();
    expect(modal!.querySelectorAll('tbody tr').length).toBe(2);
    for (const btn of Array.from(modal!.querySelectorAll('button'))) {
      expect(btn.getAttribute('data-hint')).toBeTruthy();
    }

    const clearBtn = Array.from(modal!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Limpar Histórico'),
    )!;
    clearBtn.click();
    expect(loadRouteAuditHistory(baseReport.url, storage)).toEqual([]);

    clearRouteAuditHistory(baseReport.url, storage);
    expect(loadRouteAuditHistory(baseReport.url, storage)).toEqual([]);
  });
});
