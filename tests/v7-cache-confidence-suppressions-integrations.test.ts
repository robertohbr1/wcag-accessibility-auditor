import { JSDOM } from 'jsdom';
import { describe, expect, it, vi } from 'vitest';
import { parseAuditConfigJson } from '../src/analyzers/audit-config';
import { runAccessibilityAudit } from '../src/analyzers/audit-runner';
import { evaluateAuditGate, formatCiSummary } from '../src/analyzers/ci-gate';
import { resolveRuleConfidence } from '../src/analyzers/rule-confidence';
import {
  getCachedBoundingClientRect,
  getCachedComputedStyle,
  withLayoutSnapshotCache,
} from '../src/dom/layout-snapshot-cache';
import {
  buildEditorDiagnostics,
  buildEditorQuickFixes,
} from '../src/integrations/editor-diagnostics-adapter';
import {
  createPlaywrightA11yHelper,
  PlaywrightPageLike,
  PlaywrightTestInfoLike,
  runPlaywrightPageA11yCheck,
} from '../src/integrations/playwright-a11y-fixture';
import { AuditIssue, AuditReport } from '../src/types/audit';
import { filterAuditIssues } from '../src/ui/panel-filter-bar';
import { parseCliArgs } from '../scripts/audit-cli';

function makeIssue(
  ruleId: string,
  selector: string,
  severity: 'error' | 'warning' = 'error',
): AuditIssue {
  return {
    id: `${ruleId}-${selector}`,
    ruleId,
    wcagCriterion: '1.1.1 Conteúdo Não Textual',
    wcagLevel: 'A',
    category: 'screen-reader',
    severity,
    title: ruleId,
    description: ruleId,
    recommendation: 'Corrigir',
    selector,
    snippet: '<div></div>',
    confidence: resolveRuleConfidence(ruleId),
  };
}

function makeReport(issues: AuditIssue[]): AuditReport {
  const errCount = issues.filter((i) => i.severity === 'error').length;
  return {
    url: 'https://intranet.gov.br',
    pageTitle: 'Intranet',
    documentLang: 'pt-BR',
    auditedAtIso: '2026-12-14T12:00:00.000Z',
    summary: {
      totalIssues: issues.length,
      errorCount: errCount,
      warningCount: issues.length - errCount,
      keyboardIssuesCount: 0,
      contrastIssuesCount: 0,
      screenReaderIssuesCount: issues.length,
      totalFocusableElements: 3,
      totalContrastChecks: 1,
      passedContrastChecks: 1,
      totalScreenReaderItems: 2,
      meetsMinimumWcagAPlusContrast: errCount === 0,
      accessibilityScore: {
        score: errCount === 0 ? 100 : 75,
        grade: errCount === 0 ? 'A' : 'C',
        errorPenalty: errCount * 15,
        warningPenalty: 0,
      },
    },
    issues,
    keyboardStops: [],
    contrastMeasurements: [],
    screenReaderItems: [],
  };
}

