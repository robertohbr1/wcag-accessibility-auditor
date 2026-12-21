import type { LiveFixExportEntry } from '../ui/live-fix-export';

export interface LiveFixPatchBundle {
  schemaVersion: '1.0';
  url: string;
  generatedAtIso: string;
  fixes: LiveFixExportEntry[];
}

export interface SourceFileEntry {
  path: string;
  content: string;
}

export interface SourcePatchMatchEntry {
  fixIndex: number;
  ruleId: string;
  selector: string;
  filePath: string;
  strategy: 'exact' | 'normalized-whitespace' | 'attribute-anchor' | 'css-append' | 'css-new-file';
}

export interface SourcePatchPlanResult {
  unifiedDiff: string;
  matchedFixes: SourcePatchMatchEntry[];
  unmatchedFixes: LiveFixExportEntry[];
  modifiedFiles: SourceFileEntry[];
}

const MAX_DIFF_LCS_CELLS = 1_500_000;

/**
 * Serializa as correções aplicadas ao vivo em JSON versionado para consumo por `audit:patch`.
 */
export function serializeLiveFixesToJson(
  url: string,
  entries: readonly LiveFixExportEntry[],
): string {
  const bundle: LiveFixPatchBundle = {
    schemaVersion: '1.0',
    url,
    generatedAtIso: new Date().toISOString(),
    fixes: entries.map((entry) => ({ ...entry })),
  };
  return JSON.stringify(bundle, null, 2);
}

/**
 * Lê e valida um bundle JSON exportado pelo botão `Baixar .json`.
 */
export function parseLiveFixesJson(rawJson: string): LiveFixPatchBundle {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`JSON de correções inválido: ${msg}`);
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Bundle de correções inválido: esperado objeto JSON com "fixes".');
  }
  const record = parsed as Record<string, unknown>;
  if (!Array.isArray(record.fixes)) {
    throw new Error('Bundle de correções inválido: campo "fixes" deve ser um array.');
  }

  const fixes: LiveFixExportEntry[] = record.fixes.map((item, index) => {
    if (!item || typeof item !== 'object') {
      throw new Error(`Correção inválida no índice ${index}: esperado objeto.`);
    }
    const f = item as Record<string, unknown>;
    const kind = f.kind;
    if (kind !== 'replace' && kind !== 'attributes' && kind !== 'style') {
      throw new Error(
        `Campo "kind" inválido na correção ${index}: esperado "replace", "attributes" ou "style".`,
      );
    }
    if (typeof f.beforeHtml !== 'string' || typeof f.appliedCode !== 'string') {
      throw new Error(
        `Correção ${index} deve conter os campos textuais "beforeHtml" e "appliedCode".`,
      );
    }
    return {
      ruleId: typeof f.ruleId === 'string' ? f.ruleId : `fix-${index + 1}`,
      title: typeof f.title === 'string' ? f.title : `Correção ${index + 1}`,
      selector: typeof f.selector === 'string' ? f.selector : '',
      kind,
      beforeHtml: f.beforeHtml,
      appliedCode: f.appliedCode,
    };
  });

  return {
    schemaVersion: '1.0',
    url: typeof record.url === 'string' ? record.url : '',
    generatedAtIso:
      typeof record.generatedAtIso === 'string' ? record.generatedAtIso : new Date().toISOString(),
    fixes,
  };
}

interface DiffOp {
  type: 'context' | 'remove' | 'add';
  text: string;
  oldLine: number;
  newLine: number;
}

function splitLinesPreservingCleanEnd(text: string): string[] {
  const normalized = text.replace(/\r\n/g, '\n');
  if (normalized === '') {
    return [];
  }
  const lines = normalized.split('\n');
  if (lines[lines.length - 1] === '') {
    lines.pop();
  }
  return lines;
}

