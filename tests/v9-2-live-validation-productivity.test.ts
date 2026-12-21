import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { parseCliArgs } from '../scripts/audit-cli';
import { runPatchSubcommand } from '../scripts/cli/patch-handler';
import {
  applyLiveFixesToSourceFiles,
  formatLiveFixesAsUnifiedDiffPreview,
  generateUnifiedDiffForText,
  parseLiveFixesJson,
  serializeLiveFixesToJson,
} from '../src/exporters/source-patch-exporter';
import { AuditReport } from '../src/types/audit';
import {
  generatePlaywrightJourneySpec,
  KeyboardJourneyRecorderController,
} from '../src/ui/keyboard-journey-recorder';
import {
  adjustHexLightness,
  buildContrastCssRule,
  evaluateLiveContrastPair,
  isContrastTunerRule,
  suggestTunedColorForLevel,
} from '../src/ui/live-contrast-tuner';
import { LiveHtmlPreviewController } from '../src/ui/live-html-preview';
import {
  buildHtmlFromQuickFieldValue,
  getQuickFieldSpecForRule,
  readQuickFieldValue,
} from '../src/ui/live-quick-fields';
import { verifySingleRuleOnElement } from '../src/ui/live-rule-verifier';
import { VisualOverlayRenderer } from '../src/ui/overlay-renderer';
import {
  auditDiscoveredAttachmentsInBrowser,
  discoverPageAttachmentsAndMedia,
} from '../src/ui/page-attachments-auditor';
import { AuditorPanelRenderer } from '../src/ui/panel-renderer';
import { DEFAULT_OVERLAY_VISIBILITY } from '../src/ui/panel-toolbar-builder';

function buildMinimalReport(elRef?: Element): AuditReport {
  return {
    url: 'https://portal.gov.local/v92',
    pageTitle: 'Portal v9.2',
    documentLang: 'pt-BR',
    auditedAtIso: '2026-12-21T12:00:00.000Z',
    summary: {
      totalIssues: 1,
      errorCount: 1,
      warningCount: 0,
      keyboardIssuesCount: 0,
      contrastIssuesCount: 0,
      screenReaderIssuesCount: 1,
      plainLanguageIssuesCount: 0,
      totalFocusableElements: 1,
      totalContrastChecks: 1,
      passedContrastChecks: 1,
      totalScreenReaderItems: 1,
      totalPlainLanguageFindings: 0,
      meetsMinimumWcagAPlusContrast: false,
    },
    keyboardStops: [],
    contrastMeasurements: [],
    screenReaderItems: [],
    plainLanguageFindings: [],
    issues: [
      {
        id: 'img-issue-1',
        ruleId: 'img-alt-missing',
        wcagCriterion: '1.1.1 Conteúdo Não Textual',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'error',
        title: 'Imagem sem texto alternativo',
        description: 'A imagem não possui atributo alt.',
        recommendation: 'Adicione o atributo alt descritivo.',
        selector: '#banner',
        snippet: '<img id="banner" src="/brasao.png">',
        elementRef: elRef,
      },
    ],
  };
}

