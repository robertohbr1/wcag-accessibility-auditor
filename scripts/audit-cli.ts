import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import {
  AuditConfigFile,
  mergeAuditConfig,
  parseAuditConfigJson,
} from '../src/analyzers/audit-config';
import { runAccessibilityAudit } from '../src/analyzers/audit-runner';
import { computeAuditTrend } from '../src/analyzers/audit-score';
import {
  AccessibilityGrade,
  AuditGateOptions,
  AuditGateResult,
  evaluateAuditGate,
  formatCiSummary,
} from '../src/analyzers/ci-gate';
import { auditPdfBuffer } from '../src/analyzers/pdf-accessibility-analyzer';
import { formatRuleCatalogMarkdown, serializeRuleCatalogJson } from '../src/analyzers/rule-catalog';
import { VISUAL_REGRESSION_STATES } from '../src/analyzers/visual-regression';
import {
  evaluateVisualRegression,
  VisualStateComparisonInput,
} from '../src/analyzers/visual-regression-png';
import { compareAuditReports, parseAuditReportJson } from '../src/exporters/report-comparison';
import {
  buildAuditEvidenceZip,
  formatMarkdownPrSummary,
  serializeReportToCsv,
  serializeReportToEarlJsonLd,
  serializeReportToHtml,
  serializeReportToJson,
  serializeReportToSarif,
  serializeReportToVpatMarkdown,
} from '../src/exporters/report-exporter';
import { serializeTrendToHtmlDashboard } from '../src/exporters/trend-dashboard-exporter';
import { normalizeLocale } from '../src/i18n/report-i18n';
import {
  AuditCategory,
  AuditReport,
  AuditRunOptions,
  ComplianceProfileId,
  ReportExportOptions,
  ReportLocale,
  WcagLevel,
} from '../src/types/audit';
import {
  ParsedEmailCommand,
  ParsedLintCommand,
  ParsedOfficeCommand,
  ParsedStatesCommand,
  ParsedUsabilityGuideCommand,
  parseEmailArgs,
  parseLintArgs,
  parseOfficeArgs,
  parseStatesArgs,
  parseUsabilityGuideArgs,
  runEmailSubcommand,
  runLintSubcommand,
  runOfficeSubcommand,
  runStatesSubcommand,
  runUsabilityGuideSubcommand,
} from './audit-cli-v4-handlers';
import {
  ParsedCaptionsCommand,
  ParsedJourneyCommand,
  ParsedTokensCommand,
  parseCaptionsArgs,
  parseJourneyArgs,
  parseTokensArgs,
  runCaptionsSubcommand,
  runJourneySubcommand,
  runTokensSubcommand,
} from './audit-cli-v6-handlers';
import {
  ParsedDiagnosticsCommand,
  parseDiagnosticsArgs,
  runDiagnosticsSubcommand,
} from './audit-cli-v7-handlers';
import {
  BrowserEngineName,
  runBrowserPreferenceMatrix,
  runRealBrowserAudit,
} from './browser-audit-runner';
import { runScreenReaderAuditOnHtml, ScreenReaderEngineName } from './screen-reader-runner';
import { crawlSiteUrls } from './url-crawler';

