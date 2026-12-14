import { statSync } from 'node:fs';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { JSDOM } from 'jsdom';
import { runDynamicStateAudit } from '../src/analyzers/dynamic-state-auditor';
import { auditHtmlEmail } from '../src/analyzers/email-accessibility-analyzer';
import { auditOfficeDocumentBuffer } from '../src/analyzers/office-document-analyzer';
import {
  autoFixMarkupSource,
  lintMultipleSources,
  serializeSourceLintToSarif,
} from '../src/analyzers/source-a11y-linter';
import {
  createUserTestingProtocol,
  formatUserTestingProtocolMarkdown,
} from '../src/analyzers/user-testing-session';
import { serializeReportToSarif } from '../src/exporters/report-exporter';
import { AuditIssue, AuditReport } from '../src/types/audit';

export interface ParsedStatesCommand {
  mode: 'states';
  filePath: string;
  maxStates: number;
  outJson?: string;
}

export interface ParsedOfficeCommand {
  mode: 'office';
  filePath: string;
  maxErrors: number;
  outJson?: string;
  outSarif?: string;
}

export interface ParsedEmailCommand {
  mode: 'email';
  filePath: string;
  maxErrors: number;
  outJson?: string;
  outSarif?: string;
}

export interface ParsedLintCommand {
  mode: 'lint';
  targets: string[];
  maxErrors: number;
  ignoredRuleIds: string[];
  fix?: boolean;
  outJson?: string;
  outSarif?: string;
}

export interface ParsedUsabilityGuideCommand {
  mode: 'usability-guide';
  productName: string;
  url: string;
  outMd?: string;
  outJson?: string;
}

const LINT_FILE_PATTERN = /\.(jsx|tsx|vue|svelte|html?|css)$/i;
const IGNORED_DIRS = new Set(['node_modules', '.git', 'dist', 'coverage']);

function requireValue(argv: string[], index: number, flag: string): string {
  const next = argv[index + 1];
  if (!next || next.startsWith('--')) {
    throw new Error(`Missing value for flag "${flag}".`);
  }
  return next;
}

function parseNonNegInt(raw: string, flag: string): number {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) {
    throw new Error(`Invalid integer "${raw}" for ${flag}.`);
  }
  return parseInt(trimmed, 10);
}

async function writeTextOutput(targetPath: string, content: string): Promise<void> {
  const resolved = resolve(targetPath);
  await mkdir(dirname(resolved), { recursive: true });
  await writeFile(resolved, content, 'utf8');
}

function buildPseudoSarifReport(
  url: string,
  title: string,
  lang: string,
  issues: AuditIssue[],
  score: AuditReport['summary']['accessibilityScore'],
): AuditReport {
  const errors = issues.filter((i) => i.severity === 'error').length;
  return {
    url,
    pageTitle: title,
    documentLang: lang,
    auditedAtIso: new Date().toISOString(),
    summary: {
      totalIssues: issues.length,
      errorCount: errors,
      warningCount: issues.length - errors,
      keyboardIssuesCount: issues.filter((i) => i.category === 'keyboard').length,
      contrastIssuesCount: 0,
      screenReaderIssuesCount: issues.filter((i) => i.category === 'screen-reader').length,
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
      maxStates = Math.max(1, parseNonNegInt(requireValue(rest, i, arg), arg));
      i += 1;
      continue;
    }
    if (arg === '--out-json') {
      outJson = requireValue(rest, i, arg);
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

export function parseOfficeArgs(rest: string[]): ParsedOfficeCommand {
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
      maxErrors = parseNonNegInt(requireValue(rest, i, arg), arg);
      i += 1;
      continue;
    }
    if (arg === '--out-json') {
      outJson = requireValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--out-sarif') {
      outSarif = requireValue(rest, i, arg);
      i += 1;
      continue;
    }
    throw new Error(`Unknown office option "${arg}".`);
  }

  if (!filePath) {
    throw new Error('Missing file path for "office <file.docx|xlsx|pptx>".');
  }
  return {
    mode: 'office',
    filePath,
    maxErrors,
    ...(outJson ? { outJson } : {}),
    ...(outSarif ? { outSarif } : {}),
  };
}

export function parseEmailArgs(rest: string[]): ParsedEmailCommand {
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
      maxErrors = parseNonNegInt(requireValue(rest, i, arg), arg);
      i += 1;
      continue;
    }
    if (arg === '--out-json') {
      outJson = requireValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--out-sarif') {
      outSarif = requireValue(rest, i, arg);
      i += 1;
      continue;
    }
    throw new Error(`Unknown email option "${arg}".`);
  }

  if (!filePath) {
    throw new Error('Missing HTML email file path for "email <email.html>".');
  }
  return {
    mode: 'email',
    filePath,
    maxErrors,
    ...(outJson ? { outJson } : {}),
    ...(outSarif ? { outSarif } : {}),
  };
}