describe('v9.2 Live Validation Productivity Suite', () => {
  it('revalidates a single rule instantly on an element before and after fixing', () => {
    document.documentElement.removeAttribute('lang');
    document.body.innerHTML =
      '<main><img id="banner" src="/brasao.png"><button id="b1"></button></main>';
    const img = document.getElementById('banner')!;
    const btn = document.getElementById('b1')!;

    expect(verifySingleRuleOnElement(document, window, 'img-alt-missing', img).passed).toBe(false);
    img.setAttribute('alt', 'Brasão da República');
    const imgAfter = verifySingleRuleOnElement(document, window, 'img-alt-missing', img);
    expect(imgAfter.passed).toBe(true);
    expect(imgAfter.message).toBe('✓ Passou na regra');

    expect(verifySingleRuleOnElement(document, window, 'button-name-missing', btn).passed).toBe(
      false,
    );
    btn.setAttribute('aria-label', 'Abrir menu');
    expect(verifySingleRuleOnElement(document, window, 'button-name-missing', btn).passed).toBe(
      true,
    );

    expect(
      verifySingleRuleOnElement(document, window, 'html-lang-missing', document.documentElement)
        .passed,
    ).toBe(false);
    document.documentElement.setAttribute('lang', 'pt-BR');
    expect(
      verifySingleRuleOnElement(document, window, 'html-lang-missing', document.documentElement)
        .passed,
    ).toBe(true);
  });

  it('provides inline quick attribute fields in cards and updates verification badge on Enter', () => {
    document.documentElement.setAttribute('lang', 'pt-BR');
    document.body.innerHTML = '<main><img id="banner" src="/brasao.png"></main>';
    const img = document.getElementById('banner')!;

    const spec = getQuickFieldSpecForRule('img-alt-missing');
    expect(spec?.attrName).toBe('alt');
    expect(readQuickFieldValue(img, spec!, '<img alt="Brasão oficial">')).toBe('Brasão oficial');
    const built = buildHtmlFromQuickFieldValue(img, spec!, 'Logo institucional', 'img-alt-missing');
    expect(built).toContain('src="/brasao.png"');
    expect(built).toContain('alt="Logo institucional"');

    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    document.body.appendChild(host);
    const preview = new LiveHtmlPreviewController(document);
    const report = buildMinimalReport(img);
    const panel = new AuditorPanelRenderer(
      document,
      shadow,
      new VisualOverlayRenderer(document, window, shadow),
      DEFAULT_OVERLAY_VISIBILITY,
      {
        onRevalidate: vi.fn(),
        onClose: vi.fn(),
        onVisibilityChange: vi.fn(),
        onVisionModeChange: vi.fn(),
        onApplyHtmlEdit: (id, el, html) => preview.applyHtmlEdit(id, el, html),
        onRestoreHtmlEdit: (id) => {
          preview.restoreEdit(id);
          panel.render(report);
        },
        isHtmlEditActive: (id) => preview.isEditActive(id),
        getActiveHtmlEditsCount: () => preview.getActiveCount(),
        getActiveHtmlEdits: () => preview.listActiveEdits(),
        onVerifyRuleOnElement: (ruleId, el) =>
          verifySingleRuleOnElement(document, window, ruleId, el),
      },
    );
    panel.render(report);

    const quickInput = shadow.querySelector(
      '[data-focus-key="quick-field-img-issue-1"]',
    ) as HTMLInputElement;
    expect(quickInput).not.toBeNull();
    quickInput.value = 'Bandeira oficial';
    quickInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));

    expect(document.getElementById('banner')?.getAttribute('alt')).toBe('Bandeira oficial');
    expect(shadow.querySelector('.pill-live-pass')?.textContent).toContain('Passou na regra');
  });

  it('tunes contrast interactively with WCAG AA/AAA, APCA Lc, and live CSS injection', () => {
    expect(isContrastTunerRule('color-contrast-minimum')).toBe(true);
    expect(isContrastTunerRule('img-alt-missing')).toBe(false);

    const low = evaluateLiveContrastPair('#94A3B8', '#FFFFFF', 14, 400, 'color-contrast-minimum');
    expect(low.passesAa).toBe(false);
    expect(low.passesAaa).toBe(false);

    const darker = adjustHexLightness('#94A3B8', 25);
    const tunedAa = suggestTunedColorForLevel('#94A3B8', '#FFFFFF', 4.5);
    const fixed = evaluateLiveContrastPair(tunedAa, '#FFFFFF', 14, 400, 'color-contrast-minimum');
    expect(fixed.passesAa).toBe(true);
    expect(darker.startsWith('#')).toBe(true);

    const css = buildContrastCssRule('#muted', 'color-contrast-placeholder', tunedAa);
    expect(css).toContain('::placeholder');

    document.body.innerHTML = '<main><p id="muted" style="color: #94A3B8;">Texto</p></main>';
    const muted = document.getElementById('muted')!;
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    document.body.appendChild(host);
    const preview = new LiveHtmlPreviewController(document);
    const report = buildMinimalReport(muted);
    report.issues[0] = {
      ...report.issues[0],
      id: 'c-1',
      ruleId: 'color-contrast-minimum',
      category: 'contrast',
      selector: '#muted',
      suggestedColorHex: tunedAa,
    };
    const panel = new AuditorPanelRenderer(
      document,
      shadow,
      new VisualOverlayRenderer(document, window, shadow),
      DEFAULT_OVERLAY_VISIBILITY,
      {
        onRevalidate: vi.fn(),
        onClose: vi.fn(),
        onVisibilityChange: vi.fn(),
        onVisionModeChange: vi.fn(),
        onApplyHtmlEdit: (id, el, code) => preview.applyHtmlEdit(id, el, code),
        onRestoreHtmlEdit: (id) => preview.restoreEdit(id),
        isHtmlEditActive: (id) => preview.isEditActive(id),
      },
    );
    panel.render(report);
    (
      shadow.querySelector('[data-focus-key="contrast-tuner-toggle-c-1"]') as HTMLButtonElement
    ).click();
    expect(shadow.textContent).toContain('Ajuste interativo de contraste');
    (shadow.querySelector('[data-focus-key="contrast-auto-aaa-c-1"]') as HTMLButtonElement).click();
    const styleEl = document.head.querySelector('style[data-wcag-live-css="c-1"]');
    expect(styleEl?.textContent).toContain('!important');
  });

  it('records keyboard navigation steps and generates a valid Playwright .spec.ts file', () => {
    vi.useFakeTimers();
    try {
      document.body.innerHTML =
        '<main><button id="open-menu" aria-expanded="false">Menu</button><a id="docs" href="/docs">Docs</a></main>';
      const recorder = new KeyboardJourneyRecorderController(document, window);
      recorder.start();

      const btn = document.getElementById('open-menu')!;
      btn.focus();
      btn.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
      vi.runAllTimers();
      btn.setAttribute('aria-expanded', 'true');
      btn.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      vi.runAllTimers();
      recorder.stop();

      const steps = recorder.getSteps();
      expect(steps).toHaveLength(2);
      expect(steps[0].key).toBe('Tab');
      expect(steps[0].targetSelector).toBe('#open-menu');
      expect(steps[1].ariaExpanded).toBe('true');

      const spec = generatePlaywrightJourneySpec(steps, {
        url: 'https://portal.gov.local',
        includeA11yCheck: true,
      });
      expect(spec).toContain("import { test, expect } from '@playwright/test';");
      expect(spec).toContain("await page.keyboard.press('Tab');");
      expect(spec).toContain("toHaveAttribute('aria-expanded', 'true')");
      expect(spec).toContain('runPlaywrightPageA11yCheck');
    } finally {
      vi.useRealTimers();
    }
  });

  it('exports JSON bundle, generates unified .diff patches, and runs CLI audit:patch', async () => {
    const entries = [
      {
        ruleId: 'img-alt-missing',
        title: 'Imagem sem alt',
        selector: '#hero',
        kind: 'replace' as const,
        beforeHtml: '<img id="hero" src="/brasao.png">',
        appliedCode: '<img id="hero" src="/brasao.png" alt="Brasão oficial">',
      },
      {
        ruleId: 'color-contrast-minimum',
        title: 'Baixo contraste',
        selector: '#muted',
        kind: 'style' as const,
        beforeHtml: '<p id="muted">Texto</p>',
        appliedCode: '#muted { color: #334155 !important; }',
      },
    ];

    const json = serializeLiveFixesToJson('https://portal.gov.local', entries);
    const parsedBundle = parseLiveFixesJson(json);
    expect(parsedBundle.fixes).toHaveLength(2);

    const previewDiff = formatLiveFixesAsUnifiedDiffPreview(entries);
    expect(previewDiff).toContain('--- a/pagina-auditada/snippet-1-img-alt-missing.html');
    expect(previewDiff).toContain('+++ b/pagina-auditada/snippet-1-img-alt-missing.html');
    expect(previewDiff).toContain('+#muted { color: #334155 !important; }');

    const singleDiff = generateUnifiedDiffForText('index.html', 'a\nb\nc\n', 'a\nB\nc\n');
    expect(singleDiff).toContain('@@ -1,3 +1,3 @@');
    expect(singleDiff).toContain('-b');
    expect(singleDiff).toContain('+B');

    const plan = applyLiveFixesToSourceFiles(
      [
        { path: 'src/index.html', content: '<main><img id="hero" src="/brasao.png"></main>\n' },
        { path: 'src/styles.css', content: 'body { margin: 0; }\n' },
      ],
      entries,
    );
    expect(plan.matchedFixes).toHaveLength(2);
    expect(plan.unmatchedFixes).toHaveLength(0);
    expect(plan.unifiedDiff).toContain('alt="Brasão oficial"');

    // End-to-end CLI subcommand in temp directory
    const dir = await mkdtemp(join(tmpdir(), 'wcag-patch-'));
    try {
      const htmlPath = join(dir, 'page.html');
      const cssPath = join(dir, 'site.css');
      const fixesPath = join(dir, 'fixes.json');
      const outDiffPath = join(dir, 'out.diff');
      await writeFile(htmlPath, '<main><img id="hero" src="/brasao.png"></main>\n', 'utf8');
      await writeFile(cssPath, 'body { color: #111; }\n', 'utf8');
      await writeFile(fixesPath, json, 'utf8');

      const parsedCmd = parseCliArgs([
        'patch',
        '--fixes',
        fixesPath,
        '--root',
        dir,
        '--out-diff',
        outDiffPath,
        '--apply',
      ]);
      expect(parsedCmd.mode).toBe('patch');
      if (parsedCmd.mode === 'patch') {
        const exitCode = await runPatchSubcommand(parsedCmd);
        expect(exitCode).toBe(0);
      }
      const updatedHtml = await readFile(htmlPath, 'utf8');
      const writtenDiff = await readFile(outDiffPath, 'utf8');
      expect(updatedHtml).toContain('alt="Brasão oficial"');
      expect(writtenDiff).toContain('--- a/page.html');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('discovers page attachments/media and handles both valid tracks and CORS-blocked links', async () => {
    document.body.innerHTML = `
      <main>
        <a href="/docs/edital.pdf">Edital</a>
        <a href="/media/legenda.vtt">Legenda</a>
        <video src="/media/institucional.mp4" controls></video>
      </main>
    `;
    const discovered = discoverPageAttachmentsAndMedia(document, 'https://portal.gov.local/');
    expect(discovered.attachments).toHaveLength(2);
    expect(discovered.mediaElements).toHaveLength(1);
    expect(discovered.mediaElements[0].hasCaptionTrack).toBe(false);

    const mockFetcher = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('.pdf')) {
        throw new Error('Failed to fetch (CORS)');
      }
      const vtt = 'WEBVTT\n\n00:00:00.000 --> 00:00:03.000\nOlá cidadão.\n';
      return new Response(vtt, { status: 200, headers: { 'content-type': 'text/vtt' } });
    });

    const summary = await auditDiscoveredAttachmentsInBrowser(discovered, {
      fetcher: mockFetcher as unknown as typeof fetch,
    });
    expect(summary.items).toHaveLength(2);
    expect(summary.blockedCount).toBe(1);
    expect(summary.mediaMissingCaptionsCount).toBe(1);
    const pdfItem = summary.items.find((i) => i.kind === 'pdf');
    expect(pdfItem?.status).toBe('blocked');
    expect(pdfItem?.cliCommand).toContain('npm run audit:pdf');
    const vttItem = summary.items.find((i) => i.kind === 'vtt');
    expect(vttItem?.status).toBe('audited');
  });
});
