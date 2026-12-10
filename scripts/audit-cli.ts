import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { computeAuditTrend } from '../src/analyzers/audit-score';
import {
  AuditConfigFile,
  mergeAuditConfig,
  parseAuditConfigJson,
} from '../src/analyzers/audit-config';
import { runAccessibilityAudit } from '../src/analyzers/audit-runner';
import {
  AuditGateOptions,
  AuditGateResult,
  evaluateAuditGate,
  formatCiSummary,
} from '../src/analyzers/ci-gate';
import { formatRuleCatalogMarkdown, serializeRuleCatalogJson } from '../src/analyzers/rule-catalog';
import { compareAuditReports, parseAuditReportJson } from '../src/exporters/report-comparison';
import {
  serializeReportToCsv,
  serializeReportToHtml,
  serializeReportToJson,
  serializeReportToSarif,
  serializeReportToVpatMarkdown,
} from '../src/exporters/report-exporter';
import { AuditReport } from '../src/types/audit';
import { crawlSiteUrls } from './url-crawler';

export interface ParsedAuditCommand {
  mode: 'audit';
  filePath: string;
  url: string;
  maxErrors: number;
  maxWarnings?: number;
  ignoredRuleIds: string[];
  excludedSelectors?: string[];
  baselinePath?: string;
  updateBaselinePath?: string;
  configPath?: string;
  failOnNew: boolean;
  outHtml?: string;
  outJson?: string;
  outCsv?: string;
  outSarif?: string;
  outVpat?: string;
}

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
  outJson?: string;
  outVpat?: string;
}

export interface ParsedTrendCommand {
  mode: 'trend';
  reportPaths: string[];
}

export interface ParsedCatalogCommand {
  mode: 'catalog';
  outMd?: string;
  outJson?: string;
}

export type ParsedCliCommand =
  | ParsedAuditCommand
  | ParsedCompareCommand
  | ParsedCrawlCommand
  | ParsedTrendCommand
  | ParsedCatalogCommand;

function requireFlagValue(argv: string[], index: number, flag: string): string {
  const next = argv[index + 1];
  if (!next || next.startsWith('--')) {
    throw new Error(`Missing value for flag "${flag}". Expected an explicit argument value.`);
  }
  return next;
}

function parseNonNegativeIntArg(raw: string, flag: string): number {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    throw new Error(`Invalid integer "${raw}" for ${flag}. Expected a non-negative integer.`);
  }
  return parseInt(trimmed, 10);
}

function parseCompareArgs(rest: string[]): ParsedCompareCommand {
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

function parseCrawlArgs(rest: string[]): ParsedCrawlCommand {
  let startUrl = '';
  let maxPages = 10;
  let maxDepth = 2;
  let maxErrors = 0;
  let ignoredRuleIds: string[] = [];
  let outJson: string | undefined;
  let outVpat: string | undefined;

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
      ignoredRuleIds = requireFlagValue(rest, i, arg)
        .split(',')
        .map((r) => r.trim())
        .filter(Boolean);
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
    ...(outJson ? { outJson } : {}),
    ...(outVpat ? { outVpat } : {}),
  };
}

function parseTrendArgs(rest: string[]): ParsedTrendCommand {
  const reportPaths = rest.filter((arg) => !arg.startsWith('--'));
  if (reportPaths.length < 2) {
    throw new Error('Expected at least 2 JSON report paths for "trend <r1.json> <r2.json>".');
  }
  return { mode: 'trend', reportPaths };
}

function parseCatalogArgs(rest: string[]): ParsedCatalogCommand {
  let outMd: string | undefined;
  let outJson: string | undefined;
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
    throw new Error(`Unknown catalog option "${arg}".`);
  }
  return {
    mode: 'catalog',
    ...(outMd ? { outMd } : {}),
    ...(outJson ? { outJson } : {}),
  };
}

/**
 * Faz o parsing e valida os argumentos de linha de comando para `audit`, `compare`, `crawl`, `trend` ou `catalog`.
 */