export interface ParsedAuditCommand {
  mode: 'audit';
  filePath: string;
  url: string;
  maxErrors: number;
  maxWarnings?: number;
  minScore?: number;
  minGrade?: AccessibilityGrade;
  maxByCategory?: Partial<Record<AuditCategory, number>>;
  maxByRule?: Record<string, number>;
  maxByLevel?: Partial<Record<WcagLevel, number>>;
  ignoredRuleIds: string[];
  excludedSelectors?: string[];
  baselinePath?: string;
  updateBaselinePath?: string;
  configPath?: string;
  failOnNew: boolean;
  failOnlyOnNewIssues?: boolean;
  onlyCertain?: boolean;
  includeAAA?: boolean;
  locale?: ReportLocale;
  profile?: ComplianceProfileId;
  outHtml?: string;
  outJson?: string;
  outCsv?: string;
  outSarif?: string;
  outVpat?: string;
  outEarl?: string;
  outPrMd?: string;
  outEvidenceZip?: string;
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

export interface ParsedPdfCommand {
  mode: 'pdf';
  filePath: string;
  maxErrors: number;
  outJson?: string;
  outSarif?: string;
}

export interface ParsedBrowserCommand {
  mode: 'browser';
  target: string;
  engine: BrowserEngineName;
  viewportWidth: number;
  viewportHeight: number;
  runAxe: boolean;
  runMatrix?: boolean;
  runDynamicStates?: boolean;
  captureAxTree?: boolean;
  storageStatePath?: string;
  extraHttpHeaders?: Record<string, string>;
  captureStatesDir?: string;
  maxErrors: number;
  maxWarnings?: number;
  minScore?: number;
  includeAAA?: boolean;
  locale?: ReportLocale;
  profile?: ComplianceProfileId;
  outHtml?: string;
  outJson?: string;
  outSarif?: string;
  outVpat?: string;
  outEarl?: string;
  outPrMd?: string;
  outEvidenceZip?: string;
}

export interface ParsedVisualDiffCommand {
  mode: 'visual-diff';
  baselineDir: string;
  currentDir: string;
  maxDiffRatio: number;
  outDiffDir?: string;
  outJson?: string;
}

export interface ParsedScreenReaderCommand {
  mode: 'sr-test';
  filePath: string;
  engine: ScreenReaderEngineName;
  maxSteps: number;
  outJson?: string;
}

export type ParsedCliCommand =
  | ParsedAuditCommand
  | ParsedCompareCommand
  | ParsedCrawlCommand
  | ParsedTrendCommand
  | ParsedCatalogCommand
  | ParsedPdfCommand
  | ParsedBrowserCommand
  | ParsedVisualDiffCommand
  | ParsedScreenReaderCommand
  | ParsedStatesCommand
  | ParsedOfficeCommand
  | ParsedEmailCommand
  | ParsedLintCommand
  | ParsedUsabilityGuideCommand
  | ParsedCaptionsCommand
  | ParsedTokensCommand
  | ParsedJourneyCommand
  | ParsedDiagnosticsCommand;

const VALID_PROFILES = new Set<ComplianceProfileId>([
  'wcag22-aa',
  'wcag22-aaa',
  'emag-3.1',
  'en-301-549',
  'rgaa-4.1',
]);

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

function parseFloatArg(raw: string, flag: string, min: number, max: number): number {
  const parsed = Number(raw.trim());
  if (Number.isNaN(parsed) || parsed < min || parsed > max) {
    throw new Error(
      `Invalid number "${raw}" for ${flag}. Expected a number between ${min} and ${max}.`,
    );
  }
  return parsed;
}

function parseBudgetPairs<K extends string>(
  raw: string,
  flag: string,
  allowedKeys?: Set<K>,
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const part of raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) {
      throw new Error(`Invalid budget pair "${part}" for ${flag}. Expected "key=count".`);
    }
    const key = part.slice(0, eqIdx).trim();
    const val = parseNonNegativeIntArg(part.slice(eqIdx + 1), `${flag}:${key}`);
    if (allowedKeys && !allowedKeys.has(key as K)) {
      throw new Error(`Invalid key "${key}" for ${flag}.`);
    }
    out[key] = val;
  }
  return out;
}

function parseProfileArg(raw: string): ComplianceProfileId {
  const val = raw.trim() as ComplianceProfileId;
  if (!VALID_PROFILES.has(val)) {
    throw new Error(
      `Invalid profile "${raw}". Expected wcag22-aa, wcag22-aaa, emag-3.1, en-301-549, or rgaa-4.1.`,
    );
  }
  return val;
}

