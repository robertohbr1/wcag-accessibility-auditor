import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AuditConfigFile, parseAuditConfigJson } from '../src/analyzers/audit-config';
import { formatCiSummary } from '../src/analyzers/ci-gate';
import { auditHtmlContent } from './audit-cli';

/**
 * Filtra caminhos em stage mantendo apenas arquivos HTML auditáveis.
 */
export function filterStagedHtmlFiles(stagedPaths: string[]): string[] {
  return stagedPaths
    .map((p) => p.trim())
    .filter((p) => /\.(html?|xhtml)$/i.test(p) && !/^dist[/\\]/i.test(p));
}

export async function runPreCommitAudit(
  stagedFiles: string[],
  config: AuditConfigFile = {},
): Promise<{ passed: boolean; checkedCount: number; summaries: string[] }> {
  const htmlFiles = filterStagedHtmlFiles(stagedFiles).filter((p) => existsSync(resolve(p)));
  const summaries: string[] = [];
  let passed = true;

  for (const file of htmlFiles) {
    const html = await readFile(resolve(file), 'utf8');
    const { report, gate } = auditHtmlContent(html, `https://local.precommit/${file}`, {
      maxErrors: config.maxErrors ?? 0,
      maxWarnings: config.maxWarnings,
      minScore: config.minScore,
      minGrade: config.minGrade,
      maxByCategory: config.maxByCategory,
      maxByRule: config.maxByRule,
      maxByLevel: config.maxByLevel,
      ignoredRuleIds: config.ignoredRuleIds,
      excludedSelectors: config.excludedSelectors,
      includeAAA: config.includeAAA,
      profile: config.profile,
    });
    summaries.push(formatCiSummary(report, gate, config.locale));
    if (!gate.passed) {
      passed = false;
    }
  }

  return { passed, checkedCount: htmlFiles.length, summaries };
}

async function main(): Promise<void> {
  const rawStaged = execFileSync('git', ['diff', '--cached', '--name-only', '--diff-filter=ACM'], {
    encoding: 'utf8',
  });
  const stagedFiles = rawStaged.split(/\r?\n/).filter(Boolean);
  const configPath = resolve('.a11yrc.json');
  const config = existsSync(configPath)
    ? parseAuditConfigJson(await readFile(configPath, 'utf8'))
    : {};

  const outcome = await runPreCommitAudit(stagedFiles, config);
  if (outcome.checkedCount === 0) {
    console.log('Pre-commit A11y: nenhum arquivo HTML em stage para auditar.');
    return;
  }
  for (const summary of outcome.summaries) {
    console.log(summary);
  }
  if (!outcome.passed) {
    process.exitCode = 1;
  }
}

const isMain =
  Boolean(process.argv[1]) &&
  resolve(process.argv[1]).toLowerCase() === resolve(fileURLToPath(import.meta.url)).toLowerCase();

if (isMain) {
  main().catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
  });
}