export function parseCliArgs(argv: string[]): ParsedCliCommand {
  const subcommand = argv[0];
  if (subcommand === 'compare') {
    return parseCompareArgs(argv.slice(1));
  }
  if (subcommand === 'crawl') {
    return parseCrawlArgs(argv.slice(1));
  }
  if (subcommand === 'trend') {
    return parseTrendArgs(argv.slice(1));
  }
  if (subcommand === 'catalog') {
    return parseCatalogArgs(argv.slice(1));
  }
  if (subcommand !== 'audit') {
    throw new Error(
      `Unknown subcommand "${String(subcommand)}". Expected "audit", "compare", "crawl", "trend", or "catalog".`,
    );
  }

  const rest = argv.slice(1);
  let filePath = '';
  let url = 'https://local.audit/index.html';
  let maxErrors = 0;
  let maxWarnings: number | undefined;
  let ignoredRuleIds: string[] = [];
  let excludedSelectors: string[] | undefined;
  let baselinePath: string | undefined;
  let updateBaselinePath: string | undefined;
  let configPath: string | undefined;
  let failOnNew = false;
  let outHtml: string | undefined;
  let outJson: string | undefined;
  let outCsv: string | undefined;
  let outSarif: string | undefined;
  let outVpat: string | undefined;

  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i];
    if (!arg.startsWith('--') && !filePath) {
      filePath = arg;
      continue;
    }
    if (arg === '--fail-on-new') {
      failOnNew = true;
      continue;
    }
    if (arg === '--url') {
      url = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--max-errors') {
      maxErrors = parseNonNegativeIntArg(requireFlagValue(rest, i, arg), arg);
      i += 1;
      continue;
    }
    if (arg === '--max-warnings') {
      maxWarnings = parseNonNegativeIntArg(requireFlagValue(rest, i, arg), arg);
      i += 1;
      continue;
    }
    if (arg === '--ignore-rules') {
      ignoredRuleIds = requireFlagValue(rest, i, arg)
        .split(',')
        .map((r) => r.trim())
        .filter(Boolean);
      i += 1;
      continue;
    }
    if (arg === '--exclude-selectors') {
      excludedSelectors = requireFlagValue(rest, i, arg)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      i += 1;
      continue;
    }
    if (arg === '--baseline') {
      baselinePath = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--update-baseline') {
      updateBaselinePath = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--config') {
      configPath = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--out-html') {
      outHtml = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--out-json') {
      outJson = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--out-csv') {
      outCsv = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--out-sarif') {
      outSarif = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--out-vpat') {
      outVpat = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    throw new Error(`Invalid argument "${arg}". Expected HTML file path and supported --flags.`);
  }

  if (!filePath) {
    throw new Error('Missing target HTML file path. Expected "audit <file.html> [options]".');
  }

  return {
    mode: 'audit',
    filePath,
    url,
    maxErrors,
    maxWarnings,
    ignoredRuleIds,
    ...(excludedSelectors ? { excludedSelectors } : {}),
    baselinePath,
    ...(updateBaselinePath ? { updateBaselinePath } : {}),
    ...(configPath ? { configPath } : {}),
    failOnNew,
    outHtml,
    outJson,
    outCsv,
    ...(outSarif ? { outSarif } : {}),
    ...(outVpat ? { outVpat } : {}),
  };
}

/**
 * Audita uma string HTML em ambiente JSDOM isolado e avalia os critérios do gate de CI/CD.
 */
export function auditHtmlContent(
  html: string,
  url: string,
  gateOptions: AuditGateOptions = {},
): { report: AuditReport; gate: AuditGateResult } {
  const dom = new JSDOM(html, { url });
  try {
    const report = runAccessibilityAudit(
      dom.window.document,
      dom.window as unknown as Window,
      undefined,
      { excludedSelectors: gateOptions.excludedSelectors },
    );
    const gate = evaluateAuditGate(report, gateOptions);
    return { report, gate };
  } finally {
    dom.window.close();
  }
}

async function writeReportOutput(targetPath: string, content: string): Promise<void> {
  const resolved = resolve(targetPath);
  await mkdir(dirname(resolved), { recursive: true });
  await writeFile(resolved, content, 'utf8');
}

/**
 * Mescla opções de `.a11yrc.json` com flags explicitamente informadas na linha de comando.
 */
export function resolveEffectiveCliConfig(
  cmd: ParsedAuditCommand,
  fileConfig: AuditConfigFile,
  rawArgv: string[] = [],
): AuditConfigFile {
  const cliOverrides: Partial<AuditConfigFile> = {
    ...(rawArgv.includes('--max-errors') ? { maxErrors: cmd.maxErrors } : {}),
    ...(cmd.maxWarnings !== undefined ? { maxWarnings: cmd.maxWarnings } : {}),
    ...(rawArgv.includes('--url') ? { url: cmd.url } : {}),
    ...(rawArgv.includes('--fail-on-new') ? { failOnNew: cmd.failOnNew } : {}),
    ...(cmd.ignoredRuleIds.length > 0 ? { ignoredRuleIds: cmd.ignoredRuleIds } : {}),
    ...(cmd.excludedSelectors ? { excludedSelectors: cmd.excludedSelectors } : {}),
  };
  return mergeAuditConfig(fileConfig, cliOverrides);
}

