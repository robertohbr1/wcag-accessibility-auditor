import { statSync } from 'node:fs';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { JSDOM } from 'jsdom';
import { auditCaptionTrack } from '../../src/analyzers/caption-track-validator';
import {
  auditDesignTokenContrast,
  parseDesignTokensFromCss,
  parseDesignTokensFromJson,
} from '../../src/analyzers/design-token-auditor';
import { auditHtmlEmail } from '../../src/analyzers/email-accessibility-analyzer';
import { auditOfficeDocumentBuffer } from '../../src/analyzers/office-document-analyzer';
import { auditPdfBuffer } from '../../src/analyzers/pdf-accessibility-analyzer';
import {
  autoFixMarkupSource,
  lintMultipleSources,
  serializeSourceLintToSarif,
} from '../../src/analyzers/source-a11y-linter';
import { importScreenReaderLog } from '../../src/analyzers/screen-reader-log-importer';
import {
  createUserTestingProtocol,
  formatUserTestingProtocolMarkdown,
  summarizeUserTestingSession,
} from '../../src/analyzers/user-testing-session';
import type {
  RealScreenReaderEngine,
  SusSurveyResponse,
  UserTestingObservation,
} from '../../src/types/audit';
import { serializeReportToSarif } from '../../src/exporters/report-exporter';
import {
  buildEditorDiagnostics,
  buildEditorQuickFixes,
} from '../../src/integrations/editor-diagnostics-adapter';
import {
  buildPseudoSarifReport,
  parseCsvList,
  parseFloatArg,
  parseNonNegativeIntArg,
  requireFlagValue,
  writeReportOutput,
} from './cli-arg-helpers';

export interface ParsedPdfCommand {
  mode: 'pdf';
  filePath: string;
  maxErrors: number;
  outJson?: string;
  outSarif?: string;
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
  scoreSessionPath?: string;
  importSrLogPath?: string;
  srEngine?: RealScreenReaderEngine;
  outMd?: string;
  outJson?: string;
}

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

export interface ParsedDiagnosticsCommand {
  mode: 'diagnostics';
  filePaths: string[];
  format: 'json' | 'text';
  includeFixes: boolean;
  maxErrors: number;
  outJson?: string;
}

const LINT_FILE_PATTERN = /\.(jsx|tsx|vue|svelte|html?|css)$/i;
const IGNORED_DIRS = new Set(['node_modules', '.git', 'dist', 'coverage']);

function parseFileOutputArgs(
  rest: string[],
  missingErrorMsg: string,
  unknownPrefix: string,
): { filePath: string; maxErrors: number; outJson?: string; outSarif?: string } {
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
    throw new Error(`Unknown ${unknownPrefix} option "${arg}".`);
  }

  if (!filePath) {
    throw new Error(missingErrorMsg);
  }
  return {
    filePath,
    maxErrors,
    ...(outJson ? { outJson } : {}),
    ...(outSarif ? { outSarif } : {}),
  };
}

export function parsePdfArgs(rest: string[]): ParsedPdfCommand {
  return {
    mode: 'pdf',
    ...parseFileOutputArgs(rest, 'Missing PDF path. Expected "pdf <file.pdf> [options]".', 'pdf'),
  };
}

export function parseOfficeArgs(rest: string[]): ParsedOfficeCommand {
  return {
    mode: 'office',
    ...parseFileOutputArgs(rest, 'Missing file path for "office <file.docx|xlsx|pptx>".', 'office'),
  };
}

export function parseEmailArgs(rest: string[]): ParsedEmailCommand {
  return {
    mode: 'email',
    ...parseFileOutputArgs(rest, 'Missing HTML email file path for "email <email.html>".', 'email'),
  };
}