export function parseLintArgs(rest: string[]): ParsedLintCommand {
  const targets: string[] = [];
  let maxErrors = 0;
  let ignoredRuleIds: string[] = [];
  let fix = false;
  let outJson: string | undefined;
  let outSarif: string | undefined;

  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i];
    if (!arg.startsWith('--')) {
      targets.push(arg);
      continue;
    }
    if (arg === '--fix') {
      fix = true;
      continue;
    }
    if (arg === '--max-errors') {
      maxErrors = parseNonNegInt(requireValue(rest, i, arg), arg);
      i += 1;
      continue;
    }
    if (arg === '--ignore-rules') {
      ignoredRuleIds = requireValue(rest, i, arg)
        .split(',')
        .map((r) => r.trim())
        .filter(Boolean);
      i += 1;
      continue;
    }
    if (arg === '--out-json') {
      outJson = requireValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--out-sarif') {
      outSarif = requireValue(rest, i, arg);
      i += 1;
      continue;
    }
    throw new Error(`Unknown lint option "${arg}".`);
  }

  if (targets.length === 0) {
    throw new Error('Missing target path(s) for "lint <path...>".');
  }
  return {
    mode: 'lint',
    targets,
    maxErrors,
    ignoredRuleIds,
    ...(fix ? { fix } : {}),
    ...(outJson ? { outJson } : {}),
    ...(outSarif ? { outSarif } : {}),
  };
}

export function parseUsabilityGuideArgs(rest: string[]): ParsedUsabilityGuideCommand {
  let productName = '';
  let url = 'https://portal.exemplo.local/';
  let outMd: string | undefined;
  let outJson: string | undefined;

  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i];
    if (!arg.startsWith('--') && !productName) {
      productName = arg;
      continue;
    }
    if (arg === '--url') {
      url = requireValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--out-md') {
      outMd = requireValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--out-json') {
      outJson = requireValue(rest, i, arg);
      i += 1;
      continue;
    }
    throw new Error(`Unknown usability-guide option "${arg}".`);
  }

  if (!productName) {
    productName = 'Sistema Web';
  }
  return {
    mode: 'usability-guide',
    productName,
    url,
    ...(outMd ? { outMd } : {}),
    ...(outJson ? { outJson } : {}),
  };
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
      await writeTextOutput(cmd.outJson, JSON.stringify(clean, null, 2));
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

export async function runOfficeSubcommand(cmd: ParsedOfficeCommand): Promise<number> {
  const bytes = new Uint8Array(await readFile(resolve(cmd.filePath)));
  const report = auditOfficeDocumentBuffer(bytes, cmd.filePath);
  const errors = report.issues.filter((i) => i.severity === 'error').length;

  if (cmd.outJson) {
    await writeTextOutput(cmd.outJson, JSON.stringify(report, null, 2));
  }
  if (cmd.outSarif) {
    const pseudo = buildPseudoSarifReport(
      `office://${cmd.filePath}`,
      report.documentTitle || cmd.filePath,
      report.documentLang || '(não definido)',
      report.issues,
      report.score,
    );
    await writeTextOutput(cmd.outSarif, serializeReportToSarif(pseudo));
  }

  console.log(
    `Office ${report.format.toUpperCase()} (${report.sourceName}): Nota=${report.score.score}/100 (${report.score.grade}) | Erros=${errors} | Avisos=${report.issues.length - errors}`,
  );
  return errors > cmd.maxErrors ? 1 : 0;
}