export async function runAuditSubcommand(
  cmd: ParsedAuditCommand,
  rawArgv: string[] = [],
): Promise<number> {
  const html = await readFile(resolve(cmd.filePath), 'utf8');
  const baselineReport = cmd.baselinePath
    ? parseAuditReportJson(await readFile(resolve(cmd.baselinePath), 'utf8'))
    : undefined;
  const fileConfig = cmd.configPath
    ? parseAuditConfigJson(await readFile(resolve(cmd.configPath), 'utf8'))
    : {};
  const merged = resolveEffectiveCliConfig(cmd, fileConfig, rawArgv);

  const { report, gate } = auditHtmlContent(html, merged.url ?? cmd.url, {
    maxErrors: merged.maxErrors ?? cmd.maxErrors,
    maxWarnings: merged.maxWarnings ?? cmd.maxWarnings,
    ignoredRuleIds: merged.ignoredRuleIds ?? cmd.ignoredRuleIds,
    excludedSelectors: merged.excludedSelectors ?? cmd.excludedSelectors,
    baselineReport,
    failOnNewIssues: merged.failOnNew ?? cmd.failOnNew,
  });

  if (cmd.outHtml) {
    await writeReportOutput(cmd.outHtml, serializeReportToHtml(report));
  }
  if (cmd.outJson) {
    await writeReportOutput(cmd.outJson, serializeReportToJson(report));
  }
  if (cmd.outCsv) {
    await writeReportOutput(cmd.outCsv, serializeReportToCsv(report));
  }
  if (cmd.outSarif) {
    await writeReportOutput(cmd.outSarif, serializeReportToSarif(report));
  }
  if (cmd.outVpat) {
    await writeReportOutput(cmd.outVpat, serializeReportToVpatMarkdown(report));
  }
  if (cmd.updateBaselinePath) {
    await writeReportOutput(cmd.updateBaselinePath, serializeReportToJson(report));
  }

  console.log(formatCiSummary(report, gate));
  return gate.passed ? 0 : 1;
}

async function runCompareSubcommand(cmd: ParsedCompareCommand): Promise<number> {
  const baseline = parseAuditReportJson(await readFile(resolve(cmd.baselinePath), 'utf8'));
  const current = parseAuditReportJson(await readFile(resolve(cmd.currentPath), 'utf8'));
  const diff = compareAuditReports(baseline, current);

  console.log(
    `Comparação: Resolvidos=${diff.resolvedIssues.length} | Novos=${diff.newIssues.length} | Pendentes=${diff.persistingIssues.length} | Δ Erros=${diff.errorDelta} | Δ Avisos=${diff.warningDelta}`,
  );
  return cmd.failOnNew && diff.newIssues.length > 0 ? 1 : 0;
}

async function runCrawlSubcommand(cmd: ParsedCrawlCommand): Promise<number> {
  const crawlReport = await crawlSiteUrls(cmd.startUrl, {
    maxPages: cmd.maxPages,
    maxDepth: cmd.maxDepth,
    auditOptions: { ignoredRuleIds: cmd.ignoredRuleIds },
  });

  if (cmd.outJson) {
    const cleanCrawl = {
      ...crawlReport,
      pages: crawlReport.pages.map((p) => ({
        ...p,
        report: JSON.parse(serializeReportToJson(p.report)),
      })),
    };
    await writeReportOutput(cmd.outJson, JSON.stringify(cleanCrawl, null, 2));
  }
  if (cmd.outVpat && crawlReport.pages[0]) {
    await writeReportOutput(
      cmd.outVpat,
      serializeReportToVpatMarkdown(crawlReport.pages[0].report, crawlReport.startUrl),
    );
  }

  console.log(
    `Crawl ${crawlReport.startUrl}: ${crawlReport.totalPages} página(s) | Nota média=${crawlReport.averageScore}/100 | Erros=${crawlReport.totalErrors} | Avisos=${crawlReport.totalWarnings}`,
  );
  return crawlReport.totalErrors > cmd.maxErrors ? 1 : 0;
}

async function runTrendSubcommand(cmd: ParsedTrendCommand): Promise<number> {
  const reports = await Promise.all(
    cmd.reportPaths.map(async (p) => parseAuditReportJson(await readFile(resolve(p), 'utf8'))),
  );
  const trend = computeAuditTrend(reports);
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

async function runCatalogSubcommand(cmd: ParsedCatalogCommand): Promise<number> {
  const md = formatRuleCatalogMarkdown();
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

async function main(argv: string[]): Promise<void> {
  const parsed = parseCliArgs(argv);
  let exitCode: number;
  if (parsed.mode === 'audit') {
    exitCode = await runAuditSubcommand(parsed, argv);
  } else if (parsed.mode === 'compare') {
    exitCode = await runCompareSubcommand(parsed);
  } else if (parsed.mode === 'crawl') {
    exitCode = await runCrawlSubcommand(parsed);
  } else if (parsed.mode === 'trend') {
    exitCode = await runTrendSubcommand(parsed);
  } else {
    exitCode = await runCatalogSubcommand(parsed);
  }
  process.exitCode = exitCode;
}

function isDirectEntry(): boolean {
  if (!process.argv[1]) {
    return false;
  }
  const entry = resolve(process.argv[1]);
  const self = resolve(fileURLToPath(import.meta.url));
  return process.platform === 'win32' ? entry.toLowerCase() === self.toLowerCase() : entry === self;
}

if (isDirectEntry()) {
  main(process.argv.slice(2)).catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
  });
}