export function parseCaptionsArgs(rest: string[]): ParsedCaptionsCommand {
  return {
    mode: 'captions',
    ...parseFileOutputArgs(
      rest,
      'Missing subtitle file path for "captions <file.vtt|srt>".',
      'captions',
    ),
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
      maxErrors = parseNonNegativeIntArg(requireFlagValue(rest, i, arg), arg);
      i += 1;
      continue;
    }
    if (arg === '--ignore-rules') {
      ignoredRuleIds = parseCsvList(requireFlagValue(rest, i, arg));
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
  let scoreSessionPath: string | undefined;
  let importSrLogPath: string | undefined;
  let srEngine: RealScreenReaderEngine | undefined;
  let outMd: string | undefined;
  let outJson: string | undefined;

  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i];
    if (!arg.startsWith('--') && !productName) {
      productName = arg;
      continue;
    }
    if (arg === '--url') {
      url = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--score-session') {
      scoreSessionPath = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--import-sr-log') {
      importSrLogPath = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--sr-engine') {
      const val = requireFlagValue(rest, i, arg).toLowerCase();
      if (val !== 'nvda' && val !== 'jaws' && val !== 'voiceover') {
        throw new Error(`Invalid --sr-engine "${val}". Expected "nvda", "jaws", or "voiceover".`);
      }
      srEngine = val;
      i += 1;
      continue;
    }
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
    throw new Error(`Unknown usability-guide option "${arg}".`);
  }

  if (!productName) {
    productName = 'Sistema Web';
  }
  return {
    mode: 'usability-guide',
    productName,
    url,
    ...(scoreSessionPath ? { scoreSessionPath } : {}),
    ...(importSrLogPath ? { importSrLogPath } : {}),
    ...(srEngine ? { srEngine } : {}),
    ...(outMd ? { outMd } : {}),
    ...(outJson ? { outJson } : {}),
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
      minRatio = parseFloatArg(requireFlagValue(rest, i, arg), arg, 1, 21);
      i += 1;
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

export function parseDiagnosticsArgs(rest: string[]): ParsedDiagnosticsCommand {
  const filePaths: string[] = [];
  let format: 'json' | 'text' = 'json';
  let includeFixes = false;
  let maxErrors = 0;
  let outJson: string | undefined;

  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i];
    if (!arg.startsWith('--')) {
      filePaths.push(arg);
      continue;
    }
    if (arg === '--format') {
      const val = requireFlagValue(rest, i, arg).toLowerCase();
      if (val !== 'json' && val !== 'text') {
        throw new Error(`Invalid diagnostics format "${val}". Expected "json" or "text".`);
      }
      format = val;
      i += 1;
      continue;
    }
    if (arg === '--fixes') {
      includeFixes = true;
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
    throw new Error(`Unknown diagnostics option "${arg}".`);
  }

  if (filePaths.length === 0) {
    throw new Error(
      'Missing source file path(s). Expected "diagnostics <file1> [file2...] [--fixes] [--format json|text]".',
    );
  }

  return {
    mode: 'diagnostics',
    filePaths,
    format,
    includeFixes,
    maxErrors,
    ...(outJson ? { outJson } : {}),
  };
}

export async function runPdfSubcommand(cmd: ParsedPdfCommand): Promise<number> {
  const bytes = new Uint8Array(await readFile(resolve(cmd.filePath)));
  const pdfReport = auditPdfBuffer(bytes, cmd.filePath);
  const errors = pdfReport.issues.filter((i) => i.severity === 'error').length;

  if (cmd.outJson) {
    await writeReportOutput(cmd.outJson, JSON.stringify(pdfReport, null, 2));
  }
  if (cmd.outSarif) {
    const pseudo = buildPseudoSarifReport(
      `pdf://${cmd.filePath}`,
      pdfReport.documentTitle || cmd.filePath,
      pdfReport.documentLang || '(não definido)',
      pdfReport.issues,
      pdfReport.score,
    );
    await writeReportOutput(cmd.outSarif, serializeReportToSarif(pseudo));
  }

  console.log(
    `PDF ${pdfReport.sourceName} (v${pdfReport.pdfVersion}): Nota=${pdfReport.score.score}/100 (${pdfReport.score.grade}) | Tagged=${pdfReport.isTagged} | PDF/UA=${pdfReport.isPdfUaCandidate} | Erros=${errors}`,
  );
  return errors > cmd.maxErrors ? 1 : 0;
}

