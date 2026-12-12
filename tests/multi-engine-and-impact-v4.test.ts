import { describe, expect, it } from 'vitest';
import {
  prioritizeAuditIssues,
  resolveAffectedDisabilityGroups,
} from '../src/analyzers/impact-prioritizer';
import {
  crossCheckMultiEngines,
  normalizeLighthouseAudits,
  normalizePa11yIssues,
} from '../src/analyzers/multi-engine-bridge';
import { AuditIssue, AuditReport } from '../src/types/audit';

function createReportWithIssues(issues: AuditIssue[]): AuditReport {
  return {
    url: 'https://sistema.exemplo.local/',
    pageTitle: 'Sistema',
    documentLang: 'pt-BR',
    auditedAtIso: '2026-12-11T12:00:00.000Z',
    summary: {
      totalIssues: issues.length,
      errorCount: issues.filter((i) => i.severity === 'error').length,
      warningCount: issues.filter((i) => i.severity === 'warning').length,
      keyboardIssuesCount: issues.filter((i) => i.category === 'keyboard').length,
      contrastIssuesCount: issues.filter((i) => i.category === 'contrast').length,
      screenReaderIssuesCount: issues.filter((i) => i.category === 'screen-reader').length,
      totalFocusableElements: 10,
      totalContrastChecks: 10,
      passedContrastChecks: 8,
      totalScreenReaderItems: 8,
      meetsMinimumWcagAPlusContrast: false,
    },
    issues,
    keyboardStops: [],
    contrastMeasurements: [],
    screenReaderItems: [],
  };
}

describe('Multi-Engine Bridge (axe + Pa11y + Lighthouse) & Impact Prioritizer (v4.0)', () => {
  it('cross-checks internal findings against axe-core, Pa11y, and Lighthouse by WCAG criterion', () => {
    const internalReport = createReportWithIssues([
      {
        id: '1',
        ruleId: 'color-contrast-minimum',
        wcagCriterion: '1.4.3 Contraste (Mínimo)',
        wcagLevel: 'AA',
        category: 'contrast',
        severity: 'error',
        title: 'Contraste baixo',
        description: 'Abaixo de 4.5:1.',
        recommendation: 'Ajuste cor.',
        selector: '#p1',
        snippet: '<p id="p1">',
      },
      {
        id: '2',
        ruleId: 'bypass-blocks-missing',
        wcagCriterion: '2.4.1 Ignorar Blocos',
        wcagLevel: 'A',
        category: 'keyboard',
        severity: 'error',
        title: 'Sem skip link',
        description: 'Falta skip link.',
        recommendation: 'Adicione skip link.',
        selector: 'body',
        snippet: '<body>',
      },
    ]);

    const pa11yNormalized = normalizePa11yIssues([
      {
        code: 'WCAG2AA.Principle1.Guideline1_4.1_4_3.G18.Fail',
        type: 'error',
        message: 'Insufficient contrast',
      },
      {
        code: 'WCAG2AA.Principle1.Guideline1_1.1_1_1.H37',
        type: 'error',
        message: 'Img missing alt',
      },
    ]);
    expect(pa11yNormalized[0].wcagCriterion).toBe('1.4.3');
    expect(pa11yNormalized[1].wcagCriterion).toBe('1.1.1');

    const lhNormalized = normalizeLighthouseAudits([
      { id: 'color-contrast', title: 'Contrast', score: 0, details: { items: [{}, {}] } },
      { id: 'document-title', title: 'Title', score: 1 },
    ]);
    expect(lhNormalized).toHaveLength(1);
    expect(lhNormalized[0].wcagCriterion).toBe('1.4.3');
    expect(lhNormalized[0].count).toBe(2);

    const multi = crossCheckMultiEngines({
      internalReport,
      axeResults: {
        violations: [
          {
            id: 'color-contrast',
            impact: 'serious',
            help: 'Contrast must be sufficient',
            tags: ['wcag143'],
            nodes: [{ target: ['#p1'] }],
          },
        ],
      },
      pa11yIssues: [
        {
          code: 'WCAG2AA.Principle1.Guideline1_4.1_4_3.G18.Fail',
          type: 'error',
          message: 'Insufficient contrast',
        },
        {
          code: 'WCAG2AA.Principle1.Guideline1_1.1_1_1.H37',
          type: 'error',
          message: 'Img missing alt',
        },
      ],
      lighthouseAudits: [{ id: 'color-contrast', title: 'Contrast', score: 0 }],
    });

    expect(multi.activeEngines).toEqual(['internal', 'axe-core', 'pa11y', 'lighthouse']);
    const consensus143 = multi.consensusCriteria.find((c) => c.wcagCriterion === '1.4.3');
    expect(consensus143?.engines).toHaveLength(4);
    expect(consensus143?.confidence).toBe('consensus');
    expect(multi.singleEngineFindings.some((f) => f.wcagCriterion === '2.4.1')).toBe(true);
    expect(multi.singleEngineFindings.some((f) => f.wcagCriterion === '1.1.1')).toBe(true);
    expect(multi.agreementRate).toBeGreaterThan(0);
  });

  it('prioritizes issues by disability group reach, severity, WCAG level, and volume', () => {
    expect(
      resolveAffectedDisabilityGroups('flashing-animation-seizure-risk', '2.3.1', 'keyboard'),
    ).toEqual(['photosensitive-vestibular', 'cognitive-dyslexia']);

    const issues: AuditIssue[] = [
      {
        id: 'a1',
        ruleId: 'flashing-animation-seizure-risk',
        wcagCriterion: '2.3.1 Três Flashes',
        wcagLevel: 'A',
        category: 'keyboard',
        severity: 'error',
        title: 'Animação piscante',
        description: 'Risco de convulsão.',
        recommendation: 'Reduza frequência.',
        selector: '.flash',
        snippet: '<div class="flash">',
      },
      {
        id: 'a2',
        ruleId: 'img-alt-missing',
        wcagCriterion: '1.1.1 Conteúdo Não Textual',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'error',
        title: 'Imagem sem alt',
        description: 'Falta alt.',
        recommendation: 'Adicione alt.',
        selector: 'img#1',
        snippet: '<img id="1">',
      },
      {
        id: 'a3',
        ruleId: 'positive-tabindex',
        wcagCriterion: '2.4.3 Ordem do Foco',
        wcagLevel: 'A',
        category: 'keyboard',
        severity: 'warning',
        title: 'tabindex positivo',
        description: 'Evite tabindex > 0.',
        recommendation: 'Use 0.',
        selector: '#btn',
        snippet: '<button tabindex="3">',
      },
    ];

    const summary = prioritizeAuditIssues(issues);
    expect(summary.totalIssues).toBe(3);
    expect(summary.prioritizedBuckets[0].impactScore).toBeGreaterThanOrEqual(
      summary.prioritizedBuckets[2].impactScore,
    );
    expect(summary.quickWins.some((q) => q.ruleId === 'positive-tabindex')).toBe(true);
    expect(summary.impactByGroup['photosensitive-vestibular']).toBe(1);
    expect(summary.impactByGroup['keyboard-motor']).toBe(1);
    expect(summary.impactByGroup['blind-screen-reader']).toBe(2);
  });
});
