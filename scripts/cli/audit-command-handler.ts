import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { JSDOM } from 'jsdom';
import {
  AuditConfigFile,
  mergeAuditConfig,
  parseAuditConfigJson,
} from '../../src/analyzers/audit-config';
import { runAccessibilityAudit } from '../../src/analyzers/audit-runner';
import {
  AccessibilityGrade,
  AuditGateOptions,
  AuditGateResult,
  evaluateAuditGate,
  formatCiSummary,
} from '../../src/analyzers/ci-gate';
import { parseAuditReportJson } from '../../src/exporters/report-comparison';
import {
  buildActionableTickets,
  buildAuditEvidenceZip,
  formatMarkdownPrSummary,
  generateAccessibilityStatementMarkdown,
  serializeReportToCsv,
  serializeReportToEarlJsonLd,
  serializeReportToHtml,
  serializeReportToJson,
  serializeReportToSarif,
  serializeReportToVpatMarkdown,
  serializeTicketsToAzureDevOpsCsv,
  serializeTicketsToGitLabCsv,
  serializeTicketsToJiraCsv,
  serializeToWcagEmReportToolJson,
} from '../../src/exporters/report-exporter';
import {
  AuditCategory,
  AuditReport,
  AuditRunOptions,
  ComplianceProfileId,
  ReportExportOptions,
  ReportLocale,
  WcagLevel,
} from '../../src/types/audit';
import {
  formatCoverageMatrixCliSummary,
  formatSkippedIframesCliSummary,
  formatTimingsCliLines,
  normalizeLocaleArg,
  parseBudgetPairs,
  parseCategoryListArg,
  parseCsvList,
  parseFloatArg,
  parseNonNegativeIntArg,
  parseProfileArg,
  requireFlagValue,
  writeReportOutput,
} from './cli-arg-helpers';

export interface ParsedAuditCommand {
  mode: 'audit';
  filePath: string;
  url: string;
  maxErrors: number;
  maxWarnings?: number;
  minScore?: number;
  minGrade?: AccessibilityGrade;
  minUsabilityScore?: number;
  maxUsabilityIssues?: number;
  minSecurityScore?: number;
  maxSecurityIssues?: number;
  maxTabStops?: number;
  maxByCategory?: Partial<Record<AuditCategory, number>>;
  maxByRule?: Record<string, number>;
  maxByLevel?: Partial<Record<WcagLevel, number>>;
  ignoredRuleIds: string[];
  excludedSelectors?: string[];
  baselinePath?: string;
  updateBaselinePath?: string;
  configPath?: string;
  failOnNew: boolean;
  failOnlyOnNewIssues?: boolean;
  onlyCertain?: boolean;
  includeAAA?: boolean;
  fast?: boolean;
  timings?: boolean;
  onlyCategories?: AuditCategory[];
  onlyRuleIds?: string[];
  locale?: ReportLocale;
  profile?: ComplianceProfileId;
  outHtml?: string;
  outJson?: string;
  outCsv?: string;
  outSarif?: string;
  outVpat?: string;
  outEarl?: string;
  outPrMd?: string;
  outEvidenceZip?: string;
  outStatementMd?: string;
  outJiraCsv?: string;
  outAzureCsv?: string;
  outGitlabCsv?: string;
  outWcagEm?: string;
}