export async function runEmailSubcommand(cmd: ParsedEmailCommand): Promise<number> {
  const html = await readFile(resolve(cmd.filePath), 'utf8');
  const dom = new JSDOM(html, { url: 'https://local.email/message.html' });
  try {
    const report = auditHtmlEmail(
      dom.window.document,
      dom.window as unknown as Window,
      cmd.filePath,
    );
    const errors = report.issues.filter((i) => i.severity === 'error').length;

    if (cmd.outJson) {
      await writeTextOutput(cmd.outJson, JSON.stringify(report, null, 2));
    }
    if (cmd.outSarif) {
      const pseudo = buildPseudoSarifReport(
        `email://${cmd.filePath}`,
        report.documentTitle || cmd.filePath,
        report.documentLang || '(não definido)',
        report.issues,
        report.score,
      );
      await writeTextOutput(cmd.outSarif, serializeReportToSarif(pseudo));
    }

    console.log(
      `Email HTML (${report.sourceName}): Nota=${report.score.score}/100 (${report.score.grade}) | Erros=${errors} | Avisos=${report.issues.length - errors}`,
    );
    return errors > cmd.maxErrors ? 1 : 0;
  } finally {
    dom.window.close();
  }
}

async function collectLintFiles(targetPath: string, out: string[]): Promise<void> {
  const resolved = resolve(targetPath);
  const st = statSync(resolved);
  if (st.isFile()) {
    if (LINT_FILE_PATTERN.test(resolved)) {
      out.push(targetPath);
    }
    return;
  }
  if (!st.isDirectory()) {
    return;
  }
  const entries = await readdir(resolved, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (!IGNORED_DIRS.has(entry.name)) {
        await collectLintFiles(join(targetPath, entry.name), out);
      }
      continue;
    }
    if (entry.isFile() && LINT_FILE_PATTERN.test(entry.name)) {
      out.push(join(targetPath, entry.name));
    }
  }
}

export async function runLintSubcommand(cmd: ParsedLintCommand): Promise<number> {
  const filePaths: string[] = [];
  for (const target of cmd.targets) {
    await collectLintFiles(target, filePaths);
  }
  let files = await Promise.all(
    filePaths.map(async (p) => ({
      path: p,
      content: await readFile(resolve(p), 'utf8'),
    })),
  );
  let appliedFixCount = 0;
  if (cmd.fix) {
    const updatedFiles: Array<{ path: string; content: string }> = [];
    for (const f of files) {
      const res = autoFixMarkupSource(f.content, f.path);
      if (res.changed) {
        await writeFile(resolve(f.path), res.fixedCode, 'utf8');
        appliedFixCount += res.appliedFixes.length;
      }
      updatedFiles.push({ path: f.path, content: res.fixedCode });
    }
    files = updatedFiles;
  }
  const report = lintMultipleSources(files, cmd.ignoredRuleIds);

  if (cmd.outJson) {
    await writeTextOutput(cmd.outJson, JSON.stringify(report, null, 2));
  }
  if (cmd.outSarif) {
    await writeTextOutput(cmd.outSarif, serializeSourceLintToSarif(report));
  }

  console.log(
    `Source Lint: ${report.filesScanned} arquivo(s)${cmd.fix ? ` | Auto-fixes=${appliedFixCount}` : ''} | Erros=${report.errorCount} | Avisos=${report.warningCount}`,
  );
  return report.errorCount > cmd.maxErrors ? 1 : 0;
}

export async function runUsabilityGuideSubcommand(
  cmd: ParsedUsabilityGuideCommand,
): Promise<number> {
  const protocol = createUserTestingProtocol(cmd.productName, cmd.url);
  const md = formatUserTestingProtocolMarkdown(protocol);
  if (cmd.outMd) {
    await writeTextOutput(cmd.outMd, md);
  }
  if (cmd.outJson) {
    await writeTextOutput(cmd.outJson, JSON.stringify(protocol, null, 2));
  }
  if (!cmd.outMd && !cmd.outJson) {
    console.log(md);
  }
  return 0;
}
