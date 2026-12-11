import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { parseCliArgs } from '../scripts/audit-cli';
import { filterStagedHtmlFiles, runPreCommitAudit } from '../scripts/pre-commit-a11y';
import {
  createDomScreenReaderDriver,
  createGuidepupAdapter,
  runScreenReaderJourney,
} from '../src/analyzers/screen-reader-e2e';
import { AUDITOR_HOST_ID } from '../src/types/audit';
import { VisualOverlayRenderer } from '../src/ui/overlay-renderer';
import { ScreenMagnifierController } from '../src/ui/screen-magnifier';
import { VISION_THEME_STYLE_ID, VisionSimulatorController } from '../src/ui/vision-simulator';

describe('screen-reader E2E, UI v3 simulators, focus arrows, CLI v3 & pre-commit', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = '';
  });

  it('runs a DOM screen reader journey validating announcements, act(), and aria-live assertions', async () => {
    document.body.innerHTML = `
      <header><nav aria-label="Principal"><a href="#conteudo">Ir para conteúdo</a></nav></header>
      <main id="conteudo">
        <h1>Portal do Servidor</h1>
        <button id="save-btn" type="button">Salvar Cadastro</button>
        <div id="live-msg" role="status" aria-live="polite"></div>
      </main>
    `;
    const btn = document.getElementById('save-btn')!;
    const live = document.getElementById('live-msg')!;
    btn.addEventListener('click', () => {
      live.textContent = 'Cadastro salvo com sucesso';
    });

    const driver = createDomScreenReaderDriver(document, window);
    const journey = await runScreenReaderJourney(
      driver,
      [{ type: 'next', count: 6 }, { type: 'act' }],
      [
        { kind: 'contains', text: 'Portal do Servidor' },
        { kind: 'role-announced', role: 'Botão' },
        { kind: 'landmark-present', landmark: 'main' },
        { kind: 'no-empty-announcements' },
        { kind: 'live-region-announced', text: 'Cadastro salvo com sucesso' },
      ],
    );

    expect(journey.assertions.every((a) => a.passed)).toBe(true);
    expect(journey.passed).toBe(true);
  });

  it('adapts Guidepup-like controllers through createGuidepupAdapter', async () => {
    const phrases = ['Heading level 1, Welcome', 'Button, Submit'];
    let idx = -1;
    const log: string[] = [];

    const mockGuidepup = {
      start: async () => {
        idx = -1;
      },
      stop: async () => undefined,
      next: async () => {
        idx = Math.min(phrases.length - 1, idx + 1);
        log.push(phrases[idx]);
      },
      previous: async () => {
        idx = Math.max(0, idx - 1);
        log.push(phrases[idx]);
      },
      act: async () => {
        log.push('Submitted');
      },
      lastSpokenPhrase: async () => log[log.length - 1] || '',
      spokenPhraseLog: async () => [...log],
      itemText: async () => phrases[idx] || '',
    };

    const driver = createGuidepupAdapter(mockGuidepup, 'guidepup-nvda');
    const report = await runScreenReaderJourney(
      driver,
      [{ type: 'next', count: 2 }, { type: 'act' }],
      [
        { kind: 'contains', text: 'Welcome' },
        { kind: 'contains', text: 'Submitted' },
      ],
    );

    expect(report.engine).toBe('guidepup-nvda');
    expect(report.passed).toBe(true);
  });

  it('supports ScreenMagnifierController, prefers-contrast simulation, and directional focus arrows', () => {
    document.body.innerHTML = `
      <main>
        <button id="b1" type="button">Primeiro</button>
        <div id="err-toast" role="alert">Erro de validação</div>
      </main>
    `;

    const vision = new VisionSimulatorController(document);
    vision.apply('prefers-contrast-more');
    expect(document.getElementById(VISION_THEME_STYLE_ID)?.textContent).toContain('contrast(1.35)');
    vision.apply('prefers-contrast-less');
    expect(document.getElementById(VISION_THEME_STYLE_ID)?.textContent).toContain('contrast(0.75)');
    vision.dispose();

    const host = document.createElement('div');
    host.id = AUDITOR_HOST_ID;
    const shadow = host.attachShadow({ mode: 'open' });
    document.body.appendChild(host);

    const magnifier = new ScreenMagnifierController(document, window, shadow);
    magnifier.setEnabled(true);
    expect(magnifier.isEnabled()).toBe(true);
    expect(shadow.querySelector('.magnifier-lens')).not.toBeNull();
    magnifier.setZoomFactor(4);
    expect(magnifier.getZoomFactor()).toBe(4);
    expect(magnifier.getLastTargetSummary()?.zoomFactor).toBe(4);
    magnifier.dispose();
    expect(shadow.querySelector('.magnifier-lens')).toBeNull();

    const overlay = new VisualOverlayRenderer(document, window, shadow);
    overlay.render(
      {
        url: 'https://local.test',
        pageTitle: 'Arrows',
        documentLang: 'pt-BR',
        auditedAtIso: '2026-12-11T10:00:00.000Z',
        summary: {
          totalIssues: 0,
          errorCount: 0,
          warningCount: 0,
          keyboardIssuesCount: 0,
          contrastIssuesCount: 0,
          screenReaderIssuesCount: 0,
          totalFocusableElements: 2,
          totalContrastChecks: 0,
          passedContrastChecks: 0,
          totalScreenReaderItems: 0,
          meetsMinimumWcagAPlusContrast: true,
        },
        issues: [],
        keyboardStops: [
          {
            order: 1,
            tabIndex: 0,
            tagName: 'button',
            role: 'button',
            accessibleName: 'A',
            selector: '#b1',
            snippet: '<button id="b1">A</button>',
            box: { top: 200, left: 20, width: 60, height: 30, right: 80, bottom: 230 },
            hasOrderAnomaly: false,
            hasFocusIndicatorWarning: false,
          },
          {
            order: 2,
            tabIndex: 0,
            tagName: 'button',
            role: 'button',
            accessibleName: 'B',
            selector: '#b2',
            snippet: '<button id="b2">B</button>',
            box: { top: 20, left: 20, width: 60, height: 30, right: 80, bottom: 50 },
            hasOrderAnomaly: true,
            anomalyReason: 'Salto para cima',
            hasFocusIndicatorWarning: false,
          },
        ],
        contrastMeasurements: [],
        screenReaderItems: [],
      },
      {
        showKeyboardOrder: true,
        showIssueHighlights: false,
        showScreenReaderBadges: false,
      },
    );

    expect(shadow.querySelector('marker#wcag-arrow-ok')).not.toBeNull();
    expect(shadow.querySelector('marker#wcag-arrow-anomaly')).not.toBeNull();
    expect(shadow.querySelectorAll('.tab-jump-label')).toHaveLength(1);
  });

  it('parses new CLI subcommands (pdf, browser, visual-diff, sr-test) and runs pre-commit HTML audit', async () => {
    expect(
      parseCliArgs(['pdf', 'edital.pdf', '--max-errors', '1', '--out-sarif', 'pdf.sarif']),
    ).toEqual({
      mode: 'pdf',
      filePath: 'edital.pdf',
      maxErrors: 1,
      outSarif: 'pdf.sarif',
    });

    expect(
      parseCliArgs([
        'browser',
        'https://portal.local',
        '--engine',
        'puppeteer',
        '--viewport',
        '1440x900',
        '--axe',
        '--include-aaa',
      ]),
    ).toEqual({
      mode: 'browser',
      target: 'https://portal.local',
      engine: 'puppeteer',
      viewportWidth: 1440,
      viewportHeight: 900,
      runAxe: true,
      maxErrors: 0,
      includeAAA: true,
    });

    expect(
      parseCliArgs(['visual-diff', 'base-shots', 'curr-shots', '--max-diff-ratio', '0.02']),
    ).toEqual({
      mode: 'visual-diff',
      baselineDir: 'base-shots',
      currentDir: 'curr-shots',
      maxDiffRatio: 0.02,
    });

    expect(parseCliArgs(['sr-test', 'page.html', '--engine', 'dom', '--max-steps', '15'])).toEqual({
      mode: 'sr-test',
      filePath: 'page.html',
      engine: 'dom',
      maxSteps: 15,
    });

    expect(filterStagedHtmlFiles(['src/app.ts', 'dist/index.html', 'public/home.html'])).toEqual([
      'public/home.html',
    ]);

    const tempDir = await mkdtemp(join(tmpdir(), 'wcag-precommit-'));
    try {
      const okHtml = join(tempDir, 'ok.html');
      const badHtml = join(tempDir, 'bad.html');
      await writeFile(
        okHtml,
        '<!DOCTYPE html><html lang="pt-BR"><head><title>OK</title></head><body><main><h1>Olá</h1></main></body></html>',
        'utf8',
      );
      await writeFile(
        badHtml,
        '<!DOCTYPE html><html><head></head><body><img src="x.png"></body></html>',
        'utf8',
      );

      const passRes = await runPreCommitAudit([okHtml], { maxErrors: 0 });
      expect(passRes.passed).toBe(true);

      const failRes = await runPreCommitAudit([badHtml], { maxErrors: 0 });
      expect(failRes.passed).toBe(false);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });
});