export function parseAuditArgs(rest: string[]): ParsedAuditCommand {
  let filePath = '';
  let url = 'https://local.audit/index.html';
  let maxErrors = 0;
  let maxWarnings: number | undefined;
  let minScore: number | undefined;
  let minGrade: AccessibilityGrade | undefined;
  let minUsabilityScore: number | undefined;
  let maxUsabilityIssues: number | undefined;
  let minSecurityScore: number | undefined;
  let maxSecurityIssues: number | undefined;
  let maxTabStops: number | undefined;
  let maxByCategory: Partial<Record<AuditCategory, number>> | undefined;
  let maxByRule: Record<string, number> | undefined;
  let maxByLevel: Partial<Record<WcagLevel, number>> | undefined;
  let ignoredRuleIds: string[] = [];
  let excludedSelectors: string[] | undefined;
  let baselinePath: string | undefined;
  let updateBaselinePath: string | undefined;
  let configPath: string | undefined;
  let failOnNew = false;
  let failOnlyOnNewIssues: boolean | undefined;
  let onlyCertain: boolean | undefined;
  let includeAAA: boolean | undefined;
  let fast: boolean | undefined;
  let timings: boolean | undefined;
  let onlyCategories: AuditCategory[] | undefined;
  let onlyRuleIds: string[] | undefined;
  let locale: ReportLocale | undefined;
  let profile: ComplianceProfileId | undefined;
  let outHtml: string | undefined;
  let outJson: string | undefined;
  let outCsv: string | undefined;
  let outSarif: string | undefined;
  let outVpat: string | undefined;
  let outEarl: string | undefined;
  let outPrMd: string | undefined;
  let outEvidenceZip: string | undefined;
  let outStatementMd: string | undefined;
  let outJiraCsv: string | undefined;
  let outAzureCsv: string | undefined;
  let outGitlabCsv: string | undefined;
  let outWcagEm: string | undefined;

  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i];
    if (!arg.startsWith('--') && !filePath) {
      filePath = arg;
      continue;
    }
    if (arg === '--fail-on-new') {
      failOnNew = true;
      continue;
    }
    if (arg === '--baseline-only') {
      failOnlyOnNewIssues = true;
      continue;
    }
    if (arg === '--only-certain') {
      onlyCertain = true;
      continue;
    }
    if (arg === '--include-aaa') {
      includeAAA = true;
      continue;
    }
    if (arg === '--fast') {
      fast = true;
      continue;
    }
    if (arg === '--timings' || arg === '--profile-perf') {
      timings = true;
      continue;
    }
    if (arg === '--url') {
      url = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--max-errors') {
      maxErrors = parseNonNegativeIntArg(requireFlagValue(rest, i, arg), arg);
      i += 1;
      continue;
    }
    if (arg === '--max-warnings') {
      maxWarnings = parseNonNegativeIntArg(requireFlagValue(rest, i, arg), arg);
      i += 1;
      continue;
    }
    if (arg === '--min-score') {
      minScore = parseFloatArg(requireFlagValue(rest, i, arg), arg, 0, 100);
      i += 1;
      continue;
    }
    if (arg === '--min-grade') {
      const g = requireFlagValue(rest, i, arg).toUpperCase();
      if (g !== 'A' && g !== 'B' && g !== 'C' && g !== 'D' && g !== 'F') {
        throw new Error(`Invalid minGrade "${g}". Expected A, B, C, D, or F.`);
      }
      minGrade = g;
      i += 1;
      continue;
    }
    if (arg === '--max-by-category') {
      maxByCategory = parseBudgetPairs(
        requireFlagValue(rest, i, arg),
        arg,
        new Set<AuditCategory>(['keyboard', 'contrast', 'screen-reader', 'plain-language']),
      ) as Partial<Record<AuditCategory, number>>;
      i += 1;
      continue;
    }
    if (arg === '--max-by-rule') {
      maxByRule = parseBudgetPairs(requireFlagValue(rest, i, arg), arg);
      i += 1;
      continue;
    }
    if (arg === '--max-by-level') {
      maxByLevel = parseBudgetPairs(
        requireFlagValue(rest, i, arg),
        arg,
        new Set<WcagLevel>(['A', 'AA', 'AAA']),
      ) as Partial<Record<WcagLevel, number>>;
      i += 1;
      continue;
    }
    if (arg === '--categories') {
      onlyCategories = parseCategoryListArg(requireFlagValue(rest, i, arg), arg);
      i += 1;
      continue;
    }
    if (arg === '--only-rules') {
      const list = parseCsvList(requireFlagValue(rest, i, arg));
      if (list.length === 0) {
        throw new Error(`Missing rule list for ${arg}.`);
      }
      onlyRuleIds = list;
      i += 1;
      continue;
    }
    if (arg === '--locale') {
      locale = normalizeLocaleArg(requireFlagValue(rest, i, arg));
      i += 1;
      continue;
    }
    if (arg === '--profile') {
      profile = parseProfileArg(requireFlagValue(rest, i, arg));
      i += 1;
      continue;
    }
    if (arg === '--ignore-rules') {
      ignoredRuleIds = parseCsvList(requireFlagValue(rest, i, arg));
      i += 1;
      continue;
    }
    if (arg === '--exclude-selectors') {
      excludedSelectors = parseCsvList(requireFlagValue(rest, i, arg));
      i += 1;
      continue;
    }
    if (arg === '--baseline') {
      baselinePath = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--update-baseline') {
      updateBaselinePath = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--config') {
      configPath = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--out-html') {
      outHtml = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--out-json') {
      outJson = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--out-csv') {
      outCsv = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--out-sarif') {
      outSarif = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--out-vpat') {
      outVpat = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--out-earl') {
      outEarl = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--out-pr-md') {
      outPrMd = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--out-evidence-zip') {
      outEvidenceZip = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--min-usability-score') {
      minUsabilityScore = parseFloatArg(requireFlagValue(rest, i, arg), arg, 0, 100);
      i += 1;
      continue;
    }
    if (arg === '--max-usability-issues') {
      maxUsabilityIssues = parseNonNegativeIntArg(requireFlagValue(rest, i, arg), arg);
      i += 1;
      continue;
    }
    if (arg === '--min-security-score') {
      minSecurityScore = parseFloatArg(requireFlagValue(rest, i, arg), arg, 0, 100);
      i += 1;
      continue;
    }
    if (arg === '--max-security-issues') {
      maxSecurityIssues = parseNonNegativeIntArg(requireFlagValue(rest, i, arg), arg);
      i += 1;
      continue;
    }
    if (arg === '--max-tab-stops') {
      maxTabStops = parseNonNegativeIntArg(requireFlagValue(rest, i, arg), arg);
      i += 1;
      continue;
    }
    if (arg === '--out-statement-md') {
      outStatementMd = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--out-jira-csv') {
      outJiraCsv = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--out-azure-csv') {
      outAzureCsv = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--out-gitlab-csv') {
      outGitlabCsv = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--out-wcag-em') {
      outWcagEm = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    throw new Error(`Invalid argument "${arg}". Expected HTML file path and supported --flags.`);
  }

  if (!filePath) {
    throw new Error('Missing target HTML file path. Expected "audit <file.html> [options]".');
  }

  return {
    mode: 'audit',
    filePath,
    url,
    maxErrors,
    maxWarnings,
    ...(minScore !== undefined ? { minScore } : {}),
    ...(minGrade !== undefined ? { minGrade } : {}),
    ...(minUsabilityScore !== undefined ? { minUsabilityScore } : {}),
    ...(maxUsabilityIssues !== undefined ? { maxUsabilityIssues } : {}),
    ...(minSecurityScore !== undefined ? { minSecurityScore } : {}),
    ...(maxSecurityIssues !== undefined ? { maxSecurityIssues } : {}),
    ...(maxTabStops !== undefined ? { maxTabStops } : {}),
    ...(maxByCategory ? { maxByCategory } : {}),
    ...(maxByRule ? { maxByRule } : {}),
    ...(maxByLevel ? { maxByLevel } : {}),
    ignoredRuleIds,
    ...(excludedSelectors ? { excludedSelectors } : {}),
    baselinePath,
    ...(updateBaselinePath ? { updateBaselinePath } : {}),
    ...(configPath ? { configPath } : {}),
    failOnNew,
    ...(failOnlyOnNewIssues !== undefined ? { failOnlyOnNewIssues } : {}),
    ...(onlyCertain !== undefined ? { onlyCertain } : {}),
    ...(includeAAA !== undefined ? { includeAAA } : {}),
    ...(fast !== undefined ? { fast } : {}),
    ...(timings !== undefined ? { timings } : {}),
    ...(onlyCategories ? { onlyCategories } : {}),
    ...(onlyRuleIds ? { onlyRuleIds } : {}),
    ...(locale ? { locale } : {}),
    ...(profile ? { profile } : {}),
    outHtml,
    outJson,
    outCsv,
    ...(outSarif ? { outSarif } : {}),
    ...(outVpat ? { outVpat } : {}),
    ...(outEarl ? { outEarl } : {}),
    ...(outPrMd ? { outPrMd } : {}),
    ...(outEvidenceZip ? { outEvidenceZip } : {}),
    ...(outStatementMd ? { outStatementMd } : {}),
    ...(outJiraCsv ? { outJiraCsv } : {}),
    ...(outAzureCsv ? { outAzureCsv } : {}),
    ...(outGitlabCsv ? { outGitlabCsv } : {}),
    ...(outWcagEm ? { outWcagEm } : {}),
  };
}

