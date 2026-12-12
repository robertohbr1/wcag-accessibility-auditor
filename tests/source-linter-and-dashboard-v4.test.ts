import { describe, expect, it } from 'vitest';
import {
  lintMarkupSource,
  lintMultipleSources,
  serializeSourceLintToSarif,
} from '../src/analyzers/source-a11y-linter';
import {
  createUserTestingProtocol,
  formatUserTestingProtocolMarkdown,
  summarizeUserTestingSession,
} from '../src/analyzers/user-testing-session';
import { serializeTrendToHtmlDashboard } from '../src/exporters/trend-dashboard-exporter';
import { AuditReport } from '../src/types/audit';

function makeTrendReport(dateIso: string, score: number, errors: number): AuditReport {
  return {
    url: 'https://portal.gov.local/',
    pageTitle: 'Portal',
    documentLang: 'pt-BR',
    auditedAtIso: dateIso,
    summary: {
      totalIssues: errors,
      errorCount: errors,
      warningCount: 0,
      keyboardIssuesCount: 0,
      contrastIssuesCount: errors,
      screenReaderIssuesCount: 0,
      totalFocusableElements: 10,
      totalContrastChecks: 10,
      passedContrastChecks: 10 - errors,
      totalScreenReaderItems: 10,
      meetsMinimumWcagAPlusContrast: errors === 0,
      accessibilityScore: {
        score,
        grade: score >= 90 ? 'A' : 'B',
        errorPenalty: errors * 10,
        warningPenalty: 0,
      },
    },
    issues:
      errors > 0
        ? [
            {
              id: 'e1',
              ruleId: 'color-contrast-minimum',
              wcagCriterion: '1.4.3 Contraste (Mínimo)',
              wcagLevel: 'AA',
              category: 'contrast',
              severity: 'error',
              title: 'Contraste baixo',
              description: 'Baixo contraste.',
              recommendation: 'Ajuste a cor.',
              selector: 'p',
              snippet: '<p>',
            },
          ]
        : [],
    keyboardStops: [],
    contrastMeasurements: [],
    screenReaderItems: [],
  };
}

describe('Source Code Linter, Trend HTML Dashboard & User Testing Protocol (v4.0)', () => {
  it('lints JSX/TSX/Vue/CSS source code with exact line/column numbers and exports SARIF', () => {
    const tsxCode = [
      'export function Card() {',
      '  return (',
      '    <div>',
      '      <img src="/hero.png" />',
      '      <div onClick={open}>Abrir</div>',
      '      <a href="#">Ver mais</a>',
      '      <button><svg /></button>',
      '      <input type="text" placeholder="Nome" />',
      '    </div>',
      '  );',
      '}',
    ].join('\n');

    const cssCode = '.btn:focus { outline: none; box-shadow: 0 0 0 2px #1d4ed8; }';

    const singleIssues = lintMarkupSource(tsxCode, 'src/Card.tsx');
    const ruleIds = new Set(singleIssues.map((i) => i.ruleId));
    expect(ruleIds.has('src-img-missing-alt')).toBe(true);
    expect(ruleIds.has('src-clickable-non-interactive')).toBe(true);
    expect(ruleIds.has('src-anchor-invalid-href')).toBe(true);
    expect(ruleIds.has('src-empty-icon-button')).toBe(true);
    expect(ruleIds.has('src-input-missing-label')).toBe(true);

    const imgIssue = singleIssues.find((i) => i.ruleId === 'src-img-missing-alt')!;
    expect(imgIssue.line).toBe(4);
    expect(imgIssue.column).toBeGreaterThan(1);

    const report = lintMultipleSources([
      { path: 'src/Card.tsx', content: tsxCode },
      { path: 'src/Card.css', content: cssCode },
    ]);
    expect(report.filesScanned).toBe(2);
    expect(report.passed).toBe(false);
    expect(report.issues.some((i) => i.ruleId === 'src-css-outline-none-no-fallback')).toBe(true);

    const sarif = JSON.parse(serializeSourceLintToSarif(report)) as {
      version: string;
      runs: Array<{
        results: Array<{
          locations: Array<{ physicalLocation: { region: { startLine: number } } }>;
        }>;
      }>;
    };
    expect(sarif.version).toBe('2.1.0');
    expect(sarif.runs[0].results.length).toBe(report.totalIssues);
    expect(sarif.runs[0].results[0].locations[0].physicalLocation.region.startLine).toBeGreaterThan(
      0,
    );
  });

  it('generates accessible self-contained HTML trend dashboard with SVG chart and impact table', () => {
    const html = serializeTrendToHtmlDashboard([
      makeTrendReport('2026-12-01T10:00:00.000Z', 70, 3),
      makeTrendReport('2026-12-10T10:00:00.000Z', 90, 1),
    ]);

    expect(html).toContain('<svg');
    expect(html).toContain('role="img"');
    expect(html).toContain('Em melhoria');
    expect(html).toContain('+20 pts');
    expect(html).toContain('color-contrast-minimum');
  });

  it('creates user testing protocol and summarizes participant observations', () => {
    const protocol = createUserTestingProtocol('Portal do Cidadão', 'https://cidadao.gov.br');
    expect(protocol.tasks).toHaveLength(6);
    const md = formatUserTestingProtocolMarkdown(protocol);
    expect(md).toContain('NVDA');
    expect(md).toContain('VoiceOver');

    const summary = summarizeUserTestingSession('proto-1', [
      {
        taskId: 'ut-task-1',
        profileId: 'screen-reader-nvda-jaws',
        participantCode: 'P01',
        completed: false,
        severity: 'blocker',
        notes: 'Modal não recebeu foco após clicar em Confirmar.',
      },
      {
        taskId: 'ut-task-3',
        profileId: 'keyboard-only-motor',
        participantCode: 'P02',
        completed: true,
        severity: 'minor',
        notes: 'Fluxo concluído via teclado.',
      },
    ]);

    expect(summary.totalObservations).toBe(2);
    expect(summary.completionRate).toBe(0.5);
    expect(summary.blockerCount).toBe(1);
    expect(summary.keyFindings[0]).toContain('BLOCKER');
  });
});
