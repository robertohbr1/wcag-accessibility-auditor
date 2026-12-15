import {
  SourceAutoFixEntry,
  SourceAutoFixResult,
  SourceLintIssue,
  SourceLintReport,
} from '../types/audit';
import { resolveWcagReferenceUrl } from './remediation-guide';
import {
  buildLineStarts,
  lintMarkupSource,
  makeSourceSnippet,
  resolveLineAndColumn,
} from './source-a11y-linter-rules';

export { lintMarkupSource };

/**
 * Executa o linter estático de acessibilidade em múltiplos arquivos e consolida o relatório.
 */
export function lintMultipleSources(
  files: Array<{ path: string; content: string }>,
  ignoredRuleIds: string[] = [],
): SourceLintReport {
  const ignored = new Set(ignoredRuleIds.map((r) => r.trim()).filter(Boolean));
  const issues: SourceLintIssue[] = [];

  for (const file of files) {
    const fileIssues = lintMarkupSource(file.content, file.path).filter(
      (issue) => !ignored.has(issue.ruleId),
    );
    issues.push(...fileIssues);
  }

  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.length - errorCount;

  return {
    filesScanned: files.length,
    totalIssues: issues.length,
    errorCount,
    warningCount,
    issues,
    passed: errorCount === 0,
  };
}

/**
 * Serializa os achados do linter estático em formato SARIF 2.1.0 com linha e coluna exatas
 * para anotações inline em Pull Requests e GitHub Code Scanning.
 */
export function serializeSourceLintToSarif(report: SourceLintReport): string {
  const rulesMap = new Map<string, SourceLintIssue>();
  for (const issue of report.issues) {
    if (!rulesMap.has(issue.ruleId)) {
      rulesMap.set(issue.ruleId, issue);
    }
  }

  const sarif = {
    $schema:
      'https://raw.githubusercontent.com/oasis-tcs/sarif-spec/master/Schemata/sarif-schema-2.1.0.json',
    version: '2.1.0',
    runs: [
      {
        tool: {
          driver: {
            name: 'WCAG Accessibility Source Linter',
            version: '4.0.0',
            rules: Array.from(rulesMap.values()).map((sample) => ({
              id: sample.ruleId,
              name: sample.title,
              shortDescription: { text: sample.title },
              fullDescription: { text: sample.recommendation },
              helpUri: resolveWcagReferenceUrl(sample.wcagCriterion),
              properties: {
                wcagCriterion: sample.wcagCriterion,
                wcagLevel: sample.wcagLevel,
                category: sample.category,
              },
            })),
          },
        },
        results: report.issues.map((issue) => ({
          ruleId: issue.ruleId,
          level: issue.severity === 'error' ? 'error' : 'warning',
          message: { text: `${issue.title}. ${issue.recommendation}` },
          locations: [
            {
              physicalLocation: {
                artifactLocation: { uri: issue.filePath.replace(/\\/g, '/') },
                region: {
                  startLine: issue.line,
                  startColumn: issue.column,
                  snippet: { text: issue.snippet },
                },
              },
            },
          ],
        })),
      },
    ],
  };

  return JSON.stringify(sarif, null, 2);
}

function fixCssOutlineInText(
  cssText: string,
  baseOffset: number,
  lineStarts: number[],
  filePath: string,
  appliedFixes: SourceAutoFixEntry[],
): string {
  return cssText.replace(
    /([^{}]+)\{([^{}]*)\}/g,
    (full, selector: string, body: string, offset: number) => {
      if (!selector.includes(':focus')) {
        return full;
      }
      const hasTransparentFallback =
        /\boutline-color\s*:\s*transparent\b/i.test(body) ||
        /\boutline\s*:\s*[^;]*transparent/i.test(body);
      if (hasTransparentFallback) {
        return full;
      }

      const outlineDeclRe = /\boutline\s*:\s*(?:none|0)(?:\s*!important)?\s*;?/i;
      const outlineStyleDeclRe = /\boutline-style\s*:\s*none(?:\s*!important)?\s*;?/i;
      let updatedBody = body;
      let matchedBefore = '';

      if (outlineDeclRe.test(body)) {
        updatedBody = body.replace(outlineDeclRe, (m) => {
          matchedBefore = m.trim();
          return 'outline: 2px solid transparent; outline-offset: 2px;';
        });
      } else if (outlineStyleDeclRe.test(body)) {
        updatedBody = body.replace(outlineStyleDeclRe, (m) => {
          matchedBefore = m.trim();
          return 'outline: 2px solid transparent; outline-offset: 2px;';
        });
      }

      if (updatedBody === body) {
        return full;
      }

      const pos = resolveLineAndColumn(lineStarts, baseOffset + offset);
      appliedFixes.push({
        ruleId: 'src-css-outline-none-no-fallback',
        filePath,
        line: pos.line,
        description: 'Substituído outline: none por fallback compatível com Forced Colors.',
        before: matchedBefore,
        after: 'outline: 2px solid transparent; outline-offset: 2px;',
      });
      return `${selector}{${updatedBody}}`;
    },
  );
}

