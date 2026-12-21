import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDefaultManualChecklist } from '../src/analyzers/manual-checklist';
import { readZipEntries } from '../src/analyzers/zip-reader';
import { buildAuditEvidenceZip } from '../src/exporters/evidence-bundle-exporter';
import { serializeReportToHtml } from '../src/exporters/report-exporter';
import { AuditReport } from '../src/types/audit';
import {
  buildAnnotatedEvidenceSvgDataUrl,
  decodeEvidenceDataUrl,
  isSafeEvidenceImageDataUrl,
} from '../src/ui/evidence-capture';
import {
  buildSuggestedLiveDraft,
  hasAutoFixCandidate,
  isCssCodeInput,
  normalizeCssForLivePreview,
} from '../src/ui/live-fix-draft-builder';
import { formatLiveFixesAsMarkdown } from '../src/ui/live-fix-export';
import { LIVE_EDIT_DEBOUNCE_MS } from '../src/ui/panel-card-interactive-tools';
import { LiveHtmlPreviewController, resolveInitialHtmlDraft } from '../src/ui/live-html-preview';
import {
  focusElementForScreenReader,
  formatAccessibleAnnouncement,
  NarratorVoiceController,
} from '../src/ui/narrator-controller';
import { VisualOverlayRenderer } from '../src/ui/overlay-renderer';
import { AuditorPanelRenderer } from '../src/ui/panel-renderer';
import { buildPageStructureSummary } from '../src/ui/panel-structure-renderer';
import { DEFAULT_OVERLAY_VISIBILITY } from '../src/ui/panel-toolbar-builder';
import { TEXT_ZOOM_STYLE_ID, TextZoomSimulatorController } from '../src/ui/text-zoom-simulator';
import { VISION_THEME_STYLE_ID, VisionSimulatorController } from '../src/ui/vision-simulator';
import {
  decodeNativeMessages,
  encodeNativeMessage,
  handleNarratorCommand,
} from '../extensions/chrome-devtools/native-host/narrator-host.mjs';

function createSampleReport(elRef?: Element): AuditReport {
  return {
    url: 'https://portal.gov.local/pagina',
    pageTitle: 'Portal Teste',
    documentLang: 'pt-BR',
    auditedAtIso: '2026-12-18T22:30:00.000Z',
    summary: {
      totalIssues: 1,
      errorCount: 1,
      warningCount: 0,
      keyboardIssuesCount: 0,
      contrastIssuesCount: 0,
      screenReaderIssuesCount: 1,
      plainLanguageIssuesCount: 0,
      totalFocusableElements: 2,
      totalContrastChecks: 1,
      passedContrastChecks: 1,
      totalScreenReaderItems: 5,
      totalPlainLanguageFindings: 0,
      meetsMinimumWcagAPlusContrast: false,
    },
    issues: [
      {
        id: 'err-btn-1',
        ruleId: 'button-name-missing',
        wcagCriterion: '4.1.2 Nome, Função e Valor',
        wcagLevel: 'A',
        category: 'screen-reader',
        severity: 'error',
        title: 'Botão sem nome acessível',
        description: 'Botão apenas com ícone.',
        recommendation: 'Adicione aria-label.',
        suggestedColorHex: '#1d4ed8',
        fixExample: {
          before: '<button id="icon-btn"></button>',
          after: '<button id="icon-btn" aria-label="Abrir menu"></button>',
        },
        selector: '#icon-btn',
        snippet: '<button id="icon-btn"></button>',
        elementRef: elRef,
      },
    ],
    keyboardStops: [],
    contrastMeasurements: [],
    screenReaderItems: [
      {
        order: 1,
        category: 'landmark',
        role: 'banner',
        accessibleName: 'Topo',
        announcementPreview: 'banner: Topo',
        selector: 'header',
        snippet: '<header></header>',
        box: { top: 0, left: 0, width: 800, height: 60, right: 800, bottom: 60 },
        hasIssue: false,
      },
      {
        order: 2,
        category: 'heading',
        role: 'heading',
        headingLevel: 1,
        accessibleName: 'Título Principal',
        announcementPreview: 'H1: Título Principal',
        selector: 'h1',
        snippet: '<h1>Título Principal</h1>',
        box: { top: 70, left: 0, width: 500, height: 40, right: 500, bottom: 110 },
        hasIssue: false,
      },
      {
        order: 3,
        category: 'heading',
        role: 'heading',
        headingLevel: 4,
        accessibleName: 'Subtítulo com salto',
        announcementPreview: 'H4: Subtítulo com salto',
        selector: 'h4',
        snippet: '<h4>Subtítulo com salto</h4>',
        box: { top: 120, left: 0, width: 400, height: 24, right: 400, bottom: 144 },
        hasIssue: false,
      },
      {
        order: 4,
        category: 'link',
        role: 'link',
        accessibleName: 'Ajuda',
        announcementPreview: 'link: Ajuda',
        selector: 'a.help',
        snippet: '<a class="help" href="/ajuda">Ajuda</a>',
        box: { top: 150, left: 0, width: 80, height: 24, right: 80, bottom: 174 },
        hasIssue: false,
      },
      {
        order: 5,
        category: 'button',
        role: 'button',
        accessibleName: '',
        announcementPreview: 'button: (sem nome)',
        selector: '#icon-btn',
        snippet: '<button id="icon-btn"></button>',
        box: { top: 180, left: 0, width: 32, height: 32, right: 32, bottom: 212 },
        hasIssue: true,
        elementRef: elRef,
      },
    ],
    linearReadingFlow: [],
    manualChecklist: createDefaultManualChecklist(),
  };
}