/**
 * Audita uma string HTML em ambiente JSDOM isolado e avalia os critérios do gate de CI/CD.
 */
export function auditHtmlContent(
  html: string,
  url: string,
  gateOptions: AuditGateOptions &
    Pick<
      AuditRunOptions,
      'includeAAA' | 'profile' | 'fastMode' | 'onlyCategories' | 'onlyRuleIds'
    > = {},
): { report: AuditReport; gate: AuditGateResult } {
  const dom = new JSDOM(html, { url });
  try {
    const report = runAccessibilityAudit(
      dom.window.document,
      dom.window as unknown as Window,
      undefined,
      {
        excludedSelectors: gateOptions.excludedSelectors,
        ignoredRuleIds: gateOptions.ignoredRuleIds,
        includeAAA: gateOptions.includeAAA,
        profile: gateOptions.profile,
        fastMode: gateOptions.fastMode,
        onlyCategories: gateOptions.onlyCategories,
        onlyRuleIds: gateOptions.onlyRuleIds,
      },
    );
    const gate = evaluateAuditGate(report, gateOptions);
    return { report, gate };
  } finally {
    dom.window.close();
  }
}

/**
 * Mescla opções de `.a11yrc.json` com flags explicitamente informadas na linha de comando.
 */
export function resolveEffectiveCliConfig(
  cmd: ParsedAuditCommand,
  fileConfig: AuditConfigFile,
  rawArgv: string[] = [],
): AuditConfigFile {
  const cliOverrides: Partial<AuditConfigFile> = {
    ...(rawArgv.includes('--max-errors') ? { maxErrors: cmd.maxErrors } : {}),
    ...(cmd.maxWarnings !== undefined ? { maxWarnings: cmd.maxWarnings } : {}),
    ...(cmd.minScore !== undefined ? { minScore: cmd.minScore } : {}),
    ...(cmd.minGrade !== undefined ? { minGrade: cmd.minGrade } : {}),
    ...(cmd.minUsabilityScore !== undefined ? { minUsabilityScore: cmd.minUsabilityScore } : {}),
    ...(cmd.maxUsabilityIssues !== undefined ? { maxUsabilityIssues: cmd.maxUsabilityIssues } : {}),
    ...(cmd.minSecurityScore !== undefined ? { minSecurityScore: cmd.minSecurityScore } : {}),
    ...(cmd.maxSecurityIssues !== undefined ? { maxSecurityIssues: cmd.maxSecurityIssues } : {}),
    ...(cmd.maxTabStops !== undefined ? { maxTabStops: cmd.maxTabStops } : {}),
    ...(cmd.maxByCategory ? { maxByCategory: cmd.maxByCategory } : {}),
    ...(cmd.maxByRule ? { maxByRule: cmd.maxByRule } : {}),
    ...(cmd.maxByLevel ? { maxByLevel: cmd.maxByLevel } : {}),
    ...(rawArgv.includes('--url') ? { url: cmd.url } : {}),
    ...(rawArgv.includes('--fail-on-new') ? { failOnNew: cmd.failOnNew } : {}),
    ...(cmd.failOnlyOnNewIssues !== undefined
      ? { failOnlyOnNewIssues: cmd.failOnlyOnNewIssues }
      : {}),
    ...(cmd.onlyCertain !== undefined ? { onlyCertain: cmd.onlyCertain } : {}),
    ...(cmd.includeAAA !== undefined ? { includeAAA: cmd.includeAAA } : {}),
    ...(cmd.locale !== undefined ? { locale: cmd.locale } : {}),
    ...(cmd.profile !== undefined ? { profile: cmd.profile } : {}),
    ...(cmd.ignoredRuleIds.length > 0 ? { ignoredRuleIds: cmd.ignoredRuleIds } : {}),
    ...(cmd.excludedSelectors ? { excludedSelectors: cmd.excludedSelectors } : {}),
  };
  return mergeAuditConfig(fileConfig, cliOverrides);
}

