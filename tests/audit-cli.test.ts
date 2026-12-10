import { describe, expect, it } from 'vitest';
import { auditHtmlContent, parseCliArgs } from '../scripts/audit-cli';

describe('audit-cli', () => {
  it('parses audit and compare CLI flags accurately', () => {
    const parsedAudit = parseCliArgs([
      'audit',
      'dist/index.html',
      '--url',
      'https://intranet.local/demo',
      '--max-errors',
      '2',
      '--max-warnings',
      '5',
      '--ignore-rules',
      'page-missing-h1, redundant-title-attribute',
      '--baseline',
      'base.json',
      '--fail-on-new',
      '--out-html',
      'out/report.html',
      '--out-json',
      'out/report.json',
      '--out-csv',
      'out/report.csv',
    ]);

    expect(parsedAudit).toEqual({
      mode: 'audit',
      filePath: 'dist/index.html',
      url: 'https://intranet.local/demo',
      maxErrors: 2,
      maxWarnings: 5,
      ignoredRuleIds: ['page-missing-h1', 'redundant-title-attribute'],
      baselinePath: 'base.json',
      failOnNew: true,
      outHtml: 'out/report.html',
      outJson: 'out/report.json',
      outCsv: 'out/report.csv',
    });

    const parsedCompare = parseCliArgs(['compare', 'antes.json', 'depois.json', '--fail-on-new']);
    expect(parsedCompare).toEqual({
      mode: 'compare',
      baselinePath: 'antes.json',
      currentPath: 'depois.json',
      failOnNew: true,
    });

    const parsedCrawl = parseCliArgs([
      'crawl',
      'https://intranet.local/',
      '--max-pages',
      '5',
      '--max-depth',
      '1',
      '--out-vpat',
      'vpat.md',
    ]);
    expect(parsedCrawl).toEqual({
      mode: 'crawl',
      startUrl: 'https://intranet.local/',
      maxPages: 5,
      maxDepth: 1,
      maxErrors: 0,
      ignoredRuleIds: [],
      outVpat: 'vpat.md',
    });

    expect(parseCliArgs(['trend', 'a.json', 'b.json'])).toEqual({
      mode: 'trend',
      reportPaths: ['a.json', 'b.json'],
    });
    expect(parseCliArgs(['catalog', '--out-md', 'cat.md'])).toEqual({
      mode: 'catalog',
      outMd: 'cat.md',
    });
  });

  it('throws descriptive errors on unknown subcommands, missing files, or invalid integers', () => {
    expect(() => parseCliArgs(['unknown', 'a.html'])).toThrow(/unknown.*Expected/i);
    expect(() => parseCliArgs(['audit'])).toThrow(/Missing target HTML file path/);
    expect(() => parseCliArgs(['audit', 'a.html', '--max-errors', '-2'])).toThrow(/-2.*Expected/);
    expect(() => parseCliArgs(['audit', 'a.html', '--max-warnings', 'abc'])).toThrow(
      /abc.*Expected/,
    );
    expect(() => parseCliArgs(['compare', 'only-one.json'])).toThrow(/Invalid compare arguments/);
  });

  it('audits HTML strings in isolated JSDOM and evaluates gate rules', () => {
    const cleanHtml = `<!DOCTYPE html>
      <html lang="pt-BR">
        <head><title>Página OK</title></head>
        <body>
          <main>
            <h1 style="color: #0f172a; background-color: #ffffff;">Título Principal</h1>
            <p style="color: #1e293b; background-color: #ffffff;">Conteúdo acessível.</p>
          </main>
        </body>
      </html>`;

    const cleanResult = auditHtmlContent(cleanHtml, 'https://intranet.local/ok', { maxErrors: 0 });
    expect(cleanResult.gate.passed).toBe(true);
    expect(cleanResult.gate.effectiveErrorCount).toBe(0);

    const brokenHtml = `<!DOCTYPE html>
      <html lang="pt-BR">
        <head><title>Página com Falha</title></head>
        <body>
          <main>
            <h1>Título</h1>
            <img src="banner.png">
          </main>
        </body>
      </html>`;

    const brokenResult = auditHtmlContent(brokenHtml, 'https://intranet.local/fail', {
      maxErrors: 0,
    });
    expect(brokenResult.gate.passed).toBe(false);
    expect(brokenResult.gate.effectiveErrorCount).toBeGreaterThanOrEqual(1);

    const ignoredResult = auditHtmlContent(brokenHtml, 'https://intranet.local/fail', {
      maxErrors: 0,
      ignoredRuleIds: ['img-alt-missing'],
    });
    expect(ignoredResult.gate.passed).toBe(true);
    expect(ignoredResult.gate.effectiveErrorCount).toBe(0);
  });
});
