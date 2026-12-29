import {
  calculateAccessibilityScore,
  calculateSecurityScore,
  calculateUsabilityScore,
} from '../analyzers/audit-score';
import { resolveEn301549Clause, resolveRgaaCriterion } from '../analyzers/compliance-profiles';
import {
  DISABILITY_GROUP_METADATA,
  formatAssistiveTechLabel,
  formatIntensityLabel,
} from '../analyzers/disability-impact-metadata';
import { summarizeImpactByEn301549Clause } from '../analyzers/disability-impact-registry';
import { resolveEmagRecommendation } from '../analyzers/emag-mapping';
import { buildWcagCoverageMatrix } from '../analyzers/wcag-coverage-matrix';
import { getProfileColumnHeading, getReportI18n, ReportI18nStrings } from '../i18n/report-i18n';
import {
  AuditReport,
  ComplianceProfileId,
  ReportExportOptions,
  WcagCriterionCoverageEntry,
  WcagLevel,
} from '../types/audit';

function sanitizeTableCell(text: string): string {
  return text.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim();
}

function resolveProfileCodeForCriterion(code: string, profile: ComplianceProfileId): string {
  if (profile === 'en-301-549') {
    return resolveEn301549Clause(code) || '-';
  }
  if (profile === 'rgaa-4.1') {
    return resolveRgaaCriterion(code) || '-';
  }
  return resolveEmagRecommendation(code) || '-';
}

function mapCoverageStatusToSupportLabel(
  entry: WcagCriterionCoverageEntry,
  strings: ReportI18nStrings,
): string {
  switch (entry.status) {
    case 'fail':
      return strings.vpatSupportNone;
    case 'partial':
      return strings.vpatSupportPartial;
    case 'not-applicable':
      return strings.vpatSupportNa;
    case 'manual-pending':
      return strings.vpatSupportPending;
    case 'not-evaluated':
      return strings.vpatSupportNotEvaluated;
    case 'pass':
      return strings.vpatSupportFull;
  }
}

function renderVpatCoverageRows(
  report: AuditReport,
  entries: ReadonlyArray<WcagCriterionCoverageEntry>,
  strings: ReportI18nStrings,
  profile: ComplianceProfileId,
): string[] {
  const manualItems = report.manualChecklist || [];
  const rows: string[] = [];

  for (const entry of entries) {
    const matchingManual = manualItems.filter((item) => item.wcagCriterion.includes(entry.code));
    const supportLevel = mapCoverageStatusToSupportLabel(entry, strings);

    const remarksParts: string[] = [];
    if (entry.errorCount > 0 || entry.warningCount > 0) {
      remarksParts.push(strings.vpatAutomatedPrefix(entry.errorCount, entry.warningCount));
    } else if (entry.certainRuleIds.length > 0) {
      remarksParts.push(strings.vpatNoAutomatedFail);
    } else if (matchingManual.length === 0) {
      remarksParts.push(strings.vpatNoAutomatedCoverage);
    }

    for (const m of matchingManual) {
      const noteText = m.notes ? ` (${m.notes})` : '';
      remarksParts.push(`Checklist [${m.status}]${noteText}`);
    }

    const profileRef = resolveProfileCodeForCriterion(entry.code, profile);
    rows.push(
      `| ${entry.code} ${sanitizeTableCell(entry.name)} | ${entry.level} | ${sanitizeTableCell(profileRef)} | ${supportLevel} | ${sanitizeTableCell(remarksParts.join(' '))} |`,
    );
  }

  return rows;
}