/**
 * Aplica correções estáticas determinísticas e seguras em arquivos `.jsx`, `.tsx`, `.vue`, `.svelte`, `.html` e `.css`.
 */
export function autoFixMarkupSource(sourceCode: string, filePath: string): SourceAutoFixResult {
  const lineStarts = buildLineStarts(sourceCode);
  const appliedFixes: SourceAutoFixEntry[] = [];
  const lowerPath = filePath.toLowerCase();
  let fixedCode = sourceCode;

  if (lowerPath.endsWith('.css')) {
    fixedCode = fixCssOutlineInText(fixedCode, 0, lineStarts, filePath, appliedFixes);
  } else {
    fixedCode = fixedCode.replace(
      /(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi,
      (_full, openTag: string, body: string, closeTag: string, offset: number) => {
        const updatedBody = fixCssOutlineInText(
          body,
          offset + openTag.length,
          lineStarts,
          filePath,
          appliedFixes,
        );
        return `${openTag}${updatedBody}${closeTag}`;
      },
    );

    fixedCode = fixedCode.replace(
      /\b(tab[Ii]ndex)\s*=\s*(?:"(\d+)"|'(\d+)'|\{\s*(\d+)\s*\})/g,
      (full, attrName: string, dqVal?: string, sqVal?: string, jsxVal?: string, offset = 0) => {
        const val = parseInt(dqVal ?? sqVal ?? jsxVal ?? '0', 10);
        if (Number.isNaN(val) || val <= 0) {
          return full;
        }
        const replacement =
          jsxVal !== undefined
            ? `${attrName}={0}`
            : sqVal !== undefined
              ? `${attrName}='0'`
              : `${attrName}="0"`;
        const pos = resolveLineAndColumn(lineStarts, offset);
        appliedFixes.push({
          ruleId: 'src-positive-tabindex',
          filePath,
          line: pos.line,
          description: `Normalizado ${full} para ${replacement}.`,
          before: full,
          after: replacement,
        });
        return replacement;
      },
    );

    fixedCode = fixedCode.replace(
      /<([a-zA-Z0-9_-]+)\b([^>]*\b(?:autoFocus|autofocus)\b[^>]*)>/g,
      (full, tagName: string, attrs: string, offset: number) => {
        const cleanedAttrs = attrs.replace(
          /\s*\b(?:autoFocus|autofocus)(?:\s*=\s*(?:"[^"]*"|'[^']*'|\{[^}]*\}))?/g,
          '',
        );
        const replacement = `<${tagName}${cleanedAttrs}>`;
        if (replacement !== full) {
          const pos = resolveLineAndColumn(lineStarts, offset);
          appliedFixes.push({
            ruleId: 'src-autofocus-used',
            filePath,
            line: pos.line,
            description: 'Removido atributo autoFocus para preservar a ordem natural de leitura.',
            before: makeSourceSnippet(full),
            after: makeSourceSnippet(replacement),
          });
        }
        return replacement;
      },
    );

    fixedCode = fixedCode.replace(
      /<img\b((?:[^>"']|"[^"]*"|'[^']*'|\{[^}]*\})*)(\/?)>/gi,
      (full, attrs: string, selfClose: string, offset: number) => {
        if (/\balt\s*=/i.test(attrs) || /\{\s*\.\.\./.test(attrs)) {
          return full;
        }
        const isExplicitlyDecorative =
          /\baria-hidden\s*=\s*(?:"true"|'true'|\{\s*true\s*\})/i.test(attrs) ||
          /\brole\s*=\s*(?:"(?:presentation|none)"|'(?:presentation|none)')/i.test(attrs);
        if (!isExplicitlyDecorative) {
          return full;
        }
        const replacement = `<img${attrs.trimEnd()} alt=""${selfClose ? ' /' : ''}>`;
        const pos = resolveLineAndColumn(lineStarts, offset);
        appliedFixes.push({
          ruleId: 'src-img-missing-alt',
          filePath,
          line: pos.line,
          description:
            'Adicionado alt="" em <img> marcada como decorativa (aria-hidden/role=presentation).',
          before: makeSourceSnippet(full),
          after: makeSourceSnippet(replacement),
        });
        return replacement;
      },
    );
  }

  const remainingIssues = lintMarkupSource(fixedCode, filePath);
  return {
    fixedCode,
    appliedFixes,
    remainingIssues,
    changed: fixedCode !== sourceCode,
  };
}
