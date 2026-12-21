import { readFile, readdir, writeFile } from 'node:fs/promises';
import { extname, join, relative, resolve } from 'node:path';
import {
  applyLiveFixesToSourceFiles,
  parseLiveFixesJson,
  type SourceFileEntry,
} from '../../src/exporters/source-patch-exporter';

export interface ParsedPatchCommand {
  mode: 'patch';
  fixesPath: string;
  rootDir: string;
  outDiffPath?: string;
  apply: boolean;
  json: boolean;
}

const IGNORED_DIRS = new Set(['node_modules', '.git', 'dist', '.next', 'build', 'coverage']);
const SUPPORTED_EXTS = new Set([
  '.html',
  '.htm',
  '.jsx',
  '.tsx',
  '.vue',
  '.svelte',
  '.php',
  '.twig',
  '.erb',
  '.css',
]);

/**
 * Faz parsing dos argumentos do subcomando `audit:patch`.
 */
export function parsePatchArgs(argv: string[]): ParsedPatchCommand {
  let fixesPath: string | undefined;
  let rootDir = '.';
  let outDiffPath: string | undefined;
  let apply = false;
  let json = false;

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--fixes') {
      fixesPath = argv[i + 1];
      i += 1;
      continue;
    }
    if (token === '--root') {
      rootDir = argv[i + 1] ?? '.';
      i += 1;
      continue;
    }
    if (token === '--out-diff') {
      outDiffPath = argv[i + 1];
      i += 1;
      continue;
    }
    if (token === '--apply') {
      apply = true;
      continue;
    }
    if (token === '--json') {
      json = true;
      continue;
    }
    throw new Error(
      `Argumento desconhecido para "patch": "${token}". Esperado --fixes <arquivo.json> [--root <dir>] [--out-diff <arquivo.diff>] [--apply] [--json].`,
    );
  }

  if (!fixesPath) {
    throw new Error('Informe --fixes <arquivo.json> com o bundle exportado pelo auditor.');
  }

  return {
    mode: 'patch',
    fixesPath,
    rootDir,
    ...(outDiffPath ? { outDiffPath } : {}),
    apply,
    json,
  };
}

async function collectSourceFiles(
  rootAbs: string,
  currentDir: string,
  out: SourceFileEntry[],
): Promise<void> {
  const entries = await readdir(currentDir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (!IGNORED_DIRS.has(entry.name)) {
        await collectSourceFiles(rootAbs, join(currentDir, entry.name), out);
      }
      continue;
    }
    if (!entry.isFile() || !SUPPORTED_EXTS.has(extname(entry.name).toLowerCase())) {
      continue;
    }
    const fullPath = join(currentDir, entry.name);
    const content = await readFile(fullPath, 'utf8');
    out.push({
      path: relative(rootAbs, fullPath).replace(/\\/g, '/'),
      content,
    });
  }
}

/**
 * Executa `audit:patch`: casa as correções do JSON com arquivos-fonte locais,
 * gera patch `.diff` unificado compatível com `git apply` e opcionalmente aplica em disco.
 */
export async function runPatchSubcommand(cmd: ParsedPatchCommand): Promise<number> {
  const rawBundle = await readFile(resolve(cmd.fixesPath), 'utf8');
  const bundle = parseLiveFixesJson(rawBundle);
  const rootAbs = resolve(cmd.rootDir);
  const sourceFiles: SourceFileEntry[] = [];
  await collectSourceFiles(rootAbs, rootAbs, sourceFiles);

  const plan = applyLiveFixesToSourceFiles(sourceFiles, bundle.fixes);

  if (cmd.outDiffPath && plan.unifiedDiff) {
    await writeFile(resolve(cmd.outDiffPath), plan.unifiedDiff, 'utf8');
  }
  if (cmd.apply) {
    for (const file of plan.modifiedFiles) {
      await writeFile(resolve(rootAbs, file.path), file.content, 'utf8');
    }
  }

  if (cmd.json) {
    console.log(
      JSON.stringify(
        {
          totalFixes: bundle.fixes.length,
          matchedCount: plan.matchedFixes.length,
          unmatchedCount: plan.unmatchedFixes.length,
          modifiedFileCount: plan.modifiedFiles.length,
          applied: cmd.apply,
          ...(cmd.outDiffPath ? { outDiffPath: cmd.outDiffPath } : {}),
          matchedFixes: plan.matchedFixes,
          unmatchedRuleIds: plan.unmatchedFixes.map((f) => f.ruleId),
        },
        null,
        2,
      ),
    );
  } else {
    console.log(
      `Patch WCAG: ${plan.matchedFixes.length}/${bundle.fixes.length} correção(ões) casada(s) em ${plan.modifiedFiles.length} arquivo(s).`,
    );
    if (cmd.outDiffPath && plan.unifiedDiff) {
      console.log(`Diff unificado salvo em: ${cmd.outDiffPath}`);
    }
    if (cmd.apply && plan.modifiedFiles.length > 0) {
      console.log(`Alterações aplicadas diretamente em ${plan.modifiedFiles.length} arquivo(s).`);
    }
    if (plan.unmatchedFixes.length > 0) {
      console.log(
        `Não localizadas automaticamente (${plan.unmatchedFixes.length}): ${plan.unmatchedFixes.map((f) => `${f.ruleId} (${f.selector || 'sem seletor'})`).join(', ')}`,
      );
    }
  }

  return plan.matchedFixes.length === 0 && !plan.unifiedDiff ? 1 : 0;
}
