import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { auditHtmlContent, parseCliArgs } from '../scripts/audit-cli';
import { CORE_ANALYZER_REGISTRY } from '../src/analyzers/analyzer-registry';
import { runAccessibilityAudit } from '../src/analyzers/audit-runner';
import { collectAuditableElementsWithMeta } from '../src/dom/dom-traverser';

describe('collectAuditableElementsWithMeta (skipped iframes), analyzer registry profiling & CLI filters', () => {
  it('classifies sandboxed, cross-origin, and max-depth iframes without losing auditable elements', () => {
    const dom = new JSDOM(
      `<!doctype html>
      <html lang="pt-BR">
        <body>
          <main>
            <button id="host-btn" type="button">Ação principal</button>
            <iframe id="sandboxed-frame" title="Conteúdo isolado" sandbox="allow-scripts"></iframe>
            <iframe id="cross-origin-frame" title="Mapa externo" src="https://outro-dominio.example/mapa"></iframe>
          </main>
        </body>
      </html>`,
      { url: 'https://portal.exemplo.local/pagina' },
    );

    try {
      const doc = dom.window.document;
      const sandboxed = doc.getElementById('sandboxed-frame') as HTMLIFrameElement;
      Object.defineProperty(sandboxed, 'contentDocument', {
        configurable: true,
        get: () => null,
      });

      const crossOrigin = doc.getElementById('cross-origin-frame') as HTMLIFrameElement;
      Object.defineProperty(crossOrigin, 'contentDocument', {
        configurable: true,
        get: () => {
          throw new Error('Blocked a frame with origin from accessing a cross-origin frame.');
        },
      });

      const res = collectAuditableElementsWithMeta(doc);
      expect(res.elements.some((el) => el.id === 'host-btn')).toBe(true);

      const reasons = new Map(res.skippedIframes.map((item) => [item.title, item.reason]));
      expect(reasons.get('Conteúdo isolado')).toBe('sandboxed');
      expect(reasons.get('Mapa externo')).toBe('cross-origin');

      // Test max-depth safeguard cleanly with chained same-origin subdocuments (> MAX_BOUNDARY_DEPTH = 6)
      const chainDom = new JSDOM(
        '<!doctype html><html><body><div id="chain-root"></div></body></html>',
        {
          url: 'https://portal.exemplo.local/chain',
        },
      );
      let currentDoc = chainDom.window.document;
      let parentContainer: Element = currentDoc.getElementById('chain-root')!;
      for (let depth = 0; depth < 7; depth += 1) {
        const subDoc = currentDoc.implementation.createHTMLDocument(`Depth ${depth}`);
        const frame = currentDoc.createElement('iframe');
        frame.setAttribute('title', `Frame nível ${depth}`);
        Object.defineProperty(frame, 'contentDocument', {
          configurable: true,
          value: subDoc,
        });
        parentContainer.appendChild(frame);
        currentDoc = subDoc;
        parentContainer = subDoc.body;
      }
      const deepRes = collectAuditableElementsWithMeta(chainDom.window.document);
      expect(deepRes.skippedIframes.some((item) => item.reason === 'max-depth')).toBe(true);
      chainDom.window.close();
    } finally {
      dom.window.close();
    }
  });

  it('records performanceProfile timings and supports selective skipping via registry filters', () => {
    const dom = new JSDOM(
      `<!doctype html>
      <html lang="pt-BR">
        <head><title>Teste Registry</title></head>
        <body>
          <main>
            <h1>Painel</h1>
            <img id="missing-alt" src="foto.png">
            <p style="color: #94a3b8; background-color: #ffffff;">Texto com contraste baixo</p>
            <p>Clique para saber <a href="/ajuda">clique aqui</a></p>
          </main>
        </body>
      </html>`,
      { url: 'https://portal.exemplo.local/registry' },
    );

    try {
      const fullReport = runAccessibilityAudit(
        dom.window.document,
        dom.window as unknown as Window,
      );
      expect(fullReport.performanceProfile).toBeDefined();
      expect(fullReport.performanceProfile?.totalDurationMs).toBeGreaterThanOrEqual(0);
      expect(fullReport.performanceProfile?.analyzers.length).toBeGreaterThanOrEqual(
        CORE_ANALYZER_REGISTRY.length,
      );

      // ignoredRuleIds skips an entire registry analyzer when all its ruleIds are ignored
      const langReport = runAccessibilityAudit(
        dom.window.document,
        dom.window as unknown as Window,
        undefined,
        { ignoredRuleIds: ['inline-foreign-language-unmarked'] },
      );
      const langTiming = langReport.performanceProfile?.analyzers.find(
        (a) => a.analyzerId === 'language-of-parts',
      );
      expect(langTiming?.skipped).toBe(true);
      expect(langTiming?.skipReason).toBe('all-rules-ignored');

      // onlyCategories skips unrelated categories
      const contrastOnly = runAccessibilityAudit(
        dom.window.document,
        dom.window as unknown as Window,
        undefined,
        { onlyCategories: ['contrast'] },
      );
      const srTiming = contrastOnly.performanceProfile?.analyzers.find(
        (a) => a.analyzerId === 'screen-reader',
      );
      expect(srTiming?.skipped).toBe(true);
      expect(srTiming?.skipReason).toBe('category-filter');

      // onlyRuleIds skips analyzers that cannot emit the requested ruleId
      const singleRuleReport = runAccessibilityAudit(
        dom.window.document,
        dom.window as unknown as Window,
        undefined,
        { onlyRuleIds: ['img-alt-missing'] },
      );
      const imgSrTiming = singleRuleReport.performanceProfile?.analyzers.find(
        (a) => a.analyzerId === 'screen-reader',
      );
      const datavizTiming = singleRuleReport.performanceProfile?.analyzers.find(
        (a) => a.analyzerId === 'dataviz-portal',
      );
      expect(imgSrTiming?.skipped).toBe(false);
      expect(datavizTiming?.skipped).toBe(true);
      expect(datavizTiming?.skipReason).toBe('only-rules-filter');
      expect(singleRuleReport.issues.every((i) => i.ruleId === 'img-alt-missing')).toBe(true);

      // fastMode skips non-fast-mode analyzers
      const fastReport = runAccessibilityAudit(
        dom.window.document,
        dom.window as unknown as Window,
        undefined,
        { fastMode: true },
      );
      const chartColorTiming = fastReport.performanceProfile?.analyzers.find(
        (a) => a.analyzerId === 'chart-colorblind',
      );
      expect(chartColorTiming?.skipped).toBe(true);
      expect(chartColorTiming?.skipReason).toBe('fast-mode');
    } finally {
      dom.window.close();
    }
  });

  it('parses and runs CLI --timings, --profile-perf, --fast, --categories, and --only-rules without colliding with --profile', () => {
    const parsed = parseCliArgs([
      'audit',
      'pagina.html',
      '--profile',
      'emag-3.1',
      '--fast',
      '--timings',
      '--categories',
      'contrast,keyboard',
      '--only-rules',
      'color-contrast-minimum,positive-tabindex',
    ]);

    expect(parsed.mode).toBe('audit');
    if (parsed.mode !== 'audit') return;
    expect(parsed.profile).toBe('emag-3.1');
    expect(parsed.fast).toBe(true);
    expect(parsed.timings).toBe(true);
    expect(parsed.onlyCategories).toEqual(['contrast', 'keyboard']);
    expect(parsed.onlyRuleIds).toEqual(['color-contrast-minimum', 'positive-tabindex']);

    const perfAlias = parseCliArgs(['audit', 'pagina.html', '--profile-perf']);
    expect(perfAlias.mode === 'audit' && perfAlias.timings).toBe(true);

    const html = `<!doctype html>
      <html lang="pt-BR">
        <head><title>CLI Filter Test</title></head>
        <body><main><h1>Oi</h1><img src="sem-alt.png"></main></body>
      </html>`;
    const filtered = auditHtmlContent(html, 'https://portal.exemplo.local/cli', {
      maxErrors: 0,
      onlyRuleIds: ['color-contrast-minimum'],
    });
    expect(filtered.report.issues.some((i) => i.ruleId === 'img-alt-missing')).toBe(false);
    expect(filtered.gate.passed).toBe(true);
  });
});
