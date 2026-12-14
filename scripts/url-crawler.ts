import { JSDOM } from 'jsdom';
import { calculateAccessibilityScore } from '../src/analyzers/audit-score';
import { runAccessibilityAudit } from '../src/analyzers/audit-runner';
import {
  analyzeCrossPageConsistency,
  extractPageConsistencySnapshot,
} from '../src/analyzers/cross-page-consistency-analyzer';
import {
  AuditRunOptions,
  CrawlPageResult,
  PageConsistencySnapshot,
  SiteCrawlReport,
} from '../src/types/audit';

export interface CrawlFetchResponse {
  statusCode: number;
  html: string;
  finalUrl?: string;
}

export type CrawlPageFetcher = (url: string) => Promise<CrawlFetchResponse>;

export interface CrawlOptions {
  maxPages?: number;
  maxDepth?: number;
  fetcher?: CrawlPageFetcher;
  auditOptions?: AuditRunOptions;
  headers?: Record<string, string>;
  cookie?: string;
}

async function defaultFetchPage(
  url: string,
  extraHeaders?: Record<string, string>,
  cookie?: string,
): Promise<CrawlFetchResponse> {
  const mergedHeaders: Record<string, string> = {
    Accept: 'text/html,application/xhtml+xml',
    ...(extraHeaders ?? {}),
    ...(cookie ? { Cookie: cookie } : {}),
  };
  const response = await fetch(url, {
    headers: mergedHeaders,
  });
  const contentType = response.headers.get('content-type') || '';
  if (contentType && !/text\/html|application\/xhtml\+xml/i.test(contentType)) {
    throw new Error(`Ignorado conteúdo não HTML (${contentType}).`);
  }
  const html = await response.text();
  return {
    statusCode: response.status,
    html,
    finalUrl: response.url || url,
  };
}

function normalizeHttpUrl(rawHref: string, baseUrl: string): string | null {
  try {
    const parsed = new URL(rawHref, baseUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    parsed.hash = '';
    return parsed.href;
  } catch {
    return null;
  }
}

function extractSameOriginLinks(doc: Document, currentUrl: string, origin: string): string[] {
  const links: string[] = [];
  for (const anchor of Array.from(doc.querySelectorAll('a[href]'))) {
    const raw = (anchor.getAttribute('href') || '').trim();
    if (!raw || raw.startsWith('#') || /^(mailto:|tel:|javascript:)/i.test(raw)) {
      continue;
    }
    const normalized = normalizeHttpUrl(raw, currentUrl);
    if (!normalized) {
      continue;
    }
    try {
      if (new URL(normalized).origin === origin) {
        links.push(normalized);
      }
    } catch {
      // Ignora URL malformada
    }
  }
  return Array.from(new Set(links));
}

/**
 * Rastreia páginas da mesma origem a partir de `startUrl` (BFS até `maxPages` e `maxDepth`),
 * executando a auditoria WCAG/eMAG em cada HTML retornado sem dependências externas pesadas.
 */
export async function crawlSiteUrls(
  startUrl: string,
  options: CrawlOptions = {},
): Promise<SiteCrawlReport> {
  const entryUrl = normalizeHttpUrl(startUrl, startUrl);
  if (!entryUrl) {
    throw new Error(`Invalid crawl start URL "${startUrl}". Expected an http:// or https:// URL.`);
  }

  const maxPages = Math.max(1, options.maxPages ?? 10);
  const maxDepth = Math.max(0, options.maxDepth ?? 2);
  const fetcher =
    options.fetcher ?? ((url: string) => defaultFetchPage(url, options.headers, options.cookie));
  const origin = new URL(entryUrl).origin;

  const visited = new Set<string>([entryUrl]);
  const queue: Array<{ url: string; depth: number }> = [{ url: entryUrl, depth: 0 }];
  const pages: CrawlPageResult[] = [];
  const consistencySnapshots: PageConsistencySnapshot[] = [];
  const failedUrls: Array<{ url: string; reason: string }> = [];

  while (queue.length > 0 && pages.length < maxPages) {
    const current = queue.shift()!;
    let fetched: CrawlFetchResponse;
    try {
      fetched = await fetcher(current.url);
    } catch (err) {
      failedUrls.push({
        url: current.url,
        reason: err instanceof Error ? err.message : String(err),
      });
      continue;
    }

    const effectiveUrl = fetched.finalUrl || current.url;
    const dom = new JSDOM(fetched.html, { url: effectiveUrl });
    try {
      const report = runAccessibilityAudit(
        dom.window.document,
        dom.window as unknown as Window,
        undefined,
        options.auditOptions,
      );
      const scoreSummary =
        report.summary.accessibilityScore ?? calculateAccessibilityScore(report.issues);

      pages.push({
        url: effectiveUrl,
        statusCode: fetched.statusCode,
        pageTitle: report.pageTitle,
        score: scoreSummary.score,
        grade: scoreSummary.grade,
        errorCount: report.summary.errorCount,
        warningCount: report.summary.warningCount,
        report,
      });

      consistencySnapshots.push(
        extractPageConsistencySnapshot(
          dom.window.document,
          dom.window as unknown as Window,
          effectiveUrl,
        ),
      );

      if (current.depth < maxDepth) {
        const discovered = extractSameOriginLinks(dom.window.document, effectiveUrl, origin);
        for (const nextUrl of discovered) {
          if (!visited.has(nextUrl) && visited.size < maxPages * 3) {
            visited.add(nextUrl);
            queue.push({ url: nextUrl, depth: current.depth + 1 });
          }
        }
      }
    } finally {
      dom.window.close();
    }
  }

  const crossPageConsistency = analyzeCrossPageConsistency(consistencySnapshots);
  const crossPageIssues = crossPageConsistency.issues;
  const crossErrors = crossPageIssues.filter((i) => i.severity === 'error').length;
  const crossWarnings = crossPageIssues.filter((i) => i.severity === 'warning').length;

  const totalPages = pages.length;
  const totalErrors = pages.reduce((acc, p) => acc + p.errorCount, 0) + crossErrors;
  const totalWarnings = pages.reduce((acc, p) => acc + p.warningCount, 0) + crossWarnings;
  const averageScore =
    totalPages > 0 ? Math.round(pages.reduce((acc, p) => acc + p.score, 0) / totalPages) : 0;

  return {
    startUrl: entryUrl,
    crawledAtIso: new Date().toISOString(),
    totalPages,
    averageScore,
    totalErrors,
    totalWarnings,
    pages,
    failedUrls,
    crossPageConsistency,
    crossPageIssues,
  };
}
