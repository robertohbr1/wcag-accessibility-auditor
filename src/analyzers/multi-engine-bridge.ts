import {
  AxeRunResultsLike,
  IssueSeverity,
  LighthouseAuditLike,
  MultiEngineComparisonReport,
  MultiEngineCriterionSummary,
  MultiEngineCrossCheckInput,
  MultiEngineSource,
  NormalizedEngineFinding,
  Pa11yIssueLike,
} from '../types/audit';
import { extractWcagCriterionCode } from '../utils/shared-helpers';

const LIGHTHOUSE_AUDIT_TO_WCAG: Readonly<Record<string, string>> = {
  'color-contrast': '1.4.3',
  'image-alt': '1.1.1',
  'input-image-alt': '1.1.1',
  label: '3.3.2',
  'html-has-lang': '3.1.1',
  'html-lang-valid': '3.1.1',
  'valid-lang': '3.1.2',
  'document-title': '2.4.2',
  'link-name': '2.4.4',
  'button-name': '4.1.2',
  bypass: '2.4.1',
  'frame-title': '4.1.2',
  'aria-valid-attr': '4.1.2',
  'aria-valid-attr-value': '4.1.2',
  'aria-required-attr': '4.1.2',
  'aria-roles': '4.1.2',
  'aria-hidden-focus': '4.1.2',
  'heading-order': '1.3.1',
  list: '1.3.1',
  listitem: '1.3.1',
  'td-headers-attr': '1.3.1',
  'th-has-data-cells': '1.3.1',
  tabindex: '2.4.3',
  'meta-viewport': '1.4.4',
  'meta-refresh': '2.2.1',
  'target-size': '2.5.8',
  'video-caption': '1.2.2',
};

function extractWcagCode(raw: string): string {
  return extractWcagCriterionCode(raw) || 'Sem critério WCAG';
}

function extractWcagFromAxeTags(tags: string[] | undefined): string {
  if (!tags || tags.length === 0) {
    return 'Sem critério WCAG';
  }
  for (const tag of tags) {
    const match = tag.match(/^wcag(\d)(\d)(\d{1,2})$/i);
    if (match) {
      return `${match[1]}.${match[2]}.${match[3]}`;
    }
  }
  return tags.find((t) => /^best-practice$/i.test(t)) ? 'Boas Práticas' : 'Sem critério WCAG';
}

function extractWcagFromPa11yCode(code: string): string {
  // Padrão HTML_CodeSniffer: WCAG2AA.Principle1.Guideline1_4.1_4_3.G18.Fail
  const underscoreMatch = code.match(/\.(\d+)_(\d+)_(\d+)\./);
  if (underscoreMatch) {
    return `${underscoreMatch[1]}.${underscoreMatch[2]}.${underscoreMatch[3]}`;
  }
  // Padrão axe dentro do Pa11y (runner: 'axe')
  return extractWcagCode(code);
}

/**
 * Normaliza violações do `pa11y` / HTML_CodeSniffer para o formato unificado multi-motor.
 */
export function normalizePa11yIssues(issues: Pa11yIssueLike[]): NormalizedEngineFinding[] {
  return issues
    .filter((issue) => issue.type === 'error' || issue.type === 'warning')
    .map((issue) => ({
      engine: 'pa11y',
      ruleId: issue.code,
      wcagCriterion: extractWcagFromPa11yCode(issue.code),
      severity: issue.type === 'error' ? 'error' : 'warning',
      message: issue.message,
      count: 1,
    }));
}

/**
 * Normaliza auditorias reprovadas do Google Lighthouse (`score !== null && score < 1`) para o formato multi-motor.
 */
export function normalizeLighthouseAudits(
  audits: LighthouseAuditLike[],
): NormalizedEngineFinding[] {
  return audits
    .filter((audit) => audit.score !== null && audit.score < 1)
    .map((audit) => ({
      engine: 'lighthouse',
      ruleId: audit.id,
      wcagCriterion:
        LIGHTHOUSE_AUDIT_TO_WCAG[audit.id] ||
        extractWcagCode(`${audit.title} ${audit.description || ''}`),
      severity: audit.score === 0 ? 'error' : 'warning',
      message: audit.title,
      count: Math.max(1, audit.details?.items?.length ?? 1),
    }));
}

function normalizeAxeResults(axeResults: AxeRunResultsLike): NormalizedEngineFinding[] {
  return (axeResults.violations || []).map((v) => {
    const sev: IssueSeverity =
      v.impact === 'critical' || v.impact === 'serious' ? 'error' : 'warning';
    return {
      engine: 'axe-core',
      ruleId: v.id,
      wcagCriterion: extractWcagFromAxeTags(v.tags),
      severity: sev,
      message: v.help,
      count: Math.max(1, v.nodes?.length ?? 1),
    };
  });
}

