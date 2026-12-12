import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseCliArgs } from '../scripts/audit-cli';
import {
  DEFAULT_BROWSER_MATRIX_PRESETS,
  RealBrowserAdapter,
  runBrowserPreferenceMatrix,
} from '../scripts/browser-audit-runner';
import { filterStagedLintableFiles, runPreCommitAudit } from '../scripts/pre-commit-a11y';
import { AuditReport, BrowserEmulatedPreferences } from '../src/types/audit';

function createFakeMatrixReport(presetId: string, extraIssueForForcedColors = false): AuditReport {
  const issues = extraIssueForForcedColors
    ? [
        {
          id: 'fc-1',
          ruleId: 'forced-colors-outline-none',
          wcagCriterion: '2.4.7 Foco Visível',
          wcagLevel: 'AA' as const,
          category: 'keyboard' as const,
          severity: 'warning' as const,
          title: 'Foco invisível em Forced Colors',
          description: 'Sem outline transparente.',
          recommendation: 'Adicione outline transparente.',
          selector: '#btn',
          snippet: '<button id="btn">',
        },
      ]
    : [];

  return {
    url: `https://local.test/${presetId}`,
    pageTitle: 'Página Teste',
    documentLang: 'pt-BR',
    auditedAtIso: '2026-12-11T12:00:00.000Z',
    summary: {
      totalIssues: issues.length,
      errorCount: 0,
      warningCount: issues.length,
      keyboardIssuesCount: issues.length,
      contrastIssuesCount: 0,
      screenReaderIssuesCount: 0,
      totalFocusableElements: 3,
      totalContrastChecks: 4,
      passedContrastChecks: 4,
      totalScreenReaderItems: 4,
      meetsMinimumWcagAPlusContrast: true,
      accessibilityScore: {
        score: issues.length ? 98 : 100,
        grade: 'A',
        errorPenalty: 0,
        warningPenalty: issues.length * 2,
      },
    },
    issues,
    keyboardStops: [],
    contrastMeasurements: [],
    screenReaderItems: [],
  };
}

describe('Browser Preference Matrix, v4.0 CLI Subcommands & Pre-Commit Lint (v4.0)', () => {
  it('parses new CLI subcommands (states, office, email, lint, usability-guide, trend --out-html, browser --matrix)', () => {
    const statesCmd = parseCliArgs([
      'states',
      './pagina.html',
      '--max-states',
      '8',
      '--out-json',
      './s.json',
    ]);
    expect(statesCmd).toEqual({
      mode: 'states',
      filePath: './pagina.html',
      maxStates: 8,
      outJson: './s.json',
    });

    const officeCmd = parseCliArgs([
      'office',
      './relatorio.docx',
      '--max-errors',
      '2',
      '--out-sarif',
      './o.sarif',
    ]);
    expect(officeCmd).toEqual({
      mode: 'office',
      filePath: './relatorio.docx',
      maxErrors: 2,
      outSarif: './o.sarif',
    });

    const emailCmd = parseCliArgs(['email', './mail.html', '--out-json', './e.json']);
    expect(emailCmd).toEqual({
      mode: 'email',
      filePath: './mail.html',
      maxErrors: 0,
      outJson: './e.json',
    });

    const lintCmd = parseCliArgs([
      'lint',
      './src',
      '--ignore-rules',
      'src-autofocus-used',
      '--out-sarif',
      './l.sarif',
    ]);
    expect(lintCmd).toEqual({
      mode: 'lint',
      targets: ['./src'],
      maxErrors: 0,
      ignoredRuleIds: ['src-autofocus-used'],
      outSarif: './l.sarif',
    });

    const guideCmd = parseCliArgs([
      'usability-guide',
      'Portal Gov',
      '--url',
      'https://gov.br',
      '--out-md',
      './g.md',
    ]);
    expect(guideCmd).toEqual({
      mode: 'usability-guide',
      productName: 'Portal Gov',
      url: 'https://gov.br',
      outMd: './g.md',
    });

    const trendCmd = parseCliArgs([
      'trend',
      './a.json',
      './b.json',
      '--out-html',
      './dash.html',
      '--locale',
      'en',
    ]);
    expect(trendCmd).toEqual({
      mode: 'trend',
      reportPaths: ['./a.json', './b.json'],
      outHtml: './dash.html',
      locale: 'en',
    });

    const browserMatrixCmd = parseCliArgs([
      'browser',
      'https://local.test',
      '--matrix',
      '--dynamic-states',
    ]);
    expect(browserMatrixCmd.mode).toBe('browser');
    if (browserMatrixCmd.mode === 'browser') {
      expect(browserMatrixCmd.runMatrix).toBe(true);
      expect(browserMatrixCmd.runDynamicStates).toBe(true);
    }
  });

  it('runs browser preference matrix and isolates issues exclusive to forced-colors or narrow viewports', async () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'a11y-matrix-'));
    const bundlePath = join(tempDir, 'bundle.js');
    writeFileSync(bundlePath, 'window.WcagAuditor = {};', 'utf8');

    let currentPrefs: BrowserEmulatedPreferences = {};
    const emulatedCalls: BrowserEmulatedPreferences[] = [];

    const mockAdapter: RealBrowserAdapter = {
      engine: 'playwright',
      openPage: async () => ({
        goto: async () => {},
        setViewportSize: async () => {},
        emulateMedia: async (prefs) => {
          currentPrefs = prefs;
          emulatedCalls.push(prefs);
        },
        addScriptTag: async () => {},
        addStyleTag: async () => {},
        evaluate: async <T>() =>
          createFakeMatrixReport(
            currentPrefs.forcedColors || 'default',
            currentPrefs.forcedColors === 'active',
          ) as unknown as T,
        pressKey: async () => {},
        screenshot: async () => new Uint8Array([0]),
        close: async () => {},
      }),
    };

    try {
      const matrix = await runBrowserPreferenceMatrix('https://portal.test/', {
        adapter: mockAdapter,
        bundlePath,
      });

      expect(matrix.entries).toHaveLength(DEFAULT_BROWSER_MATRIX_PRESETS.length);
      expect(emulatedCalls.length).toBe(DEFAULT_BROWSER_MATRIX_PRESETS.length);
      const forcedEntry = matrix.entries.find((e) => e.presetId === 'forced-colors')!;
      expect(forcedEntry.onlyInPresetIssues).toHaveLength(1);
      expect(matrix.totalUniqueExclusiveIssues).toBe(1);
      expect(matrix.passed).toBe(true);
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('lints staged JSX/TSX/Vue/Svelte/CSS files inside pre-commit hook', async () => {
    expect(
      filterStagedLintableFiles([
        'src/Button.tsx',
        'dist/a11y-auditor.bundle.js',
        'extensions/chrome-devtools/lib/a11y-auditor.bundle.js',
        'src/styles.css',
        'README.md',
      ]),
    ).toEqual(['src/Button.tsx', 'src/styles.css']);

    const tempDir = mkdtempSync(join(tmpdir(), 'a11y-precommit-'));
    const badTsx = join(tempDir, 'Widget.tsx');
    writeFileSync(badTsx, 'export const Widget = () => <img src="/a.png" />;', 'utf8');

    try {
      const result = await runPreCommitAudit([badTsx]);
      expect(result.checkedCount).toBe(1);
      expect(result.passed).toBe(false);
      expect(result.summaries[0]).toContain('[Lint FAIL]');
    } finally {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
