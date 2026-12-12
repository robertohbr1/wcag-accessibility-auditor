import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { calculateAccessibilityScore, computeAuditTrend } from '../src/analyzers/audit-score';
import { ALL_DISABILITY_GROUPS } from '../src/analyzers/disability-impact-metadata';
import { getExplicitRuleImpact } from '../src/analyzers/disability-impact-registry';
import { resolveEmagRecommendation } from '../src/analyzers/emag-mapping';
import { buildIssueFixExample } from '../src/analyzers/remediation-guide';
import {
  formatRuleCatalogMarkdown,
  RULE_CATALOG,
  serializeRuleCatalogJson,
} from '../src/analyzers/rule-catalog';
import { serializeReportToVpatMarkdown } from '../src/exporters/vpat-exporter';
import { AuditIssue, AuditReport } from '../src/types/audit';

function createDummyReport(overrides: Partial<AuditReport> = {}): AuditReport {
  const issues: AuditIssue[] = overrides.issues ?? [
    {
      id: 'i-1',
      ruleId: 'img-alt-missing',
      wcagCriterion: '1.1.1 Conteúdo Não Textual',
      wcagLevel: 'A',
      emagRecommendation: '3.6 Fornecer alternativa em texto para as imagens do sítio',
      category: 'screen-reader',
      severity: 'error',
      title: 'Imagem sem alt',
      description: 'Falta alt.',
      recommendation: 'Adicione alt.',
      selector: '#logo',
      snippet: '<img id="logo">',
    },
    {
      id: 'i-2',
      ruleId: 'target-size-minimum',
      wcagCriterion: '2.5.8 Tamanho do Alvo (Mínimo)',
      wcagLevel: 'AA',
      emagRecommendation: '2.1 Disponibilizar todas as funções da página via teclado',
      category: 'keyboard',
      severity: 'warning',
      title: 'Alvo pequeno',
      description: 'Menor que 24px.',
      recommendation: 'Aumente o alvo.',
      selector: '#btn',
      snippet: '<button id="btn">x</button>',
    },
  ];
  const score = calculateAccessibilityScore(issues);

  return {
    url: 'https://portal.gov.local/servicos',
    pageTitle: 'Portal de Serviços',
    documentLang: 'pt-BR',
    auditedAtIso: '2026-12-01T10:00:00.000Z',
    summary: {
      totalIssues: issues.length,
      errorCount: issues.filter((i) => i.severity === 'error').length,
      warningCount: issues.filter((i) => i.severity === 'warning').length,
      keyboardIssuesCount: issues.filter((i) => i.category === 'keyboard').length,
      contrastIssuesCount: issues.filter((i) => i.category === 'contrast').length,
      screenReaderIssuesCount: issues.filter((i) => i.category === 'screen-reader').length,
      totalFocusableElements: 4,
      totalContrastChecks: 5,
      passedContrastChecks: 5,
      totalScreenReaderItems: 4,
      meetsMinimumWcagAPlusContrast: issues.every((i) => i.severity !== 'error'),
      accessibilityScore: score,
    },
    issues,
    keyboardStops: [],
    contrastMeasurements: [],
    screenReaderItems: [],
    ...overrides,
  };
}

