import { describe, expect, it } from 'vitest';
import { crawlSiteUrls } from '../scripts/url-crawler';
import { runAccessibilityAudit } from '../src/analyzers/audit-runner';
import { crossCheckWithAxeResults, runOptionalAxeCrossCheck } from '../src/analyzers/axe-bridge';

describe('axe-bridge & url-crawler', () => {
  it('cross-checks internal audit findings with axe-core results and handles optional window.axe', async () => {
    document.documentElement.setAttribute('lang', 'pt-BR');
    document.head.innerHTML = '<title>Teste Axe</title>';
    document.body.innerHTML = `
      <main>
        <h1>Título</h1>
        <img id="foto" src="x.png">
        <a id="no-href">Link falso</a>
      </main>
    `;

    const report = runAccessibilityAudit(document, window);
    const cross = crossCheckWithAxeResults(report, {
      violations: [
        {
          id: 'image-alt',
          help: 'Images must have alternate text',
          tags: ['wcag2a', 'wcag111'],
          nodes: [{ target: ['#foto'] }],
        },
        {
          id: 'region',
          help: 'All page content should be contained by landmarks',
          tags: ['best-practice'],
          nodes: [{ target: ['body'] }],
        },
      ],
    });

    expect(cross.bothDetected.some((b) => b.wcagCriterion === '1.1.1')).toBe(true);
    expect(cross.onlyInternal.some((o) => o.ruleId === 'anchor-without-href')).toBe(true);
    expect(cross.onlyAxe.some((o) => o.axeRuleId === 'region')).toBe(true);

    expect(await runOptionalAxeCrossCheck(document, window, report)).toBeNull();

    (window as unknown as { axe?: { run: () => Promise<unknown> } }).axe = {
      run: async () => ({ violations: [] }),
    };
    const fromWindow = await runOptionalAxeCrossCheck(document, window, report);
    expect(fromWindow?.totalAxeViolations).toBe(0);
    delete (window as unknown as { axe?: unknown }).axe;
  });

  it('crawls same-origin pages via BFS respecting maxPages and external links', async () => {
    const pagesByUrl: Record<string, string> = {
      'https://intranet.local/': `<!DOCTYPE html><html lang="pt-BR"><head><title>Home</title></head><body><main><h1>Home</h1><a href="/sobre">Sobre</a><a href="https://externo.com/fora">Fora</a></main></body></html>`,
      'https://intranet.local/sobre': `<!DOCTYPE html><html lang="pt-BR"><head><title>Sobre</title></head><body><main><h1>Sobre</h1><img src="banner.png"><a href="/contato">Contato</a></main></body></html>`,
      'https://intranet.local/contato': `<!DOCTYPE html><html lang="pt-BR"><head><title>Contato</title></head><body><main><h1>Contato</h1></main></body></html>`,
    };

    const crawl = await crawlSiteUrls('https://intranet.local/', {
      maxPages: 2,
      maxDepth: 2,
      fetcher: async (url) => {
        const html = pagesByUrl[url];
        if (!html) {
          throw new Error(`404: ${url}`);
        }
        return { statusCode: 200, html, finalUrl: url };
      },
    });

    expect(crawl.totalPages).toBe(2);
    expect(crawl.pages.map((p) => p.url)).toEqual([
      'https://intranet.local/',
      'https://intranet.local/sobre',
    ]);
    expect(crawl.totalErrors).toBeGreaterThanOrEqual(1);
    expect(crawl.averageScore).toBeGreaterThan(0);
    expect(crawl.failedUrls).toEqual([]);
  });
});
