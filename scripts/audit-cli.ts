import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { runAccessibilityAudit } from '../src/analyzers/audit-runner';
import {
  AuditGateOptions,
  AuditGateResult,
  evaluateAuditGate,
  formatCiSummary,
} from '../src/analyzers/ci-gate';
import { compareAuditReports, parseAuditReportJson } from '../src/exporters/report-comparison';
import {
  serializeReportToCsv,
  serializeReportToHtml,
  serializeReportToJson,
} from '../src/exporters/report-exporter';
import { AuditReport } from '../src/types/audit';

export interface ParsedAuditCommand {
  mode: 'audit';
  filePath: string;
  url: string;
  maxErrors: number;
  maxWarnings?: number;
  ignoredRuleIds: string[];
  baselinePath?: string;
  failOnNew: boolean;
  outHtml?: string;
  outJson?: string;
  outCsv?: string;
}

export interface ParsedCompareCommand {
  mode: 'compare';
  baselinePath: string;
  currentPath: string;
  failOnNew: boolean;
}

export type ParsedCliCommand = ParsedAuditCommand | ParsedCompareCommand;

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

/**
 * Faz o parsing e valida os argumentos de linha de comando para `audit` ou `compare`.
 */
export function parseCliArgs(argv: string[]): ParsedCliCommand {
  const subcommand = argv[0];
  if (subcommand === 'compare') {
    return parseCompareArgs(argv.slice(1));
  }
  if (subcommand !== 'audit') {
    throw new Error(
      `Unknown subcommand "${String(subcommand)}". Expected "audit <file.html> [options]" or "compare <baseline.json> <current.json>".`,
    );
  }

  const rest = argv.slice(1);
  let filePath = '';
  let url = 'https://local.audit/index.html';
  let maxErrors = 0;
  let maxWarnings: number | undefined;
  let ignoredRuleIds: string[] = [];
  let baselinePath: string | undefined;
  let failOnNew = false;
  let outHtml: string | undefined;
  let outJson: string | undefined;
  let outCsv: string | undefined;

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
    if (arg === '--baseline') {
      baselinePath = requireFlagValue(rest, i, arg);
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
    throw new Error(
      `Invalid argument "${arg}". Expected HTML file path and supported --flags (--url, --max-errors, --max-warnings, --ignore-rules, --baseline, --fail-on-new, --out-html, --out-json, --out-csv).`,
    );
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
    baselinePath,
    failOnNew,
    outHtml,
    outJson,
    outCsv,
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
    const report = runAccessibilityAudit(dom.window.document, dom.window as unknown as Window);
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

async function runAuditSubcommand(cmd: ParsedAuditCommand): Promise<number> {
  const html = await readFile(resolve(cmd.filePath), 'utf8');
  const baselineReport = cmd.baselinePath
    ? parseAuditReportJson(await readFile(resolve(cmd.baselinePath), 'utf8'))
    : undefined;

  const { report, gate } = auditHtmlContent(html, cmd.url, {
    maxErrors: cmd.maxErrors,
    maxWarnings: cmd.maxWarnings,
    ignoredRuleIds: cmd.ignoredRuleIds,
    baselineReport,
    failOnNewIssues: cmd.failOnNew,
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

async function main(argv: string[]): Promise<void> {
  const parsed = parseCliArgs(argv);
  const exitCode =
    parsed.mode === 'audit' ? await runAuditSubcommand(parsed) : await runCompareSubcommand(parsed);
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