export async function writeAuditArtifactOutputs(
  report: AuditReport,
  gate: AuditGateResult,
  outs: {
    outHtml?: string;
    outJson?: string;
    outCsv?: string;
    outSarif?: string;
    outVpat?: string;
    outEarl?: string;
    outPrMd?: string;
    outEvidenceZip?: string;
    outStatementMd?: string;
    outJiraCsv?: string;
    outAzureCsv?: string;
    outGitlabCsv?: string;
    outWcagEm?: string;
    updateBaselinePath?: string;
    baselineReport?: AuditReport;
  },
  exportOptions: ReportExportOptions,
): Promise<void> {
  if (outs.outHtml) {
    await writeReportOutput(outs.outHtml, serializeReportToHtml(report, exportOptions));
  }
  if (outs.outJson) {
    await writeReportOutput(outs.outJson, serializeReportToJson(report));
  }
  if (outs.outCsv) {
    await writeReportOutput(outs.outCsv, serializeReportToCsv(report));
  }
  if (outs.outSarif) {
    await writeReportOutput(outs.outSarif, serializeReportToSarif(report));
  }
  if (outs.outVpat) {
    await writeReportOutput(
      outs.outVpat,
      serializeReportToVpatMarkdown(report, undefined, exportOptions),
    );
  }
  if (outs.outEarl) {
    await writeReportOutput(outs.outEarl, serializeReportToEarlJsonLd(report, exportOptions));
  }
  if (outs.outPrMd) {
    await writeReportOutput(
      outs.outPrMd,
      formatMarkdownPrSummary(report, gate, {
        ...exportOptions,
        baselineReport: outs.baselineReport,
      }),
    );
  }
  if (outs.outEvidenceZip) {
    await writeReportOutput(outs.outEvidenceZip, buildAuditEvidenceZip(report, exportOptions));
  }
  if (outs.outStatementMd) {
    await writeReportOutput(
      outs.outStatementMd,
      generateAccessibilityStatementMarkdown(report, {
        organizationName: 'Instituição Responsável',
        productName: report.pageTitle,
        locale: exportOptions.locale,
      }),
    );
  }
  if (outs.outJiraCsv || outs.outAzureCsv || outs.outGitlabCsv) {
    const tickets = buildActionableTickets(report);
    if (outs.outJiraCsv) {
      await writeReportOutput(outs.outJiraCsv, serializeTicketsToJiraCsv(tickets));
    }
    if (outs.outAzureCsv) {
      await writeReportOutput(outs.outAzureCsv, serializeTicketsToAzureDevOpsCsv(tickets));
    }
    if (outs.outGitlabCsv) {
      await writeReportOutput(outs.outGitlabCsv, serializeTicketsToGitLabCsv(tickets));
    }
  }
  if (outs.outWcagEm) {
    await writeReportOutput(
      outs.outWcagEm,
      serializeToWcagEmReportToolJson(report, undefined, { includeAAA: exportOptions.includeAAA }),
    );
  }
  if (outs.updateBaselinePath) {
    await writeReportOutput(outs.updateBaselinePath, serializeReportToJson(report));
  }
}