function buildDiffOps(oldLines: readonly string[], newLines: readonly string[]): DiffOp[] {
  let prefix = 0;
  const maxPrefix = Math.min(oldLines.length, newLines.length);
  while (prefix < maxPrefix && oldLines[prefix] === newLines[prefix]) {
    prefix += 1;
  }

  let suffix = 0;
  const maxSuffix = Math.min(oldLines.length - prefix, newLines.length - prefix);
  while (
    suffix < maxSuffix &&
    oldLines[oldLines.length - 1 - suffix] === newLines[newLines.length - 1 - suffix]
  ) {
    suffix += 1;
  }

  const ops: DiffOp[] = [];
  for (let i = 0; i < prefix; i += 1) {
    ops.push({ type: 'context', text: oldLines[i], oldLine: i + 1, newLine: i + 1 });
  }

  const midOld = oldLines.slice(prefix, oldLines.length - suffix);
  const midNew = newLines.slice(prefix, newLines.length - suffix);
  const cells = midOld.length * midNew.length;

  if (midOld.length > 0 && midNew.length > 0 && cells <= MAX_DIFF_LCS_CELLS) {
    const n = midOld.length;
    const m = midNew.length;
    const dp = new Int32Array((n + 1) * (m + 1));
    const stride = m + 1;
    for (let i = n - 1; i >= 0; i -= 1) {
      for (let j = m - 1; j >= 0; j -= 1) {
        dp[i * stride + j] =
          midOld[i] === midNew[j]
            ? dp[(i + 1) * stride + (j + 1)] + 1
            : Math.max(dp[(i + 1) * stride + j], dp[i * stride + (j + 1)]);
      }
    }
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (midOld[i] === midNew[j]) {
        ops.push({
          type: 'context',
          text: midOld[i],
          oldLine: prefix + i + 1,
          newLine: prefix + j + 1,
        });
        i += 1;
        j += 1;
      } else if (dp[(i + 1) * stride + j] >= dp[i * stride + (j + 1)]) {
        ops.push({
          type: 'remove',
          text: midOld[i],
          oldLine: prefix + i + 1,
          newLine: prefix + j + 1,
        });
        i += 1;
      } else {
        ops.push({
          type: 'add',
          text: midNew[j],
          oldLine: prefix + i + 1,
          newLine: prefix + j + 1,
        });
        j += 1;
      }
    }
    while (i < n) {
      ops.push({
        type: 'remove',
        text: midOld[i],
        oldLine: prefix + i + 1,
        newLine: prefix + j + 1,
      });
      i += 1;
    }
    while (j < m) {
      ops.push({
        type: 'add',
        text: midNew[j],
        oldLine: prefix + i + 1,
        newLine: prefix + j + 1,
      });
      j += 1;
    }
  } else {
    for (let i = 0; i < midOld.length; i += 1) {
      ops.push({
        type: 'remove',
        text: midOld[i],
        oldLine: prefix + i + 1,
        newLine: prefix + 1,
      });
    }
    for (let j = 0; j < midNew.length; j += 1) {
      ops.push({
        type: 'add',
        text: midNew[j],
        oldLine: prefix + midOld.length + 1,
        newLine: prefix + j + 1,
      });
    }
  }

  const tailOldStart = oldLines.length - suffix;
  const tailNewStart = newLines.length - suffix;
  for (let k = 0; k < suffix; k += 1) {
    ops.push({
      type: 'context',
      text: oldLines[tailOldStart + k],
      oldLine: tailOldStart + k + 1,
      newLine: tailNewStart + k + 1,
    });
  }
  return ops;
}

/**
 * Gera um patch unificado compatível com `git apply` para um par de textos antes/depois.
 */
