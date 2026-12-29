import { JSDOM } from 'jsdom';
import {
  auditAttachmentBuffer,
  discoverAttachmentLinks,
} from '../src/analyzers/attachment-audit-orchestrator';
import { calculateAccessibilityScore, calculateSecurityScore } from '../src/analyzers/audit-score';
import { analyzeSecurityHeaders } from '../src/analyzers/security-headers-analyzer';
import { runAccessibilityAudit } from '../src/analyzers/audit-runner';
import {
  analyzeCrossPageConsistency,
  extractPageConsistencySnapshot,
} from '../src/analyzers/cross-page-consistency-analyzer';
import { deduplicateMultipageIssues } from '../src/analyzers/template-deduplicator';
import { enrichIssueWithRemediation } from '../src/analyzers/remediation-guide';
import { buildWcagEmSamplingPlan, parseSitemapXml } from '../src/analyzers/wcag-em-sampler';
import {
  AttachmentAuditResult,
  AttachmentKind,
  AuditIssue,
  AuditRunOptions,
  CrawlPageResult,
  PageConsistencySnapshot,
  SiteCrawlReport,
} from '../src/types/audit';

export interface CrawlFetchResponse {
  statusCode: number;
  html: string;
  finalUrl?: string;
  headers?: Record<string, string | string[] | undefined>;
}

export type CrawlPageFetcher = (url: string) => Promise<CrawlFetchResponse>;
export type CrawlAttachmentFetcher = (
  url: string,
) => Promise<{ bytes: Uint8Array; contentType?: string }>;

export interface CrawlOptions {
  maxPages?: number;
  maxDepth?: number;
  fetcher?: CrawlPageFetcher;
  attachmentFetcher?: CrawlAttachmentFetcher;
  includeAttachments?: boolean;
  maxAttachments?: number;
  auditOptions?: AuditRunOptions;
  headers?: Record<string, string>;
  cookie?: string;
  sitemapUrl?: string;
  sitemapXml?: string;
  enableWcagEmSampling?: boolean;
}

