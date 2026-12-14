import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { auditCaptionTrack } from '../src/analyzers/caption-track-validator';
import {
  auditDesignTokenContrast,
  parseDesignTokensFromCss,
  parseDesignTokensFromJson,
} from '../src/analyzers/design-token-auditor';
import { serializeReportToJson, serializeReportToSarif } from '../src/exporters/report-exporter';
import { AuditIssue, AuditReport, ComplianceProfileId } from '../src/types/audit';
import { BrowserEngineName } from './browser-audit-runner';
import { parseBrowserJourneyDefinition, runBrowserJourneyAudit } from './browser-journey-runner';

export interface ParsedCaptionsCommand {
  mode: 'captions';
  filePath: string;
  maxErrors: number;
  outJson?: string;
  outSarif?: string;
}

export interface ParsedTokensCommand {
  mode: 'tokens';
  filePath: string;
  minRatio: number;
  maxErrors: number;
  outJson?: string;
}

export interface ParsedJourneyCommand {
  mode: 'journey';
  filePath: string;
  engine: BrowserEngineName;
  storageStatePath?: string;
  maxErrors: number;
  includeAAA?: boolean;
  profile?: ComplianceProfileId;
  outJson?: string;
}

function requireVal(argv: string[], index: number, flag: string): string {
  const next = argv[index + 1];
  if (!next || next.startsWith('--')) {
    throw new Error(`Missing value for flag "${flag}".`);
  }
  return next;
}

function parseIntArg(raw: string, flag: string): number {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    throw new Error(`Invalid integer "${raw}" for ${flag}.`);
  }
  return parseInt(trimmed, 10);
}

function parseRatioArg(raw: string, flag: string): number {
  const val = Number(raw.trim());
  if (Number.isNaN(val) || val < 1 || val > 21) {
    throw new Error(`Invalid contrast ratio "${raw}" for ${flag}. Expected 1..21.`);
  }
  return val;
}

async function writeTextOut(targetPath: string, content: string): Promise<void> {
  const resolved = resolve(targetPath);
  await mkdir(dirname(resolved), { recursive: true });
  await writeFile(resolved, content, 'utf8');
}

function buildCaptionSarifReport(
  sourceName: string,
  issues: AuditIssue[],
  score: AuditReport['summary']['accessibilityScore'],
): AuditReport {
  const errors = issues.filter((i) => i.severity === 'error').length;
  return {
    url: `captions://${sourceName}`,
    pageTitle: sourceName,
    documentLang: 'pt-BR',
    auditedAtIso: new Date().toISOString(),
    summary: {
      totalIssues: issues.length,
      errorCount: errors,
      warningCount: issues.length - errors,
      keyboardIssuesCount: 0,
      contrastIssuesCount: 0,
      screenReaderIssuesCount: issues.length,
      totalFocusableElements: 0,
      totalContrastChecks: 0,
      passedContrastChecks: 0,
      totalScreenReaderItems: 0,
      meetsMinimumWcagAPlusContrast: errors === 0,
      accessibilityScore: score,
    },
    issues,
    keyboardStops: [],
    contrastMeasurements: [],
    screenReaderItems: [],
  };
}

export function parseCaptionsArgs(rest: string[]): ParsedCaptionsCommand {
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
      maxErrors = parseIntArg(requireVal(rest, i, arg), arg);
      i += 1;
      continue;
    }
    if (arg === '--out-json') {
      outJson = requireVal(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--out-sarif') {
      outSarif = requireVal(rest, i, arg);
      i += 1;
      continue;
    }
    throw new Error(`Unknown captions option "${arg}".`);
  }

  if (!filePath) {
    throw new Error('Missing subtitle file path for "captions <file.vtt|srt>".');
  }
  return {
    mode: 'captions',
    filePath,
    maxErrors,
    ...(outJson ? { outJson } : {}),
    ...(outSarif ? { outSarif } : {}),
  };
}

export function parseTokensArgs(rest: string[]): ParsedTokensCommand {
  let filePath = '';
  let minRatio = 4.5;
  let maxErrors = 0;
  let outJson: string | undefined;

  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i];
    if (!arg.startsWith('--') && !filePath) {
      filePath = arg;
      continue;
    }
    if (arg === '--min-ratio') {
      minRatio = parseRatioArg(requireVal(rest, i, arg), arg);
      i += 1;
      continue;
    }
    if (arg === '--max-errors') {
      maxErrors = parseIntArg(requireVal(rest, i, arg), arg);
      i += 1;
      continue;
    }
    if (arg === '--out-json') {
      outJson = requireVal(rest, i, arg);
      i += 1;
      continue;
    }
    throw new Error(`Unknown tokens option "${arg}".`);
  }

  if (!filePath) {
    throw new Error('Missing tokens file path for "tokens <file.css|json>".');
  }
  return {
    mode: 'tokens',
    filePath,
    minRatio,
    maxErrors,
    ...(outJson ? { outJson } : {}),
  };
}

