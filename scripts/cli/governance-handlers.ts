import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { JSDOM } from 'jsdom';
import { runAccessibilityAudit } from '../../src/analyzers/audit-runner';
import { calculateAccessibilityScore } from '../../src/analyzers/audit-score';
import {
  aggregatePortfolioResults,
  computePortfolioTrend,
  parsePortfolioConfigJson,
} from '../../src/analyzers/portfolio-aggregator';
import {
  generateAccessibilityStatementHtml,
  generateAccessibilityStatementMarkdown,
  serializePortfolioToHtmlDashboard,
  serializePortfolioTrendToHtmlDashboard,
} from '../../src/exporters/report-exporter';
import { parseAuditReportJson } from '../../src/exporters/report-comparison';
import {
  AuditReport,
  PortfolioSiteConfig,
  PortfolioSiteResult,
  PortfolioSummaryReport,
  ReportLocale,
} from '../../src/types/audit';
import { crawlSiteUrls } from '../url-crawler';
import {
  normalizeLocaleArg,
  parseCsvList,
  parseFloatArg,
  parseNonNegativeIntArg,
  requireFlagValue,
  writeReportOutput,
} from './cli-arg-helpers';

export interface ParsedStatementCommand {
  mode: 'statement';
  inputPath: string;
  organizationName: string;
  productName: string;
  email?: string;
  phone?: string;
  contactUrl?: string;
  locale?: ReportLocale;
  outMd?: string;
  outHtml?: string;
}

export interface ParsedPortfolioCommand {
  mode: 'portfolio';
  configPath: string;
  minScore?: number;
  maxErrors?: number;
  concurrency: number;
  maxPages: number;
  maxDepth: number;
  cacheDir?: string;
  cacheTtlHours: number;
  historyPaths?: string[];
  outTrendHtml?: string;
  locale?: ReportLocale;
  outJson?: string;
  outHtml?: string;
}

export interface ParsedPortfolioTrendCommand {
  mode: 'portfolio-trend';
  snapshotPaths: string[];
  locale?: ReportLocale;
  outJson?: string;
  outHtml?: string;
}

export function parseStatementArgs(rest: string[]): ParsedStatementCommand {
  let inputPath = '';
  let organizationName = 'Instituição Responsável';
  let productName = '';
  let email: string | undefined;
  let phone: string | undefined;
  let contactUrl: string | undefined;
  let locale: ReportLocale | undefined;
  let outMd: string | undefined;
  let outHtml: string | undefined;

  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i];
    if (!arg.startsWith('--') && !inputPath) {
      inputPath = arg;
      continue;
    }
    if (arg === '--org') {
      organizationName = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--product') {
      productName = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--email') {
      email = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--phone') {
      phone = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--contact-url') {
      contactUrl = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--locale') {
      locale = normalizeLocaleArg(requireFlagValue(rest, i, arg));
      i += 1;
      continue;
    }
    if (arg === '--out-md') {
      outMd = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--out-html') {
      outHtml = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    throw new Error(`Unknown statement option "${arg}".`);
  }

  if (!inputPath) {
    throw new Error(
      'Missing input path. Expected "statement <report.json|page.html> --org <name> --product <name>".',
    );
  }

  return {
    mode: 'statement',
    inputPath,
    organizationName,
    productName,
    ...(email ? { email } : {}),
    ...(phone ? { phone } : {}),
    ...(contactUrl ? { contactUrl } : {}),
    ...(locale ? { locale } : {}),
    ...(outMd ? { outMd } : {}),
    ...(outHtml ? { outHtml } : {}),
  };
}

