import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { mergeAuditConfig, parseAuditConfigJson } from '../src/analyzers/audit-config';
import { calculateUsabilityScore } from '../src/analyzers/audit-score';
import { evaluateAuditGate } from '../src/analyzers/ci-gate';
import {
  CONTENT_EDITOR_RULE_IDS,
  getContentEditorRuleIds,
} from '../src/analyzers/content-editor-rules';
import { runLiteAccessibilityAudit } from '../src/analyzers/lite-audit-runner';
import { computePortfolioTrend } from '../src/analyzers/portfolio-aggregator';
import { importScreenReaderLog } from '../src/analyzers/screen-reader-log-importer';
import { analyzeTextSpacingAndLiveMediaRules } from '../src/analyzers/text-spacing-and-media-rules';
import { analyzeUsabilityHeuristicsRules } from '../src/analyzers/usability-heuristics-rules';
import { analyzeUsabilityNavigationRules } from '../src/analyzers/usability-navigation-rules';
import { getContentEditorRuleIds as devtoolsGetContentEditorRuleIds } from '../src/entries/devtools-core';
import { serializePortfolioTrendToHtmlDashboard } from '../src/exporters/portfolio-dashboard-exporter';
import { formatMarkdownPrSummary } from '../src/exporters/pr-summary-exporter';
import { serializeReportToVpatMarkdown } from '../src/exporters/vpat-exporter';
import { AuditIssue, AuditReport, PortfolioSummaryReport } from '../src/types/audit';
import { renderCoverageTabContent } from '../src/ui/panel-coverage-renderer';
import { collectBrowserWebVitals } from '../scripts/browser-web-vitals';
import { parseUsabilityGuideArgs } from '../scripts/cli/docs-and-static-handlers';
import {
  parsePortfolioArgs,
  parsePortfolioTrendArgs,
  runPortfolioSubcommand,
  runPortfolioTrendSubcommand,
} from '../scripts/cli/governance-handlers';

function makeUxIssue(ruleId: string, severity: 'error' | 'warning', idx: number): AuditIssue {
  return {
    id: `ux-${ruleId}-${idx}`,
    ruleId,
    wcagCriterion: '3.3.3 Sugestão de Erro',
    wcagLevel: 'AA',
    category: 'usability',
    severity,
    title: 'Issue de usabilidade',
    description: 'desc',
    recommendation: 'rec',
    selector: `#el-${idx}`,
    snippet: `<div id="el-${idx}"></div>`,
  };
}

function makeSampleReport(): AuditReport {
  return {
    url: 'https://www.gov.br/exemplo',
    pageTitle: 'Portal Exemplo',
    documentLang: 'pt-BR',
    auditedAtIso: '2026-12-19T12:00:00.000Z',
    summary: {
      totalIssues: 2,
      errorCount: 0,
      warningCount: 0,
      keyboardIssuesCount: 0,
      contrastIssuesCount: 0,
      screenReaderIssuesCount: 0,
      plainLanguageIssuesCount: 0,
      usabilityIssuesCount: 2,
      totalFocusableElements: 12,
      totalContrastChecks: 5,
      passedContrastChecks: 5,
      totalScreenReaderItems: 8,
      totalPlainLanguageFindings: 0,
      meetsMinimumWcagAPlusContrast: true,
      accessibilityScore: { score: 100, grade: 'A', errorPenalty: 0, warningPenalty: 0 },
      usabilityScore: {
        score: 94,
        grade: 'A',
        issueCount: 2,
        errorCount: 0,
        warningCount: 2,
        penalty: 6,
      },
    },
    issues: [
      makeUxIssue('usability-generic-error-message', 'warning', 1),
      makeUxIssue('usability-generic-error-message', 'warning', 2),
    ],
    keyboardStops: [],
    contrastMeasurements: [],
    screenReaderItems: [],
    interactionCost: {
      totalTabStops: 12,
      tabStopsToMain: 4,
      tabStopsToFirstFormField: 6,
      screenReaderStopsToMain: 5,
      screenReaderStopsToFirstFormField: 7,
      estimatedPointerDistancePx: 280,
    },
  };
}

