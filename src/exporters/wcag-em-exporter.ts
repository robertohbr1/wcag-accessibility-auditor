import { buildWcagCoverageMatrix } from '../analyzers/wcag-coverage-matrix';
import { AuditReport, SiteCrawlReport, WcagEmSamplingPlan } from '../types/audit';

export interface WcagEmExportOptions {
  title?: string;
  commissioner?: string;
  evaluator?: string;
  conformanceTarget?: 'wcag22-level-a' | 'wcag22-level-aa' | 'wcag22-level-aaa';
  includeAAA?: boolean;
}

function isSiteCrawlReport(input: AuditReport | SiteCrawlReport): input is SiteCrawlReport {
  return 'pages' in input && Array.isArray(input.pages);
}

function mapOutcome(status: string): string {
  if (status === 'pass') return 'earl:passed';
  if (status === 'fail') return 'earl:failed';
  if (status === 'not-applicable') return 'earl:inapplicable';
  if (status === 'partial') return 'earl:failed';
  return 'earl:untested';
}

/**
 * Serializa um relatório individual ou de crawler no formato JSON-LD compatível com o
 * W3C WCAG-EM Report Tool (`https://www.w3.org/WAI/eval/report-tool/`).
 */
export function serializeToWcagEmReportToolJson(
  input: AuditReport | SiteCrawlReport,
  samplingPlan?: WcagEmSamplingPlan,
  options: WcagEmExportOptions = {},
): string {
  const reports: AuditReport[] = isSiteCrawlReport(input)
    ? input.pages.map((p) => p.report)
    : [input];
  const siteUrl = isSiteCrawlReport(input) ? input.startUrl : input.url;
  const plan = samplingPlan ?? (isSiteCrawlReport(input) ? input.wcagEmSamplingPlan : undefined);
  const target = options.conformanceTarget ?? 'wcag22-level-aa';
  const includeAAA = Boolean(options.includeAAA) || target === 'wcag22-level-aaa';

  const pages = reports.map((report, idx) => ({
    type: ['TestSubject', 'WebPage'],
    id: `_:page-${idx + 1}`,
    title: report.pageTitle,
    source: report.url,
    description: `Nota WCAG: ${report.summary.accessibilityScore?.score ?? 100}/100`,
    tested: true,
  }));

  const auditResults: Array<Record<string, unknown>> = [];
  for (let i = 0; i < reports.length; i += 1) {
    const report = reports[i];
    const matrix = report.coverageMatrix ?? buildWcagCoverageMatrix(report, { includeAAA });
    for (const criterion of matrix.criteria) {
      auditResults.push({
        type: 'Assertion',
        test: `wcag22:${criterion.code}`,
        subject: `_:page-${i + 1}`,
        result: {
          outcome: mapOutcome(criterion.status),
          description: `${criterion.code} ${criterion.name} — erros: ${criterion.errorCount}, avisos: ${criterion.warningCount}`,
        },
        date: report.auditedAtIso,
      });
    }
  }

  const payload = {
    '@context': 'https://www.w3.org/TR/WCAG-EM/',
    type: 'Evaluation',
    lang: 'pt-BR',
    title: options.title || `Avaliação WCAG-EM — ${siteUrl || 'Sistema Web'}`,
    commissioner: options.commissioner || 'Equipe Responsável',
    evaluatedBy: options.evaluator || 'WCAG Accessibility Auditor v9.0.0',
    date: new Date().toISOString(),
    defineScope: {
      scope: {
        title: siteUrl || 'Portal',
        website: siteUrl,
      },
      conformanceTarget: target,
      accessibilitySupportBaseline: 'Chrome/Edge/Firefox/Safari + NVDA/VoiceOver/TalkBack',
    },
    exploreTarget: {
      essentialFunctionality: ['Navegação principal', 'Busca interna', 'Formulários de serviço'],
    },
    selectSample: {
      structuredSample: plan
        ? plan.structuredSample
        : pages.map((p) => ({ url: p.source, sampleKind: 'structured', pageType: 'other' })),
      randomSample: plan ? plan.randomSample : [],
    },
    auditSample: pages,
    evaluationFindings: auditResults,
  };

  return JSON.stringify(payload, null, 2);
}