export function parsePortfolioArgs(rest: string[]): ParsedPortfolioCommand {
  let configPath = '';
  let minScore: number | undefined;
  let maxErrors: number | undefined;
  let concurrency = 4;
  let maxPages = 5;
  let maxDepth = 1;
  let cacheDir: string | undefined;
  let cacheTtlHours = 24;
  let historyPaths: string[] | undefined;
  let outTrendHtml: string | undefined;
  let locale: ReportLocale | undefined;
  let outJson: string | undefined;
  let outHtml: string | undefined;

  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i];
    if (!arg.startsWith('--') && !configPath) {
      configPath = arg;
      continue;
    }
    if (arg === '--min-score') {
      minScore = parseFloatArg(requireFlagValue(rest, i, arg), arg, 0, 100);
      i += 1;
      continue;
    }
    if (arg === '--max-errors') {
      maxErrors = parseNonNegativeIntArg(requireFlagValue(rest, i, arg), arg);
      i += 1;
      continue;
    }
    if (arg === '--concurrency') {
      concurrency = Math.max(
        1,
        Math.min(16, parseNonNegativeIntArg(requireFlagValue(rest, i, arg), arg)),
      );
      i += 1;
      continue;
    }
    if (arg === '--max-pages') {
      maxPages = Math.max(1, parseNonNegativeIntArg(requireFlagValue(rest, i, arg), arg));
      i += 1;
      continue;
    }
    if (arg === '--max-depth') {
      maxDepth = parseNonNegativeIntArg(requireFlagValue(rest, i, arg), arg);
      i += 1;
      continue;
    }
    if (arg === '--cache-dir') {
      cacheDir = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--cache-ttl-hours') {
      cacheTtlHours = parseFloatArg(requireFlagValue(rest, i, arg), arg, 0, 8760);
      i += 1;
      continue;
    }
    if (arg === '--history') {
      historyPaths = parseCsvList(requireFlagValue(rest, i, arg));
      i += 1;
      continue;
    }
    if (arg === '--out-trend-html') {
      outTrendHtml = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--locale') {
      locale = normalizeLocaleArg(requireFlagValue(rest, i, arg));
      i += 1;
      continue;
    }
    if (arg === '--out-json') {
      outJson = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--out-html') {
      outHtml = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    throw new Error(`Unknown portfolio option "${arg}".`);
  }

  if (!configPath) {
    throw new Error(
      'Missing portfolio config JSON. Expected "portfolio <portfolio.json> [options]".',
    );
  }

  return {
    mode: 'portfolio',
    configPath,
    concurrency,
    maxPages,
    maxDepth,
    cacheTtlHours,
    ...(cacheDir ? { cacheDir } : {}),
    ...(historyPaths && historyPaths.length > 0 ? { historyPaths } : {}),
    ...(outTrendHtml ? { outTrendHtml } : {}),
    ...(minScore !== undefined ? { minScore } : {}),
    ...(maxErrors !== undefined ? { maxErrors } : {}),
    ...(locale ? { locale } : {}),
    ...(outJson ? { outJson } : {}),
    ...(outHtml ? { outHtml } : {}),
  };
}

export function parsePortfolioTrendArgs(rest: string[]): ParsedPortfolioTrendCommand {
  const snapshotPaths: string[] = [];
  let locale: ReportLocale | undefined;
  let outJson: string | undefined;
  let outHtml: string | undefined;

  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i];
    if (!arg.startsWith('--')) {
      snapshotPaths.push(arg);
      continue;
    }
    if (arg === '--locale') {
      locale = normalizeLocaleArg(requireFlagValue(rest, i, arg));
      i += 1;
      continue;
    }
    if (arg === '--out-json') {
      outJson = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--out-html') {
      outHtml = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    throw new Error(`Unknown portfolio-trend option "${arg}".`);
  }

  if (snapshotPaths.length < 1) {
    throw new Error(
      'Missing portfolio snapshot JSON(s). Expected "portfolio-trend <snap1.json> <snap2.json> [options]".',
    );
  }

  return {
    mode: 'portfolio-trend',
    snapshotPaths,
    ...(locale ? { locale } : {}),
    ...(outJson ? { outJson } : {}),
    ...(outHtml ? { outHtml } : {}),
  };
}

async function runWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;
  const workerCount = Math.min(Math.max(1, concurrency), items.length);
  const workers = Array.from({ length: workerCount }, async () => {
    while (nextIndex < items.length) {
      const current = nextIndex;
      nextIndex += 1;
      results[current] = await worker(items[current], current);
    }
  });
  await Promise.all(workers);
  return results;
}

function getPortfolioCachePath(cacheDir: string, site: PortfolioSiteConfig): string {
  const key = createHash('sha256')
    .update(`${site.id}|${site.url ?? site.reportPath ?? ''}`)
    .digest('hex')
    .slice(0, 20);
  return join(resolve(cacheDir), `${key}.json`);
}

