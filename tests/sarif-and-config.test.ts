import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseCliArgs, runAuditSubcommand } from '../scripts/audit-cli';
import { mergeAuditConfig, parseAuditConfigJson } from '../src/analyzers/audit-config';
import { createDefaultManualChecklist } from '../src/analyzers/manual-checklist';
import { serializeReportToCsv, serializeReportToSarif } from '../src/exporters/report-exporter';
import { AuditReport } from '../src/types/audit';

function createSampleReportForExport(): AuditReport {
  const checklist = createDefaultManualChecklist();
  checklist[0].status = 'pass';
  checklist[0].notes = 'Testado via teclado';

  return {
    url: 'https://intranet.empresa.local/rh',
    pageTitle: 'Portal RH',
    documentLang: 'pt-BR',
    auditedAtIso: '2026-11-20T12:00:00.000Z',
    summary: {
      totalIssues: 2,
      errorCount: 1,
      warningCount: 1,
      keyboardIssuesCount: 0,
      contrastIssuesCount: 1,
      screenReaderIssuesCount: 1,
      totalFocusableElements: 1,
      totalContrastChecks: 1,
      passedContrastChecks: 0,
      totalScreenReaderItems: 1,
      meetsMinimumWcagAPlusContrast: false,
    },
    issues: [
      {
        id: 'contrast-1',
        ruleId: 'color-contrast-minimum',
        wcagCriterion: '1.4.3 Contraste (Mínimo)',
        wcagLevel: 'AA',
        wcagUrl: 'https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html',
        category: 'contrast',
        severity: 'error',
        title: 'Contraste insuficiente',
        description: 'Texto cinza.',
        recommendation: 'Escurecer.',
        suggestedColorHex: '#595959',
        selector: '#aviso',
        snippet: '<p id="aviso">Aviso</p>',
      },
      {
        id: 'contrast-2',
        ruleId: 'color-contrast-minimum',
        wcagCriterion: '1.4.3 Contraste (Mínimo)',
        wcagLevel: 'AA',
        category: 'contrast',
        severity: 'warning',
        title: 'Contraste insuficiente',
        description: 'Outro texto.',
        recommendation: 'Escurecer.',
        selector: '#sub',
        snippet: '<p id="sub">Sub</p>',
      },
    ],
    keyboardStops: [],
    contrastMeasurements: [],
    screenReaderItems: [],
    manualChecklist: checklist,
  };
}

describe('sarif-exporter, csv manualChecklist & audit-config', () => {
  it('serializes valid SARIF 2.1.0 with deduplicated rules and mapped results', () => {
    const sarif = JSON.parse(serializeReportToSarif(createSampleReportForExport())) as {
      version: string;
      runs: Array<{
        tool: { driver: { name: string; rules: Array<{ id: string }> } };
        results: Array<{
          ruleId: string;
          level: string;
          locations: Array<{ logicalLocations: Array<{ fullyQualifiedName: string }> }>;
        }>;
      }>;
    };

    expect(sarif.version).toBe('2.1.0');
    expect(sarif.runs).toHaveLength(1);
    expect(sarif.runs[0].tool.driver.name).toBe('wcag-accessibility-auditor');
    expect(sarif.runs[0].tool.driver.rules).toHaveLength(1);
    expect(sarif.runs[0].results).toHaveLength(2);
    expect(sarif.runs[0].results[0].level).toBe('error');
    expect(sarif.runs[0].results[1].level).toBe('warning');
    expect(sarif.runs[0].results[0].locations[0].logicalLocations[0].fullyQualifiedName).toBe(
      '#aviso',
    );
  });

  it('appends manualChecklist section to CSV when present', () => {
    const csv = serializeReportToCsv(createSampleReportForExport());
    expect(csv).toContain('Checklist_Manual_ID;Criterio_WCAG;Nivel;Status;Titulo;Observacoes');
    expect(csv).toContain('"manual-keyboard-flow"');
    expect(csv).toContain('"Testado via teclado"');
  });

  it('parses and validates .a11yrc.json config files and merges CLI overrides', () => {
    const parsed = parseAuditConfigJson(
      JSON.stringify({
        maxErrors: 1,
        maxWarnings: 4,
        ignoredRuleIds: ['page-missing-h1'],
        excludedSelectors: ['.third-party'],
        failOnNew: true,
        url: 'https://sistema.local',
      }),
    );

    const merged = mergeAuditConfig(parsed, {
      maxErrors: 0,
      ignoredRuleIds: ['redundant-title-attribute'],
    });

    expect(merged.maxErrors).toBe(0);
    expect(merged.maxWarnings).toBe(4);
    expect(merged.ignoredRuleIds).toEqual(['page-missing-h1', 'redundant-title-attribute']);
    expect(merged.excludedSelectors).toEqual(['.third-party']);
    expect(merged.failOnNew).toBe(true);

    expect(() => parseAuditConfigJson('{"maxErrors": -1}')).toThrow(/maxErrors.*-1/);
    expect(() => parseAuditConfigJson('[]')).toThrow(/JSON object/);
  });

  it('runs CLI audit subcommand with --config, --exclude-selectors, and --out-sarif', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'wcag-cli-'));
    try {
      const htmlPath = join(dir, 'page.html');
      const cfgPath = join(dir, '.a11yrc.json');
      const sarifPath = join(dir, 'out.sarif');

      await writeFile(
        htmlPath,
        '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Teste</title></head><body><main><h1>OK</h1><div class="ignored-widget"><img src="x.png"></div></main></body></html>',
        'utf8',
      );
      await writeFile(
        cfgPath,
        JSON.stringify({ maxErrors: 0, excludedSelectors: ['.ignored-widget'] }),
        'utf8',
      );

      const argv = ['audit', htmlPath, '--config', cfgPath, '--out-sarif', sarifPath];
      const cmd = parseCliArgs(argv);
      expect(cmd.mode).toBe('audit');
      if (cmd.mode === 'audit') {
        const exitCode = await runAuditSubcommand(cmd, argv);
        expect(exitCode).toBe(0);
        const sarifRaw = await readFile(sarifPath, 'utf8');
        const sarifJson = JSON.parse(sarifRaw) as {
          version: string;
          runs: Array<{ results: unknown[] }>;
        };
        expect(sarifJson.version).toBe('2.1.0');
        expect(sarifJson.runs[0].results).toHaveLength(0);
      }
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
