import { describe, expect, it, vi } from 'vitest';
import { JSDOM } from 'jsdom';
import { runAccessibilityAudit } from '../src/analyzers/audit-runner';
import { calculateAccessibilityScore, calculateUsabilityScore } from '../src/analyzers/audit-score';
import { evaluateAuditGate } from '../src/analyzers/ci-gate';
import {
  analyzeCrossPageConsistency,
  extractPageConsistencySnapshot,
} from '../src/analyzers/cross-page-consistency-analyzer';
import { calculateSusScore } from '../src/analyzers/sus-seq-calculator';
import {
  createUserTestingProtocol,
  formatUserTestingProtocolMarkdown,
  summarizeUserTestingSession,
} from '../src/analyzers/user-testing-session';
import { serializeTrendToHtmlDashboard } from '../src/exporters/trend-dashboard-exporter';
import { RealBrowserPageHandle } from '../scripts/browser-adapters';
import { collectBrowserWebVitals } from '../scripts/browser-web-vitals';
import { crawlSiteUrls } from '../scripts/url-crawler';

describe('v9.0 P2: Usability category, separate score, interaction cost, SUS/SEQ & Web Vitals', () => {
  it('detects form, error, action, empty search, table and navigation usability heuristics without penalizing WCAG score', () => {
    document.documentElement.setAttribute('lang', 'pt-BR');
    document.head.innerHTML = '<title>Teste Usabilidade</title>';
    const manyInputs = Array.from(
      { length: 12 },
      (_, i) => `<input id="fld-${i}" name="fld_${i}" aria-label="Item ${i + 1}" type="text">`,
    ).join('');
    const manyRows = Array.from(
      { length: 16 },
      (_, i) => `<tr><td>${i + 1}</td><td>Reg ${i + 1}</td></tr>`,
    ).join('');
    const manyLinks = Array.from(
      { length: 11 },
      (_, i) => `<li><a href="/p${i}">P${i}</a></li>`,
    ).join('');

    document.body.innerHTML = `
      <nav aria-label="Principal">
        <ul>
          ${manyLinks}
          <li><a href="/icone"><svg aria-hidden="true"></svg></a></li>
        </ul>
      </nav>
      <main>
        <h1>Central de Serviços</h1>
        <a href="#destino-inexistente">Ver seção perdida</a>
        <div class="error" role="alert">Inválido</div>
        <form id="long-form">
          <input id="cpf" name="cpf" aria-label="CPF" type="text" aria-invalid="true">
          <input id="email" name="email" aria-label="E-mail" type="email" aria-invalid="true">
          ${manyInputs}
          <button type="submit" class="btn-primary">Enviar</button>
          <button type="button" class="btn-primary">Salvar</button>
          <button type="button" class="btn-primary">Exportar</button>
        </form>
        <div class="results">Nenhum resultado encontrado.</div>
        <table><thead><tr><th scope="col">ID</th><th scope="col">Nome</th></tr></thead><tbody>${manyRows}</tbody></table>
      </main>
    `;

    const report = runAccessibilityAudit(document, window);
    const uxRules = new Set(
      report.issues.filter((i) => i.category === 'usability').map((i) => i.ruleId),
    );

    expect(uxRules.has('usability-generic-error-message')).toBe(true);
    expect(uxRules.has('usability-form-missing-error-summary')).toBe(true);
    expect(uxRules.has('usability-long-form-without-steps')).toBe(true);
    expect(uxRules.has('usability-formatted-input-missing-hint')).toBe(true);
    expect(uxRules.has('usability-competing-primary-actions')).toBe(true);
    expect(uxRules.has('usability-unhelpful-empty-search')).toBe(true);
    expect(uxRules.has('usability-long-table-missing-controls')).toBe(true);
    expect(uxRules.has('usability-broken-internal-anchor')).toBe(true);
    expect(uxRules.has('usability-icon-only-navigation')).toBe(true);
    expect(uxRules.has('usability-overloaded-navigation-menu')).toBe(true);

    // Garante separação estrita de notas
    const wcagOnlyScore = calculateAccessibilityScore(
      report.issues.filter((i) => i.category !== 'usability'),
    );
    expect(report.summary.accessibilityScore).toEqual(wcagOnlyScore);
    const uxScore = calculateUsabilityScore(report.issues);
    expect(uxScore.issueCount).toBeGreaterThanOrEqual(10);
    expect(uxScore.score).toBeLessThan(100);

    // Garante cálculo de custo de interação
    expect(report.interactionCost).toBeDefined();
    expect(report.interactionCost!.totalTabStops).toBeGreaterThan(5);
    expect(report.interactionCost!.tabStopsToMain).not.toBeNull();
    expect(report.interactionCost!.tabStopsToFirstFormField).not.toBeNull();

    // CI Gate: não falha em maxErrors/maxWarnings WCAG por causa de usabilidade, mas respeita budgets UX/Tab
    const uxBudgetFail = evaluateAuditGate(report, {
      maxErrors: 99,
      maxWarnings: 99,
      minUsabilityScore: 95,
    });
    expect(uxBudgetFail.passed).toBe(false);
    expect(uxBudgetFail.reasons.some((r) => r.includes('usabilidade'))).toBe(true);

    const tabBudgetFail = evaluateAuditGate(report, {
      maxErrors: 99,
      maxWarnings: 99,
      maxTabStops: 3,
    });
    expect(tabBudgetFail.passed).toBe(false);
    expect(tabBudgetFail.reasons.some((r) => r.includes('paradas de Tab'))).toBe(true);
  });

  it('detects broken HTTP 404 links in crawler and inconsistent action terminology across pages', async () => {
    const crawl = await crawlSiteUrls('https://portal.local/', {
      maxPages: 5,
      maxDepth: 2,
      fetcher: async (url) => {
        if (url === 'https://portal.local/') {
          return {
            statusCode: 200,
            html: '<!doctype html><html lang="pt-BR"><head><title>Home</title></head><body><main><h1>Home</h1><a href="/quebrada">Link</a><form action="/a"><button type="submit">Enviar</button></form></main></body></html>',
          };
        }
        return {
          statusCode: 404,
          html: '<!doctype html><html lang="pt-BR"><head><title>404</title></head><body><main><h1>Não encontrado</h1></main></body></html>',
        };
      },
    });
    expect(crawl.brokenLinks?.length).toBe(1);
    expect(crawl.crossPageIssues?.some((i) => i.ruleId === 'usability-broken-link-http')).toBe(
      true,
    );

    const d1 = new JSDOM(
      '<!doctype html><html lang="pt-BR"><head><title>A</title></head><body><main><form action="/a"><button type="submit">Enviar</button></form></main></body></html>',
      { url: 'https://portal.local/a' },
    );
    const d2 = new JSDOM(
      '<!doctype html><html lang="pt-BR"><head><title>B</title></head><body><main><form action="/b"><button type="submit">Submeter</button></form></main></body></html>',
      { url: 'https://portal.local/b' },
    );
    try {
      const s1 = extractPageConsistencySnapshot(
        d1.window.document,
        d1.window as unknown as Window,
        'https://portal.local/a',
      );
      const s2 = extractPageConsistencySnapshot(
        d2.window.document,
        d2.window as unknown as Window,
        'https://portal.local/b',
      );
      const consistency = analyzeCrossPageConsistency([s1, s2]);
      expect(
        consistency.issues.some((i) => i.ruleId === 'usability-inconsistent-action-terminology'),
      ).toBe(true);
    } finally {
      d1.window.close();
      d2.window.close();
    }
  });

  it('computes SUS/SEQ scores, includes questionnaire in protocol markdown, and renders session data in trend dashboard', () => {
    const perfectSus = calculateSusScore([5, 1, 5, 1, 5, 1, 5, 1, 5, 1]);
    expect(perfectSus).toEqual({ score: 100, grade: 'A', adjective: 'Excelente' });

    const protocol = createUserTestingProtocol('Portal Teste', 'https://portal.local/');
    const md = formatUserTestingProtocolMarkdown(protocol);
    expect(md).toContain('Questionário SUS');
    expect(md).toContain('SEQ (1 = Muito difícil .. 7 = Muito fácil)');

    const summary = summarizeUserTestingSession(
      'sessao-q4',
      [
        {
          taskId: 'ut-task-1',
          profileId: 'screen-reader-nvda-jaws',
          participantCode: 'P1',
          completed: true,
          severity: 'minor',
          durationSeconds: 45,
          seqRating: 6,
          notes: 'Fluxo fluido.',
        },
        {
          taskId: 'ut-task-2',
          profileId: 'keyboard-only-motor',
          participantCode: 'P2',
          completed: false,
          severity: 'blocker',
          durationSeconds: 120,
          seqRating: 2,
          notes: 'Armadilha no modal.',
        },
      ],
      [
        {
          participantCode: 'P1',
          profileId: 'screen-reader-nvda-jaws',
          answers: [5, 2, 5, 1, 4, 2, 5, 1, 4, 1],
        },
      ],
    );
    expect(summary.susScoreAverage).toBe(90);
    expect(summary.seqAverage).toBe(4);
    expect(summary.avgDurationSeconds).toBe(82.5);
    expect(summary.byProfile['screen-reader-nvda-jaws'].avgSus).toBe(90);

    document.documentElement.setAttribute('lang', 'pt-BR');
    document.head.innerHTML = '<title>R</title>';
    document.body.innerHTML = '<main><h1>OK</h1></main>';
    const rep = runAccessibilityAudit(document, window);
    const dashboard = serializeTrendToHtmlDashboard([rep], {
      title: 'Tendência v9',
      usabilitySessions: [summary],
    });
    expect(dashboard).toContain('Usabilidade Real (SUS / SEQ por Perfil de Deficiência)');
    expect(dashboard).toContain('90/100 (A)');
  });

  it('collects CLS, LCP and page weight warnings in browser Web Vitals helper', async () => {
    const mockPage: RealBrowserPageHandle = {
      goto: vi.fn(async () => {}),
      setViewportSize: vi.fn(async () => {}),
      addScriptTag: vi.fn(async () => {}),
      addStyleTag: vi.fn(async () => {}),
      evaluate: vi.fn(async () => ({
        cls: 0.24,
        lcpMs: 3800,
        totalTransferBytes: 3 * 1024 * 1024,
        resourceCount: 42,
      })) as RealBrowserPageHandle['evaluate'],
      pressKey: vi.fn(async () => {}),
      screenshot: vi.fn(async () => new Uint8Array()),
      close: vi.fn(async () => {}),
    };

    const vitals = await collectBrowserWebVitals(mockPage, 'slow-3g');
    expect(vitals.networkProfile).toBe('slow-3g');
    expect(vitals.passed).toBe(false);
    expect(vitals.warnings.length).toBe(3);
  });
});
