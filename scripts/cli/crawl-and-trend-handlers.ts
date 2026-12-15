import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { computeAuditTrend } from '../../src/analyzers/audit-score';
import {
  formatRuleCatalogMarkdown,
  serializeRuleCatalogJson,
} from '../../src/analyzers/rule-catalog';
import { compareAuditReports, parseAuditReportJson } from '../../src/exporters/report-comparison';
import {
  buildAuditEvidenceZip,
  serializeReportToJson,
  serializeReportToVpatMarkdown,
} from '../../src/exporters/report-exporter';
import { serializeTrendToHtmlDashboard } from '../../src/exporters/trend-dashboard-exporter';
import { ComplianceProfileId, ReportLocale } from '../../src/types/audit';
import { crawlSiteUrls } from '../url-crawler';
import {
  normalizeLocaleArg,
  parseCsvList,
  parseHeaderArg,
  parseNonNegativeIntArg,
  parseProfileArg,
  requireFlagValue,
  writeReportOutput,
} from './cli-arg-helpers';

export interface ParsedCompareCommand {
  mode: 'compare';
  baselinePath: string;
  currentPath: string;
  failOnNew: boolean;
}

export interface ParsedCrawlCommand {
  mode: 'crawl';
  startUrl: string;
  maxPages: number;
  maxDepth: number;
  maxErrors: number;
  ignoredRuleIds: string[];
  cookie?: string;
  headers?: Record<string, string>;
  includeAAA?: boolean;
  includeAttachments?: boolean;
  maxAttachments?: number;
  profile?: ComplianceProfileId;
  outJson?: string;
  outVpat?: string;
  outEvidenceZip?: string;
}

export interface ParsedTrendCommand {
  mode: 'trend';
  reportPaths: string[];
  outHtml?: string;
  locale?: ReportLocale;
}

export interface ParsedCatalogCommand {
  mode: 'catalog';
  outMd?: string;
  outJson?: string;
  locale?: ReportLocale;
}

export function parseCompareArgs(rest: string[]): ParsedCompareCommand {
  const positional: string[] = [];
  let failOnNew = false;

  for (const arg of rest) {
    if (arg === '--fail-on-new') {
      failOnNew = true;
      continue;
    }
    if (arg.startsWith('--')) {
      throw new Error(
        `Unknown compare option "${arg}". Expected "compare <baseline.json> <current.json> [--fail-on-new]".`,
      );
    }
    positional.push(arg);
  }

  if (positional.length !== 2) {
    throw new Error(
      `Invalid compare arguments (${positional.length} positional). Expected "compare <baseline.json> <current.json>".`,
    );
  }

  return {
    mode: 'compare',
    baselinePath: positional[0],
    currentPath: positional[1],
    failOnNew,
  };
}

