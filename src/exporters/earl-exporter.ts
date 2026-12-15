import { resolveRuleUserImpact } from '../analyzers/disability-impact-registry';
import { resolveWcagReferenceUrl } from '../analyzers/remediation-guide';
import { buildWcagCoverageMatrix } from '../analyzers/wcag-coverage-matrix';
import {
  AuditIssue,
  AuditReport,
  ReportExportOptions,
  WcagCriterionCoverageEntry,
} from '../types/audit';

type EarlOutcome =
  'earl:passed' | 'earl:failed' | 'earl:cantTell' | 'earl:inapplicable' | 'earl:untested';

interface EarlAssertion {
  '@type': 'earl:Assertion';
  'earl:assertedBy': { '@id': '#wcag-auditor-v6' };
  'earl:subject': { '@id': '#test-subject' };
  'earl:test': {
    '@id': string;
    'dct:title': string;
  };
  'earl:result': {
    '@type': 'earl:TestResult';
    'earl:outcome': EarlOutcome;
    'dct:date': string;
    'dct:description': string;
    'earl:pointer'?: string;
  };
  'earl:mode': 'earl:automatic' | 'earl:manual';
  'wcag:level'?: string;
  'emag:recommendation'?: string;
  'en301549:clause'?: string;
  'en301549:functionalPerformance'?: string[];
}

function mapCriterionCode(wcagCriterion: string): string {
  return wcagCriterion.match(/\b(\d+\.\d+\.\d+)\b/)?.[1] || wcagCriterion;
}

function buildManualEarlAssertion(
  item: NonNullable<AuditReport['manualChecklist']>[number],
  dateIso: string,
): EarlAssertion {
  const outcome: EarlOutcome =
    item.status === 'pass'
      ? 'earl:passed'
      : item.status === 'fail'
        ? 'earl:failed'
        : item.status === 'not-applicable'
          ? 'earl:inapplicable'
          : 'earl:cantTell';
  const code = mapCriterionCode(item.wcagCriterion);

  return {
    '@type': 'earl:Assertion',
    'earl:assertedBy': { '@id': '#wcag-auditor-v6' },
    'earl:subject': { '@id': '#test-subject' },
    'earl:test': {
      '@id': resolveWcagReferenceUrl(item.wcagCriterion) || `wcag:${code}`,
      'dct:title': `${item.wcagCriterion} — ${item.title}`,
    },
    'earl:result': {
      '@type': 'earl:TestResult',
      'earl:outcome': outcome,
      'dct:date': item.testedAtIso || dateIso,
      'dct:description': item.notes || item.guidance,
    },
    'earl:mode': 'earl:manual',
    'wcag:level': item.wcagLevel,
  };
}

function buildIssueEarlAssertion(issue: AuditIssue, dateIso: string): EarlAssertion {
  const impact = resolveRuleUserImpact(issue.ruleId, issue.wcagCriterion, issue.category);
  const disabilities = (issue.affectedDisabilities ?? impact.affectedUsers).map(
    (d) => `4.2:${d.en301549Clause}:${d.group}(${d.intensity})`,
  );

  return {
    '@type': 'earl:Assertion',
    'earl:assertedBy': { '@id': '#wcag-auditor-v6' },
    'earl:subject': { '@id': '#test-subject' },
    'earl:test': {
      '@id':
        issue.wcagUrl || resolveWcagReferenceUrl(issue.wcagCriterion) || `rule:${issue.ruleId}`,
      'dct:title': `${issue.wcagCriterion} (${issue.ruleId}) — ${issue.title}`,
    },
    'earl:result': {
      '@type': 'earl:TestResult',
      'earl:outcome': issue.severity === 'error' ? 'earl:failed' : 'earl:cantTell',
      'dct:date': dateIso,
      'dct:description': `${issue.description} ${issue.recommendation}`.trim(),
      'earl:pointer': issue.selector,
    },
    'earl:mode': 'earl:automatic',
    'wcag:level': issue.wcagLevel,
    ...(issue.emagRecommendation ? { 'emag:recommendation': issue.emagRecommendation } : {}),
    ...(issue.en301549Clause ? { 'en301549:clause': issue.en301549Clause } : {}),
    'en301549:functionalPerformance': disabilities,
  };
}