function parseHeaderArg(raw: string, target: Record<string, string>): void {
  const colonIdx = raw.indexOf(':');
  if (colonIdx <= 0) {
    throw new Error('Invalid --header value. Expected "Name: Value".');
  }
  const key = raw.slice(0, colonIdx).trim();
  const value = raw.slice(colonIdx + 1).trim();
  if (!key) {
    throw new Error('Invalid --header name.');
  }
  target[key] = value;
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
      ignoredRuleIds = requireFlagValue(rest, i, arg)
        .split(',')
        .map((r) => r.trim())
        .filter(Boolean);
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

function parseTrendArgs(rest: string[]): ParsedTrendCommand {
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
      locale = normalizeLocale(requireFlagValue(rest, i, arg));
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

function parseCatalogArgs(rest: string[]): ParsedCatalogCommand {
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
      locale = normalizeLocale(requireFlagValue(rest, i, arg));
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

function parsePdfArgs(rest: string[]): ParsedPdfCommand {
  let filePath = '';
  let maxErrors = 0;
  let outJson: string | undefined;
  let outSarif: string | undefined;
  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i];
    if (!arg.startsWith('--') && !filePath) {
      filePath = arg;
      continue;
    }
    if (arg === '--max-errors') {
      maxErrors = parseNonNegativeIntArg(requireFlagValue(rest, i, arg), arg);
      i += 1;
      continue;
    }
    if (arg === '--out-json') {
      outJson = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--out-sarif') {
      outSarif = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    throw new Error(`Unknown pdf option "${arg}".`);
  }
  if (!filePath) {
    throw new Error('Missing PDF path. Expected "pdf <file.pdf> [options]".');
  }
  return {
    mode: 'pdf',
    filePath,
    maxErrors,
    ...(outJson ? { outJson } : {}),
    ...(outSarif ? { outSarif } : {}),
  };
}

function parseBrowserArgs(rest: string[]): ParsedBrowserCommand {
  let target = '';
  let engine: BrowserEngineName = 'playwright';
  let viewportWidth = 1280;
  let viewportHeight = 800;
  let runAxe = false;
  let runMatrix = false;
  let runDynamicStates = false;
  let captureAxTree = false;
  let storageStatePath: string | undefined;
  const extraHttpHeaders: Record<string, string> = {};
  let captureStatesDir: string | undefined;
  let maxErrors = 0;
  let maxWarnings: number | undefined;
  let minScore: number | undefined;
  let includeAAA: boolean | undefined;
  let locale: ReportLocale | undefined;
  let profile: ComplianceProfileId | undefined;
  let outHtml: string | undefined;
  let outJson: string | undefined;
  let outSarif: string | undefined;
  let outVpat: string | undefined;
  let outEarl: string | undefined;
  let outPrMd: string | undefined;
  let outEvidenceZip: string | undefined;

  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i];
    if (!arg.startsWith('--') && !target) {
      target = arg;
      continue;
    }
    if (arg === '--engine') {
      const val = requireFlagValue(rest, i, arg).toLowerCase();
      if (val !== 'playwright' && val !== 'puppeteer') {
        throw new Error(`Invalid browser engine "${val}". Expected "playwright" or "puppeteer".`);
      }
      engine = val;
      i += 1;
      continue;
    }
    if (arg === '--viewport') {
      const rawVp = requireFlagValue(rest, i, arg);
      const m = rawVp.match(/^(\d+)x(\d+)$/i);
      if (!m) {
        throw new Error(`Invalid viewport "${rawVp}". Expected WxH (e.g., 1280x800).`);
      }
      viewportWidth = parseInt(m[1], 10);
      viewportHeight = parseInt(m[2], 10);
      i += 1;
      continue;
    }
    if (arg === '--axe') {
      runAxe = true;
      continue;
    }
    if (arg === '--matrix') {
      runMatrix = true;
      continue;
    }
    if (arg === '--dynamic-states') {
      runDynamicStates = true;
      continue;
    }
    if (arg === '--axtree') {
      captureAxTree = true;
      continue;
    }
    if (arg === '--storage-state') {
      storageStatePath = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--header') {
      parseHeaderArg(requireFlagValue(rest, i, arg), extraHttpHeaders);
      i += 1;
      continue;
    }
    if (arg === '--capture-states') {
      captureStatesDir = requireFlagValue(rest, i, arg);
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
    if (arg === '--min-score') {
      minScore = parseFloatArg(requireFlagValue(rest, i, arg), arg, 0, 100);
      i += 1;
      continue;
    }
    if (arg === '--include-aaa') {
      includeAAA = true;
      continue;
    }
    if (arg === '--locale') {
      locale = normalizeLocale(requireFlagValue(rest, i, arg));
      i += 1;
      continue;
    }
    if (arg === '--profile') {
      profile = parseProfileArg(requireFlagValue(rest, i, arg));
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
    if (arg === '--out-earl') {
      outEarl = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--out-pr-md') {
      outPrMd = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--out-evidence-zip') {
      outEvidenceZip = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    throw new Error(`Unknown browser option "${arg}".`);
  }

  if (!target) {
    throw new Error('Missing target URL or HTML file for "browser <url-or-file>".');
  }

  return {
    mode: 'browser',
    target,
    engine,
    viewportWidth,
    viewportHeight,
    runAxe,
    ...(runMatrix ? { runMatrix } : {}),
    ...(runDynamicStates ? { runDynamicStates } : {}),
    ...(captureAxTree ? { captureAxTree } : {}),
    ...(storageStatePath ? { storageStatePath } : {}),
    ...(Object.keys(extraHttpHeaders).length > 0 ? { extraHttpHeaders } : {}),
    maxErrors,
    ...(captureStatesDir ? { captureStatesDir } : {}),
    ...(maxWarnings !== undefined ? { maxWarnings } : {}),
    ...(minScore !== undefined ? { minScore } : {}),
    ...(includeAAA !== undefined ? { includeAAA } : {}),
    ...(locale ? { locale } : {}),
    ...(profile ? { profile } : {}),
    ...(outHtml ? { outHtml } : {}),
    ...(outJson ? { outJson } : {}),
    ...(outSarif ? { outSarif } : {}),
    ...(outVpat ? { outVpat } : {}),
    ...(outEarl ? { outEarl } : {}),
    ...(outPrMd ? { outPrMd } : {}),
    ...(outEvidenceZip ? { outEvidenceZip } : {}),
  };
}

function parseVisualDiffArgs(rest: string[]): ParsedVisualDiffCommand {
  const positional: string[] = [];
  let maxDiffRatio = 0.01;
  let outDiffDir: string | undefined;
  let outJson: string | undefined;

  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i];
    if (!arg.startsWith('--')) {
      positional.push(arg);
      continue;
    }
    if (arg === '--max-diff-ratio') {
      maxDiffRatio = parseFloatArg(requireFlagValue(rest, i, arg), arg, 0, 1);
      i += 1;
      continue;
    }
    if (arg === '--out-diff-dir') {
      outDiffDir = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--out-json') {
      outJson = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    throw new Error(`Unknown visual-diff option "${arg}".`);
  }

  if (positional.length !== 2) {
    throw new Error(
      `Expected "visual-diff <baseline-dir> <current-dir> [options]". Found ${positional.length} positional args.`,
    );
  }

  return {
    mode: 'visual-diff',
    baselineDir: positional[0],
    currentDir: positional[1],
    maxDiffRatio,
    ...(outDiffDir ? { outDiffDir } : {}),
    ...(outJson ? { outJson } : {}),
  };
}

function parseScreenReaderArgs(rest: string[]): ParsedScreenReaderCommand {
  let filePath = '';
  let engine: ScreenReaderEngineName = 'dom';
  let maxSteps = 25;
  let outJson: string | undefined;

  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i];
    if (!arg.startsWith('--') && !filePath) {
      filePath = arg;
      continue;
    }
    if (arg === '--engine') {
      const val = requireFlagValue(rest, i, arg).toLowerCase();
      if (val !== 'dom' && val !== 'virtual' && val !== 'nvda' && val !== 'voiceover') {
        throw new Error(
          `Invalid sr-test engine "${val}". Expected dom, virtual, nvda, or voiceover.`,
        );
      }
      engine = val;
      i += 1;
      continue;
    }
    if (arg === '--max-steps') {
      maxSteps = Math.max(1, parseNonNegativeIntArg(requireFlagValue(rest, i, arg), arg));
      i += 1;
      continue;
    }
    if (arg === '--out-json') {
      outJson = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    throw new Error(`Unknown sr-test option "${arg}".`);
  }

  if (!filePath) {
    throw new Error('Missing HTML file path for "sr-test <file.html>".');
  }

  return {
    mode: 'sr-test',
    filePath,
    engine,
    maxSteps,
    ...(outJson ? { outJson } : {}),
  };
}

/**
 * Faz o parsing e valida os argumentos de linha de comando para todos os subcomandos da CLI.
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
  if (subcommand === 'pdf') {
    return parsePdfArgs(argv.slice(1));
  }
  if (subcommand === 'browser') {
    return parseBrowserArgs(argv.slice(1));
  }
  if (subcommand === 'visual-diff') {
    return parseVisualDiffArgs(argv.slice(1));
  }
  if (subcommand === 'sr-test') {
    return parseScreenReaderArgs(argv.slice(1));
  }
  if (subcommand === 'states') {
    return parseStatesArgs(argv.slice(1));
  }
  if (subcommand === 'office') {
    return parseOfficeArgs(argv.slice(1));
  }
  if (subcommand === 'email') {
    return parseEmailArgs(argv.slice(1));
  }
  if (subcommand === 'lint') {
    return parseLintArgs(argv.slice(1));
  }
  if (subcommand === 'usability-guide') {
    return parseUsabilityGuideArgs(argv.slice(1));
  }
  if (subcommand === 'captions') {
    return parseCaptionsArgs(argv.slice(1));
  }
  if (subcommand === 'tokens') {
    return parseTokensArgs(argv.slice(1));
  }
  if (subcommand === 'journey') {
    return parseJourneyArgs(argv.slice(1));
  }
  if (subcommand === 'diagnostics') {
    return parseDiagnosticsArgs(argv.slice(1));
  }
  if (subcommand !== 'audit') {
    throw new Error(
      `Unknown subcommand "${String(subcommand)}". Expected "audit", "compare", "crawl", "trend", "catalog", "pdf", "browser", "visual-diff", "sr-test", "states", "office", "email", "lint", "usability-guide", "captions", "tokens", "journey", or "diagnostics".`,
    );
  }

  const rest = argv.slice(1);
  let filePath = '';
  let url = 'https://local.audit/index.html';
  let maxErrors = 0;
  let maxWarnings: number | undefined;
  let minScore: number | undefined;
  let minGrade: AccessibilityGrade | undefined;
  let maxByCategory: Partial<Record<AuditCategory, number>> | undefined;
  let maxByRule: Record<string, number> | undefined;
  let maxByLevel: Partial<Record<WcagLevel, number>> | undefined;
  let ignoredRuleIds: string[] = [];
  let excludedSelectors: string[] | undefined;
  let baselinePath: string | undefined;
  let updateBaselinePath: string | undefined;
  let configPath: string | undefined;
  let failOnNew = false;
  let failOnlyOnNewIssues: boolean | undefined;
  let onlyCertain: boolean | undefined;
  let includeAAA: boolean | undefined;
  let locale: ReportLocale | undefined;
  let profile: ComplianceProfileId | undefined;
  let outHtml: string | undefined;
  let outJson: string | undefined;
  let outCsv: string | undefined;
  let outSarif: string | undefined;
  let outVpat: string | undefined;
  let outEarl: string | undefined;
  let outPrMd: string | undefined;
  let outEvidenceZip: string | undefined;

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
    if (arg === '--baseline-only') {
      failOnlyOnNewIssues = true;
      continue;
    }
    if (arg === '--only-certain') {
      onlyCertain = true;
      continue;
    }
    if (arg === '--include-aaa') {
      includeAAA = true;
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
    if (arg === '--min-score') {
      minScore = parseFloatArg(requireFlagValue(rest, i, arg), arg, 0, 100);
      i += 1;
      continue;
    }
    if (arg === '--min-grade') {
      const g = requireFlagValue(rest, i, arg).toUpperCase();
      if (g !== 'A' && g !== 'B' && g !== 'C' && g !== 'D' && g !== 'F') {
        throw new Error(`Invalid minGrade "${g}". Expected A, B, C, D, or F.`);
      }
      minGrade = g;
      i += 1;
      continue;
    }
    if (arg === '--max-by-category') {
      maxByCategory = parseBudgetPairs(
        requireFlagValue(rest, i, arg),
        arg,
        new Set<AuditCategory>(['keyboard', 'contrast', 'screen-reader', 'plain-language']),
      ) as Partial<Record<AuditCategory, number>>;
      i += 1;
      continue;
    }
    if (arg === '--max-by-rule') {
      maxByRule = parseBudgetPairs(requireFlagValue(rest, i, arg), arg);
      i += 1;
      continue;
    }
    if (arg === '--max-by-level') {
      maxByLevel = parseBudgetPairs(
        requireFlagValue(rest, i, arg),
        arg,
        new Set<WcagLevel>(['A', 'AA', 'AAA']),
      ) as Partial<Record<WcagLevel, number>>;
      i += 1;
      continue;
    }
    if (arg === '--locale') {
      locale = normalizeLocale(requireFlagValue(rest, i, arg));
      i += 1;
      continue;
    }
    if (arg === '--profile') {
      profile = parseProfileArg(requireFlagValue(rest, i, arg));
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
    if (arg === '--out-earl') {
      outEarl = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--out-pr-md') {
      outPrMd = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--out-evidence-zip') {
      outEvidenceZip = requireFlagValue(rest, i, arg);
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
    ...(minScore !== undefined ? { minScore } : {}),
    ...(minGrade !== undefined ? { minGrade } : {}),
    ...(maxByCategory ? { maxByCategory } : {}),
    ...(maxByRule ? { maxByRule } : {}),
    ...(maxByLevel ? { maxByLevel } : {}),
    ignoredRuleIds,
    ...(excludedSelectors ? { excludedSelectors } : {}),
    baselinePath,
    ...(updateBaselinePath ? { updateBaselinePath } : {}),
    ...(configPath ? { configPath } : {}),
    failOnNew,
    ...(failOnlyOnNewIssues !== undefined ? { failOnlyOnNewIssues } : {}),
    ...(onlyCertain !== undefined ? { onlyCertain } : {}),
    ...(includeAAA !== undefined ? { includeAAA } : {}),
    ...(locale ? { locale } : {}),
    ...(profile ? { profile } : {}),
    outHtml,
    outJson,
    outCsv,
    ...(outSarif ? { outSarif } : {}),
    ...(outVpat ? { outVpat } : {}),
    ...(outEarl ? { outEarl } : {}),
    ...(outPrMd ? { outPrMd } : {}),
    ...(outEvidenceZip ? { outEvidenceZip } : {}),
  };
}

/**
 * Audita uma string HTML em ambiente JSDOM isolado e avalia os critérios do gate de CI/CD.
 */
export function auditHtmlContent(
  html: string,
  url: string,
  gateOptions: AuditGateOptions & Pick<AuditRunOptions, 'includeAAA' | 'profile'> = {},
): { report: AuditReport; gate: AuditGateResult } {
  const dom = new JSDOM(html, { url });
  try {
    const report = runAccessibilityAudit(
      dom.window.document,
      dom.window as unknown as Window,
      undefined,
      {
        excludedSelectors: gateOptions.excludedSelectors,
        includeAAA: gateOptions.includeAAA,
        profile: gateOptions.profile,
      },
    );
    const gate = evaluateAuditGate(report, gateOptions);
    return { report, gate };
  } finally {
    dom.window.close();
  }
}

async function writeReportOutput(targetPath: string, content: string | Uint8Array): Promise<void> {
  const resolved = resolve(targetPath);
  await mkdir(dirname(resolved), { recursive: true });
  await writeFile(resolved, content);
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
    ...(cmd.minScore !== undefined ? { minScore: cmd.minScore } : {}),
    ...(cmd.minGrade !== undefined ? { minGrade: cmd.minGrade } : {}),
    ...(cmd.maxByCategory ? { maxByCategory: cmd.maxByCategory } : {}),
    ...(cmd.maxByRule ? { maxByRule: cmd.maxByRule } : {}),
    ...(cmd.maxByLevel ? { maxByLevel: cmd.maxByLevel } : {}),
    ...(rawArgv.includes('--url') ? { url: cmd.url } : {}),
    ...(rawArgv.includes('--fail-on-new') ? { failOnNew: cmd.failOnNew } : {}),
    ...(cmd.failOnlyOnNewIssues !== undefined
      ? { failOnlyOnNewIssues: cmd.failOnlyOnNewIssues }
      : {}),
    ...(cmd.onlyCertain !== undefined ? { onlyCertain: cmd.onlyCertain } : {}),
    ...(cmd.includeAAA !== undefined ? { includeAAA: cmd.includeAAA } : {}),
    ...(cmd.locale !== undefined ? { locale: cmd.locale } : {}),
    ...(cmd.profile !== undefined ? { profile: cmd.profile } : {}),
    ...(cmd.ignoredRuleIds.length > 0 ? { ignoredRuleIds: cmd.ignoredRuleIds } : {}),
    ...(cmd.excludedSelectors ? { excludedSelectors: cmd.excludedSelectors } : {}),
  };
  return mergeAuditConfig(fileConfig, cliOverrides);
}