export function parseCrawlArgs(rest: string[]): ParsedCrawlCommand {
  let startUrl = '';
  let maxPages = 10;
  let maxDepth = 2;
  let maxErrors = 0;
  let ignoredRuleIds: string[] = [];
  let cookie: string | undefined;
  const headers: Record<string, string> = {};
  let includeAAA: boolean | undefined;
  let includeAttachments: boolean | undefined;
  let maxAttachments: number | undefined;
  let profile: ComplianceProfileId | undefined;
  let outJson: string | undefined;
  let outVpat: string | undefined;
  let outEvidenceZip: string | undefined;

  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i];
    if (!arg.startsWith('--') && !startUrl) {
      startUrl = arg;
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
    if (arg === '--max-errors') {
      maxErrors = parseNonNegativeIntArg(requireFlagValue(rest, i, arg), arg);
      i += 1;
      continue;
    }
    if (arg === '--ignore-rules') {
      ignoredRuleIds = parseCsvList(requireFlagValue(rest, i, arg));
      i += 1;
      continue;
    }
    if (arg === '--cookie') {
      cookie = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--header') {
      parseHeaderArg(requireFlagValue(rest, i, arg), headers);
      i += 1;
      continue;
    }
    if (arg === '--include-aaa') {
      includeAAA = true;
      continue;
    }
    if (arg === '--include-attachments') {
      includeAttachments = true;
      continue;
    }
    if (arg === '--max-attachments') {
      maxAttachments = Math.max(1, parseNonNegativeIntArg(requireFlagValue(rest, i, arg), arg));
      i += 1;
      continue;
    }
    if (arg === '--profile') {
      profile = parseProfileArg(requireFlagValue(rest, i, arg));
      i += 1;
      continue;
    }
    if (arg === '--out-json') {
      outJson = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--out-vpat') {
      outVpat = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--out-evidence-zip') {
      outEvidenceZip = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    throw new Error(`Unknown crawl option "${arg}".`);
  }

  if (!startUrl) {
    throw new Error('Missing target URL. Expected "crawl <https://...> [options]".');
  }

  return {
    mode: 'crawl',
    startUrl,
    maxPages,
    maxDepth,
    maxErrors,
    ignoredRuleIds,
    ...(cookie ? { cookie } : {}),
    ...(Object.keys(headers).length > 0 ? { headers } : {}),
    ...(includeAAA !== undefined ? { includeAAA } : {}),
    ...(includeAttachments !== undefined ? { includeAttachments } : {}),
    ...(maxAttachments !== undefined ? { maxAttachments } : {}),
    ...(profile ? { profile } : {}),
    ...(outJson ? { outJson } : {}),
    ...(outVpat ? { outVpat } : {}),
    ...(outEvidenceZip ? { outEvidenceZip } : {}),
  };
}

export function parseTrendArgs(rest: string[]): ParsedTrendCommand {
  const reportPaths: string[] = [];
  let outHtml: string | undefined;
  let locale: ReportLocale | undefined;

  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i];
    if (arg === '--out-html') {
      outHtml = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--locale') {
      locale = normalizeLocaleArg(requireFlagValue(rest, i, arg));
      i += 1;
      continue;
    }
    if (arg.startsWith('--')) {
      throw new Error(`Unknown trend option "${arg}".`);
    }
    reportPaths.push(arg);
  }

  if (reportPaths.length < 2) {
    throw new Error('Expected at least 2 JSON report paths for "trend <r1.json> <r2.json>".');
  }
  return {
    mode: 'trend',
    reportPaths,
    ...(outHtml ? { outHtml } : {}),
    ...(locale ? { locale } : {}),
  };
}

export function parseCatalogArgs(rest: string[]): ParsedCatalogCommand {
  let outMd: string | undefined;
  let outJson: string | undefined;
  let locale: ReportLocale | undefined;
  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i];
    if (arg === '--out-md') {
      outMd = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--out-json') {
      outJson = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--locale') {
      locale = normalizeLocaleArg(requireFlagValue(rest, i, arg));
      i += 1;
      continue;
    }
    throw new Error(`Unknown catalog option "${arg}".`);
  }
  return {
    mode: 'catalog',
    ...(outMd ? { outMd } : {}),
    ...(outJson ? { outJson } : {}),
    ...(locale ? { locale } : {}),
  };
}

export async function runCompareSubcommand(cmd: ParsedCompareCommand): Promise<number> {
  const baseline = parseAuditReportJson(await readFile(resolve(cmd.baselinePath), 'utf8'));
  const current = parseAuditReportJson(await readFile(resolve(cmd.currentPath), 'utf8'));
  const diff = compareAuditReports(baseline, current);

  console.log(
    `Comparação: Resolvidos=${diff.resolvedIssues.length} | Novos=${diff.newIssues.length} | Pendentes=${diff.persistingIssues.length} | Δ Erros=${diff.errorDelta} | Δ Avisos=${diff.warningDelta}`,
  );
  return cmd.failOnNew && diff.newIssues.length > 0 ? 1 : 0;
}