function buildCriterionCoverageEarlAssertion(
  entry: WcagCriterionCoverageEntry,
  dateIso: string,
): EarlAssertion | null {
  if (entry.errorCount > 0 || entry.warningCount > 0) {
    return null;
  }

  let outcome: EarlOutcome;
  let description: string;
  if (entry.status === 'pass' && entry.certainRuleIds.length > 0) {
    outcome = 'earl:passed';
    description = `Regras automatizadas determinísticas aprovadas: ${entry.certainRuleIds.join(', ')}.`;
  } else if (entry.status === 'not-evaluated' && entry.coverageKind === 'not-tested') {
    outcome = 'earl:untested';
    description =
      'Sem cobertura automatizada nem verificação manual registrada para este critério.';
  } else if (entry.status === 'not-evaluated' && entry.coverageKind === 'partial') {
    outcome = 'earl:cantTell';
    description = `Critério coberto apenas por heurística (${entry.heuristicRuleIds.join(', ')}); requer revisão manual.`;
  } else {
    return null;
  }

  return {
    '@type': 'earl:Assertion',
    'earl:assertedBy': { '@id': '#wcag-auditor-v6' },
    'earl:subject': { '@id': '#test-subject' },
    'earl:test': {
      '@id': resolveWcagReferenceUrl(entry.code) || `wcag:${entry.code}`,
      'dct:title': `${entry.code} ${entry.name}`,
    },
    'earl:result': {
      '@type': 'earl:TestResult',
      'earl:outcome': outcome,
      'dct:date': dateIso,
      'dct:description': description,
    },
    'earl:mode': 'earl:automatic',
    'wcag:level': entry.level,
  };
}

/**
 * Serializa o relatório de auditoria no padrão semântico W3C EARL 1.0 (JSON-LD)
 * com asserções honestas por critério a partir da matriz de cobertura WCAG.
 */
export function serializeReportToEarlJsonLd(
  report: AuditReport,
  options?: ReportExportOptions,
): string {
  const assertions: EarlAssertion[] = report.issues.map((issue) =>
    buildIssueEarlAssertion(issue, report.auditedAtIso),
  );

  for (const manualItem of report.manualChecklist || []) {
    assertions.push(buildManualEarlAssertion(manualItem, report.auditedAtIso));
  }

  const coverage = buildWcagCoverageMatrix(report, {
    includeAAA: options?.includeAAA,
    locale: options?.locale,
  });

  for (const entry of coverage.criteria) {
    const assertion = buildCriterionCoverageEarlAssertion(entry, report.auditedAtIso);
    if (assertion) {
      assertions.push(assertion);
    }
  }

  const earlDocument = {
    '@context': {
      earl: 'http://www.w3.org/ns/earl#',
      dct: 'http://purl.org/dc/terms/',
      doap: 'http://usefulinc.com/ns/doap#',
      wcag: 'https://www.w3.org/WAI/WCAG22/Understanding/',
      emag: 'https://emag.governoeletronico.gov.br/#',
      en301549: 'https://www.etsi.org/deliver/etsi_en/301500_301599/301549/#',
    },
    '@graph': [
      {
        '@id': '#wcag-auditor-v6',
        '@type': ['earl:Assertor', 'earl:Software', 'doap:Project'],
        'doap:name': 'WCAG Accessibility Auditor',
        'doap:release': {
          '@type': 'doap:Version',
          'doap:revision': '8.0.0',
        },
        ...(options?.profile ? { 'dct:conformsTo': options.profile } : {}),
      },
      {
        '@id': '#test-subject',
        '@type': ['earl:TestSubject', 'earl:TestCriterion'],
        'dct:title': report.pageTitle,
        'dct:identifier': report.url,
        'dct:language': report.documentLang,
        'dct:date': report.auditedAtIso,
      },
      ...assertions,
    ],
  };

  return JSON.stringify(earlDocument, null, 2);
}
