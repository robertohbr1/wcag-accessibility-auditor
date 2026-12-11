import { AuditIssue, AuditReport } from '../types/audit';

const SARIF_SCHEMA_URL =
  'https://raw.githubusercontent.com/oasis-tcs/sarif-spec/master/Schemata/sarif-schema-2.1.0.json';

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
  };
}

function buildRuleDescriptors(issues: AuditIssue[]): SarifReportingDescriptor[] {
  const byRuleId = new Map<string, SarifReportingDescriptor>();
  for (const issue of issues) {
    if (byRuleId.has(issue.ruleId)) {
      continue;
    }
    byRuleId.set(issue.ruleId, {
      id: issue.ruleId,
      name: issue.ruleId,
      shortDescription: { text: issue.title },
      fullDescription: { text: issue.recommendation },
      ...(issue.wcagUrl ? { helpUri: issue.wcagUrl } : {}),
      properties: {
        wcagCriterion: issue.wcagCriterion,
        wcagLevel: issue.wcagLevel,
        category: issue.category,
      },
    });
  }
  return Array.from(byRuleId.values());
}

function buildSarifResult(issue: AuditIssue, artifactUri: string): SarifResultEntry {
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
    },
  };
}

/**
 * Serializa o relatório de acessibilidade no padrão SARIF 2.1.0 para integração com GitHub Code Scanning e Azure DevOps.
 */
export function serializeReportToSarif(report: AuditReport, toolVersion = '3.0.0'): string {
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