describe('v9.1.0 — Web Vitals, Score UX, Calibração gov.br, Config e Governança', () => {
  it('collectBrowserWebVitals usa PerformanceObserver buffered quando getEntriesByType está vazio e aplica budgets', async () => {
    const fakePage = {
      goto: async () => {},
      setViewportSize: async () => {},
      addScriptTag: async () => {},
      addStyleTag: async () => {},
      pressKey: async () => {},
      screenshot: async () => new Uint8Array(),
      close: async () => {},
      evaluate: async <T>(expr: string | ((...args: never[]) => T | Promise<T>)) => {
        const prevObs = (globalThis as { PerformanceObserver?: unknown }).PerformanceObserver;
        const prevPerf = (globalThis as { performance?: unknown }).performance;
        class MockObserver {
          cb: (list: { getEntries: () => unknown[] }) => void;
          constructor(cb: (list: { getEntries: () => unknown[] }) => void) {
            this.cb = cb;
          }
          observe(opts: { type: string; buffered: boolean }): void {
            if (!opts.buffered) return;
            if (opts.type === 'layout-shift') {
              this.cb({
                getEntries: () => [
                  { value: 0.12, hadRecentInput: false },
                  { value: 0.3, hadRecentInput: true },
                ],
              });
            } else if (opts.type === 'largest-contentful-paint') {
              this.cb({ getEntries: () => [{ startTime: 1850 }] });
            }
          }
          disconnect(): void {}
        }
        Object.defineProperty(globalThis, 'PerformanceObserver', {
          value: MockObserver,
          configurable: true,
        });
        Object.defineProperty(globalThis, 'performance', {
          value: {
            getEntriesByType: (type: string) =>
              type === 'navigation'
                ? [{ transferSize: 500_000 }]
                : type === 'resource'
                  ? [{ transferSize: 300_000 }]
                  : [],
          },
          configurable: true,
        });
        try {
          const fn = new Function(`return (${String(expr)});`);
          return (await fn()) as T;
        } finally {
          Object.defineProperty(globalThis, 'PerformanceObserver', {
            value: prevObs,
            configurable: true,
          });
          Object.defineProperty(globalThis, 'performance', {
            value: prevPerf,
            configurable: true,
          });
        }
      },
    };

    const strict = await collectBrowserWebVitals(fakePage, 'slow-3g', {
      maxCls: 0.05,
      maxLcpMs: 1500,
      maxTransferBytes: 700_000,
    });
    expect(strict.cls).toBe(0.12);
    expect(strict.lcpMs).toBe(1850);
    expect(strict.totalTransferBytes).toBe(800_000);
    expect(strict.passed).toBe(false);
    expect(strict.warnings.length).toBe(3);

    const relaxed = await collectBrowserWebVitals(fakePage, 'default', {
      maxCls: 0.25,
      maxLcpMs: 2500,
      maxTransferBytes: 2_000_000,
    });
    expect(relaxed.passed).toBe(true);
    expect(relaxed.warnings).toHaveLength(0);
  });

  it('calculateUsabilityScore aplica retorno decrescente e teto por regra', () => {
    expect(calculateUsabilityScore([makeUxIssue('r1', 'warning', 1)]).penalty).toBe(4);
    const twentyFiveWarnings = Array.from({ length: 25 }, (_, i) =>
      makeUxIssue('noisy-rule', 'warning', i),
    );
    const cappedWarning = calculateUsabilityScore(twentyFiveWarnings);
    expect(cappedWarning.penalty).toBe(14);
    expect(cappedWarning.score).toBe(86);

    const tenErrors = Array.from({ length: 10 }, (_, i) => makeUxIssue('err-rule', 'error', i));
    const cappedError = calculateUsabilityScore(tenErrors);
    expect(cappedError.penalty).toBe(25);
    expect(cappedError.score).toBe(75);
  });

  it('calibração gov.br evita falsos positivos em ellipsis, redes sociais, abas JS, dropdown recolhido e cards', () => {
    const dom = new JSDOM(`
      <!DOCTYPE html><html lang="pt-BR"><body>
        <header id="site-header">
          <nav class="navigation-wrapper navigation-dropdown" aria-label="Menu Principal">
            <ul>
              <li><a href="/1">A</a></li><li><a href="/2">B</a></li><li><a href="/3">C</a></li>
              <li><a href="/4">D</a></li><li><a href="/5">E</a></li><li><a href="/6">F</a></li>
              <li><a href="/7">G</a></li><li><a href="/8">H</a></li><li><a href="/9">I</a></li>
              <li><a href="/10">J</a></li>
            </ul>
          </nav>
          <nav aria-label="Redes sociais" class="redes-sociais">
            <a href="https://youtube.com/govbr" aria-label="YouTube gov.br"><svg width="16" height="16"></svg></a>
          </nav>
          <nav aria-label="Atalhos">
            <a class="logo" href="/"><img src="logo.png" alt="gov.br"></a>
            <button type="button" aria-label="Alto contraste"><i class="fa-adjust"></i></button>
          </nav>
        </header>
        <main>
          <p title="Título completo do serviço" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;height:18px;font-size:14px">Título truncado...</p>
          <p style="overflow:hidden;-webkit-line-clamp:2;height:18px;font-size:14px">Card truncado em duas linhas</p>
          <a href="#aba-detalhes" role="tab" aria-controls="aba-detalhes">Detalhes</a>
          <section>
            <div class="br-card"><button class="br-button primary">Acessar 1</button></div>
            <div class="br-card"><button class="br-button primary">Acessar 2</button></div>
            <div class="br-card"><button class="br-button primary">Acessar 3</button></div>
          </section>
          <form>
            <div class="br-input">
              <label for="cpf">CPF</label>
              <input id="cpf" name="cpf" type="text">
              <span class="br-feedback">Ex.: 000.000.000-00</span>
            </div>
          </form>
        </main>
        <footer>
          <nav aria-label="Mapa do rodapé">
            <ul>
              <li><a href="/a">1</a></li><li><a href="/b">2</a></li><li><a href="/c">3</a></li>
              <li><a href="/d">4</a></li><li><a href="/e">5</a></li><li><a href="/f">6</a></li>
              <li><a href="/g">7</a></li><li><a href="/h">8</a></li><li><a href="/i">9</a></li>
              <li><a href="/j">10</a></li>
            </ul>
          </nav>
        </footer>
      </body></html>
    `);
    try {
      const doc = dom.window.document;
      const win = dom.window as unknown as Window;
      const all = Array.from(doc.body.querySelectorAll('*'));
      const counter = { value: 0 };
      const spacing = analyzeTextSpacingAndLiveMediaRules(doc, win, all, counter);
      const nav = analyzeUsabilityNavigationRules(doc, win, all, counter);
      const ux = analyzeUsabilityHeuristicsRules(doc, win, all, counter);
      expect(spacing).toHaveLength(0);
      expect(nav).toHaveLength(0);
      expect(ux).toHaveLength(0);
    } finally {
      dom.window.close();
    }
  });

  it('estende .a11yrc.json com usability, budgets de UX/Tab e webVitalsBudgets', () => {
    const fileCfg = parseAuditConfigJson(
      JSON.stringify({
        minUsabilityScore: 80,
        maxUsabilityIssues: 5,
        maxTabStops: 40,
        includeUsability: false,
        maxByCategory: { usability: 3, keyboard: 1 },
        webVitalsBudgets: { maxCls: 0.08, maxLcpMs: 2200, maxTransferBytes: 1_500_000 },
      }),
    );
    expect(fileCfg.maxByCategory?.usability).toBe(3);
    expect(fileCfg.includeUsability).toBe(false);
    expect(fileCfg.webVitalsBudgets?.maxCls).toBe(0.08);

    const merged = mergeAuditConfig(fileCfg, {
      minUsabilityScore: 90,
      webVitalsBudgets: { maxCls: 0.05 },
    });
    expect(merged.minUsabilityScore).toBe(90);
    expect(merged.webVitalsBudgets).toEqual({
      maxCls: 0.05,
      maxLcpMs: 2200,
      maxTransferBytes: 1_500_000,
    });
  });

  it('unifica lista de regras de Editor de Conteúdo e expõe UX em Cobertura, VPAT e PR Summary', () => {
    expect(new Set(getContentEditorRuleIds())).toEqual(CONTENT_EDITOR_RULE_IDS);
    expect(devtoolsGetContentEditorRuleIds()).toEqual(getContentEditorRuleIds());

    const report = makeSampleReport();
    const dom = new JSDOM(
      '<!DOCTYPE html><html lang="pt-BR"><body><div id="root"></div></body></html>',
    );
    try {
      const root = dom.window.document.getElementById('root')!;
      renderCoverageTabContent(dom.window.document, root, report, {
        activeFilter: 'all',
        onFilterChange: () => {},
        onOpenCriterionIssues: () => {},
        onOpenManualItem: () => {},
      });
      expect(root.textContent).toContain('UX 94/100 (A)');
      expect(root.textContent).toContain('Tab: 12 parada(s)');
    } finally {
      dom.window.close();
    }

    const vpatPt = serializeReportToVpatMarkdown(report, 'Portal', { locale: 'pt-BR' });
    expect(vpatPt).toContain('Indicador Complementar de Usabilidade');
    expect(vpatPt).toContain('94/100 (A)');
    expect(vpatPt).toContain('Interaction Cost');

    const vpatEn = serializeReportToVpatMarkdown(report, 'Portal', { locale: 'en' });
    expect(vpatEn).toContain('Supplemental Usability Indicator');

    const gate = evaluateAuditGate(report, { maxErrors: 0 });
    const prMd = formatMarkdownPrSummary(report, gate, { locale: 'pt-BR' });
    expect(prMd).toContain('UX 94/100 (A)');
    expect(prMd).toContain('12 parada(s) Tab');
  });

  it('importa logs reais de NVDA, JAWS e VoiceOver e gera observações de teste com usuário', () => {
    const nvdaLog = [
      '[10:00:01] Início, link',
      '[10:00:02] botão',
      '[10:00:03] região principal',
      '[10:00:04] CPF, edição',
      '[10:00:05] Aviso repetido',
      '[10:00:06] Aviso repetido',
      '[10:00:07] Aviso repetido',
    ].join('\n');
    const nvdaRes = importScreenReaderLog(nvdaLog, 'nvda');
    expect(nvdaRes.totalUtterances).toBe(7);
    expect(nvdaRes.unlabeledControls).toHaveLength(1);
    expect(nvdaRes.stopsToMain).toBe(3);
    expect(nvdaRes.stopsToFirstFormField).toBe(4);
    expect(nvdaRes.repeatedPhrases[0]).toEqual({ text: 'aviso repetido', count: 3 });
    expect(nvdaRes.observations.some((o) => o.severity === 'blocker')).toBe(true);

    const jawsRes = importScreenReaderLog(
      'JAWS Speech: unlabeled button\nmain region\nEmail edit',
      'jaws',
    );
    expect(jawsRes.unlabeledControls).toHaveLength(1);
    expect(jawsRes.stopsToMain).toBe(2);

    const voRes = importScreenReaderLog('Enviar, botão\nbutton\nmain, marco', 'voiceover');
    expect(voRes.unlabeledControls).toHaveLength(1);
    expect(voRes.stopsToMain).toBe(3);

    const parsed = parseUsabilityGuideArgs([
      'Portal',
      '--import-sr-log',
      'nvda.txt',
      '--sr-engine',
      'voiceover',
    ]);
    expect(parsed.importSrLogPath).toBe('nvda.txt');
    expect(parsed.srEngine).toBe('voiceover');
  });

  it('calcula tendência de portfólio, gera HTML SVG e executa cache em disco no CLI', async () => {
    const snap1: PortfolioSummaryReport = {
      title: 'Portfólio Público',
      generatedAtIso: '2026-10-01T10:00:00.000Z',
      totalSites: 1,
      averageScore: 68,
      averageUsabilityScore: 72,
      totalErrors: 6,
      totalWarnings: 4,
      totalUsabilityIssues: 5,
      sites: [],
      unitRankings: [
        {
          unit: 'Saúde',
          sitesCount: 1,
          averageScore: 68,
          averageUsabilityScore: 72,
          totalErrors: 6,
          totalWarnings: 4,
          totalUsabilityIssues: 5,
          grade: 'C',
        },
      ],
    };
    const snap2: PortfolioSummaryReport = {
      ...snap1,
      generatedAtIso: '2026-12-01T10:00:00.000Z',
      averageScore: 86,
      averageUsabilityScore: 88,
      totalErrors: 2,
      totalUsabilityIssues: 2,
      unitRankings: [
        {
          ...snap1.unitRankings[0],
          averageScore: 86,
          averageUsabilityScore: 88,
          totalErrors: 2,
          totalUsabilityIssues: 2,
          grade: 'B',
        },
      ],
    };

    const trend = computePortfolioTrend([snap2, snap1]);
    expect(trend.scoreDelta).toBe(18);
    expect(trend.usabilityScoreDelta).toBe(16);
    expect(trend.errorDelta).toBe(-4);
    expect(trend.direction).toBe('improving');
    expect(trend.unitTrends[0].unit).toBe('Saúde');

    const html = serializePortfolioTrendToHtmlDashboard([snap1, snap2], 'pt-BR');
    expect(html).toContain('<svg ');
    expect(html).toContain('+18 pts');
    expect(html).toContain('Saúde');

    const dir = await mkdtemp(join(tmpdir(), 'a11y-v91-'));
    try {
      const reportPath = join(dir, 'r1.json');
      const cfgPath = join(dir, 'portfolio.json');
      const cacheDir = join(dir, 'cache');
      const s1Path = join(dir, 's1.json');
      const s2Path = join(dir, 's2.json');
      const trendHtmlPath = join(dir, 'trend.html');
      await writeFile(reportPath, JSON.stringify(makeSampleReport()), 'utf8');
      await writeFile(
        cfgPath,
        JSON.stringify({
          title: 'Teste',
          sites: [{ id: 's1', name: 'Site 1', unit: 'TI', reportPath: 'r1.json' }],
        }),
        'utf8',
      );
      await writeFile(s1Path, JSON.stringify(snap1), 'utf8');
      await writeFile(s2Path, JSON.stringify(snap2), 'utf8');

      const parsedPortfolio = parsePortfolioArgs([
        cfgPath,
        '--concurrency',
        '2',
        '--cache-dir',
        cacheDir,
        '--cache-ttl-hours',
        '12',
      ]);
      expect(await runPortfolioSubcommand(parsedPortfolio)).toBe(0);
      expect(await runPortfolioSubcommand(parsedPortfolio)).toBe(0);

      const parsedTrend = parsePortfolioTrendArgs([s1Path, s2Path, '--out-html', trendHtmlPath]);
      expect(await runPortfolioTrendSubcommand(parsedTrend)).toBe(0);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('runLiteAccessibilityAudit gera relatório completo com WCAG, UX e custo de interação', () => {
    const dom = new JSDOM(
      '<!DOCTYPE html><html lang="pt-BR"><head><title>Lite</title></head><body><main><h1>Oi</h1><a href="#x">Ir</a></main></body></html>',
    );
    try {
      const report = runLiteAccessibilityAudit(
        dom.window.document,
        dom.window as unknown as Window,
      );
      expect(report.summary.accessibilityScore).toBeDefined();
      expect(report.summary.usabilityScore).toBeDefined();
      expect(report.interactionCost).toBeDefined();
      expect(report.performanceProfile).toBeDefined();
    } finally {
      dom.window.close();
    }
  });
});