describe('eMAG 3.1, VPAT 2.5, Accessibility Score/Trend & Rule Catalog', () => {
  it('maps WCAG criteria and ruleIds to official eMAG 3.1 recommendations', () => {
    expect(
      resolveEmagRecommendation('1.4.3 Contraste (Mínimo)', 'color-contrast-minimum'),
    ).toContain('4.1');
    expect(
      resolveEmagRecommendation('1.3.1 Informações e Relações', 'fake-heading-detected'),
    ).toContain('1.3');
    expect(
      resolveEmagRecommendation('3.3.8 Autenticação', 'auth-paste-blocked-or-no-autocomplete'),
    ).toContain('6.8');
  });

  it('computes accessibility score, grade, and chronological trend accurately', () => {
    const r1 = createDummyReport({ auditedAtIso: '2026-12-01T10:00:00.000Z' });
    expect(r1.summary.accessibilityScore).toEqual({
      score: 88,
      grade: 'B',
      errorPenalty: 10,
      warningPenalty: 2,
    });

    const r2 = createDummyReport({
      auditedAtIso: '2026-12-05T10:00:00.000Z',
      issues: [],
    });
    expect(r2.summary.accessibilityScore?.grade).toBe('A');
    expect(r2.summary.accessibilityScore?.score).toBe(100);

    const trend = computeAuditTrend([r2, r1]);
    expect(trend.direction).toBe('improving');
    expect(trend.scoreDelta).toBe(12);
    expect(trend.errorDelta).toBe(-1);
  });

  it('serializes VPAT 2.5 / ACR Markdown table with support statuses and eMAG column', () => {
    const report = createDummyReport({
      manualChecklist: [
        {
          id: 'manual-multiple-ways',
          wcagCriterion: '2.4.5',
          wcagLevel: 'AA',
          title: 'Várias formas',
          guidance: 'Verificar busca.',
          status: 'pass',
          notes: 'Menu + busca disponíveis',
        },
      ],
    });

    const md = serializeReportToVpatMarkdown(report, 'Portal Corporativo');
    expect(md).toContain(
      '# Relatório de Conformidade de Acessibilidade (VPAT 2.5 / ACR) — Portal Corporativo',
    );
    expect(md).toContain('| 1.1.1 Conteúdo Não Textual | A | 3.6 Fornecer alternativa em texto');
    expect(md).toContain('| Não Suporta |');
    expect(md).toContain('| 2.5.8 Tamanho do Alvo (Mínimo) | AA |');
    expect(md).toContain('| Suporta Parcialmente |');
    expect(md).toContain('Menu + busca disponíveis');
  });

  it('registers every analyzer ruleId in RULE_CATALOG with valid wcagUrl, eMAG, fixExample, and explicit EN 301 549 4.2 disability impact', () => {
    const catalogIds = new Set(RULE_CATALOG.map((r) => r.ruleId));
    expect(catalogIds.size).toBe(RULE_CATALOG.length);
    expect(RULE_CATALOG.length).toBe(148);
    const validGroupSet = new Set(ALL_DISABILITY_GROUPS);

    for (const entry of RULE_CATALOG) {
      expect(entry.wcagUrl).toMatch(/^https:\/\/www\.w3\.org\/WAI\/WCAG22\/Understanding\//);
      expect(entry.emagRecommendation).toBeTruthy();

      const explicitImpact = getExplicitRuleImpact(entry.ruleId);
      expect(
        explicitImpact,
        `Missing explicit disability impact mapping for ${entry.ruleId}`,
      ).toBeDefined();
      expect(explicitImpact!.affectedUsers.length).toBeGreaterThanOrEqual(1);
      for (const item of explicitImpact!.affectedUsers) {
        expect(validGroupSet.has(item.group)).toBe(true);
        expect(['blocks', 'hinders', 'inconveniences']).toContain(item.intensity);
        expect(item.en301549Clause).toMatch(/^4\.2\.([1-9]|1[01])$/);
      }
      expect(explicitImpact!.assistiveTechnologies.length).toBeGreaterThanOrEqual(1);
      expect(explicitImpact!.howItAffects.trim().length).toBeGreaterThanOrEqual(20);

      const fix = buildIssueFixExample({
        id: 'sample',
        ruleId: entry.ruleId,
        wcagCriterion: entry.wcagCriterion,
        wcagLevel: entry.wcagLevel,
        category: entry.category,
        severity: entry.severity,
        title: entry.title,
        description: entry.title,
        recommendation: entry.recommendation,
        selector: '#el',
        snippet: '<div></div>',
      });
      if (
        entry.ruleId !== 'color-contrast-minimum' &&
        entry.ruleId !== 'color-contrast-placeholder'
      ) {
        expect(fix, `Missing fixExample for ${entry.ruleId}`).toBeDefined();
      }
    }

    const analyzersDir = resolve(process.cwd(), 'src/analyzers');
    const ruleIdMatches = new Set<string>();
    for (const file of readdirSync(analyzersDir)) {
      if (!file.endsWith('.ts') || file === 'rule-catalog.ts' || file === 'remediation-guide.ts') {
        continue;
      }
      const content = readFileSync(resolve(analyzersDir, file), 'utf8');
      for (const m of content.matchAll(/ruleId:\s*'([a-z0-9-]+)'/g)) {
        ruleIdMatches.add(m[1]);
      }
    }

    for (const emittedRuleId of ruleIdMatches) {
      expect(catalogIds.has(emittedRuleId), `Unregistered ruleId: ${emittedRuleId}`).toBe(true);
      expect(
        getExplicitRuleImpact(emittedRuleId),
        `Unmapped emitted ruleId: ${emittedRuleId}`,
      ).toBeDefined();
    }

    const md = formatRuleCatalogMarkdown();
    expect(md).toContain('`auth-paste-blocked-or-no-autocomplete`');
    expect(md).toContain('Deficiências (EN 301 549 4.2)');
    expect(md).toContain('Como isso afeta');
    expect(JSON.parse(serializeRuleCatalogJson())).toHaveLength(RULE_CATALOG.length);
  });
});
