import { AuditGateResult } from '../analyzers/ci-gate';
import { prioritizeAuditIssues } from '../analyzers/impact-prioritizer';
import { getReportI18n } from '../i18n/report-i18n';
import { AuditReport, ReportExportOptions } from '../types/audit';
import { compareAuditReports, groupIssuesByRule } from './report-comparison';

export interface PrSummaryOptions extends ReportExportOptions {
  baselineReport?: AuditReport;
}

/**
 * Gera um resumo em Markdown para Pull Requests e GitHub Step Summary (`$GITHUB_STEP_SUMMARY`).
 */
export function formatMarkdownPrSummary(
  report: AuditReport,
  gate: AuditGateResult,
  options: PrSummaryOptions = {},
): string {
  const strings = getReportI18n(options.locale);
  const statusIcon = gate.passed ? '✅' : '❌';
  const statusText = gate.passed ? strings.prStatusPassed : strings.prStatusFailed;
  const lines: string[] = [
    `## ${statusIcon} ${strings.prTitle} — ${statusText}`,
    '',
    `- **${strings.pageLabel}:** ${report.pageTitle} (\`${report.url || 'local'}\`)`,
    `- **${strings.profileLabel}:** \`${options.profile ?? 'emag-3.1'}\``,
    '',
    `| ${strings.prMetric} | ${strings.prValue} |`,
    '| --- | --- |',
    `| ${strings.cardScore} | **${gate.score}/100 (${gate.grade})** |`,
    `| ${strings.ciErrors} | ${gate.effectiveErrorCount} |`,
    `| ${strings.ciWarnings} | ${gate.effectiveWarningCount} |`,
    `| ${strings.ciIgnored} | ${gate.ignoredIssuesCount} |`,
    `| ${strings.ciNew} | ${gate.newIssuesCount} |`,
    `| ${strings.cardKeyboard} | ${report.summary.totalFocusableElements} |`,
    `| ${strings.cardContrast} | ${report.summary.passedContrastChecks}/${report.summary.totalContrastChecks} |`,
  ];

  if (options.baselineReport) {
    const diff = compareAuditReports(options.baselineReport, report);
    lines.push(
      '',
      `> ${strings.prBaselineDiff(diff.newIssues.length, diff.resolvedIssues.length)}`,
    );
  }

  if (gate.reasons.length > 0) {
    lines.push('', `### Gate / Budget`, '');
    for (const reason of gate.reasons) {
      lines.push(`- ${reason}`);
    }
  }

  const buckets = groupIssuesByRule(gate.filteredIssues).slice(0, 10);
  if (buckets.length > 0) {
    lines.push(
      '',
      `### ${strings.ciTopRules}`,
      '',
      `| ${strings.colSeverity} | ${strings.colOccurrences} | \`ruleId\` | ${strings.colWcag} | ${strings.colIssue} |`,
      '| --- | --- | --- | --- | --- |',
    );
    for (const b of buckets) {
      lines.push(
        `| ${b.severity.toUpperCase()} | ${b.issues.length} | \`${b.ruleId}\` | ${b.wcagCriterion} (${b.wcagLevel}) | ${b.title.replace(/\|/g, '\\|')} |`,
      );
    }

    const impact = prioritizeAuditIssues(gate.filteredIssues);
    if (impact.prioritizedBuckets.length > 0) {
      lines.push(
        '',
        '### Prioridade por Impacto (Severidade × Alcance × Esforço)',
        '',
        '| Tier | Impacto | Esforço | `ruleId` | Grupos Afetados |',
        '| --- | --- | --- | --- | --- |',
      );
      for (const item of impact.prioritizedBuckets.slice(0, 6)) {
        lines.push(
          `| ${item.tier.toUpperCase()} | ${item.impactScore}/100 | ${item.estimatedEffort} | \`${item.ruleId}\` (${item.occurrences}×) | ${item.affectedGroups.join(', ')} |`,
        );
      }
    }
  }

  lines.push('');
  return lines.join('\n');
}