describe('v8.1 Narrator, Windows Native Host, Structure Tree, Text Zoom 200%, Evidence & Live HTML Preview', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('formats screen-reader announcement with describedby/states/landmark and manages temporary tabindex focus', () => {
    document.body.innerHTML = `
      <main>
        <p id="hint-1">Formato dd/mm/aaaa</p>
        <button id="save" aria-expanded="false" aria-describedby="hint-1" required>Salvar</button>
        <div id="plain">Texto simples</div>
      </main>
    `;
    const btn = document.getElementById('save')!;
    const announcement = formatAccessibleAnnouncement(btn, document);
    expect(announcement).toContain('button: "Salvar"');
    expect(announcement).toContain('Formato dd/mm/aaaa');
    expect(announcement).toContain('expanded: false');
    expect(announcement).toContain('obrigatório');
    expect(announcement).toContain('em main');

    const plain = document.getElementById('plain')!;
    expect(plain.hasAttribute('tabindex')).toBe(false);
    const cleanup = focusElementForScreenReader(plain);
    expect(plain.getAttribute('tabindex')).toBe('-1');
    expect(document.activeElement).toBe(plain);
    cleanup();
    expect(plain.hasAttribute('tabindex')).toBe(false);
  });

  it('controls NarratorVoiceController speech viewer, queue navigation, and Windows handoff', () => {
    document.body.innerHTML = `
      <main>
        <button id="b1">Primeiro</button>
        <button id="b2">Segundo</button>
      </main>
    `;
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    document.body.appendChild(host);

    const speakMock = vi.fn();
    const cancelMock = vi.fn();
    class FakeUtterance {
      public text: string;
      public lang = '';
      public rate = 1;
      public onend: (() => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    }
    const winWithSpeech = window as unknown as {
      speechSynthesis?: unknown;
      SpeechSynthesisUtterance?: unknown;
    };
    winWithSpeech.speechSynthesis = {
      speak: speakMock,
      cancel: cancelMock,
      getVoices: () => [{ name: 'Maria PT', lang: 'pt-BR' }],
    };
    winWithSpeech.SpeechSynthesisUtterance = FakeUtterance;

    try {
      const controller = new NarratorVoiceController(document, window, shadow);
      const b1 = document.getElementById('b1')!;
      const b2 = document.getElementById('b2')!;
      controller.setLinearElements([b1, b2]);

      controller.speakFromElement(b1);
      expect(controller.isEnabled()).toBe(true);
      expect(controller.getLatestAnnouncement()).toContain('Primeiro');
      expect(speakMock).toHaveBeenCalledTimes(1);

      controller.stepNext();
      expect(controller.getLatestAnnouncement()).toContain('Segundo');
      expect(controller.getHistory()).toHaveLength(2);

      const onMin = vi.fn();
      const onRestore = vi.fn();
      controller.prepareForWindowsNarrator(b2, onMin, onRestore);
      expect(onMin).toHaveBeenCalledTimes(1);
      expect(shadow.textContent).toContain('Win + Ctrl + Enter');

      controller.dispose();
      expect(controller.isEnabled()).toBe(false);
    } finally {
      delete winWithSpeech.speechSynthesis;
      delete winWithSpeech.SpeechSynthesisUtterance;
    }
  });

  it('encodes/decodes Native Messaging payloads and handles Windows Narrator host actions', async () => {
    const encoded = encodeNativeMessage({ action: 'toggle' });
    const decoded = decodeNativeMessages(encoded);
    expect(decoded.messages).toEqual([{ action: 'toggle' }]);
    expect(decoded.remaining.length).toBe(0);

    const execStart = vi.fn().mockResolvedValue({ stdout: '', stderr: '' });
    const startRes = await handleNarratorCommand({ action: 'start' }, execStart, 'win32');
    expect(startRes).toEqual({ ok: true, action: 'start', running: true });
    expect(execStart).toHaveBeenCalledWith('cmd.exe', ['/c', 'start', '', 'Narrator.exe']);

    const execStop = vi.fn().mockResolvedValue({ stdout: 'Narrator.exe 1234', stderr: '' });
    const toggleOff = await handleNarratorCommand({ action: 'toggle' }, execStop, 'win32');
    expect(toggleOff).toEqual({ ok: true, action: 'stop', running: false });
    expect(execStop).toHaveBeenCalledWith('taskkill', ['/IM', 'Narrator.exe', '/F']);

    const nonWin = await handleNarratorCommand({ action: 'start' }, execStart, 'linux');
    expect(nonWin.ok).toBe(false);
  });

  it('applies 200% text zoom without compounding nested elements and enhances forced-colors CSS', () => {
    document.body.innerHTML = `
      <div id="outer" style="font-size: 16px;">Pai
        <p id="inner" style="font-size: 14px;">Filho</p>
      </div>
    `;
    const outer = document.getElementById('outer') as HTMLElement;
    const inner = document.getElementById('inner') as HTMLElement;

    const zoom = new TextZoomSimulatorController(document, window);
    zoom.apply();
    expect(document.getElementById(TEXT_ZOOM_STYLE_ID)).not.toBeNull();
    expect(outer.style.fontSize).toBe('32px');
    expect(inner.style.fontSize).toBe('28px');

    zoom.reset();
    expect(document.getElementById(TEXT_ZOOM_STYLE_ID)).toBeNull();
    expect(outer.style.fontSize).toBe('16px');
    expect(inner.style.fontSize).toBe('14px');

    const vision = new VisionSimulatorController(document);
    vision.apply('forced-colors');
    const styleText = document.getElementById(VISION_THEME_STYLE_ID)?.textContent || '';
    expect(styleText).toContain('fill:currentColor!important');
    expect(styleText).toContain('outline:2px solid #1ae6ff!important');
    vision.dispose();
  });

  it('builds navigable page structure summary detecting missing <main>, H1 status, and skipped heading levels', () => {
    const report = createSampleReport();
    const summary = buildPageStructureSummary(report);
    expect(summary.hasMainLandmark).toBe(false);
    expect(summary.hasH1).toBe(true);
    expect(summary.multipleH1).toBe(false);
    expect(summary.skippedHeadingCount).toBe(1);
    expect(summary.headings[1].skippedFromLevel).toBe(1);
    expect(summary.unlabeledCount).toBe(1);
  });

  it('applies sanitized live HTML suggestion edits and restores the exact original element instance', () => {
    document.body.innerHTML = `<div id="wrap"><button id="orig">X</button></div>`;
    const orig = document.getElementById('orig')!;
    const clickSpy = vi.fn();
    orig.addEventListener('click', clickSpy);

    expect(resolveInitialHtmlDraft(orig, '<!-- apenas comentário -->')).toBe(orig.outerHTML);
    expect(resolveInitialHtmlDraft(orig, '<button id="orig" aria-label="Fechar">X</button>')).toBe(
      '<button id="orig" aria-label="Fechar">X</button>',
    );

    const preview = new LiveHtmlPreviewController(document);
    const res = preview.applyHtmlEdit(
      'issue-1',
      orig,
      '<button id="patched" aria-label="Fechar" onclick="alert(1)">Fechar</button><script>window.pwn=1</script>',
    );
    expect(res.ok).toBe(true);
    const patched = document.getElementById('patched')!;
    expect(patched).not.toBeNull();
    expect(patched.hasAttribute('onclick')).toBe(false);
    expect(document.querySelector('script')).toBeNull();
    expect(preview.getActiveCount()).toBe(1);

    expect(preview.restoreEdit('issue-1')).toBe(true);
    const restored = document.getElementById('orig')!;
    expect(restored).toBe(orig);
    restored.dispatchEvent(new Event('click'));
    expect(clickSpy).toHaveBeenCalledTimes(1);
  });

  it('generates annotated SVG evidence and embeds safe images inside HTML report and Evidence ZIP', () => {
    const report = createSampleReport();
    const svgDataUrl = buildAnnotatedEvidenceSvgDataUrl(report.issues[0], report.url);
    expect(isSafeEvidenceImageDataUrl(svgDataUrl)).toBe(true);
    expect(isSafeEvidenceImageDataUrl('javascript:alert(1)')).toBe(false);

    const decoded = decodeEvidenceDataUrl(svgDataUrl);
    expect(decoded?.ext).toBe('svg');
    expect(decoded?.bytes.length).toBeGreaterThan(100);

    report.issues[0].screenshotDataUrl = svgDataUrl;
    const html = serializeReportToHtml(report);
    expect(html).toContain('class="evidence-shot"');
    expect(html).toContain('data:image/svg+xml;base64,');

    const zipBytes = buildAuditEvidenceZip(report);
    const entries = readZipEntries(zipBytes);
    const manifestJson = JSON.parse(new TextDecoder().decode(entries.get('manifest.json')));
    expect(manifestJson.screenshotCount).toBe(1);
    expect(entries.has('screenshots/err-btn-1.svg')).toBe(true);
  });

  it('exposes Structure tab, Narrator/Text 200%/Forced Colors toggles, Live HTML editor, and Evidence controls in AuditorPanelRenderer', () => {
    document.body.innerHTML = `<main><button id="icon-btn"></button></main>`;
    const targetBtn = document.getElementById('icon-btn')!;
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    document.body.appendChild(host);

    const onSpeakElement = vi.fn();
    const onPrepareWindowsNarrator = vi.fn();
    const onApplyHtmlEdit = vi.fn().mockReturnValue({ ok: true, primaryElement: targetBtn });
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
        onToggleNarrator: vi.fn(),
        onToggleTextZoom: vi.fn(),
        onToggleForcedColors: vi.fn(),
        onSpeakElement,
        onPrepareWindowsNarrator,
        onApplyHtmlEdit,
        onRestoreHtmlEdit: vi.fn(),
      },
    );

    const report = createSampleReport(targetBtn);
    panel.render(report);

    expect(shadow.querySelector('[data-focus-key="sim-narrator"]')).not.toBeNull();
    expect(shadow.querySelector('[data-focus-key="sim-text-zoom"]')).not.toBeNull();
    expect(shadow.querySelector('[data-focus-key="sim-forced-colors"]')).not.toBeNull();

    (shadow.querySelector('[data-focus-key="speak-err-btn-1"]') as HTMLButtonElement).click();
    expect(onSpeakElement).toHaveBeenCalledWith(targetBtn);

    (
      shadow.querySelector('[data-focus-key="win-narrator-err-btn-1"]') as HTMLButtonElement
    ).click();
    expect(onPrepareWindowsNarrator).toHaveBeenCalledWith(targetBtn);

    // 1-click quick fix without opening the editor
    (
      shadow.querySelector('[data-focus-key="live-fix-quick-err-btn-1"]') as HTMLButtonElement
    ).click();
    expect(onApplyHtmlEdit).toHaveBeenCalledTimes(1);

    (
      shadow.querySelector('[data-focus-key="html-editor-toggle-err-btn-1"]') as HTMLButtonElement
    ).click();
    const input = shadow.querySelector(
      '[data-focus-key="html-editor-input-err-btn-1"]',
    ) as HTMLTextAreaElement;
    expect(input.value).toContain('aria-label="Abrir menu"');
    input.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Enter',
        ctrlKey: true,
        bubbles: true,
        cancelable: true,
      }),
    );
    expect(onApplyHtmlEdit).toHaveBeenCalledTimes(2);

    (
      shadow.querySelector('[data-focus-key="evidence-btn-err-btn-1"]') as HTMLButtonElement
    ).click();
    expect(shadow.querySelector('.evidence-thumb')).not.toBeNull();

    (shadow.getElementById('wcag-tab-structure') as HTMLButtonElement).click();
    expect(shadow.textContent).toContain('Salto H1 → H4');
    expect(shadow.textContent).toContain('Sem <main>');
  });

  it('handles <html>, <head>, <body>, shared targets, Trusted Types fallback, and persistent status after re-render', () => {
    document.documentElement.removeAttribute('lang');
    document.head.innerHTML = '<title>Original</title>';
    document.body.innerHTML = '<div id="shared-wrap"><button id="shared-btn">X</button></div>';

    const preview = new LiveHtmlPreviewController(document);

    // <html>
    expect(
      preview.applyHtmlEdit('html-lang', document.documentElement, '<html lang="pt-BR">').ok,
    ).toBe(true);
    expect(document.documentElement.getAttribute('lang')).toBe('pt-BR');
    expect(preview.restoreEdit('html-lang')).toBe(true);
    expect(document.documentElement.getAttribute('lang')).toBeNull();

    // <head>
    expect(
      preview.applyHtmlEdit('head-title', document.head, '<title>Novo Título</title>').ok,
    ).toBe(true);
    expect(document.title).toBe('Novo Título');
    expect(preview.restoreEdit('head-title')).toBe(true);
    expect(document.title).toBe('Original');

    // <body> prepend skip-link
    const bodyRes = preview.applyHtmlEdit(
      'body-skip',
      document.body,
      '<a class="skip-link" href="#main">Pular</a>',
    );
    expect(bodyRes.ok).toBe(true);
    expect(document.body.firstElementChild?.className).toBe('skip-link');
    expect(preview.restoreEdit('body-skip')).toBe(true);
    expect(document.body.querySelector('.skip-link')).toBeNull();

    // Shared target across two issues
    const sharedBtn = document.getElementById('shared-btn')!;
    expect(
      preview.applyHtmlEdit('shared-a', sharedBtn, '<button id="step-1">Step 1</button>').ok,
    ).toBe(true);
    expect(
      preview.applyHtmlEdit('shared-b', sharedBtn, '<button id="step-2">Step 2</button>').ok,
    ).toBe(true);
    expect(document.getElementById('step-2')?.textContent).toBe('Step 2');

    // Trusted Types fallback when template.innerHTML throws
    const origCreate = document.createElement.bind(document);
    const spy = vi.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
      const el = origCreate(tagName);
      if (tagName.toLowerCase() === 'template') {
        Object.defineProperty(el, 'innerHTML', {
          set() {
            throw new TypeError('This document requires TrustedHTML assignment.');
          },
          get() {
            return '';
          },
        });
      }
      return el;
    });
    try {
      const ttRes = preview.applyHtmlEdit(
        'shared-b',
        sharedBtn,
        '<button id="step-tt" aria-label="OK">OK</button>',
      );
      expect(ttRes.ok).toBe(true);
      expect(document.getElementById('step-tt')?.getAttribute('aria-label')).toBe('OK');
    } finally {
      spy.mockRestore();
    }

    // Persistent status in AuditorPanelRenderer after synchronous re-render
    document.body.innerHTML = '<main><button id="live-btn"></button></main>';
    const liveBtn = document.getElementById('live-btn')!;
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    document.body.appendChild(host);
    const report = createSampleReport(liveBtn);
    const panelPreview = new LiveHtmlPreviewController(document);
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
        onApplyHtmlEdit: (id, el, html) => {
          const r = panelPreview.applyHtmlEdit(id, el, html);
          if (r.ok) {
            panel.render(report);
          }
          return r;
        },
        onRestoreHtmlEdit: (id) => {
          panelPreview.restoreEdit(id);
          panel.render(report);
        },
        isHtmlEditActive: (id) => panelPreview.isEditActive(id),
      },
    );
    panel.render(report);
    (
      shadow.querySelector('[data-focus-key="live-fix-quick-err-btn-1"]') as HTMLButtonElement
    ).click();
    expect(
      (shadow.querySelector('[data-focus-key="live-fix-quick-err-btn-1"]') as HTMLButtonElement)
        .textContent,
    ).toContain('Desfazer');
    expect(document.querySelector('main button')?.getAttribute('aria-label')).toBe('Abrir menu');
    // Persisted status survives the synchronous re-render triggered by onApplyHtmlEdit
    (
      shadow.querySelector('[data-focus-key="html-editor-toggle-err-btn-1"]') as HTMLButtonElement
    ).click();
    expect(shadow.textContent).toContain('Alteração aplicada na página.');
    // Second click restores original
    (
      shadow.querySelector('[data-focus-key="live-fix-quick-err-btn-1"]') as HTMLButtonElement
    ).click();
    expect(document.querySelector('main button')?.getAttribute('aria-label')).toBeNull();
  });

  it('builds smart real-element HTML patches and applies/restores live CSS <style> overrides', () => {
    document.head.innerHTML = '';
    document.body.innerHTML = `
      <main>
        <img id="hero" class="banner-img" src="/brasao.png">
        <a id="ext" class="gov-link" href="/manual" target="_blank">Manual</a>
        <p id="muted" style="color: #94a3b8;">Texto baixo contraste</p>
        <a id="inline-link" href="/normas" style="text-decoration: none;">Ver normas</a>
        <button id="icon-only" class="br-button circle"><svg width="16" height="16"></svg></button>
      </main>
    `;

    const hero = document.getElementById('hero')!;
    const imgDraft = buildSuggestedLiveDraft(hero, {
      ruleId: 'img-alt-missing',
      selector: '#hero',
      snippet: '<img id="hero" src="/brasao.png">',
      fixExample: { before: '<img>', after: '<img src="foto.png" alt="Brasão oficial">' },
    });
    expect(imgDraft.kind).toBe('html');
    expect(imgDraft.draft).toContain('src="/brasao.png"');
    expect(imgDraft.draft).toContain('class="banner-img"');
    expect(imgDraft.draft).toContain('alt="Brasão oficial"');

    const ext = document.getElementById('ext')!;
    const extDraft = buildSuggestedLiveDraft(ext, {
      ruleId: 'link-new-window-without-warning',
      selector: '#ext',
      snippet: ext.outerHTML,
    });
    expect(extDraft.kind).toBe('html');
    expect(extDraft.draft).toContain('href="/manual"');
    expect(extDraft.draft).toContain('class="gov-link"');
    expect(extDraft.draft).toContain('abre em nova aba');

    const iconBtn = document.getElementById('icon-only')!;
    const btnDraft = buildSuggestedLiveDraft(iconBtn, {
      ruleId: 'button-name-missing',
      selector: '#icon-only',
      snippet: iconBtn.outerHTML,
      fixExample: {
        before: '<button></button>',
        after: '<button aria-label="Abrir busca"></button>',
      },
    });
    expect(btnDraft.kind).toBe('html');
    expect(btnDraft.draft).toContain('class="br-button circle"');
    expect(btnDraft.draft).toContain('aria-label="Abrir busca"');
    expect(btnDraft.draft).toContain('aria-hidden="true"');

    // Bare CSS declaration detection & wrapping
    expect(isCssCodeInput('<p style="color: red;">Texto</p>')).toBe(false);
    expect(isCssCodeInput('/* ajuste */\ncolor: #334155;')).toBe(true);
    expect(isCssCodeInput('a { text-decoration: underline; }')).toBe(true);
    expect(normalizeCssForLivePreview('/* ajuste */\ncolor: #334155;', '#muted', false)).toContain(
      '#muted {',
    );

    const muted = document.getElementById('muted')!;
    const cssDraft = buildSuggestedLiveDraft(muted, {
      ruleId: 'color-contrast-minimum',
      selector: '#muted',
      snippet: muted.outerHTML,
      suggestedColorHex: '#334155',
      fixExample: { before: 'color: #94a3b8;', after: '/* Ajuste: */\ncolor: #334155;' },
    });
    expect(cssDraft.kind).toBe('css');
    expect(cssDraft.draft).toContain('#muted');
    expect(cssDraft.draft).toContain('color: #334155;');

    const preview = new LiveHtmlPreviewController(document);
    const cssRes = preview.applyHtmlEdit(
      'css-1',
      document.getElementById('inline-link')!,
      'a { text-decoration: underline; }',
    );
    expect(cssRes.ok).toBe(true);
    if (cssRes.ok) {
      expect(cssRes.mode).toBe('css');
    }
    const styleTag = document.head.querySelector('style[data-wcag-live-css="css-1"]');
    expect(styleTag?.textContent).toContain('text-decoration: underline !important');

    // Switch same issueId from CSS to HTML cleanly
    const htmlRes = preview.applyHtmlEdit(
      'css-1',
      document.getElementById('inline-link')!,
      '<a id="inline-link" href="/normas">Ver normas (atualizado)</a>',
    );
    expect(htmlRes.ok).toBe(true);
    if (htmlRes.ok) {
      expect(htmlRes.mode).toBe('html');
    }
    expect(document.head.querySelector('style[data-wcag-live-css="css-1"]')).toBeNull();
    expect(document.getElementById('inline-link')?.textContent).toContain('atualizado');

    // Apply CSS again and restore cleanly
    preview.applyHtmlEdit('css-2', muted, cssDraft.draft);
    expect(document.head.querySelector('style[data-wcag-live-css="css-2"]')).not.toBeNull();
    expect(preview.restoreEdit('css-2')).toBe(true);
    expect(document.head.querySelector('style[data-wcag-live-css="css-2"]')).toBeNull();

    // AuditorPanelRenderer displays CSS header & confirmation
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    document.body.appendChild(host);
    const report = createSampleReport(muted);
    report.issues[0] = {
      ...report.issues[0],
      id: 'css-issue-1',
      ruleId: 'color-contrast-minimum',
      selector: '#muted',
      suggestedColorHex: '#334155',
      fixExample: { before: 'color: #94a3b8;', after: 'color: #334155;' },
    };
    const panelPreview = new LiveHtmlPreviewController(document);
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
        onApplyHtmlEdit: (id, el, code) => panelPreview.applyHtmlEdit(id, el, code),
        onRestoreHtmlEdit: (id) => panelPreview.restoreEdit(id),
        isHtmlEditActive: (id) => panelPreview.isEditActive(id),
      },
    );
    panel.render(report);
    (
      shadow.querySelector('[data-focus-key="html-editor-toggle-css-issue-1"]') as HTMLButtonElement
    ).click();
    expect(shadow.textContent).toContain('Ajustar CSS ao vivo');
    (
      shadow.querySelector('[data-focus-key="live-fix-quick-css-issue-1"]') as HTMLButtonElement
    ).click();
    expect(shadow.textContent).toContain('CSS aplicado na página');
  });

  it('supports auto-apply debounce, manual-only rules, batch apply composition, and markdown export', () => {
    vi.useFakeTimers();
    try {
      document.head.innerHTML = '';
      document.body.innerHTML = `
        <main>
          <a id="ext-doc" href="/manual.pdf" target="_blank">Manual</a>
          <img id="hero" src="/banner.png">
          <div id="custom-box">Conteúdo</div>
        </main>
      `;
      const extDoc = document.getElementById('ext-doc')!;
      const hero = document.getElementById('hero')!;
      const customBox = document.getElementById('custom-box')!;

      expect(
        hasAutoFixCandidate({
          ruleId: 'img-alt-missing',
          selector: '#hero',
          snippet: hero.outerHTML,
          elementRef: hero,
        }),
      ).toBe(true);
      expect(
        hasAutoFixCandidate({
          ruleId: 'img-alt-missing',
          selector: '#hero',
          snippet: hero.outerHTML,
          elementRef: null,
        }),
      ).toBe(false);
      expect(
        hasAutoFixCandidate({
          ruleId: 'custom-manual-rule',
          selector: '#custom-box',
          snippet: customBox.outerHTML,
          elementRef: customBox,
        }),
      ).toBe(false);
      expect(
        buildSuggestedLiveDraft(customBox, {
          ruleId: 'custom-manual-rule',
          selector: '#custom-box',
          snippet: customBox.outerHTML,
          fixExample: { before: '<div></div>', after: '<div role="region">Exemplo</div>' },
        }).confidence,
      ).toBe('manual');

      const host = document.createElement('div');
      const shadow = host.attachShadow({ mode: 'open' });
      document.body.appendChild(host);

      const preview = new LiveHtmlPreviewController(document);
      const report = createSampleReport(extDoc);
      report.issues = [
        {
          ...report.issues[0],
          id: 'doc-new-win',
          ruleId: 'link-new-window-without-warning',
          title: 'Link abre em nova aba sem aviso',
          selector: '#ext-doc',
          snippet: extDoc.outerHTML,
          elementRef: extDoc,
        },
        {
          ...report.issues[0],
          id: 'doc-pdf',
          ruleId: 'linked-document-missing-format-notice',
          title: 'Documento sem aviso de formato',
          selector: '#ext-doc',
          snippet: extDoc.outerHTML,
          elementRef: extDoc,
        },
        {
          ...report.issues[0],
          id: 'img-1',
          ruleId: 'img-alt-missing',
          title: 'Imagem sem alt',
          selector: '#hero',
          snippet: hero.outerHTML,
          elementRef: hero,
        },
        {
          ...report.issues[0],
          id: 'manual-1',
          ruleId: 'custom-manual-rule',
          title: 'Ajuste manual',
          selector: '#custom-box',
          snippet: customBox.outerHTML,
          elementRef: customBox,
          fixExample: { before: '<div></div>', after: '<div role="region">Revisado</div>' },
        },
      ];
      report.summary.totalIssues = 4;
      report.summary.errorCount = 4;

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
          onRestoreHtmlEdit: (id) => {
            preview.restoreEdit(id);
            panel.render(report);
          },
          onRestoreAllHtmlEdits: () => {
            preview.restoreAll();
            panel.render(report);
          },
          isHtmlEditActive: (id) => preview.isEditActive(id),
          getActiveHtmlEditsCount: () => preview.getActiveCount(),
          getActiveHtmlEdits: () => preview.listActiveEdits(),
        },
      );
      panel.render(report);

      // Manual-only rule hides quick-fix button until applied manually
      const manualQuickBtn = shadow.querySelector(
        '[data-focus-key="live-fix-quick-manual-1"]',
      ) as HTMLButtonElement;
      expect(manualQuickBtn.hidden).toBe(true);

      // Batch apply applies the 3 auto-fixable issues and composes the 2 edits on #ext-doc
      const applyAllBtn = shadow.querySelector(
        '[data-focus-key="apply-all-live-fixes"]',
      ) as HTMLButtonElement;
      expect(applyAllBtn.textContent).toContain('3 automática(s)');
      applyAllBtn.click();

      const updatedLink = document.getElementById('ext-doc')!;
      expect(updatedLink.getAttribute('rel')).toContain('noopener');
      expect(updatedLink.textContent).toContain('abre em nova aba');
      expect(updatedLink.textContent).toContain('(PDF)');
      expect(document.getElementById('hero')?.getAttribute('alt')).toBeTruthy();
      expect(preview.getActiveCount()).toBe(3);

      // Debounced auto-apply while typing on the manual-only issue
      (
        shadow.querySelector('[data-focus-key="html-editor-toggle-manual-1"]') as HTMLButtonElement
      ).click();
      const manualInput = shadow.querySelector(
        '[data-focus-key="html-editor-input-manual-1"]',
      ) as HTMLTextAreaElement;
      manualInput.value = '<div id="custom-box" role="status">Editado ao vivo</div>';
      manualInput.dispatchEvent(new Event('input', { bubbles: true }));
      expect(document.getElementById('custom-box')?.getAttribute('role')).toBeNull();
      vi.advanceTimersByTime(LIVE_EDIT_DEBOUNCE_MS);
      expect(document.getElementById('custom-box')?.getAttribute('role')).toBe('status');
      expect(preview.listActiveEdits().length).toBe(4);

      // Export markdown contains before/after entries
      const md = formatLiveFixesAsMarkdown(
        preview.listActiveEdits().map((rec) => ({
          ruleId: rec.issueId,
          title: rec.issueId,
          selector: '#alvo',
          kind: rec.kind,
          beforeHtml: rec.originalHtml,
          appliedCode: rec.appliedCss ?? rec.appliedHtml,
        })),
      );
      expect(md).toContain('## Correções de acessibilidade testadas na página (4)');
      expect(md).toContain('role="status"');
      expect(shadow.querySelector('[data-focus-key="copy-live-fixes"]')).not.toBeNull();

      // Restore all clears active edits cleanly
      (
        shadow.querySelector('[data-focus-key="restore-all-html-edits"]') as HTMLButtonElement
      ).click();
      expect(preview.getActiveCount()).toBe(0);
      expect(document.getElementById('custom-box')?.getAttribute('role')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});
