import { autoFixMarkupSource, lintMarkupSource } from '../analyzers/source-a11y-linter';
import { EditorDiagnosticItem, EditorQuickFixItem } from '../types/audit';

/**
 * Converte achados estáticos do código-fonte para diagnósticos no formato LSP / VS Code (linhas/colunas 0-based).
 */
export function buildEditorDiagnostics(
  sourceCode: string,
  filePath: string,
): EditorDiagnosticItem[] {
  const issues = lintMarkupSource(sourceCode, filePath);
  return issues.map((issue) => {
    const startLine = Math.max(0, issue.line - 1);
    const startCol = Math.max(0, issue.column - 1);
    const snippetLen = Math.max(1, issue.snippet.length);
    return {
      filePath: issue.filePath,
      ruleId: issue.ruleId,
      severity: issue.severity,
      code: issue.ruleId,
      source: 'wcag-a11y-auditor',
      message: `[${issue.wcagCriterion}] ${issue.title}. ${issue.recommendation}`,
      wcagCriterion: issue.wcagCriterion,
      range: {
        start: { line: startLine, character: startCol },
        end: { line: startLine, character: startCol + snippetLen },
      },
    };
  });
}

/**
 * Gera sugestões de Quick Fix determinísticas para editores (VS Code Code Actions / CLI IDE).
 */
export function buildEditorQuickFixes(sourceCode: string, filePath: string): EditorQuickFixItem[] {
  const fixResult = autoFixMarkupSource(sourceCode, filePath);
  return fixResult.appliedFixes.map((fix) => ({
    filePath: fix.filePath,
    ruleId: fix.ruleId,
    title: `Corrigir ${fix.ruleId}: ${fix.description}`,
    line: fix.line,
    before: fix.before,
    after: fix.after,
  }));
}
