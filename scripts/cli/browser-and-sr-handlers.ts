import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { JSDOM } from 'jsdom';
import { mergeAuditConfig, parseAuditConfigJson } from '../../src/analyzers/audit-config';
import { formatCiSummary } from '../../src/analyzers/ci-gate';
import { runDynamicStateAudit } from '../../src/analyzers/dynamic-state-auditor';
import { VISUAL_REGRESSION_STATES } from '../../src/analyzers/visual-regression';
import {
  evaluateVisualRegression,
  VisualStateComparisonInput,
} from '../../src/analyzers/visual-regression-png';
import { serializeReportToJson } from '../../src/exporters/report-exporter';
import {
  ComplianceProfileId,
  ReportExportOptions,
  ReportLocale,
  WebVitalsBudgets,
} from '../../src/types/audit';
import {
  BrowserEngineName,
  runBrowserPreferenceMatrix,
  runRealBrowserAudit,
} from '../browser-audit-runner';
import { parseBrowserJourneyDefinition, runBrowserJourneyAudit } from '../browser-journey-runner';
import { runScreenReaderAuditOnHtml, ScreenReaderEngineName } from '../screen-reader-runner';
import { writeAuditArtifactOutputs } from './audit-command-handler';
import {
  normalizeLocaleArg,
  parseFloatArg,
  parseHeaderArg,
  parseNonNegativeIntArg,
  parseProfileArg,
  requireFlagValue,
  writeReportOutput,
} from './cli-arg-helpers';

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
  collectWebVitals?: boolean;
  networkProfile?: 'default' | 'slow-3g';
  storageStatePath?: string;
  extraHttpHeaders?: Record<string, string>;
  captureStatesDir?: string;
  maxErrors: number;
  maxWarnings?: number;
  minScore?: number;
  minUsabilityScore?: number;
  maxUsabilityIssues?: number;
  minSecurityScore?: number;
  maxSecurityIssues?: number;
  maxTabStops?: number;
  maxCls?: number;
  maxLcpMs?: number;
  maxTransferBytes?: number;
  configPath?: string;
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

export interface ParsedStatesCommand {
  mode: 'states';
  filePath: string;
  maxStates: number;
  outJson?: string;
}

export interface ParsedJourneyCommand {
  mode: 'journey';
  filePath: string;
  engine: BrowserEngineName;
  storageStatePath?: string;
  maxErrors: number;
  maxTabStops?: number;
  includeAAA?: boolean;
  profile?: ComplianceProfileId;
  outJson?: string;
}

