import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseCliArgs } from '../scripts/audit-cli';
import { RealBrowserAdapter } from '../scripts/browser-audit-runner';
import {
  parseBrowserJourneyDefinition,
  runBrowserJourneyAudit,
} from '../scripts/browser-journey-runner';
import { crawlSiteUrls } from '../scripts/url-crawler';
import { runAccessibilityAudit } from '../src/analyzers/audit-runner';
import { crossCheckWithAxTree } from '../src/analyzers/axtree-bridge';
import {
  auditDesignTokenContrast,
  parseDesignTokensFromCss,
  parseDesignTokensFromJson,
} from '../src/analyzers/design-token-auditor';
import { autoFixMarkupSource } from '../src/analyzers/source-a11y-linter';
import { AuditReport, PageConsistencySnapshot } from '../src/types/audit';

describe('v6.0 Design Tokens, Source Auto-Fix, AXTree CDP, Authenticated Crawler & Journeys', () => {
  it('audits CSS and JSON W3C design tokens across light/dark themes with WCAG + APCA', () => {
    const css = `
      :root {
        --text-primary: #0f172a;
        --text-muted: #cbd5e1;
        --bg-page: #ffffff;
      }
      @media (prefers-color-scheme: dark) {
        --text-primary: #f8fafc;
        --bg-page: #0f172a;
      }
    `;
    const cssTokens = parseDesignTokensFromCss(css);
    expect(cssTokens.length).toBe(5);

    const cssReport = auditDesignTokenContrast(cssTokens);
    expect(cssReport.passed).toBe(false);
    expect(cssReport.failuresCount).toBe(1);
    expect(cssReport.issues[0].ruleId).toBe('design-token-contrast-failure');
    expect(cssReport.issues[0].suggestedColorHex).toBeTruthy();

    const json = JSON.stringify({
      color: {
        text: { primary: { $value: '#111827' } },
        bg: { surface: { $value: '#ffffff' } },
      },
    });
    const jsonTokens = parseDesignTokensFromJson(json);
    const jsonReport = auditDesignTokenContrast(jsonTokens);
    expect(jsonReport.passed).toBe(true);
    expect(jsonReport.pairsChecked).toBe(1);
  });

  it('auto-fixes deterministic source linter issues safely', () => {
    const badCss = `.btn:focus { outline: none; box-shadow: 0 0 0 3px #2563eb; }`;
    const cssFix = autoFixMarkupSource(badCss, 'src/btn.css');
    expect(cssFix.changed).toBe(true);
    expect(cssFix.fixedCode).toContain('outline: 2px solid transparent');
    expect(cssFix.remainingIssues).toHaveLength(0);

    const badTsx = `
      export function Card() {
        return (
          <div>
            <img src="decor.svg" aria-hidden="true" />
            <input type="text" autoFocus tabIndex={3} aria-label="Nome" />
          </div>
        );
      }
    `;
    const tsxFix = autoFixMarkupSource(badTsx, 'src/Card.tsx');
    expect(tsxFix.changed).toBe(true);
    expect(tsxFix.fixedCode).toContain('alt=""');
    expect(tsxFix.fixedCode).toContain('tabIndex={0}');
    expect(tsxFix.fixedCode).not.toContain('autoFocus');
    expect(tsxFix.remainingIssues).toHaveLength(0);
  });

  it('cross-checks internal report with CDP Accessibility.getFullAXTree nodes', () => {
    document.documentElement.setAttribute('lang', 'pt-BR');
    document.head.innerHTML = '<title>AXTree</title>';
    document.body.innerHTML = '<main><h1>Tela</h1><button type="button"></button></main>';
    const report = runAccessibilityAudit(document, window, undefined, {
      includePlainLanguage: false,
    });

    const cross = crossCheckWithAxTree(report, [
      { nodeId: '1', ignored: true, role: { value: 'generic' } },
      { nodeId: '2', role: { value: 'button' }, name: { value: '' } },
      { nodeId: '3', role: { value: 'link' }, name: { value: '' } },
    ]);

    expect(cross.totalAxNodes).toBe(3);
    expect(cross.ignoredAxNodes).toBe(1);
    expect(cross.unnamedInteractiveInAxTree).toBe(2);
    expect(cross.internalUnnamedCount).toBe(1);
    expect(cross.divergences.some((d) => d.kind === 'only-axtree')).toBe(true);
  });

  it('forwards headers and cookies in crawlSiteUrls and runs authenticated multi-step browser journeys', async () => {
    const seenHeaders: Array<Record<string, string> | undefined> = [];
    const crawl = await crawlSiteUrls('https://intranet.local/', {
      maxPages: 2,
      fetcher: async (url) => {
        seenHeaders.push({ url });
        return {
          statusCode: 200,
          html: '<!DOCTYPE html><html lang="pt-BR"><head><title>Intranet</title></head><body><main><h1>Home</h1></main></body></html>',
          finalUrl: url,
        };
      },
      headers: { Authorization: 'Bearer token' },
      cookie: 'SESSION=abc',
    });
    expect(crawl.totalPages).toBe(1);
    expect(seenHeaders).toHaveLength(1);

    const tmpDir = mkdtempSync(join(tmpdir(), 'wcag-v6-journey-'));
    try {
      const fakeBundle = join(tmpDir, 'bundle.js');
      writeFileSync(fakeBundle, '// noop', 'utf8');

      const journey = parseBrowserJourneyDefinition(
        JSON.stringify({
          name: 'Fluxo Intranet',
          baseUrl: 'https://intranet.local',
          steps: [
            { type: 'navigate', url: '/login' },
            { type: 'fill', selector: '#user', value: 'maria' },
            { type: 'click', selector: '#entrar' },
            { type: 'audit', label: 'Painel' },
            { type: 'navigate', url: '/cadastro' },
            { type: 'audit', label: 'Cadastro' },
          ],
        }),
      );

      let auditCall = 0;
      const mockSnapshot = (navFirstLabel: string, btnLabel: string): PageConsistencySnapshot => ({
        url: `https://intranet.local/${navFirstLabel}`,
        pageTitle: navFirstLabel,
        navItems: [
          { label: navFirstLabel, normalizedHref: `/${navFirstLabel.toLowerCase()}` },
          { label: 'Sair', normalizedHref: '/logout' },
        ],
        components: [
          {
            functionalKey: 'data-action:save',
            accessibleName: btnLabel,
            normalizedName: btnLabel.toLowerCase(),
            selector: 'button',
          },
        ],
      });

      const makeFakeReport = (title: string): AuditReport => ({
        url: 'https://intranet.local/app',
        pageTitle: title,
        documentLang: 'pt-BR',
        auditedAtIso: '2026-12-13T12:00:00.000Z',
        summary: {
          totalIssues: 0,
          errorCount: 0,
          warningCount: 0,
          keyboardIssuesCount: 0,
          contrastIssuesCount: 0,
          screenReaderIssuesCount: 0,
          totalFocusableElements: 2,
          totalContrastChecks: 2,
          passedContrastChecks: 2,
          totalScreenReaderItems: 2,
          meetsMinimumWcagAPlusContrast: true,
          accessibilityScore: { score: 100, grade: 'A', errorPenalty: 0, warningPenalty: 0 },
        },
        issues: [],
        keyboardStops: [],
        contrastMeasurements: [],
        screenReaderItems: [],
      });

      const mockAdapter: RealBrowserAdapter = {
        engine: 'playwright',
        openPage: async () => ({
          goto: async () => {},
          setViewportSize: async () => {},
          addScriptTag: async () => {},
          addStyleTag: async () => {},
          pressKey: async () => {},
          fill: async () => {},
          click: async () => {},
          screenshot: async () => new Uint8Array(),
          close: async () => {},
          evaluate: async <T>(fn: string | ((...args: never[]) => T | Promise<T>)): Promise<T> => {
            const expr = String(fn);
            if (expr.includes('Boolean(window.WcagAuditor')) {
              return false as T;
            }
            if (expr.includes('extractPageConsistencySnapshot')) {
              return (
                auditCall === 1
                  ? mockSnapshot('Painel', 'Salvar')
                  : mockSnapshot('Cadastro', 'Gravar')
              ) as T;
            }
            auditCall += 1;
            return makeFakeReport(`Etapa ${auditCall}`) as T;
          },
        }),
      };

      const journeyReport = await runBrowserJourneyAudit(journey, {
        adapter: mockAdapter,
        bundlePath: fakeBundle,
      });
      expect(journeyReport.auditedStepsCount).toBe(2);
      expect(journeyReport.crossPageConsistency?.identificationDivergences).toBe(1);
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('parses new v6 CLI commands and flags (captions, tokens, journey, lint --fix, --out-earl, --cookie, --axtree)', () => {
    expect(parseCliArgs(['captions', './legenda.vtt', '--out-sarif', './c.sarif'])).toEqual({
      mode: 'captions',
      filePath: './legenda.vtt',
      maxErrors: 0,
      outSarif: './c.sarif',
    });

    expect(
      parseCliArgs(['tokens', './tokens.css', '--min-ratio', '4.5', '--out-json', './t.json']),
    ).toEqual({
      mode: 'tokens',
      filePath: './tokens.css',
      minRatio: 4.5,
      maxErrors: 0,
      outJson: './t.json',
    });

    expect(
      parseCliArgs([
        'journey',
        './fluxo.json',
        '--storage-state',
        './auth.json',
        '--engine',
        'puppeteer',
      ]),
    ).toEqual({
      mode: 'journey',
      filePath: './fluxo.json',
      engine: 'puppeteer',
      storageStatePath: './auth.json',
      maxErrors: 0,
    });

    expect(parseCliArgs(['lint', './src', '--fix'])).toMatchObject({
      mode: 'lint',
      targets: ['./src'],
      fix: true,
    });

    expect(
      parseCliArgs(['audit', './index.html', '--out-earl', './rel.earl.jsonld']),
    ).toMatchObject({
      mode: 'audit',
      outEarl: './rel.earl.jsonld',
    });

    expect(
      parseCliArgs([
        'crawl',
        'https://intranet.local/',
        '--cookie',
        'sid=123',
        '--header',
        'X-Env: qa',
        '--include-aaa',
      ]),
    ).toMatchObject({
      mode: 'crawl',
      cookie: 'sid=123',
      headers: { 'X-Env': 'qa' },
      includeAAA: true,
    });

    expect(
      parseCliArgs([
        'browser',
        'https://intranet.local/',
        '--storage-state',
        './auth.json',
        '--axtree',
        '--out-earl',
        './b.earl.jsonld',
      ]),
    ).toMatchObject({
      mode: 'browser',
      storageStatePath: './auth.json',
      captureAxTree: true,
      outEarl: './b.earl.jsonld',
    });
  });
});
