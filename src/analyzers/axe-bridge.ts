import { AuditReport, AxeCrossCheckSummary, AxeRunResultsLike } from '../types/audit';

function extractWcagCodeFromAxeTags(tags: string[] | undefined): string {
  if (!tags || tags.length === 0) {
    return 'Sem critério WCAG';
  }
  for (const tag of tags) {
    const match = tag.match(/^wcag(\d)(\d)(\d{1,2})$/i);
    if (match) {
      return `${match[1]}.${match[2]}.${match[3]}`;
    }
  }
  return tags.find((t) => /^best-practice$/i.test(t)) ? 'Boas Práticas' : tags[0];
}

function extractWcagCodeFromCriterion(criterion: string): string {
  const match = criterion.match(/\b(\d+\.\d+\.\d+)\b/);
  return match ? match[1] : criterion;
}

/**
 * Cruza os achados do auditor interno com resultados do `axe-core` agrupados por critério WCAG,
 * destacando pontos detectados por ambos, apenas pelo auditor interno ou apenas pelo axe-core.
 */
export function crossCheckWithAxeResults(
  report: AuditReport,
  axeResults: AxeRunResultsLike,
): AxeCrossCheckSummary {
  const internalByWcag = new Map<string, Map<string, number>>();
  for (const issue of report.issues) {
    const code = extractWcagCodeFromCriterion(issue.wcagCriterion);
    let ruleMap = internalByWcag.get(code);
    if (!ruleMap) {
      ruleMap = new Map<string, number>();
      internalByWcag.set(code, ruleMap);
    }
    ruleMap.set(issue.ruleId, (ruleMap.get(issue.ruleId) || 0) + 1);
  }

  const axeByWcag = new Map<string, Array<{ id: string; help: string; nodeCount: number }>>();
  for (const violation of axeResults.violations || []) {
    const code = extractWcagCodeFromAxeTags(violation.tags);
    const list = axeByWcag.get(code) || [];
    list.push({
      id: violation.id,
      help: violation.help,
      nodeCount: violation.nodes?.length || 0,
    });
    axeByWcag.set(code, list);
  }

  const bothDetected: AxeCrossCheckSummary['bothDetected'] = [];
  const onlyInternal: AxeCrossCheckSummary['onlyInternal'] = [];
  const onlyAxe: AxeCrossCheckSummary['onlyAxe'] = [];

  for (const [code, ruleMap] of internalByWcag.entries()) {
    const axeMatches = axeByWcag.get(code);
    if (axeMatches && axeMatches.length > 0) {
      bothDetected.push({
        wcagCriterion: code,
        internalRuleIds: Array.from(ruleMap.keys()),
        axeRuleIds: axeMatches.map((a) => a.id),
      });
      continue;
    }
    for (const [ruleId, count] of ruleMap.entries()) {
      onlyInternal.push({ ruleId, wcagCriterion: code, count });
    }
  }

  for (const [code, axeMatches] of axeByWcag.entries()) {
    if (internalByWcag.has(code)) {
      continue;
    }
    for (const match of axeMatches) {
      onlyAxe.push({
        axeRuleId: match.id,
        wcagCriterion: code,
        help: match.help,
        nodeCount: match.nodeCount,
      });
    }
  }

  return {
    totalInternalIssues: report.issues.length,
    totalAxeViolations: (axeResults.violations || []).length,
    bothDetected,
    onlyInternal,
    onlyAxe,
  };
}

interface WindowWithOptionalAxe extends Window {
  axe?: {
    run: (context?: Document | Element) => Promise<AxeRunResultsLike>;
  };
}

/**
 * Executa o cruzamento com `window.axe.run(doc)` caso o `axe-core` já esteja carregado na página
 * ou no ambiente de teste (sem exigir dependência em tempo de execução).
 */
export async function runOptionalAxeCrossCheck(
  doc: Document,
  win: Window,
  report: AuditReport,
): Promise<AxeCrossCheckSummary | null> {
  const axeHost = win as WindowWithOptionalAxe;
  if (!axeHost.axe || typeof axeHost.axe.run !== 'function') {
    return null;
  }
  const results = await axeHost.axe.run(doc);
  return crossCheckWithAxeResults(report, results);
}