export function parseBrowserArgs(rest: string[]): ParsedBrowserCommand {
  let target = '';
  let engine: BrowserEngineName = 'playwright';
  let viewportWidth = 1280;
  let viewportHeight = 800;
  let runAxe = false;
  let runMatrix = false;
  let runDynamicStates = false;
  let captureAxTree = false;
  let collectWebVitals = false;
  let networkProfile: 'default' | 'slow-3g' | undefined;
  let storageStatePath: string | undefined;
  const extraHttpHeaders: Record<string, string> = {};
  let captureStatesDir: string | undefined;
  let maxErrors = 0;
  let maxWarnings: number | undefined;
  let minScore: number | undefined;
  let minUsabilityScore: number | undefined;
  let maxUsabilityIssues: number | undefined;
  let minSecurityScore: number | undefined;
  let maxSecurityIssues: number | undefined;
  let maxTabStops: number | undefined;
  let maxCls: number | undefined;
  let maxLcpMs: number | undefined;
  let maxTransferBytes: number | undefined;
  let configPath: string | undefined;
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
    if (arg === '--max-tab-stops') {
      maxTabStops = parseNonNegativeIntArg(requireFlagValue(rest, i, arg), arg);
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
    if (arg === '--min-usability-score') {
      minUsabilityScore = parseFloatArg(requireFlagValue(rest, i, arg), arg, 0, 100);
      i += 1;
      continue;
    }
    if (arg === '--max-usability-issues') {
      maxUsabilityIssues = parseNonNegativeIntArg(requireFlagValue(rest, i, arg), arg);
      i += 1;
      continue;
    }
    if (arg === '--min-security-score') {
      minSecurityScore = parseFloatArg(requireFlagValue(rest, i, arg), arg, 0, 100);
      i += 1;
      continue;
    }
    if (arg === '--max-security-issues') {
      maxSecurityIssues = parseNonNegativeIntArg(requireFlagValue(rest, i, arg), arg);
      i += 1;
      continue;
    }
    if (arg === '--max-cls') {
      maxCls = parseFloatArg(requireFlagValue(rest, i, arg), arg, 0, 10);
      i += 1;
      continue;
    }
    if (arg === '--max-lcp-ms') {
      maxLcpMs = parseNonNegativeIntArg(requireFlagValue(rest, i, arg), arg);
      i += 1;
      continue;
    }
    if (arg === '--max-transfer-bytes') {
      maxTransferBytes = parseNonNegativeIntArg(requireFlagValue(rest, i, arg), arg);
      i += 1;
      continue;
    }
    if (arg === '--config') {
      configPath = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--web-vitals') {
      collectWebVitals = true;
      continue;
    }
    if (arg === '--network-3g') {
      networkProfile = 'slow-3g';
      collectWebVitals = true;
      continue;
    }
    if (arg === '--include-aaa') {
      includeAAA = true;
      continue;
    }
    if (arg === '--locale') {
      locale = normalizeLocaleArg(requireFlagValue(rest, i, arg));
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
    ...(collectWebVitals ? { collectWebVitals } : {}),
    ...(networkProfile ? { networkProfile } : {}),
    ...(storageStatePath ? { storageStatePath } : {}),
    ...(Object.keys(extraHttpHeaders).length > 0 ? { extraHttpHeaders } : {}),
    maxErrors,
    ...(captureStatesDir ? { captureStatesDir } : {}),
    ...(maxWarnings !== undefined ? { maxWarnings } : {}),
    ...(minScore !== undefined ? { minScore } : {}),
    ...(minUsabilityScore !== undefined ? { minUsabilityScore } : {}),
    ...(maxUsabilityIssues !== undefined ? { maxUsabilityIssues } : {}),
    ...(minSecurityScore !== undefined ? { minSecurityScore } : {}),
    ...(maxSecurityIssues !== undefined ? { maxSecurityIssues } : {}),
    ...(maxTabStops !== undefined ? { maxTabStops } : {}),
    ...(maxCls !== undefined ? { maxCls } : {}),
    ...(maxLcpMs !== undefined ? { maxLcpMs } : {}),
    ...(maxTransferBytes !== undefined ? { maxTransferBytes } : {}),
    ...(configPath ? { configPath } : {}),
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

export function parseVisualDiffArgs(rest: string[]): ParsedVisualDiffCommand {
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

export function parseScreenReaderArgs(rest: string[]): ParsedScreenReaderCommand {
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

export function parseStatesArgs(rest: string[]): ParsedStatesCommand {
  let filePath = '';
  let maxStates = 12;
  let outJson: string | undefined;

  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i];
    if (!arg.startsWith('--') && !filePath) {
      filePath = arg;
      continue;
    }
    if (arg === '--max-states') {
      maxStates = Math.max(1, parseNonNegativeIntArg(requireFlagValue(rest, i, arg), arg));
      i += 1;
      continue;
    }
    if (arg === '--out-json') {
      outJson = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    throw new Error(`Unknown states option "${arg}".`);
  }

  if (!filePath) {
    throw new Error('Missing HTML file path for "states <file.html>".');
  }
  return { mode: 'states', filePath, maxStates, ...(outJson ? { outJson } : {}) };
}

export function parseJourneyArgs(rest: string[]): ParsedJourneyCommand {
  let filePath = '';
  let engine: BrowserEngineName = 'playwright';
  let storageStatePath: string | undefined;
  let maxErrors = 0;
  let maxTabStops: number | undefined;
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
      const val = requireFlagValue(rest, i, arg).toLowerCase();
      if (val !== 'playwright' && val !== 'puppeteer') {
        throw new Error(`Invalid browser engine "${val}". Expected "playwright" or "puppeteer".`);
      }
      engine = val;
      i += 1;
      continue;
    }
    if (arg === '--storage-state') {
      storageStatePath = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--max-errors') {
      maxErrors = parseNonNegativeIntArg(requireFlagValue(rest, i, arg), arg);
      i += 1;
      continue;
    }
    if (arg === '--max-tab-stops') {
      maxTabStops = parseNonNegativeIntArg(requireFlagValue(rest, i, arg), arg);
      i += 1;
      continue;
    }
    if (arg === '--include-aaa') {
      includeAAA = true;
      continue;
    }
    if (arg === '--profile') {
      profile = requireFlagValue(rest, i, arg).trim() as ComplianceProfileId;
      i += 1;
      continue;
    }
    if (arg === '--out-json') {
      outJson = requireFlagValue(rest, i, arg);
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
    ...(maxTabStops !== undefined ? { maxTabStops } : {}),
    ...(includeAAA !== undefined ? { includeAAA } : {}),
    ...(profile ? { profile } : {}),
    ...(outJson ? { outJson } : {}),
  };
}

export async function runBrowserSubcommand(cmd: ParsedBrowserCommand): Promise<number> {
  const fileConfig = cmd.configPath
    ? parseAuditConfigJson(await readFile(resolve(cmd.configPath), 'utf8'))
    : {};
  const cliWebVitalsBudgets: WebVitalsBudgets | undefined =
    cmd.maxCls !== undefined || cmd.maxLcpMs !== undefined || cmd.maxTransferBytes !== undefined
      ? {
          ...(cmd.maxCls !== undefined ? { maxCls: cmd.maxCls } : {}),
          ...(cmd.maxLcpMs !== undefined ? { maxLcpMs: cmd.maxLcpMs } : {}),
          ...(cmd.maxTransferBytes !== undefined ? { maxTransferBytes: cmd.maxTransferBytes } : {}),
        }
      : undefined;
  const merged = mergeAuditConfig(fileConfig, {
    ...(cmd.minScore !== undefined ? { minScore: cmd.minScore } : {}),
    ...(cmd.maxWarnings !== undefined ? { maxWarnings: cmd.maxWarnings } : {}),
    ...(cmd.minUsabilityScore !== undefined ? { minUsabilityScore: cmd.minUsabilityScore } : {}),
    ...(cmd.maxUsabilityIssues !== undefined ? { maxUsabilityIssues: cmd.maxUsabilityIssues } : {}),
    ...(cmd.minSecurityScore !== undefined ? { minSecurityScore: cmd.minSecurityScore } : {}),
    ...(cmd.maxSecurityIssues !== undefined ? { maxSecurityIssues: cmd.maxSecurityIssues } : {}),
    ...(cmd.maxTabStops !== undefined ? { maxTabStops: cmd.maxTabStops } : {}),
    ...(cliWebVitalsBudgets ? { webVitalsBudgets: cliWebVitalsBudgets } : {}),
    ...(cmd.includeAAA !== undefined ? { includeAAA: cmd.includeAAA } : {}),
    ...(cmd.locale ? { locale: cmd.locale } : {}),
    ...(cmd.profile ? { profile: cmd.profile } : {}),
  });

  const exportOptions: ReportExportOptions = {
    locale: merged.locale ?? cmd.locale ?? 'pt-BR',
    profile: merged.profile ?? cmd.profile ?? 'emag-3.1',
    includeAAA: merged.includeAAA ?? cmd.includeAAA,
  };
  if (cmd.runMatrix) {
    const matrix = await runBrowserPreferenceMatrix(cmd.target, {
      engine: cmd.engine,
      auditOptions: {
        includeAAA: exportOptions.includeAAA,
        profile: exportOptions.profile,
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
    collectWebVitals: cmd.collectWebVitals,
    networkProfile: cmd.networkProfile,
    webVitalsBudgets: merged.webVitalsBudgets,
    storageStatePath: cmd.storageStatePath,
    extraHttpHeaders: cmd.extraHttpHeaders,
    captureStatesDir: cmd.captureStatesDir,
    auditOptions: {
      includeAAA: exportOptions.includeAAA,
      profile: exportOptions.profile,
      ignoredRuleIds: merged.ignoredRuleIds,
      excludedSelectors: merged.excludedSelectors,
    },
    gateOptions: {
      maxErrors: cmd.maxErrors,
      maxWarnings: merged.maxWarnings ?? cmd.maxWarnings,
      minScore: merged.minScore ?? cmd.minScore,
      minUsabilityScore: merged.minUsabilityScore ?? cmd.minUsabilityScore,
      maxUsabilityIssues: merged.maxUsabilityIssues ?? cmd.maxUsabilityIssues,
      minSecurityScore: merged.minSecurityScore ?? cmd.minSecurityScore,
      maxSecurityIssues: merged.maxSecurityIssues ?? cmd.maxSecurityIssues,
      maxTabStops: merged.maxTabStops ?? cmd.maxTabStops,
      suppressions: merged.suppressions,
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
  if (result.webVitals) {
    const mb = (result.webVitals.totalTransferBytes / (1024 * 1024)).toFixed(2);
    console.log(
      `Web Vitals (${result.webVitals.networkProfile}): CLS=${result.webVitals.cls} | LCP=${result.webVitals.lcpMs ?? 'N/A'}ms | Peso=${mb}MB`,
    );
    for (const w of result.webVitals.warnings) {
      console.log(`  Aviso: ${w}`);
    }
  }
  return result.gate.passed ? 0 : 1;
}

export async function runVisualDiffSubcommand(cmd: ParsedVisualDiffCommand): Promise<number> {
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

export async function runScreenReaderSubcommand(cmd: ParsedScreenReaderCommand): Promise<number> {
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

export async function runStatesSubcommand(cmd: ParsedStatesCommand): Promise<number> {
  const html = await readFile(resolve(cmd.filePath), 'utf8');
  const dom = new JSDOM(html, { url: 'https://local.states/index.html' });
  try {
    const report = runDynamicStateAudit(dom.window.document, dom.window as unknown as Window, {
      maxStates: cmd.maxStates,
    });
    if (cmd.outJson) {
      const clean = {
        ...report,
        discoveredIssues: report.discoveredIssues.map(({ elementRef: _el, ...rest }) => rest),
        behavioralIssues: report.behavioralIssues.map(({ elementRef: _el, ...rest }) => rest),
      };
      await writeReportOutput(cmd.outJson, JSON.stringify(clean, null, 2));
    }
    console.log(report.summaryMessage);
    const errors = [...report.discoveredIssues, ...report.behavioralIssues].filter(
      (i) => i.severity === 'error',
    ).length;
    return errors > 0 ? 1 : 0;
  } finally {
    dom.window.close();
  }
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
    await writeReportOutput(cmd.outJson, JSON.stringify(clean, null, 2));
  }

  console.log(
    `Jornada "${report.journeyName}": ${report.auditedStepsCount} etapa(s) auditada(s) | Nota média=${report.averageScore}/100 | Erros=${report.totalErrors} | Avisos=${report.totalWarnings}${report.interactionCost ? ` | Max Tabs=${report.interactionCost.maxTabStopsObserved}` : ''}`,
  );
  const tabExceeded =
    cmd.maxTabStops !== undefined &&
    (report.interactionCost?.maxTabStopsObserved ?? 0) > cmd.maxTabStops;
  return report.totalErrors > cmd.maxErrors || tabExceeded ? 1 : 0;
}