/**
 * Cruza achados do auditor interno com múltiplos motores externos (`axe-core`, `Pa11y` e `Lighthouse`),
 * destacando critérios em consenso (alta confiança) e achados exclusivos de um único motor para revisão manual.
 */
export function crossCheckMultiEngines(
  input: MultiEngineCrossCheckInput,
): MultiEngineComparisonReport {
  const internalFindings: NormalizedEngineFinding[] = input.internalReport.issues.map((issue) => ({
    engine: 'internal',
    ruleId: issue.ruleId,
    wcagCriterion: extractWcagCode(issue.wcagCriterion),
    severity: issue.severity,
    message: issue.title,
    count: 1,
  }));

  const activeEngines: MultiEngineSource[] = ['internal'];
  const allFindings: NormalizedEngineFinding[] = [...internalFindings];

  if (input.axeResults) {
    activeEngines.push('axe-core');
    allFindings.push(...normalizeAxeResults(input.axeResults));
  }
  if (input.pa11yIssues) {
    activeEngines.push('pa11y');
    allFindings.push(...normalizePa11yIssues(input.pa11yIssues));
  }
  if (input.lighthouseAudits) {
    activeEngines.push('lighthouse');
    allFindings.push(...normalizeLighthouseAudits(input.lighthouseAudits));
  }

  const engineCounts: Partial<Record<MultiEngineSource, number>> = {
    internal: internalFindings.length,
  };
  if (input.axeResults) {
    engineCounts['axe-core'] = (input.axeResults.violations || []).length;
  }
  if (input.pa11yIssues) {
    engineCounts.pa11y = normalizePa11yIssues(input.pa11yIssues).length;
  }
  if (input.lighthouseAudits) {
    engineCounts.lighthouse = normalizeLighthouseAudits(input.lighthouseAudits).length;
  }

  const byCriterion = new Map<
    string,
    {
      engines: Set<MultiEngineSource>;
      findingCount: number;
      ruleIdsByEngine: Partial<Record<MultiEngineSource, Set<string>>>;
    }
  >();

  for (const finding of allFindings) {
    let bucket = byCriterion.get(finding.wcagCriterion);
    if (!bucket) {
      bucket = {
        engines: new Set<MultiEngineSource>(),
        findingCount: 0,
        ruleIdsByEngine: {},
      };
      byCriterion.set(finding.wcagCriterion, bucket);
    }
    bucket.engines.add(finding.engine);
    bucket.findingCount += finding.count;
    let ruleSet = bucket.ruleIdsByEngine[finding.engine];
    if (!ruleSet) {
      ruleSet = new Set<string>();
      bucket.ruleIdsByEngine[finding.engine] = ruleSet;
    }
    ruleSet.add(finding.ruleId);
  }

  const consensusCriteria: MultiEngineCriterionSummary[] = [];
  const singleEngineFindings: MultiEngineCriterionSummary[] = [];

  for (const [wcagCriterion, data] of byCriterion.entries()) {
    const engines = Array.from(data.engines);
    const ruleIdsByEngine: Partial<Record<MultiEngineSource, string[]>> = {};
    for (const [eng, set] of Object.entries(data.ruleIdsByEngine) as Array<
      [MultiEngineSource, Set<string>]
    >) {
      ruleIdsByEngine[eng] = Array.from(set);
    }

    const isConsensus = engines.length >= 2;
    const summary: MultiEngineCriterionSummary = {
      wcagCriterion,
      engines,
      findingCount: data.findingCount,
      ruleIdsByEngine,
      confidence: isConsensus ? 'consensus' : 'single-engine',
      needsManualVerification: !isConsensus && activeEngines.length >= 2,
    };

    if (isConsensus) {
      consensusCriteria.push(summary);
    } else {
      singleEngineFindings.push(summary);
    }
  }

  consensusCriteria.sort(
    (a, b) => b.engines.length - a.engines.length || b.findingCount - a.findingCount,
  );
  singleEngineFindings.sort((a, b) => b.findingCount - a.findingCount);

  const totalCriteria = consensusCriteria.length + singleEngineFindings.length;
  const agreementRate =
    totalCriteria > 0 ? Math.round((consensusCriteria.length / totalCriteria) * 1000) / 1000 : 1;

  return {
    activeEngines,
    engineCounts,
    consensusCriteria,
    singleEngineFindings,
    agreementRate,
  };
}