async function readCachedSiteResult(
  cacheDir: string | undefined,
  site: PortfolioSiteConfig,
  ttlHours: number,
): Promise<PortfolioSiteResult | null> {
  if (!cacheDir || ttlHours <= 0) {
    return null;
  }
  const cacheFile = getPortfolioCachePath(cacheDir, site);
  if (!existsSync(cacheFile)) {
    return null;
  }
  try {
    const info = await stat(cacheFile);
    const ageMs = Date.now() - info.mtimeMs;
    if (ageMs > ttlHours * 3600 * 1000) {
      return null;
    }
    return JSON.parse(await readFile(cacheFile, 'utf8')) as PortfolioSiteResult;
  } catch {
    return null;
  }
}

async function writeCachedSiteResult(
  cacheDir: string | undefined,
  site: PortfolioSiteConfig,
  result: PortfolioSiteResult,
): Promise<void> {
  if (!cacheDir) {
    return;
  }
  const cacheFile = getPortfolioCachePath(cacheDir, site);
  await mkdir(dirname(cacheFile), { recursive: true });
  await writeFile(cacheFile, JSON.stringify(result, null, 2), 'utf8');
}

async function loadReportFromInput(inputPath: string): Promise<AuditReport> {
  const fullPath = resolve(inputPath);
  const content = await readFile(fullPath, 'utf8');
  if (fullPath.toLowerCase().endsWith('.json')) {
    return parseAuditReportJson(content);
  }
  const dom = new JSDOM(content, { url: 'https://portal.local/' });
  try {
    return runAccessibilityAudit(dom.window.document, dom.window as unknown as Window);
  } finally {
    dom.window.close();
  }
}

export async function runStatementSubcommand(cmd: ParsedStatementCommand): Promise<number> {
  const report = await loadReportFromInput(cmd.inputPath);
  const opts = {
    organizationName: cmd.organizationName,
    productName: cmd.productName || report.pageTitle,
    contactEmail: cmd.email,
    contactPhone: cmd.phone,
    contactUrl: cmd.contactUrl,
    locale: cmd.locale ?? 'pt-BR',
  };
  const md = generateAccessibilityStatementMarkdown(report, opts);
  const html = generateAccessibilityStatementHtml(report, opts);

  if (cmd.outMd) {
    await writeReportOutput(cmd.outMd, md);
  }
  if (cmd.outHtml) {
    await writeReportOutput(cmd.outHtml, html);
  }
  if (!cmd.outMd && !cmd.outHtml) {
    console.log(md);
  } else {
    console.log(`Declaração de Acessibilidade gerada para "${opts.productName}".`);
  }
  return 0;
}

async function evaluatePortfolioSite(
  site: PortfolioSiteConfig,
  configDir: string,
  cmd: ParsedPortfolioCommand,
): Promise<{ result: PortfolioSiteResult; cacheHit: boolean } | null> {
  const cached = await readCachedSiteResult(cmd.cacheDir, site, cmd.cacheTtlHours);
  if (cached) {
    return { result: cached, cacheHit: true };
  }

  let result: PortfolioSiteResult | null = null;
  if (site.reportPath) {
    const report = parseAuditReportJson(
      await readFile(resolve(configDir, site.reportPath), 'utf8'),
    );
    const score = report.summary.accessibilityScore ?? calculateAccessibilityScore(report.issues);
    result = {
      id: site.id,
      name: site.name,
      unit: site.unit,
      url: site.url || report.url || site.reportPath,
      ...(site.owner ? { owner: site.owner } : {}),
      score: score.score,
      grade: score.grade,
      usabilityScore: report.summary.usabilityScore?.score ?? 100,
      errorCount: report.summary.errorCount,
      warningCount: report.summary.warningCount,
      usabilityIssuesCount: report.summary.usabilityIssuesCount ?? 0,
      auditedAtIso: report.auditedAtIso,
    };
  } else if (site.url) {
    const crawl = await crawlSiteUrls(site.url, {
      maxPages: cmd.maxPages,
      maxDepth: cmd.maxDepth,
    });
    const firstPage = crawl.pages[0]?.report;
    result = {
      id: site.id,
      name: site.name,
      unit: site.unit,
      url: site.url,
      ...(site.owner ? { owner: site.owner } : {}),
      score: crawl.averageScore,
      grade:
        crawl.averageScore >= 90 && crawl.totalErrors === 0
          ? 'A'
          : crawl.averageScore >= 75
            ? 'B'
            : crawl.averageScore >= 60
              ? 'C'
              : crawl.averageScore >= 40
                ? 'D'
                : 'F',
      usabilityScore: firstPage?.summary.usabilityScore?.score ?? 100,
      errorCount: crawl.totalErrors,
      warningCount: crawl.totalWarnings,
      usabilityIssuesCount: firstPage?.summary.usabilityIssuesCount ?? 0,
      auditedAtIso: crawl.crawledAtIso,
    };
  }

  if (result) {
    await writeCachedSiteResult(cmd.cacheDir, site, result);
    return { result, cacheHit: false };
  }
  return null;
}

