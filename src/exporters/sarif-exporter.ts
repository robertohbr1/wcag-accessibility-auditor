import { formatDisabilityGroupLabel } from '../analyzers/disability-impact-metadata';
import { resolveRuleUserImpact } from '../analyzers/disability-impact-registry';
import {
  AssistiveTechnologyId,
  AuditIssue,
  AuditReport,
  DisabilityGroupImpactEntry,
} from '../types/audit';

const SARIF_SCHEMA_URL =
  'https://raw.githubusercontent.com/oasis-tcs/sarif-spec/master/Schemata/sarif-schema-2.1.0.json';

interface SarifDisabilityEntry {
  group: string;
  label: string;
  intensity: string;
  en301549Clause: string;
}

interface SarifReportingDescriptor {
  id: string;
  name: string;
  shortDescription: { text: string };
  fullDescription: { text: string };
  helpUri?: string;
  properties: {
    wcagCriterion: string;
    wcagLevel: string;
    category: string;
    tags: string[];
    affectedDisabilities: SarifDisabilityEntry[];
    assistiveTechnologies: AssistiveTechnologyId[];
    userImpactSummary: string;
  };
}

interface SarifResultEntry {
  ruleId: string;
  level: 'error' | 'warning';
  message: { text: string };
  locations: Array<{
    physicalLocation: {
      artifactLocation: {
        uri: string;
      };
    };
    logicalLocations: Array<{
      fullyQualifiedName: string;
      kind: 'element';
    }>;
  }>;
  properties: {
    snippet: string;
    recommendation: string;
    wcagCriterion: string;
    wcagLevel: string;
    emagRecommendation?: string;
    en301549Clause?: string;
    rgaaCriterion?: string;
    suggestedColorHex?: string;
    affectedDisabilities: SarifDisabilityEntry[];
    assistiveTechnologies: AssistiveTechnologyId[];
    userImpactSummary: string;
  };
}

function buildSarifImpactPayload(issue: AuditIssue): {
  disabilities: SarifDisabilityEntry[];
  techs: AssistiveTechnologyId[];
  summary: string;
  tags: string[];
} {
  const fallback = resolveRuleUserImpact(issue.ruleId, issue.wcagCriterion, issue.category);
  const rawEntries: DisabilityGroupImpactEntry[] =
    issue.affectedDisabilities ?? fallback.affectedUsers;
  const techs = issue.assistiveTechnologies ?? fallback.assistiveTechnologies;
  const summary = issue.userImpactSummary ?? fallback.howItAffects;
  const wcagCode = issue.wcagCriterion.match(/\b(\d+\.\d+\.\d+)\b/)?.[1];

  const disabilities = rawEntries.map((entry) => ({
    group: entry.group,
    label: formatDisabilityGroupLabel(entry.group, 'pt-BR'),
    intensity: entry.intensity,
    en301549Clause: entry.en301549Clause,
  }));

  const tags = [
    'accessibility',
    `wcag-${issue.wcagLevel.toLowerCase()}`,
    ...(wcagCode ? [`wcag-${wcagCode}`] : []),
    ...rawEntries.map((e) => `en-301-549-${e.en301549Clause}`),
    ...rawEntries.map((e) => `disability-${e.group}`),
  ];

  return { disabilities, techs, summary, tags: Array.from(new Set(tags)) };
}

function buildRuleDescriptors(issues: AuditIssue[]): SarifReportingDescriptor[] {
  const byRuleId = new Map<string, SarifReportingDescriptor>();
  for (const issue of issues) {
    if (byRuleId.has(issue.ruleId)) {
      continue;
    }
    const impact = buildSarifImpactPayload(issue);
    byRuleId.set(issue.ruleId, {
      id: issue.ruleId,
      name: issue.ruleId,
      shortDescription: { text: issue.title },
      fullDescription: { text: `${issue.recommendation} (${impact.summary})` },
      ...(issue.wcagUrl ? { helpUri: issue.wcagUrl } : {}),
      properties: {
        wcagCriterion: issue.wcagCriterion,
        wcagLevel: issue.wcagLevel,
        category: issue.category,
        tags: impact.tags,
        affectedDisabilities: impact.disabilities,
        assistiveTechnologies: impact.techs,
        userImpactSummary: impact.summary,
      },
    });
  }
  return Array.from(byRuleId.values());
}

function buildSarifResult(issue: AuditIssue, artifactUri: string): SarifResultEntry {
  const impact = buildSarifImpactPayload(issue);
  return {
    ruleId: issue.ruleId,
    level: issue.severity === 'error' ? 'error' : 'warning',
    message: { text: `${issue.title}: ${issue.description}` },
    locations: [
      {
        physicalLocation: {
          artifactLocation: {
            uri: artifactUri,
          },
        },
        logicalLocations: [
          {
            fullyQualifiedName: issue.selector,
            kind: 'element',
          },
        ],
      },
    ],
    properties: {
      snippet: issue.snippet,
      recommendation: issue.recommendation,
      wcagCriterion: issue.wcagCriterion,
      wcagLevel: issue.wcagLevel,
      ...(issue.emagRecommendation ? { emagRecommendation: issue.emagRecommendation } : {}),
      ...(issue.en301549Clause ? { en301549Clause: issue.en301549Clause } : {}),
      ...(issue.rgaaCriterion ? { rgaaCriterion: issue.rgaaCriterion } : {}),
      ...(issue.suggestedColorHex ? { suggestedColorHex: issue.suggestedColorHex } : {}),
      affectedDisabilities: impact.disabilities,
      assistiveTechnologies: impact.techs,
      userImpactSummary: impact.summary,
    },
  };
}

/**
 * Serializa o relatório de acessibilidade no padrão SARIF 2.1.0 para integração com GitHub Code Scanning e Azure DevOps.
 */
export function serializeReportToSarif(report: AuditReport, toolVersion = '5.0.0'): string {
  const artifactUri = report.url || 'index.html';
  const payload = {
    $schema: SARIF_SCHEMA_URL,
    version: '2.1.0',
    runs: [
      {
        tool: {
          driver: {
            name: 'wcag-accessibility-auditor',
            fullName:
              'Validador de Acessibilidade Web WCAG 2.2 A/AA/AAA + eMAG 3.1 + EN 301 549 + RGAA',
            version: toolVersion,
            rules: buildRuleDescriptors(report.issues),
          },
        },
        results: report.issues.map((issue) => buildSarifResult(issue, artifactUri)),
      },
    ],
  };
  return JSON.stringify(payload, null, 2);
}