export function generateUnifiedDiffForText(
  filePath: string,
  originalContent: string,
  updatedContent: string,
  contextLines = 3,
): string {
  const normalizedPath = filePath.replace(/\\/g, '/').replace(/^\.\//, '');
  const oldLines = splitLinesPreservingCleanEnd(originalContent);
  const newLines = splitLinesPreservingCleanEnd(updatedContent);
  const ops = buildDiffOps(oldLines, newLines);
  const hasChange = ops.some((op) => op.type !== 'context');
  if (!hasChange) {
    return '';
  }

  const changeIndices: number[] = [];
  for (let i = 0; i < ops.length; i += 1) {
    if (ops[i].type !== 'context') {
      changeIndices.push(i);
    }
  }

  const ranges: Array<{ start: number; end: number }> = [];
  for (const idx of changeIndices) {
    const start = Math.max(0, idx - contextLines);
    const end = Math.min(ops.length - 1, idx + contextLines);
    const last = ranges[ranges.length - 1];
    if (last && start <= last.end + 1) {
      last.end = Math.max(last.end, end);
    } else {
      ranges.push({ start, end });
    }
  }

  const out: string[] = [
    `--- ${oldLines.length === 0 ? '/dev/null' : `a/${normalizedPath}`}`,
    `+++ ${newLines.length === 0 ? '/dev/null' : `b/${normalizedPath}`}`,
  ];

  for (const range of ranges) {
    const slice = ops.slice(range.start, range.end + 1);
    const oldCount = slice.filter((op) => op.type !== 'add').length;
    const newCount = slice.filter((op) => op.type !== 'remove').length;
    const oldStart = oldCount === 0 ? 0 : slice[0].oldLine;
    const newStart = newCount === 0 ? 0 : slice[0].newLine;
    out.push(`@@ -${oldStart},${oldCount} +${newStart},${newCount} @@`);
    for (const op of slice) {
      const prefix = op.type === 'remove' ? '-' : op.type === 'add' ? '+' : ' ';
      out.push(`${prefix}${op.text}`);
    }
  }

  return `${out.join('\n')}\n`;
}

/**
 * Formata uma prévia `.diff` unificada diretamente no navegador (sem acesso a arquivos locais).
 */
export function formatLiveFixesAsUnifiedDiffPreview(
  entries: readonly LiveFixExportEntry[],
  virtualPathPrefix = 'pagina-auditada',
): string {
  const chunks: string[] = [];
  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    if (entry.kind === 'style') {
      const diff = generateUnifiedDiffForText(
        `${virtualPathPrefix}/a11y-live-fixes.css`,
        '',
        `/* ${entry.ruleId} — ${entry.selector} */\n${entry.appliedCode}\n`,
        0,
      );
      if (diff) chunks.push(diff);
      continue;
    }
    const diff = generateUnifiedDiffForText(
      `${virtualPathPrefix}/snippet-${i + 1}-${entry.ruleId}.html`,
      `${entry.beforeHtml}\n`,
      `${entry.appliedCode}\n`,
      3,
    );
    if (diff) chunks.push(diff);
  }
  return chunks.join('');
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildWhitespaceNormalizedRegex(snippet: string): RegExp | null {
  const trimmed = snippet.trim();
  if (!trimmed || trimmed.length > 4000) {
    return null;
  }
  const tokens = trimmed
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => escapeRegExp(part).replace(/"/g, '["\']'));
  if (tokens.length === 0) {
    return null;
  }
  return new RegExp(tokens.join('\\s+'));
}

function findAttributeAnchorRegex(beforeHtml: string): RegExp | null {
  const tagMatch = beforeHtml.match(/^<([a-z0-9-]+)\b([^>]*)>/i);
  if (!tagMatch) {
    return null;
  }
  const tag = tagMatch[1];
  const attrBlob = tagMatch[2];
  for (const attrName of ['id', 'src', 'href', 'name']) {
    const attrMatch = attrBlob.match(new RegExp(`\\b${attrName}\\s*=\\s*["']([^"']{2,})["']`, 'i'));
    if (attrMatch) {
      const val = escapeRegExp(attrMatch[1]);
      return new RegExp(
        `<${tag}\\b[^>]*\\b${attrName}\\s*=\\s*["']${val}["'][^>]*(?:\\/>|>[\\s\\S]*?<\\/${tag}>|>)`,
        'i',
      );
    }
  }
  return null;
}

function isMarkupFile(path: string): boolean {
  return /\.(html?|jsx|tsx|vue|svelte|php|twig|erb)$/i.test(path);
}

/**
 * Localiza ocorrências equivalentes nos arquivos-fonte fornecidos e gera um patch `.diff`
 * unificado junto com os arquivos modificados.
 */