export async function runAuditSubcommand(
  cmd: ParsedAuditCommand,
  rawArgv: string[] = [],
): Promise<number> {
  const html = await readFile(resolve(cmd.filePath), 'utf8');
  const baselineReport = cmd.baselinePath
    ? parseAuditReportJson(await readFile(resolve(cmd.baselinePath), 'utf8'))
    : undefined;
  const fileConfig = cmd.configPath
    ? parseAuditConfigJson(await readFile(resolve(cmd.configPath), 'utf8'))
    : {};
  const merged = resolveEffectiveCliConfig(cmd, fileConfig, rawArgv);

  const exportOptions: ReportExportOptions = {
    locale: merged.locale ?? cmd.locale ?? 'pt-BR',
    profile: merged.profile ?? cmd.profile ?? 'emag-3.1',
    includeAAA: merged.includeAAA ?? cmd.includeAAA,
  };

  const wcagOnlyCategories: AuditCategory[] = [
    'keyboard',
    'contrast',
    'screen-reader',
    'plain-language',
  ];
  const effectiveOnlyCategories =
    merged.includeUsability === false
      ? cmd.onlyCategories
        ? cmd.onlyCategories.filter((cat) => cat !== 'usability')
        : wcagOnlyCategories
      : cmd.onlyCategories;

  const { report, gate } = auditHtmlContent(html, merged.url ?? cmd.url, {
    maxErrors: merged.maxErrors ?? cmd.maxErrors,
    maxWarnings: merged.maxWarnings ?? cmd.maxWarnings,
    minScore: merged.minScore ?? cmd.minScore,
    minGrade: merged.minGrade ?? cmd.minGrade,
    minUsabilityScore: merged.minUsabilityScore ?? cmd.minUsabilityScore,
    maxUsabilityIssues: merged.maxUsabilityIssues ?? cmd.maxUsabilityIssues,
    minSecurityScore: merged.minSecurityScore ?? cmd.minSecurityScore,
    maxSecurityIssues: merged.maxSecurityIssues ?? cmd.maxSecurityIssues,
    maxTabStops: merged.maxTabStops ?? cmd.maxTabStops,
    maxByCategory: merged.maxByCategory ?? cmd.maxByCategory,
    maxByRule: merged.maxByRule ?? cmd.maxByRule,
    maxByLevel: merged.maxByLevel ?? cmd.maxByLevel,
    ignoredRuleIds: merged.ignoredRuleIds ?? cmd.ignoredRuleIds,
    excludedSelectors: merged.excludedSelectors ?? cmd.excludedSelectors,
    baselineReport,
    failOnNewIssues: merged.failOnNew ?? cmd.failOnNew,
    failOnlyOnNewIssues: merged.failOnlyOnNewIssues ?? cmd.failOnlyOnNewIssues,
    suppressions: merged.suppressions ?? fileConfig.suppressions,
    onlyCertain: merged.onlyCertain ?? cmd.onlyCertain,
    includeAAA: exportOptions.includeAAA,
    profile: exportOptions.profile,
    fastMode: cmd.fast,
    onlyCategories: effectiveOnlyCategories,
    onlyRuleIds: cmd.onlyRuleIds,
  });

  await writeAuditArtifactOutputs(
    report,
    gate,
    {
      outHtml: cmd.outHtml,
      outJson: cmd.outJson,
      outCsv: cmd.outCsv,
      outSarif: cmd.outSarif,
      outVpat: cmd.outVpat,
      outEarl: cmd.outEarl,
      outPrMd: cmd.outPrMd,
      outEvidenceZip: cmd.outEvidenceZip,
      outStatementMd: cmd.outStatementMd,
      outJiraCsv: cmd.outJiraCsv,
      outAzureCsv: cmd.outAzureCsv,
      outGitlabCsv: cmd.outGitlabCsv,
      outWcagEm: cmd.outWcagEm,
      updateBaselinePath: cmd.updateBaselinePath,
      baselineReport,
    },
    exportOptions,
  );

  console.log(formatCiSummary(report, gate, exportOptions.locale));
  const iframeSummary = formatSkippedIframesCliSummary(report.skippedIframes);
  if (iframeSummary) {
    console.log(iframeSummary);
  }
  const coverageSummary = formatCoverageMatrixCliSummary(report.coverageMatrix);
  if (coverageSummary) {
    console.log(coverageSummary);
  }
  if (cmd.timings) {
    for (const line of formatTimingsCliLines(report.performanceProfile)) {
      console.log(line);
    }
  }
  return gate.passed ? 0 : 1;
}