function renderEn301549FunctionalPerformanceSection(
  report: AuditReport,
  strings: ReportI18nStrings,
): string[] {
  const summaries = summarizeImpactByEn301549Clause(report.issues);
  const locale = strings.locale;
  const rows = summaries.map((item) => {
    const meta = DISABILITY_GROUP_METADATA[item.group];
    const statement = `${meta.icon} ${meta.en301549Names[locale] || meta.en301549Names['pt-BR']}`;
    let supportLevel: string;
    if (item.blocksCount > 0 && item.errorCount > 0) {
      supportLevel = strings.vpatSupportNone;
    } else if (item.totalCount > 0) {
      supportLevel = strings.vpatSupportPartial;
    } else {
      supportLevel = strings.vpatSupportFull;
    }

    let remarks: string;
    if (item.totalCount === 0) {
      remarks = strings.vpatNoAutomatedFail;
    } else {
      const breakdown =
        `${formatIntensityLabel('blocks', locale)}: ${item.blocksCount}, ` +
        `${formatIntensityLabel('hinders', locale)}: ${item.hindersCount}, ` +
        `${formatIntensityLabel('inconveniences', locale)}: ${item.inconveniencesCount}`;
      const techs = item.assistiveTechnologies
        .map((t) => formatAssistiveTechLabel(t, locale))
        .join(', ');
      const rules = item.topRuleIds.map((r) => `\`${r}\``).join(', ');
      remarks = `${breakdown}. Rules: ${rules}.${techs ? ` AT: ${techs}.` : ''}`;
    }

    return `| ${sanitizeTableCell(statement)} | ${supportLevel} | ${sanitizeTableCell(remarks)} |`;
  });

  return [
    '',
    `## ${strings.vpatEnClause4Heading}`,
    '',
    `| ${strings.vpatEnClause4ColStatement} | ${strings.vpatColSupport} | ${strings.vpatEnClause4ColImpact} |`,
    '| --- | --- | --- |',
    ...rows,
  ];
}

function renderUsabilitySupplementalSection(
  report: AuditReport,
  strings: ReportI18nStrings,
): string[] {
  const ux = report.summary.usabilityScore ?? calculateUsabilityScore(report.issues);
  const heading =
    strings.locale === 'en'
      ? '## Supplemental Usability Indicator (Separate from WCAG Conformance)'
      : strings.locale === 'es'
        ? '## Indicador Complementario de Usabilidad (Separado de la Conformidad WCAG)'
        : '## Indicador Complementar de Usabilidade (Separado da Conformidade WCAG)';
  const note =
    strings.locale === 'en'
      ? 'Heuristic usability findings (Nielsen/ISO 9241) do not affect WCAG A/AA/AAA conformance status.'
      : strings.locale === 'es'
        ? 'Los hallazgos heurísticos de usabilidad (Nielsen/ISO 9241) no alteran la conformidad WCAG A/AA/AAA.'
        : 'Achados heurísticos de usabilidade (Nielsen/ISO 9241) não alteram a nota nem o status de conformidade WCAG A/AA/AAA.';

  const counts = new Map<string, number>();
  for (const issue of report.issues) {
    if (issue.category !== 'usability') {
      continue;
    }
    counts.set(issue.ruleId, (counts.get(issue.ruleId) ?? 0) + 1);
  }
  const topRules = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([ruleId, count]) => `\`${ruleId}\` (${count}×)`)
    .join(', ');

  const lines = [
    '',
    heading,
    '',
    `> ${note}`,
    '',
    `- **${strings.cardUsabilityScore}:** ${ux.score}/100 (${ux.grade})`,
    `- **${strings.catUsability}:** ${ux.issueCount} (${ux.errorCount} error(s), ${ux.warningCount} warning(s))`,
  ];
  if (topRules) {
    lines.push(`- **Top heuristics:** ${topRules}`);
  }
  if (report.interactionCost) {
    const ic = report.interactionCost;
    lines.push(
      `- **Interaction Cost (Keyboard / SR):** Tab=${ic.totalTabStops}, to \`<main>\`=${ic.tabStopsToMain ?? 'n/a'}, to 1st field=${ic.tabStopsToFirstFormField ?? 'n/a'}, SR to \`<main>\`=${ic.screenReaderStopsToMain ?? 'n/a'}`,
    );
  }
  const sec = report.summary.securityScore ?? calculateSecurityScore(report.issues);
  if (sec.issueCount > 0 || report.summary.securityScore) {
    lines.push(
      `- **${strings.cardSecurityScore}:** ${sec.score}/100 (${sec.grade}) — ${sec.issueCount} (${sec.errorCount} error(s), ${sec.warningCount} warning(s))`,
    );
  }
  return lines;
}