export function applyLiveFixesToSourceFiles(
  files: readonly SourceFileEntry[],
  fixes: readonly LiveFixExportEntry[],
): SourcePatchPlanResult {
  const workingByPath = new Map<string, string>();
  const originalByPath = new Map<string, string>();
  for (const file of files) {
    workingByPath.set(file.path, file.content);
    originalByPath.set(file.path, file.content);
  }

  const matchedFixes: SourcePatchMatchEntry[] = [];
  const unmatchedFixes: LiveFixExportEntry[] = [];
  const firstCssPath = files.find((f) => /\.css$/i.test(f.path))?.path;
  const fallbackCssPath = 'a11y-live-fixes.css';

  fixes.forEach((fix, fixIndex) => {
    if (fix.kind === 'style') {
      const targetCss = firstCssPath ?? fallbackCssPath;
      const current = workingByPath.get(targetCss) ?? '';
      if (!originalByPath.has(targetCss)) {
        originalByPath.set(targetCss, '');
      }
      const addition = `\n/* A11y (${fix.ruleId}): ${fix.selector} */\n${fix.appliedCode}\n`;
      workingByPath.set(
        targetCss,
        current ? `${current.trimEnd()}\n${addition}` : addition.trimStart(),
      );
      matchedFixes.push({
        fixIndex,
        ruleId: fix.ruleId,
        selector: fix.selector,
        filePath: targetCss,
        strategy: firstCssPath ? 'css-append' : 'css-new-file',
      });
      return;
    }

    const beforeTrimmed = fix.beforeHtml.trim();
    if (!beforeTrimmed) {
      unmatchedFixes.push(fix);
      return;
    }

    const markupPaths = Array.from(workingByPath.keys()).filter(isMarkupFile);
    let matched = false;

    // 1) Correspondência exata
    for (const filePath of markupPaths) {
      const content = workingByPath.get(filePath) ?? '';
      if (content.includes(beforeTrimmed)) {
        workingByPath.set(filePath, content.replace(beforeTrimmed, fix.appliedCode));
        matchedFixes.push({
          fixIndex,
          ruleId: fix.ruleId,
          selector: fix.selector,
          filePath,
          strategy: 'exact',
        });
        matched = true;
        break;
      }
    }
    if (matched) {
      return;
    }

    // 2) Correspondência normalizada de espaços/aspas
    const normRegex = buildWhitespaceNormalizedRegex(beforeTrimmed);
    if (normRegex) {
      for (const filePath of markupPaths) {
        const content = workingByPath.get(filePath) ?? '';
        if (normRegex.test(content)) {
          workingByPath.set(filePath, content.replace(normRegex, fix.appliedCode));
          matchedFixes.push({
            fixIndex,
            ruleId: fix.ruleId,
            selector: fix.selector,
            filePath,
            strategy: 'normalized-whitespace',
          });
          matched = true;
          break;
        }
      }
    }
    if (matched) {
      return;
    }

    // 3) Âncora por tag + atributo identificador único (id, src, href, name)
    const anchorRegex = findAttributeAnchorRegex(beforeTrimmed);
    if (anchorRegex) {
      for (const filePath of markupPaths) {
        const content = workingByPath.get(filePath) ?? '';
        if (anchorRegex.test(content)) {
          workingByPath.set(filePath, content.replace(anchorRegex, fix.appliedCode));
          matchedFixes.push({
            fixIndex,
            ruleId: fix.ruleId,
            selector: fix.selector,
            filePath,
            strategy: 'attribute-anchor',
          });
          matched = true;
          break;
        }
      }
    }
    if (!matched) {
      unmatchedFixes.push(fix);
    }
  });

  const modifiedFiles: SourceFileEntry[] = [];
  const diffChunks: string[] = [];
  for (const [path, nextContent] of workingByPath.entries()) {
    const prevContent = originalByPath.get(path) ?? '';
    if (nextContent !== prevContent) {
      modifiedFiles.push({ path, content: nextContent });
      const diff = generateUnifiedDiffForText(path, prevContent, nextContent);
      if (diff) {
        diffChunks.push(diff);
      }
    }
  }

  return {
    unifiedDiff: diffChunks.join(''),
    matchedFixes,
    unmatchedFixes,
    modifiedFiles,
  };
}
