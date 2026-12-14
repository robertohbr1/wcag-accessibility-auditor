import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import {
  buildEditorDiagnostics,
  buildEditorQuickFixes,
} from '../src/integrations/editor-diagnostics-adapter';

export interface ParsedDiagnosticsCommand {
  mode: 'diagnostics';
  filePaths: string[];
  format: 'json' | 'text';
  includeFixes: boolean;
  maxErrors: number;
  outJson?: string;
}

function requireFlagValue(argv: string[], index: number, flag: string): string {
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

/**
 * Faz o parsing dos argumentos do subcomando `diagnostics` (diagnósticos LSP/IDE + quick fixes).
 */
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
      maxErrors = parseNonNegInt(requireFlagValue(rest, i, arg), arg);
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

/**
 * Executa o subcomando `diagnostics` gerando diagnósticos estilo VS Code / LSP e quick fixes opcionais.
 */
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
    const resolvedOut = resolve(cmd.outJson);
    await mkdir(dirname(resolvedOut), { recursive: true });
    await writeFile(resolvedOut, JSON.stringify(payload, null, 2), 'utf8');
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