export async function runCrawlSubcommand(cmd: ParsedCrawlCommand): Promise<number> {
  const crawlReport = await crawlSiteUrls(cmd.startUrl, {
    maxPages: cmd.maxPages,
    maxDepth: cmd.maxDepth,
    headers: cmd.headers,
    cookie: cmd.cookie,
    ...(cmd.includeAttachments !== undefined ? { includeAttachments: cmd.includeAttachments } : {}),
    ...(cmd.maxAttachments !== undefined ? { maxAttachments: cmd.maxAttachments } : {}),
    auditOptions: {
      ignoredRuleIds: cmd.ignoredRuleIds,
      ...(cmd.includeAAA !== undefined ? { includeAAA: cmd.includeAAA } : {}),
      ...(cmd.profile ? { profile: cmd.profile } : {}),
    },
  });

  const cleanCrawl = {
    ...crawlReport,
    pages: crawlReport.pages.map((p) => ({
      ...p,
      report: JSON.parse(serializeReportToJson(p.report)),
    })),
  };

  if (cmd.outJson) {
    await writeReportOutput(cmd.outJson, JSON.stringify(cleanCrawl, null, 2));
  }
  if (cmd.outVpat && crawlReport.pages[0]) {
    await writeReportOutput(
      cmd.outVpat,
      serializeReportToVpatMarkdown(crawlReport.pages[0].report, crawlReport.startUrl),
    );
  }
  if (cmd.outEvidenceZip && crawlReport.pages[0]) {
    const zipBytes = buildAuditEvidenceZip(crawlReport.pages[0].report, {
      profile: cmd.profile,
      includeAAA: cmd.includeAAA,
      extraFiles: {
        'crawl-summary.json': JSON.stringify(cleanCrawl, null, 2),
      },
    });
    await writeReportOutput(cmd.outEvidenceZip, zipBytes);
  }

  const dedupInfo = crawlReport.templateDeduplication
    ? ` | Template clusters=${crawlReport.templateDeduplication.uniqueTemplateClustersCount} (${crawlReport.templateDeduplication.deduplicatedTemplateOccurrences} ocorrências)`
    : '';
  const attachInfo =
    crawlReport.attachments && crawlReport.attachments.length > 0
      ? ` | Anexos=${crawlReport.attachments.length}`
      : '';
  console.log(
    `Crawl ${crawlReport.startUrl}: ${crawlReport.totalPages} página(s) | Nota média=${crawlReport.averageScore}/100 | Erros=${crawlReport.totalErrors} | Avisos=${crawlReport.totalWarnings}${dedupInfo}${attachInfo}`,
  );
  return crawlReport.totalErrors > cmd.maxErrors ? 1 : 0;
}

export async function runTrendSubcommand(cmd: ParsedTrendCommand): Promise<number> {
  const reports = await Promise.all(
    cmd.reportPaths.map(async (p) => parseAuditReportJson(await readFile(resolve(p), 'utf8'))),
  );
  const trend = computeAuditTrend(reports);
  if (cmd.outHtml) {
    await writeReportOutput(
      cmd.outHtml,
      serializeTrendToHtmlDashboard(reports, { locale: cmd.locale }),
    );
  }
  console.log(
    `Tendência (${trend.direction}): Δ Nota=${trend.scoreDelta} | Δ Erros=${trend.errorDelta} | Δ Avisos=${trend.warningDelta}`,
  );
  for (const pt of trend.points) {
    console.log(
      `  - ${pt.auditedAtIso} | ${pt.score}/100 (${pt.grade}) | Erros=${pt.errorCount} | Avisos=${pt.warningCount}`,
    );
  }
  return 0;
}

export async function runCatalogSubcommand(cmd: ParsedCatalogCommand): Promise<number> {
  const md = formatRuleCatalogMarkdown(undefined, cmd.locale);
  const json = serializeRuleCatalogJson();
  if (cmd.outMd) {
    await writeReportOutput(cmd.outMd, md);
  }
  if (cmd.outJson) {
    await writeReportOutput(cmd.outJson, json);
  }
  if (!cmd.outMd && !cmd.outJson) {
    console.log(md);
  }
  return 0;
}
