import { resolveRuleUserImpact } from '../analyzers/disability-impact-registry';
import { resolveWcagReferenceUrl } from '../analyzers/remediation-guide';
import { AuditIssue, AuditReport, ReportExportOptions } from '../types/audit';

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
    'earl:outcome': 'earl:passed' | 'earl:failed' | 'earl:cantTell' | 'earl:inapplicable';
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
  const outcome: EarlAssertion['earl:result']['earl:outcome'] =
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

/**
 * Serializa o relatório de auditoria no padrão semântico W3C EARL 1.0 (JSON-LD)
 * para interoperabilidade com auditorias formais WCAG / EN 301 549 / eMAG.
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

  if (assertions.length === 0) {
    assertions.push({
      '@type': 'earl:Assertion',
      'earl:assertedBy': { '@id': '#wcag-auditor-v6' },
      'earl:subject': { '@id': '#test-subject' },
      'earl:test': {
        '@id': 'https://www.w3.org/TR/WCAG22/',
        'dct:title': 'WCAG 2.2 / eMAG 3.1 Automated Check Suite',
      },
      'earl:result': {
        '@type': 'earl:TestResult',
        'earl:outcome': 'earl:passed',
        'dct:date': report.auditedAtIso,
        'dct:description': 'Nenhuma violação automatizada detectada no documento auditado.',
      },
      'earl:mode': 'earl:automatic',
    });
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
          'doap:revision': '6.0.0',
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
