import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { JSDOM } from 'jsdom';
import { runAccessibilityAudit } from '../../src/analyzers/audit-runner';
import { calculateAccessibilityScore } from '../../src/analyzers/audit-score';
import {
  aggregatePortfolioResults,
  parsePortfolioConfigJson,
} from '../../src/analyzers/portfolio-aggregator';
import {
  generateAccessibilityStatementHtml,
  generateAccessibilityStatementMarkdown,
  serializePortfolioToHtmlDashboard,
} from '../../src/exporters/report-exporter';
import { parseAuditReportJson } from '../../src/exporters/report-comparison';
import { AuditReport, PortfolioSiteResult, ReportLocale } from '../../src/types/audit';
import { crawlSiteUrls } from '../url-crawler';
import {
  normalizeLocaleArg,
  parseFloatArg,
  parseNonNegativeIntArg,
  requireFlagValue,
  writeReportOutput,
} from './cli-arg-helpers';

export interface ParsedStatementCommand {
  mode: 'statement';
  inputPath: string;
  organizationName: string;
  productName: string;
  email?: string;
  phone?: string;
  contactUrl?: string;
  locale?: ReportLocale;
  outMd?: string;
  outHtml?: string;
}

export interface ParsedPortfolioCommand {
  mode: 'portfolio';
  configPath: string;
  minScore?: number;
  maxErrors?: number;
  locale?: ReportLocale;
  outJson?: string;
  outHtml?: string;
}

export function parseStatementArgs(rest: string[]): ParsedStatementCommand {
  let inputPath = '';
  let organizationName = 'Instituição Responsável';
  let productName = '';
  let email: string | undefined;
  let phone: string | undefined;
  let contactUrl: string | undefined;
  let locale: ReportLocale | undefined;
  let outMd: string | undefined;
  let outHtml: string | undefined;

  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i];
    if (!arg.startsWith('--') && !inputPath) {
      inputPath = arg;
      continue;
    }
    if (arg === '--org') {
      organizationName = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--product') {
      productName = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--email') {
      email = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--phone') {
      phone = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--contact-url') {
      contactUrl = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--locale') {
      locale = normalizeLocaleArg(requireFlagValue(rest, i, arg));
      i += 1;
      continue;
    }
    if (arg === '--out-md') {
      outMd = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--out-html') {
      outHtml = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    throw new Error(`Unknown statement option "${arg}".`);
  }

  if (!inputPath) {
    throw new Error(
      'Missing input path. Expected "statement <report.json|page.html> --org <name> --product <name>".',
    );
  }

  return {
    mode: 'statement',
    inputPath,
    organizationName,
    productName,
    ...(email ? { email } : {}),
    ...(phone ? { phone } : {}),
    ...(contactUrl ? { contactUrl } : {}),
    ...(locale ? { locale } : {}),
    ...(outMd ? { outMd } : {}),
    ...(outHtml ? { outHtml } : {}),
  };
}

export function parsePortfolioArgs(rest: string[]): ParsedPortfolioCommand {
  let configPath = '';
  let minScore: number | undefined;
  let maxErrors: number | undefined;
  let locale: ReportLocale | undefined;
  let outJson: string | undefined;
  let outHtml: string | undefined;

  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i];
    if (!arg.startsWith('--') && !configPath) {
      configPath = arg;
      continue;
    }
    if (arg === '--min-score') {
      minScore = parseFloatArg(requireFlagValue(rest, i, arg), arg, 0, 100);
      i += 1;
      continue;
    }
    if (arg === '--max-errors') {
      maxErrors = parseNonNegativeIntArg(requireFlagValue(rest, i, arg), arg);
      i += 1;
      continue;
    }
    if (arg === '--locale') {
      locale = normalizeLocaleArg(requireFlagValue(rest, i, arg));
      i += 1;
      continue;
    }
    if (arg === '--out-json') {
      outJson = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    if (arg === '--out-html') {
      outHtml = requireFlagValue(rest, i, arg);
      i += 1;
      continue;
    }
    throw new Error(`Unknown portfolio option "${arg}".`);
  }

  if (!configPath) {
    throw new Error(
      'Missing portfolio config JSON. Expected "portfolio <portfolio.json> [options]".',
    );
  }

  return {
    mode: 'portfolio',
    configPath,
    ...(minScore !== undefined ? { minScore } : {}),
    ...(maxErrors !== undefined ? { maxErrors } : {}),
    ...(locale ? { locale } : {}),
    ...(outJson ? { outJson } : {}),
    ...(outHtml ? { outHtml } : {}),
  };
}