export async function runPortfolioSubcommand(cmd: ParsedPortfolioCommand): Promise<number> {
  const fullConfigPath = resolve(cmd.configPath);
  const configDir = dirname(fullConfigPath);
  const config = parsePortfolioConfigJson(await readFile(fullConfigPath, 'utf8'));

  const outcomes = await runWithConcurrency(config.sites, cmd.concurrency, (site) =>
    evaluatePortfolioSite(site, configDir, cmd),
  );
  const valid = outcomes.filter(
    (entry): entry is { result: PortfolioSiteResult; cacheHit: boolean } => entry !== null,
  );
  const cacheHits = valid.filter((entry) => entry.cacheHit).length;
  const results = valid.map((entry) => entry.result);

  const portfolio = aggregatePortfolioResults(config.title, results);
  if (cmd.outJson) {
    await writeReportOutput(cmd.outJson, JSON.stringify(portfolio, null, 2));
  }
  if (cmd.outHtml) {
    await writeReportOutput(
      cmd.outHtml,
      serializePortfolioToHtmlDashboard(portfolio, cmd.locale ?? 'pt-BR'),
    );
  }
  if (cmd.historyPaths && cmd.historyPaths.length > 0 && cmd.outTrendHtml) {
    const history: PortfolioSummaryReport[] = [];
    for (const histPath of cmd.historyPaths) {
      history.push(JSON.parse(await readFile(resolve(histPath), 'utf8')) as PortfolioSummaryReport);
    }
    history.push(portfolio);
    await writeReportOutput(
      cmd.outTrendHtml,
      serializePortfolioTrendToHtmlDashboard(history, cmd.locale ?? 'pt-BR'),
    );
  }

  const cacheInfo = cmd.cacheDir ? ` | Cache hits=${cacheHits}/${results.length}` : '';
  console.log(
    `Portfólio "${portfolio.title}": ${portfolio.totalSites} site(s) | Média WCAG=${portfolio.averageScore}/100 | Média Usabilidade=${portfolio.averageUsabilityScore}/100 | Erros=${portfolio.totalErrors}${cacheInfo}`,
  );
  const failedScore = cmd.minScore !== undefined && portfolio.averageScore < cmd.minScore;
  const failedErrors = cmd.maxErrors !== undefined && portfolio.totalErrors > cmd.maxErrors;
  return failedScore || failedErrors ? 1 : 0;
}

export async function runPortfolioTrendSubcommand(
  cmd: ParsedPortfolioTrendCommand,
): Promise<number> {
  const snapshots: PortfolioSummaryReport[] = [];
  for (const p of cmd.snapshotPaths) {
    snapshots.push(JSON.parse(await readFile(resolve(p), 'utf8')) as PortfolioSummaryReport);
  }
  const trend = computePortfolioTrend(snapshots);
  if (cmd.outJson) {
    await writeReportOutput(cmd.outJson, JSON.stringify(trend, null, 2));
  }
  if (cmd.outHtml) {
    await writeReportOutput(
      cmd.outHtml,
      serializePortfolioTrendToHtmlDashboard(snapshots, cmd.locale ?? 'pt-BR'),
    );
  }
  console.log(
    `Tendência "${trend.title}": ${trend.points.length} snapshot(s) | ΔWCAG=${trend.scoreDelta >= 0 ? `+${trend.scoreDelta}` : trend.scoreDelta} | ΔUX=${trend.usabilityScoreDelta >= 0 ? `+${trend.usabilityScoreDelta}` : trend.usabilityScoreDelta} | Situação=${trend.direction}`,
  );
  return 0;
}