async function writeAuditArtifactOutputs(
  report: AuditReport,
  gate: AuditGateResult,
  outs: {
    outHtml?: string;
    outJson?: string;
    outCsv?: string;
    outSarif?: string;
    outVpat?: string;
    outEarl?: string;
    outPrMd?: string;
    outEvidenceZip?: string;
    updateBaselinePath?: string;
    baselineReport?: AuditReport;
  },
  exportOptions: ReportExportOptions,
): Promise<void> {
  if (outs.outHtml) {
    await writeReportOutput(outs.outHtml, serializeReportToHtml(report, exportOptions));
  }
  if (outs.outJson) {
    await writeReportOutput(outs.outJson, serializeReportToJson(report));
  }
  if (outs.outCsv) {
    await writeReportOutput(outs.outCsv, serializeReportToCsv(report));
  }
  if (outs.outSarif) {
    await writeReportOutput(outs.outSarif, serializeReportToSarif(report));
  }
  if (outs.outVpat) {
    await writeReportOutput(
      outs.outVpat,
      serializeReportToVpatMarkdown(report, undefined, exportOptions),
    );
  }
  if (outs.outEarl) {
    await writeReportOutput(outs.outEarl, serializeReportToEarlJsonLd(report, exportOptions));
  }
  if (outs.outPrMd) {
    await writeReportOutput(
      outs.outPrMd,
      formatMarkdownPrSummary(report, gate, {
        ...exportOptions,
        baselineReport: outs.baselineReport,
      }),
    );
  }
  if (outs.outEvidenceZip) {
    await writeReportOutput(outs.outEvidenceZip, buildAuditEvidenceZip(report, exportOptions));
  }
  if (outs.updateBaselinePath) {
    await writeReportOutput(outs.updateBaselinePath, serializeReportToJson(report));
  }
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

  const exportOptions: ReportExportOptions = {
    locale: merged.locale ?? cmd.locale ?? 'pt-BR',
    profile: merged.profile ?? cmd.profile ?? 'emag-3.1',
    includeAAA: merged.includeAAA ?? cmd.includeAAA,
  };

  const { report, gate } = auditHtmlContent(html, merged.url ?? cmd.url, {
    maxErrors: merged.maxErrors ?? cmd.maxErrors,
    maxWarnings: merged.maxWarnings ?? cmd.maxWarnings,
    minScore: merged.minScore ?? cmd.minScore,
    minGrade: merged.minGrade ?? cmd.minGrade,
    maxByCategory: merged.maxByCategory ?? cmd.maxByCategory,
    maxByRule: merged.maxByRule ?? cmd.maxByRule,
    maxByLevel: merged.maxByLevel ?? cmd.maxByLevel,
    ignoredRuleIds: merged.ignoredRuleIds ?? cmd.ignoredRuleIds,
    excludedSelectors: merged.excludedSelectors ?? cmd.excludedSelectors,
    baselineReport,
    failOnNewIssues: merged.failOnNew ?? cmd.failOnNew,
    failOnlyOnNewIssues: merged.failOnlyOnNewIssues ?? cmd.failOnlyOnNewIssues,
    suppressions: merged.suppressions ?? fileConfig.suppressions,
    onlyCertain: merged.onlyCertain ?? cmd.onlyCertain,
    includeAAA: exportOptions.includeAAA,
    profile: exportOptions.profile,
  });

  await writeAuditArtifactOutputs(
    report,
    gate,
    {
      outHtml: cmd.outHtml,
      outJson: cmd.outJson,
      outCsv: cmd.outCsv,
      outSarif: cmd.outSarif,
      outVpat: cmd.outVpat,
      outEarl: cmd.outEarl,
      outPrMd: cmd.outPrMd,
      outEvidenceZip: cmd.outEvidenceZip,
      updateBaselinePath: cmd.updateBaselinePath,
      baselineReport,
    },
    exportOptions,
  );

  console.log(formatCiSummary(report, gate, exportOptions.locale));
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

async function runTrendSubcommand(cmd: ParsedTrendCommand): Promise<number> {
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

async function runCatalogSubcommand(cmd: ParsedCatalogCommand): Promise<number> {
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

async function runPdfSubcommand(cmd: ParsedPdfCommand): Promise<number> {
  const bytes = new Uint8Array(await readFile(resolve(cmd.filePath)));
  const pdfReport = auditPdfBuffer(bytes, cmd.filePath);
  const errors = pdfReport.issues.filter((i) => i.severity === 'error').length;

  if (cmd.outJson) {
    await writeReportOutput(cmd.outJson, JSON.stringify(pdfReport, null, 2));
  }
  if (cmd.outSarif) {
    const pseudoReport: AuditReport = {
      url: `pdf://${cmd.filePath}`,
      pageTitle: pdfReport.documentTitle || cmd.filePath,
      documentLang: pdfReport.documentLang || '(não definido)',
      auditedAtIso: new Date().toISOString(),
      summary: {
        totalIssues: pdfReport.issues.length,
        errorCount: errors,
        warningCount: pdfReport.issues.length - errors,
        keyboardIssuesCount: 0,
        contrastIssuesCount: 0,
        screenReaderIssuesCount: pdfReport.issues.length,
        totalFocusableElements: 0,
        totalContrastChecks: 0,
        passedContrastChecks: 0,
        totalScreenReaderItems: 0,
        meetsMinimumWcagAPlusContrast: errors === 0,
        accessibilityScore: pdfReport.score,
      },
      issues: pdfReport.issues,
      keyboardStops: [],
      contrastMeasurements: [],
      screenReaderItems: [],
    };
    await writeReportOutput(cmd.outSarif, serializeReportToSarif(pseudoReport));
  }

  console.log(
    `PDF ${pdfReport.sourceName} (v${pdfReport.pdfVersion}): Nota=${pdfReport.score.score}/100 (${pdfReport.score.grade}) | Tagged=${pdfReport.isTagged} | PDF/UA=${pdfReport.isPdfUaCandidate} | Erros=${errors}`,
  );
  return errors > cmd.maxErrors ? 1 : 0;
}

async function runBrowserSubcommand(cmd: ParsedBrowserCommand): Promise<number> {
  const exportOptions: ReportExportOptions = {
    locale: cmd.locale ?? 'pt-BR',
    profile: cmd.profile ?? 'emag-3.1',
    includeAAA: cmd.includeAAA,
  };
  if (cmd.runMatrix) {
    const matrix = await runBrowserPreferenceMatrix(cmd.target, {
      engine: cmd.engine,
      auditOptions: {
        includeAAA: cmd.includeAAA,
        profile: cmd.profile,
      },
    });
    if (cmd.outJson) {
      await writeReportOutput(cmd.outJson, JSON.stringify(matrix, null, 2));
    }
    console.log(
      `Browser Preference Matrix (${matrix.entries.length} modos): exclusivos=${matrix.totalUniqueExclusiveIssues} | ${matrix.passed ? 'PASS' : 'FAIL'}`,
    );
    return matrix.passed ? 0 : 1;
  }

  const result = await runRealBrowserAudit(cmd.target, {
    engine: cmd.engine,
    viewport: { width: cmd.viewportWidth, height: cmd.viewportHeight },
    runAxe: cmd.runAxe,
    runDynamicStates: cmd.runDynamicStates,
    captureAxTree: cmd.captureAxTree,
    storageStatePath: cmd.storageStatePath,
    extraHttpHeaders: cmd.extraHttpHeaders,
    captureStatesDir: cmd.captureStatesDir,
    auditOptions: {
      includeAAA: cmd.includeAAA,
      profile: cmd.profile,
    },
    gateOptions: {
      maxErrors: cmd.maxErrors,
      maxWarnings: cmd.maxWarnings,
      minScore: cmd.minScore,
    },
  });

  await writeAuditArtifactOutputs(
    result.report,
    result.gate,
    {
      outHtml: cmd.outHtml,
      outJson: cmd.outJson,
      outSarif: cmd.outSarif,
      outVpat: cmd.outVpat,
      outEarl: cmd.outEarl,
      outPrMd: cmd.outPrMd,
      outEvidenceZip: cmd.outEvidenceZip,
    },
    exportOptions,
  );

  console.log(formatCiSummary(result.report, result.gate, exportOptions.locale));
  if (result.axeCrossCheck) {
    console.log(
      `axe-core cross-check: ambos=${result.axeCrossCheck.bothDetected.length}, apenas interno=${result.axeCrossCheck.onlyInternal.length}, apenas axe=${result.axeCrossCheck.onlyAxe.length}`,
    );
  }
  if (result.axTreeCrossCheck) {
    console.log(`AXTree CDP: ${result.axTreeCrossCheck.agreementSummary}`);
  }
  return result.gate.passed ? 0 : 1;
}

async function runVisualDiffSubcommand(cmd: ParsedVisualDiffCommand): Promise<number> {
  const inputs: VisualStateComparisonInput[] = [];
  for (const state of VISUAL_REGRESSION_STATES) {
    const basePath = resolve(cmd.baselineDir, `${state}.png`);
    const currPath = resolve(cmd.currentDir, `${state}.png`);
    if (!existsSync(basePath) && !existsSync(currPath)) {
      continue;
    }
    inputs.push({
      state,
      baselinePath: basePath,
      currentPath: currPath,
      ...(cmd.outDiffDir ? { diffPath: resolve(cmd.outDiffDir, `${state}.diff.png`) } : {}),
      ...(existsSync(basePath) ? { baselinePng: new Uint8Array(await readFile(basePath)) } : {}),
      ...(existsSync(currPath) ? { currentPng: new Uint8Array(await readFile(currPath)) } : {}),
    });
  }

  const { report, diffPngByState } = evaluateVisualRegression(inputs, cmd.maxDiffRatio);
  if (cmd.outDiffDir) {
    for (const [state, bytes] of diffPngByState.entries()) {
      await writeReportOutput(resolve(cmd.outDiffDir, `${state}.diff.png`), bytes);
    }
  }
  if (cmd.outJson) {
    await writeReportOutput(cmd.outJson, JSON.stringify(report, null, 2));
  }

  console.log(
    `Visual Diff: ${report.passed ? '[PASS]' : '[FAIL]'} ${report.states.length} estado(s), ${report.failedStatesCount} falha(s) (limite ${(report.maxDiffRatio * 100).toFixed(2)}%)`,
  );
  return report.passed ? 0 : 1;
}

async function runScreenReaderSubcommand(cmd: ParsedScreenReaderCommand): Promise<number> {
  const html = await readFile(resolve(cmd.filePath), 'utf8');
  const journey = await runScreenReaderAuditOnHtml(html, {
    engine: cmd.engine,
    maxSteps: cmd.maxSteps,
  });

  if (cmd.outJson) {
    await writeReportOutput(cmd.outJson, JSON.stringify(journey, null, 2));
  }
  console.log(
    `Screen Reader (${journey.engine}): ${journey.passed ? '[PASS]' : '[FAIL]'} ${journey.spokenPhraseLog.length} fala(s) registrada(s)`,
  );
  return journey.passed ? 0 : 1;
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
  } else if (parsed.mode === 'catalog') {
    exitCode = await runCatalogSubcommand(parsed);
  } else if (parsed.mode === 'pdf') {
    exitCode = await runPdfSubcommand(parsed);
  } else if (parsed.mode === 'browser') {
    exitCode = await runBrowserSubcommand(parsed);
  } else if (parsed.mode === 'visual-diff') {
    exitCode = await runVisualDiffSubcommand(parsed);
  } else if (parsed.mode === 'sr-test') {
    exitCode = await runScreenReaderSubcommand(parsed);
  } else if (parsed.mode === 'states') {
    exitCode = await runStatesSubcommand(parsed);
  } else if (parsed.mode === 'office') {
    exitCode = await runOfficeSubcommand(parsed);
  } else if (parsed.mode === 'email') {
    exitCode = await runEmailSubcommand(parsed);
  } else if (parsed.mode === 'lint') {
    exitCode = await runLintSubcommand(parsed);
  } else if (parsed.mode === 'captions') {
    exitCode = await runCaptionsSubcommand(parsed);
  } else if (parsed.mode === 'tokens') {
    exitCode = await runTokensSubcommand(parsed);
  } else if (parsed.mode === 'journey') {
    exitCode = await runJourneySubcommand(parsed);
  } else if (parsed.mode === 'diagnostics') {
    exitCode = await runDiagnosticsSubcommand(parsed);
  } else {
    exitCode = await runUsabilityGuideSubcommand(parsed);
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