async function loadReportFromInput(inputPath: string): Promise<AuditReport> {
  const fullPath = resolve(inputPath);
  const content = await readFile(fullPath, 'utf8');
  if (fullPath.toLowerCase().endsWith('.json')) {
    return parseAuditReportJson(content);
  }
  const dom = new JSDOM(content, { url: 'https://portal.local/' });
  try {
    return runAccessibilityAudit(dom.window.document, dom.window as unknown as Window);
  } finally {
    dom.window.close();
  }
}

export async function runStatementSubcommand(cmd: ParsedStatementCommand): Promise<number> {
  const report = await loadReportFromInput(cmd.inputPath);
  const opts = {
    organizationName: cmd.organizationName,
    productName: cmd.productName || report.pageTitle,
    contactEmail: cmd.email,
    contactPhone: cmd.phone,
    contactUrl: cmd.contactUrl,
    locale: cmd.locale ?? 'pt-BR',
  };
  const md = generateAccessibilityStatementMarkdown(report, opts);
  const html = generateAccessibilityStatementHtml(report, opts);

  if (cmd.outMd) {
    await writeReportOutput(cmd.outMd, md);
  }
  if (cmd.outHtml) {
    await writeReportOutput(cmd.outHtml, html);
  }
  if (!cmd.outMd && !cmd.outHtml) {
    console.log(md);
  } else {
    console.log(`Declaração de Acessibilidade gerada para "${opts.productName}".`);
  }
  return 0;
}

export async function runPortfolioSubcommand(cmd: ParsedPortfolioCommand): Promise<number> {
  const fullConfigPath = resolve(cmd.configPath);
  const configDir = dirname(fullConfigPath);
  const config = parsePortfolioConfigJson(await readFile(fullConfigPath, 'utf8'));

  const results: PortfolioSiteResult[] = [];
  for (const site of config.sites) {
    if (site.reportPath) {
      const report = parseAuditReportJson(
        await readFile(resolve(configDir, site.reportPath), 'utf8'),
      );
      const score = report.summary.accessibilityScore ?? calculateAccessibilityScore(report.issues);
      results.push({
        id: site.id,
        name: site.name,
        unit: site.unit,
        url: site.url || report.url || site.reportPath,
        ...(site.owner ? { owner: site.owner } : {}),
        score: score.score,
        grade: score.grade,
        usabilityScore: report.summary.usabilityScore?.score ?? 100,
        errorCount: report.summary.errorCount,
        warningCount: report.summary.warningCount,
        usabilityIssuesCount: report.summary.usabilityIssuesCount ?? 0,
        auditedAtIso: report.auditedAtIso,
      });
    } else if (site.url) {
      const crawl = await crawlSiteUrls(site.url, { maxPages: 3, maxDepth: 1 });
      const firstPage = crawl.pages[0]?.report;
      results.push({
        id: site.id,
        name: site.name,
        unit: site.unit,
        url: site.url,
        ...(site.owner ? { owner: site.owner } : {}),
        score: crawl.averageScore,
        grade:
          crawl.averageScore >= 90 && crawl.totalErrors === 0
            ? 'A'
            : crawl.averageScore >= 75
              ? 'B'
              : crawl.averageScore >= 60
                ? 'C'
                : crawl.averageScore >= 40
                  ? 'D'
                  : 'F',
        usabilityScore: firstPage?.summary.usabilityScore?.score ?? 100,
        errorCount: crawl.totalErrors,
        warningCount: crawl.totalWarnings,
        usabilityIssuesCount: firstPage?.summary.usabilityIssuesCount ?? 0,
        auditedAtIso: crawl.crawledAtIso,
      });
    }
  }

  const portfolio = aggregatePortfolioResults(config.title, results);
  if (cmd.outJson) {
    await writeReportOutput(cmd.outJson, JSON.stringify(portfolio, null, 2));
  }
  if (cmd.outHtml) {
    await writeReportOutput(
      cmd.outHtml,
      serializePortfolioToHtmlDashboard(portfolio, cmd.locale ?? 'pt-BR'),
    );
  }

  console.log(
    `Portfólio "${portfolio.title}": ${portfolio.totalSites} site(s) | Média WCAG=${portfolio.averageScore}/100 | Média Usabilidade=${portfolio.averageUsabilityScore}/100 | Erros=${portfolio.totalErrors}`,
  );
  const failedScore = cmd.minScore !== undefined && portfolio.averageScore < cmd.minScore;
  const failedErrors = cmd.maxErrors !== undefined && portfolio.totalErrors > cmd.maxErrors;
  return failedScore || failedErrors ? 1 : 0;
}