describe('v7.0 architecture: Cache, Confidence, Governed Suppressions & Tool Integrations', () => {
  it('memoizes getComputedStyle and getBoundingClientRect inside withLayoutSnapshotCache and clears after exit', () => {
    const dom = new JSDOM('<!doctype html><html><body><button id="b">Ok</button></body></html>');
    try {
      const win = dom.window as unknown as Window;
      const btn = dom.window.document.getElementById('b')!;
      const styleSpy = vi.spyOn(win, 'getComputedStyle');
      const rectSpy = vi.spyOn(btn, 'getBoundingClientRect');

      withLayoutSnapshotCache(() => {
        const s1 = getCachedComputedStyle(btn, win);
        const s2 = getCachedComputedStyle(btn, win);
        const r1 = getCachedBoundingClientRect(btn);
        const r2 = getCachedBoundingClientRect(btn);
        expect(s1).toBe(s2);
        expect(r1).toBe(r2);
        expect(styleSpy).toHaveBeenCalledTimes(1);
        expect(rectSpy).toHaveBeenCalledTimes(1);
      });

      getCachedComputedStyle(btn, win);
      getCachedBoundingClientRect(btn);
      expect(styleSpy).toHaveBeenCalledTimes(2);
      expect(rectSpy).toHaveBeenCalledTimes(2);
    } finally {
      dom.window.close();
    }
  });

  it('classifies confidence (certain vs needs-review), filters panel issues, and supports --only-certain CI gates', () => {
    const certain = makeIssue('img-alt-missing', 'img.logo', 'error');
    const review = makeIssue('image-of-text-suspect', 'img.banner', 'error');
    expect(certain.confidence).toBe('certain');
    expect(review.confidence).toBe('needs-review');

    const onlyCertainFiltered = filterAuditIssues([certain, review], {
      category: 'all',
      severity: 'all',
      wcagLevel: 'all',
      disability: 'all',
      confidence: 'certain',
      query: '',
      groupByRule: false,
      mutedRuleIds: new Set(),
    });
    expect(onlyCertainFiltered.map((i) => i.ruleId)).toEqual(['img-alt-missing']);

    const gateOnlyCertain = evaluateAuditGate(makeReport([review]), {
      maxErrors: 0,
      onlyCertain: true,
    });
    expect(gateOnlyCertain.passed).toBe(true);
    expect(gateOnlyCertain.effectiveErrorCount).toBe(0);

    const dom = new JSDOM(
      '<!doctype html><html lang="pt-BR"><head><title>T</title></head><body><main><h1>A</h1><img src="/a.png"></main></body></html>',
    );
    try {
      const report = runAccessibilityAudit(dom.window.document, dom.window as unknown as Window);
      expect(
        report.issues.every((i) => i.confidence === 'certain' || i.confidence === 'needs-review'),
      ).toBe(true);
    } finally {
      dom.window.close();
    }
  });

  it('evaluates governed suppressions with expiration dates in config and CI gate', () => {
    const parsedCfg = parseAuditConfigJson(
      JSON.stringify({
        onlyCertain: true,
        suppressions: [
          {
            ruleId: 'img-alt-missing',
            selector: 'img.legacy',
            reason: 'Aguardando fornecedor externo',
            owner: '@squad-portal',
            expiresAt: '2026-12-31',
          },
          {
            ruleId: 'button-missing-name',
            selector: 'button.old',
            reason: 'Dívida vencida',
            expiresAt: '2026-01-10',
          },
        ],
      }),
    );

    const report = makeReport([
      makeIssue('img-alt-missing', 'img.legacy', 'error'),
      makeIssue('button-missing-name', 'button.old', 'error'),
    ]);

    const gate = evaluateAuditGate(report, {
      maxErrors: 0,
      suppressions: parsedCfg.suppressions,
      nowIso: '2026-06-01T00:00:00.000Z',
    });

    expect(gate.passed).toBe(false);
    expect(gate.effectiveErrorCount).toBe(1);
    expect(gate.suppressedIssuesCount).toBe(1);
    expect(gate.expiredSuppressions).toHaveLength(1);
    expect(gate.expiredSuppressions![0].ruleId).toBe('button-missing-name');

    const summary = formatCiSummary(report, gate, 'pt-BR');
    expect(summary).toContain('Ignorados: 1');
    expect(summary).toContain('supressão(ões) governada(s) expirada(s)');
    expect(summary).toContain('button-missing-name');
  });

  it('provides Playwright E2E helper that attaches HTML + EARL reports and enforces CI gate', async () => {
    const report = makeReport([]);
    const attachments: Array<{ name: string; contentType: string }> = [];

    const page: PlaywrightPageLike = {
      addScriptTag: vi.fn().mockResolvedValue(undefined),
      evaluate: vi.fn().mockImplementation(async (expr: string | (() => unknown)) => {
        if (typeof expr === 'string' && expr.includes('Boolean(window.WcagAuditor')) {
          return false;
        }
        return report;
      }),
    };
    const testInfo: PlaywrightTestInfoLike = {
      attach: vi.fn().mockImplementation(async (name, opts) => {
        attachments.push({ name, contentType: opts.contentType });
      }),
    };

    const helper = createPlaywrightA11yHelper({
      bundleCode: 'window.WcagAuditor = {};',
      gateOptions: { maxErrors: 0 },
    });
    const res = await helper(page, {}, testInfo);

    expect(res.gate.passed).toBe(true);
    expect(page.addScriptTag).toHaveBeenCalledTimes(1);
    expect(attachments.map((a) => a.name)).toEqual(['a11y-report.html', 'a11y-report.earl.jsonld']);

    const failingPage: PlaywrightPageLike = {
      addScriptTag: vi.fn().mockResolvedValue(undefined),
      evaluate: vi.fn().mockImplementation(async (expr: string | (() => unknown)) => {
        if (typeof expr === 'string' && expr.includes('Boolean(window.WcagAuditor')) {
          return true;
        }
        return makeReport([makeIssue('img-alt-missing', 'img.x', 'error')]);
      }),
    };
    await expect(runPlaywrightPageA11yCheck(failingPage)).rejects.toThrow(
      /Falha de acessibilidade/,
    );
  });

  it('builds IDE LSP diagnostics + quick fixes and parses new v7 CLI commands and flags', () => {
    const jsx = `<div onClick={openMenu}>Abrir</div>\n<img src="/hero.png" />\n`;
    const diags = buildEditorDiagnostics(jsx, 'src/Card.tsx');
    expect(diags.length).toBeGreaterThanOrEqual(2);
    expect(diags.every((d) => d.source === 'wcag-a11y-auditor')).toBe(true);
    expect(diags.some((d) => d.range.start.line === 0)).toBe(true);
    expect(diags.some((d) => d.range.start.line === 1)).toBe(true);

    const fixes = buildEditorQuickFixes('<button tabIndex={5}>Salvar</button>', 'src/Hero.tsx');
    expect(fixes.length).toBeGreaterThanOrEqual(1);
    expect(fixes[0].after).toContain('tabIndex={0}');

    const parsedDiag = parseCliArgs([
      'diagnostics',
      'src/App.tsx',
      '--fixes',
      '--format',
      'text',
      '--max-errors',
      '2',
    ]);
    expect(parsedDiag.mode).toBe('diagnostics');
    if (parsedDiag.mode === 'diagnostics') {
      expect(parsedDiag.includeFixes).toBe(true);
      expect(parsedDiag.format).toBe('text');
      expect(parsedDiag.maxErrors).toBe(2);
    }

    const parsedAudit = parseCliArgs([
      'audit',
      'index.html',
      '--only-certain',
      '--out-evidence-zip',
      'dist/evidencia.zip',
    ]);
    expect(parsedAudit.mode).toBe('audit');
    if (parsedAudit.mode === 'audit') {
      expect(parsedAudit.onlyCertain).toBe(true);
      expect(parsedAudit.outEvidenceZip).toBe('dist/evidencia.zip');
    }

    const parsedCrawl = parseCliArgs([
      'crawl',
      'https://portal.gov.br',
      '--include-attachments',
      '--max-attachments',
      '12',
      '--out-evidence-zip',
      'dist/crawl.zip',
    ]);
    expect(parsedCrawl.mode).toBe('crawl');
    if (parsedCrawl.mode === 'crawl') {
      expect(parsedCrawl.includeAttachments).toBe(true);
      expect(parsedCrawl.maxAttachments).toBe(12);
      expect(parsedCrawl.outEvidenceZip).toBe('dist/crawl.zip');
    }
  });
});