export function parseJourneyArgs(rest: string[]): ParsedJourneyCommand {
  let filePath = '';
  let engine: BrowserEngineName = 'playwright';
  let storageStatePath: string | undefined;
  let maxErrors = 0;
  let includeAAA: boolean | undefined;
  let profile: ComplianceProfileId | undefined;
  let outJson: string | undefined;

  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i];
    if (!arg.startsWith('--') && !filePath) {
      filePath = arg;
      continue;
    }
    if (arg === '--engine') {
      const val = requireVal(rest, i, arg).toLowerCase();
      if (val !== 'playwright' && val !== 'puppeteer') {
        throw new Error(`Invalid browser engine "${val}". Expected "playwright" or "puppeteer".`);
      }
      engine = val;
      i += 1;
      continue;
    }
    if (arg === '--storage-state') {
      storageStatePath = requireVal(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--max-errors') {
      maxErrors = parseIntArg(requireVal(rest, i, arg), arg);
      i += 1;
      continue;
    }
    if (arg === '--include-aaa') {
      includeAAA = true;
      continue;
    }
    if (arg === '--profile') {
      profile = requireVal(rest, i, arg).trim() as ComplianceProfileId;
      i += 1;
      continue;
    }
    if (arg === '--out-json') {
      outJson = requireVal(rest, i, arg);
      i += 1;
      continue;
    }
    throw new Error(`Unknown journey option "${arg}".`);
  }

  if (!filePath) {
    throw new Error('Missing journey JSON path for "journey <journey.json>".');
  }
  return {
    mode: 'journey',
    filePath,
    engine,
    ...(storageStatePath ? { storageStatePath } : {}),
    maxErrors,
    ...(includeAAA !== undefined ? { includeAAA } : {}),
    ...(profile ? { profile } : {}),
    ...(outJson ? { outJson } : {}),
  };
}

export async function runCaptionsSubcommand(cmd: ParsedCaptionsCommand): Promise<number> {
  const raw = await readFile(resolve(cmd.filePath), 'utf8');
  const report = auditCaptionTrack(raw, cmd.filePath);
  const errors = report.issues.filter((i) => i.severity === 'error').length;

  if (cmd.outJson) {
    await writeTextOut(cmd.outJson, JSON.stringify(report, null, 2));
  }
  if (cmd.outSarif) {
    await writeTextOut(
      cmd.outSarif,
      serializeReportToSarif(buildCaptionSarifReport(cmd.filePath, report.issues, report.score)),
    );
  }

  console.log(
    `Legendas ${report.format.toUpperCase()} (${report.sourceName}): ${report.cueCount} cue(s) | CPS médio=${report.averageCps} | Nota=${report.score.score}/100 (${report.score.grade}) | Erros=${errors} | Avisos=${report.issues.length - errors}`,
  );
  return errors > cmd.maxErrors ? 1 : 0;
}

export async function runTokensSubcommand(cmd: ParsedTokensCommand): Promise<number> {
  const raw = await readFile(resolve(cmd.filePath), 'utf8');
  const tokens = cmd.filePath.toLowerCase().endsWith('.json')
    ? parseDesignTokensFromJson(raw)
    : parseDesignTokensFromCss(raw);
  const report = auditDesignTokenContrast(tokens, { minRatio: cmd.minRatio });

  if (cmd.outJson) {
    await writeTextOut(cmd.outJson, JSON.stringify(report, null, 2));
  }

  console.log(
    `Design Tokens (${cmd.filePath}): ${report.tokensCount} token(s) | ${report.pairsChecked} par(es) avaliado(s) | Falhas=${report.failuresCount}`,
  );
  return report.failuresCount > cmd.maxErrors ? 1 : 0;
}

export async function runJourneySubcommand(cmd: ParsedJourneyCommand): Promise<number> {
  const rawJson = await readFile(resolve(cmd.filePath), 'utf8');
  const journey = parseBrowserJourneyDefinition(rawJson);
  const report = await runBrowserJourneyAudit(journey, {
    engine: cmd.engine,
    storageStatePath: cmd.storageStatePath,
    auditOptions: {
      includeAAA: cmd.includeAAA,
      profile: cmd.profile,
    },
  });

  if (cmd.outJson) {
    const clean = {
      ...report,
      steps: report.steps.map((step) => ({
        ...step,
        report: JSON.parse(serializeReportToJson(step.report)),
      })),
    };
    await writeTextOut(cmd.outJson, JSON.stringify(clean, null, 2));
  }

  console.log(
    `Jornada "${report.journeyName}": ${report.auditedStepsCount} etapa(s) auditada(s) | Nota média=${report.averageScore}/100 | Erros=${report.totalErrors} | Avisos=${report.totalWarnings}`,
  );
  return report.totalErrors > cmd.maxErrors ? 1 : 0;
}