export async function runOfficeSubcommand(cmd: ParsedOfficeCommand): Promise<number> {
  const bytes = new Uint8Array(await readFile(resolve(cmd.filePath)));
  const report = auditOfficeDocumentBuffer(bytes, cmd.filePath);
  const errors = report.issues.filter((i) => i.severity === 'error').length;

  if (cmd.outJson) {
    await writeReportOutput(cmd.outJson, JSON.stringify(report, null, 2));
  }
  if (cmd.outSarif) {
    const pseudo = buildPseudoSarifReport(
      `office://${cmd.filePath}`,
      report.documentTitle || cmd.filePath,
      report.documentLang || '(não definido)',
      report.issues,
      report.score,
    );
    await writeReportOutput(cmd.outSarif, serializeReportToSarif(pseudo));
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
      await writeReportOutput(cmd.outJson, JSON.stringify(report, null, 2));
    }
    if (cmd.outSarif) {
      const pseudo = buildPseudoSarifReport(
        `email://${cmd.filePath}`,
        report.documentTitle || cmd.filePath,
        report.documentLang || '(não definido)',
        report.issues,
        report.score,
      );
      await writeReportOutput(cmd.outSarif, serializeReportToSarif(pseudo));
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
    await writeReportOutput(cmd.outJson, JSON.stringify(report, null, 2));
  }
  if (cmd.outSarif) {
    await writeReportOutput(cmd.outSarif, serializeSourceLintToSarif(report));
  }

  console.log(
    `Source Lint: ${report.filesScanned} arquivo(s)${cmd.fix ? ` | Auto-fixes=${appliedFixCount}` : ''} | Erros=${report.errorCount} | Avisos=${report.warningCount}`,
  );
  return report.errorCount > cmd.maxErrors ? 1 : 0;
}

export async function runUsabilityGuideSubcommand(
  cmd: ParsedUsabilityGuideCommand,
): Promise<number> {
  const importedSr = cmd.importSrLogPath
    ? importScreenReaderLog(
        await readFile(resolve(cmd.importSrLogPath), 'utf8'),
        cmd.srEngine ?? 'nvda',
      )
    : undefined;

  if (cmd.scoreSessionPath) {
    const raw = JSON.parse(await readFile(resolve(cmd.scoreSessionPath), 'utf8')) as {
      protocolId?: string;
      observations?: UserTestingObservation[];
      susResponses?: SusSurveyResponse[];
    };
    const mergedObservations = [
      ...(raw.observations ?? []),
      ...(importedSr ? importedSr.observations : []),
    ];
    const summary = summarizeUserTestingSession(
      raw.protocolId ?? cmd.productName,
      mergedObservations,
      raw.susResponses ?? [],
    );
    if (cmd.outJson) {
      await writeReportOutput(
        cmd.outJson,
        JSON.stringify(importedSr ? { summary, screenReaderLog: importedSr } : summary, null, 2),
      );
    }
    const susInfo =
      summary.susScoreAverage !== undefined
        ? ` | SUS=${summary.susScoreAverage}/100 (${summary.susGrade ?? '-'})`
        : '';
    const seqInfo = summary.seqAverage !== undefined ? ` | SEQ=${summary.seqAverage}/7` : '';
    console.log(
      `Sessão "${summary.protocolId}": Conclusão=${Math.round(summary.completionRate * 100)}% | Bloqueadores=${summary.blockerCount}${susInfo}${seqInfo}`,
    );
    return 0;
  }

  if (importedSr) {
    const mdLines = [
      `# Log Real de Leitor de Tela (${importedSr.engine.toUpperCase()})`,
      '',
      `- **Falas analisadas:** ${importedSr.totalUtterances}`,
      `- **Controles sem rótulo:** ${importedSr.unlabeledControls.length}`,
      `- **Paradas até \`<main>\`:** ${importedSr.stopsToMain ?? 'n/d'}`,
      `- **Paradas até 1º campo:** ${importedSr.stopsToFirstFormField ?? 'n/d'}`,
      `- **Frases repetidas (>=3×):** ${importedSr.repeatedPhrases.length}`,
      `- **Observações sintetizadas:** ${importedSr.observations.length}`,
      '',
    ];
    for (const obs of importedSr.observations) {
      mdLines.push(`- **[${obs.severity.toUpperCase()}]** ${obs.notes}`);
    }
    const md = `${mdLines.join('\n')}\n`;
    if (cmd.outJson) {
      await writeReportOutput(cmd.outJson, JSON.stringify(importedSr, null, 2));
    }
    if (cmd.outMd) {
      await writeReportOutput(cmd.outMd, md);
    }
    if (!cmd.outJson && !cmd.outMd) {
      console.log(md);
    } else {
      console.log(
        `Log ${importedSr.engine.toUpperCase()}: ${importedSr.totalUtterances} falas | Sem rótulo=${importedSr.unlabeledControls.length} | Até <main>=${importedSr.stopsToMain ?? 'n/d'}`,
      );
    }
    return 0;
  }

  const protocol = createUserTestingProtocol(cmd.productName, cmd.url);
  const md = formatUserTestingProtocolMarkdown(protocol);
  if (cmd.outMd) {
    await writeReportOutput(cmd.outMd, md);
  }
  if (cmd.outJson) {
    await writeReportOutput(cmd.outJson, JSON.stringify(protocol, null, 2));
  }
  if (!cmd.outMd && !cmd.outJson) {
    console.log(md);
  }
  return 0;
}