async function defaultFetchAttachment(
  url: string,
  extraHeaders?: Record<string, string>,
  cookie?: string,
): Promise<{ bytes: Uint8Array; contentType?: string }> {
  const response = await fetch(url, {
    headers: {
      ...(extraHeaders ?? {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
  });
  const ab = await response.arrayBuffer();
  return {
    bytes: new Uint8Array(ab),
    contentType: response.headers.get('content-type') || undefined,
  };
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
  const headers: Record<string, string | string[] | undefined> = {};
  if (typeof response.headers?.forEach === 'function') {
    response.headers.forEach((value, key) => {
      headers[key.toLowerCase()] = value;
    });
  }
  const maybeGetSetCookie = (response.headers as unknown as { getSetCookie?: () => string[] })
    ?.getSetCookie;
  if (typeof maybeGetSetCookie === 'function') {
    const cookies = maybeGetSetCookie.call(response.headers);
    if (cookies.length > 0) {
      headers['set-cookie'] = cookies;
    }
  }
  return {
    statusCode: response.status,
    html,
    finalUrl: response.url || url,
    headers,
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
  const maxAttachments = Math.max(0, options.maxAttachments ?? 10);
  const fetcher =
    options.fetcher ?? ((url: string) => defaultFetchPage(url, options.headers, options.cookie));
  const attFetcher =
    options.attachmentFetcher ??
    ((url: string) => defaultFetchAttachment(url, options.headers, options.cookie));
  const origin = new URL(entryUrl).origin;

  const visited = new Set<string>([entryUrl]);
  const sourceByUrl = new Map<string, string>();
  const queue: Array<{ url: string; depth: number }> = [{ url: entryUrl, depth: 0 }];
  const sitemapDiscoveredUrls: string[] = [];

  if (options.sitemapXml) {
    sitemapDiscoveredUrls.push(...parseSitemapXml(options.sitemapXml, origin));
  } else if (options.sitemapUrl) {
    try {
      const resp = await fetch(options.sitemapUrl, {
        headers: {
          ...(options.headers ?? {}),
          ...(options.cookie ? { Cookie: options.cookie } : {}),
        },
      });
      if (resp.ok) {
        sitemapDiscoveredUrls.push(...parseSitemapXml(await resp.text(), origin));
      }
    } catch {
      // Sitemap opcional indisponível — prossegue apenas com BFS
    }
  }

  for (const sUrl of sitemapDiscoveredUrls) {
    if (!visited.has(sUrl) && visited.size < maxPages * 3) {
      visited.add(sUrl);
      queue.push({ url: sUrl, depth: 1 });
    }
  }
  const pages: CrawlPageResult[] = [];
  const consistencySnapshots: PageConsistencySnapshot[] = [];
  const failedUrls: Array<{ url: string; reason: string }> = [];
  const brokenLinks: Array<{ sourceUrl: string; targetUrl: string; statusCode: number }> = [];
  const brokenLinkIssues: AuditIssue[] = [];
  const discoveredAttachments = new Map<string, AttachmentKind>();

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
    if (fetched.statusCode >= 400) {
      const sourceUrl = sourceByUrl.get(current.url) ?? entryUrl;
      brokenLinks.push({ sourceUrl, targetUrl: effectiveUrl, statusCode: fetched.statusCode });
      brokenLinkIssues.push(
        enrichIssueWithRemediation({
          id: `crawl-broken-${brokenLinks.length}`,
          ruleId: 'usability-broken-link-http',
          wcagCriterion: '2.4.4 Finalidade do Link (Em Contexto)',
          wcagLevel: 'A',
          category: 'usability',
          severity: 'warning',
          title: `Link quebrado HTTP ${fetched.statusCode} encontrado em ${sourceUrl}`,
          description: `O destino ${effectiveUrl} retornou status HTTP ${fetched.statusCode} durante o rastreamento do portal/intranet.`,
          recommendation:
            'Corrija a URL do link, configure redirecionamento 301 ou remova a referência quebrada.',
          selector: `a[href*="${effectiveUrl.replace(origin, '')}"]`,
          snippet: `<a href="${effectiveUrl}">...</a>`,
        }),
      );
    }
    const dom = new JSDOM(fetched.html, { url: effectiveUrl });
    try {
      const report = runAccessibilityAudit(
        dom.window.document,
        dom.window as unknown as Window,
        undefined,
        options.auditOptions,
      );
      if (fetched.headers && Object.keys(fetched.headers).length > 0) {
        const hasSensitiveForm = Boolean(
          dom.window.document.querySelector('input[type="password"]'),
        );
        const hdrIssues = analyzeSecurityHeaders(fetched.headers, effectiveUrl, {
          hasSensitiveForm,
        });
        if (hdrIssues.length > 0) {
          report.issues.push(...hdrIssues);
          report.summary.totalIssues = report.issues.length;
          report.summary.securityIssuesCount =
            (report.summary.securityIssuesCount ?? 0) + hdrIssues.length;
          report.summary.securityScore = calculateSecurityScore(report.issues);
        }
      }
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

      if (options.includeAttachments) {
        for (const att of discoverAttachmentLinks(dom.window.document, effectiveUrl)) {
          if (discoveredAttachments.size < maxAttachments && !discoveredAttachments.has(att.url)) {
            discoveredAttachments.set(att.url, att.kind);
          }
        }
      }

      if (current.depth < maxDepth) {
        const discovered = extractSameOriginLinks(dom.window.document, effectiveUrl, origin);
        for (const nextUrl of discovered) {
          if (!visited.has(nextUrl) && visited.size < maxPages * 3) {
            visited.add(nextUrl);
            sourceByUrl.set(nextUrl, effectiveUrl);
            queue.push({ url: nextUrl, depth: current.depth + 1 });
          }
        }
      }
    } finally {
      dom.window.close();
    }
  }

  const attachments: AttachmentAuditResult[] = [];
  const failedAttachments: Array<{ url: string; reason: string }> = [];
  if (options.includeAttachments && discoveredAttachments.size > 0) {
    for (const [attUrl, attKind] of discoveredAttachments.entries()) {
      try {
        const res = await attFetcher(attUrl);
        attachments.push(auditAttachmentBuffer(attUrl, res.bytes, attKind, res.contentType));
      } catch (err) {
        failedAttachments.push({
          url: attUrl,
          reason: err instanceof Error ? err.message : String(err),
        });
      }
    }
  }

  const crossPageConsistency = analyzeCrossPageConsistency(consistencySnapshots);
  const crossPageIssues = [...crossPageConsistency.issues, ...brokenLinkIssues];
  const crossErrors = crossPageIssues.filter(
    (i) => i.severity === 'error' && i.category !== 'usability' && i.category !== 'security',
  ).length;
  const crossWarnings = crossPageIssues.filter(
    (i) => i.severity === 'warning' && i.category !== 'usability' && i.category !== 'security',
  ).length;
  const attErrors = attachments.reduce((acc, a) => acc + a.errorCount, 0);
  const attWarnings = attachments.reduce((acc, a) => acc + a.warningCount, 0);
  const templateDeduplication = deduplicateMultipageIssues(
    pages.map((p) => ({ url: p.url, report: p.report })),
  );

  const totalPages = pages.length;
  const totalErrors = pages.reduce((acc, p) => acc + p.errorCount, 0) + crossErrors + attErrors;
  const totalWarnings =
    pages.reduce((acc, p) => acc + p.warningCount, 0) + crossWarnings + attWarnings;
  const averageScore =
    totalPages > 0 ? Math.round(pages.reduce((acc, p) => acc + p.score, 0) / totalPages) : 0;
  const wcagEmSamplingPlan =
    options.enableWcagEmSampling || options.sitemapUrl || options.sitemapXml
      ? buildWcagEmSamplingPlan(
          entryUrl,
          Array.from(new Set([...pages.map((p) => p.url), ...sitemapDiscoveredUrls])),
          options.sitemapUrl ? { sitemapUrl: options.sitemapUrl } : {},
        )
      : undefined;

  return {
    startUrl: entryUrl,
    crawledAtIso: new Date().toISOString(),
    totalPages,
    averageScore,
    totalErrors,
    totalWarnings,
    pages,
    failedUrls,
    ...(brokenLinks.length > 0 ? { brokenLinks } : {}),
    crossPageConsistency,
    crossPageIssues,
    templateDeduplication,
    ...(wcagEmSamplingPlan ? { wcagEmSamplingPlan } : {}),
    ...(options.includeAttachments ? { attachments, failedAttachments } : {}),
  };
}