/**
 * Gera um Relatório de Conformidade de Acessibilidade (ACR / VPAT 2.5) em Markdown,
 * com suporte multilíngue (`pt-BR`, `en`, `es`), perfis (`eMAG 3.1`, `EN 301 549`, `RGAA 4.1`),
 * Matriz de Cobertura WCAG honesta (evitando falsos "Suporta"), Declarações EN 301 549 Cláusula 4 e seção AAA seletiva.
 */
export function serializeReportToVpatMarkdown(
  report: AuditReport,
  productName?: string,
  options: ReportExportOptions = {},
): string {
  const strings = getReportI18n(options.locale);
  const profile: ComplianceProfileId = options.profile ?? 'emag-3.1';
  const profileCol = getProfileColumnHeading(profile, strings.locale);
  const scoreSummary =
    report.summary.accessibilityScore ?? calculateAccessibilityScore(report.issues);
  const title = productName?.trim() || report.pageTitle || 'Aplicação Web Auditada';
  const gradeLabel =
    strings.locale === 'pt-BR' ? `Conceito ${scoreSummary.grade}` : `Grade ${scoreSummary.grade}`;

  const hasAaaIssues = report.issues.some((i) => i.wcagLevel === 'AAA');
  const includeAAA = Boolean(options.includeAAA || profile === 'wcag22-aaa' || hasAaaIssues);
  const coverage = buildWcagCoverageMatrix(report, {
    includeAAA,
    locale: strings.locale,
  });

  const aaEntries = coverage.criteria.filter((c) => c.level !== ('AAA' as WcagLevel));
  const aaaEntries = coverage.criteria.filter((c) => c.level === 'AAA');

  const lines: string[] = [
    `# ${strings.vpatTitlePrefix} — ${title}`,
    '',
    `- **${strings.vpatAuditedUrl}:** ${report.url || '(n/a)'}`,
    `- **${strings.vpatAuditDate}:** ${report.auditedAtIso}`,
    `- **${strings.vpatDocLang}:** ${report.documentLang}`,
    `- **${strings.vpatScore}:** ${scoreSummary.score}/100 (${gradeLabel})`,
    `- **${strings.vpatAutomatedSummary}:** ${report.summary.errorCount} ${strings.sevError.toLowerCase()}(s), ${report.summary.warningCount} ${strings.sevWarning.toLowerCase()}(s)`,
    `- **${strings.vpatCoverageSummary(
      coverage.summary.automatedCount,
      coverage.summary.partialCount,
      coverage.summary.manualOnlyCount,
      coverage.summary.notTestedCount,
    )}**`,
    '',
    `## ${strings.vpatTableHeading}`,
    '',
    `| ${strings.vpatColCriterion} | ${strings.vpatColLevel} | ${profileCol} | ${strings.vpatColSupport} | ${strings.vpatColRemarks} |`,
    '| --- | --- | --- | --- | --- |',
    ...renderVpatCoverageRows(report, aaEntries, strings, profile),
  ];

  if (includeAAA && aaaEntries.length > 0) {
    lines.push(
      '',
      `## ${strings.vpatAaaTableHeading}`,
      '',
      `| ${strings.vpatColCriterion} | ${strings.vpatColLevel} | ${profileCol} | ${strings.vpatColSupport} | ${strings.vpatColRemarks} |`,
      '| --- | --- | --- | --- | --- |',
      ...renderVpatCoverageRows(report, aaaEntries, strings, profile),
    );
  }

  lines.push(...renderEn301549FunctionalPerformanceSection(report, strings));
  lines.push(...renderUsabilitySupplementalSection(report, strings));
  lines.push('');
  return lines.join('\n');
}