export async function runCaptionsSubcommand(cmd: ParsedCaptionsCommand): Promise<number> {
  const raw = await readFile(resolve(cmd.filePath), 'utf8');
  const report = auditCaptionTrack(raw, cmd.filePath);
  const errors = report.issues.filter((i) => i.severity === 'error').length;

  if (cmd.outJson) {
    await writeReportOutput(cmd.outJson, JSON.stringify(report, null, 2));
  }
  if (cmd.outSarif) {
    const pseudo = buildPseudoSarifReport(
      `captions://${cmd.filePath}`,
      report.sourceName,
      'pt-BR',
      report.issues,
      report.score,
    );
    await writeReportOutput(cmd.outSarif, serializeReportToSarif(pseudo));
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
    await writeReportOutput(cmd.outJson, JSON.stringify(report, null, 2));
  }

  console.log(
    `Design Tokens (${cmd.filePath}): ${report.tokensCount} token(s) | ${report.pairsChecked} par(es) avaliado(s) | Falhas=${report.failuresCount}`,
  );
  return report.failuresCount > cmd.maxErrors ? 1 : 0;
}

export async function runDiagnosticsSubcommand(cmd: ParsedDiagnosticsCommand): Promise<number> {
  const files = await Promise.all(
    cmd.filePaths.map(async (filePath) => {
      const resolved = resolve(filePath);
      const source = await readFile(resolved, 'utf8');
      const diagnostics = buildEditorDiagnostics(source, filePath);
      const quickFixes = cmd.includeFixes ? buildEditorQuickFixes(source, filePath) : [];
      return { filePath, diagnostics, quickFixes };
    }),
  );

  const totalDiagnostics = files.reduce((acc, f) => acc + f.diagnostics.length, 0);
  const errorCount = files.reduce(
    (acc, f) => acc + f.diagnostics.filter((d) => d.severity === 'error').length,
    0,
  );
  const totalQuickFixes = files.reduce((acc, f) => acc + f.quickFixes.length, 0);

  const payload = {
    tool: 'wcag-accessibility-auditor',
    schemaVersion: '7.0.0',
    totalFiles: files.length,
    totalDiagnostics,
    errorCount,
    totalQuickFixes,
    files,
  };

  if (cmd.outJson) {
    await writeReportOutput(cmd.outJson, JSON.stringify(payload, null, 2));
  }

  if (cmd.format === 'json') {
    console.log(JSON.stringify(payload, null, 2));
  } else {
    console.log(
      `Diagnostics: ${files.length} arquivo(s), ${totalDiagnostics} achado(s) (${errorCount} erro(s)), ${totalQuickFixes} quick fix(es).`,
    );
    for (const f of files) {
      for (const d of f.diagnostics) {
        const line = d.range.start.line + 1;
        const col = d.range.start.character + 1;
        console.log(`  ${f.filePath}:${line}:${col} [${d.severity}] ${d.code}: ${d.message}`);
      }
    }
  }

  return errorCount > cmd.maxErrors ? 1 : 0;
}
