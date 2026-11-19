import { beforeEach, describe, expect, it } from 'vitest';
import { BackgroundImageLookup } from '../src/analyzers/background-image-sampler';
import { analyzePageContrast } from '../src/analyzers/contrast-analyzer';

describe('contrast-analyzer', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = '';
  });

  it('flags low contrast normal text (14px) and passes high contrast text', () => {
    document.body.style.backgroundColor = '#ffffff';
    document.body.innerHTML = `
      <p id="bad" style="color: #94a3b8; font-size: 14px; background-color: #ffffff;">Texto apagado</p>
      <p id="good" style="color: #0f172a; font-size: 14px; background-color: #ffffff;">Texto legível</p>
    `;

    const result = analyzePageContrast(document, window);

    expect(result.measurements).toHaveLength(2);
    const badMeasurement = result.measurements.find((m) => m.elementSelector === '#bad');
    const goodMeasurement = result.measurements.find((m) => m.elementSelector === '#good');

    expect(badMeasurement?.passed).toBe(false);
    expect(badMeasurement?.requiredRatio).toBe(4.5);
    expect(goodMeasurement?.passed).toBe(true);
    expect(
      result.issues.some((i) => i.ruleId === 'color-contrast-minimum' && i.selector === '#bad'),
    ).toBe(true);
  });

  it('applies 3.0:1 threshold for large bold text (>= 18.66px weight 700)', () => {
    document.body.innerHTML = `
      <h2 id="large-ok" style="color: #888888; background-color: #ffffff; font-size: 24px; font-weight: 700;">
        Título Grande
      </h2>
      <p id="small-fail" style="color: #888888; background-color: #ffffff; font-size: 16px; font-weight: 400;">
        Texto Normal
      </p>
    `;

    const result = analyzePageContrast(document, window);
    const largeOk = result.measurements.find((m) => m.elementSelector === '#large-ok');
    const smallFail = result.measurements.find((m) => m.elementSelector === '#small-fail');

    expect(largeOk?.isLargeText).toBe(true);
    expect(largeOk?.requiredRatio).toBe(3.0);
    expect(largeOk?.passed).toBe(true);

    expect(smallFail?.isLargeText).toBe(false);
    expect(smallFail?.requiredRatio).toBe(4.5);
    expect(smallFail?.passed).toBe(false);
  });

  it('composes translucent rgba background layers over opaque ancestor', () => {
    document.body.innerHTML = `
      <div style="background-color: #0f172a;">
        <div style="background-color: rgba(255, 255, 255, 0.9);">
          <p id="layered" style="color: #1e293b; font-size: 16px;">Sobre camada translúcida</p>
        </div>
      </div>
    `;

    const result = analyzePageContrast(document, window);
    const layered = result.measurements.find((m) => m.elementSelector === '#layered');
    expect(layered).toBeDefined();
    expect(layered?.passed).toBe(true);
    expect(layered?.contrastRatio).toBeGreaterThan(8);
  });

  it('flags inline links inside paragraphs that have no underline and low contrast vs surrounding text (WCAG 1.4.1)', () => {
    document.body.innerHTML = `
      <p style="color: #1e293b; background-color: #ffffff;">
        Consulte as diretrizes oficiais no <a id="bad-link" href="/normas" style="color: #334155; text-decoration: none;">portal de normas</a> da intranet.
      </p>
    `;

    const result = analyzePageContrast(document, window);
    expect(
      result.issues.some(
        (i) => i.ruleId === 'link-color-distinction' && i.selector === '#bad-link',
      ),
    ).toBe(true);
  });

  it('passes white accessibility shortcut links ("Ir para o Conteúdo [1]") on black bar and ignores offscreen skip-links', () => {
    document.body.innerHTML = `
      <div class="barra-acessibilidade" style="background-color: #000000; color: #ffffff;">
        <ul style="color: #ffffff;">
          <li style="color: #ffffff;">
            <a id="skip-content" href="#conteudo" style="color: #ffffff; text-decoration: none;">Ir para o Conteúdo [1]</a>
            <a id="skip-menu" href="#menu" style="color: #ffffff; text-decoration: none;">Ir para o Menu [2]</a>
          </li>
        </ul>
      </div>
      <div style="background-image: linear-gradient(to right, #000000, #111111);">
        <a id="gradient-skip" href="#busca" style="color: #ffffff; text-decoration: none;">Ir para a Busca [3]</a>
      </div>
      <a id="offscreen-skip" href="#main" style="position: absolute; left: -9999px; color: #ffffff;">Pular</a>
    `;

    const result = analyzePageContrast(document, window);
    expect(result.issues).toHaveLength(0);

    const skipContent = result.measurements.find((m) => m.elementSelector === '#skip-content');
    expect(skipContent?.passed).toBe(true);
    expect(skipContent?.foregroundHex).toBe('#FFFFFF');
    expect(skipContent?.backgroundHex).toBe('#000000');
    expect(skipContent?.contrastRatio).toBeCloseTo(21, 1);

    const gradientSkip = result.measurements.find((m) => m.elementSelector === '#gradient-skip');
    expect(gradientSkip?.passed).toBe(true);
    expect(gradientSkip?.contrastRatio).toBeGreaterThan(18);

    // Link oculto fora da tela (-9999px) não deve gerar medição falsa de contraste
    expect(
      result.measurements.find((m) => m.elementSelector === '#offscreen-skip'),
    ).toBeUndefined();
  });

  it('resolves background color from visual stacking layer via elementsFromPoint', () => {
    document.body.innerHTML = `
      <div id="backdrop" style="background-color: #000000;"></div>
      <a id="stacked-skip" href="#conteudo" style="color: #ffffff;">Ir para o Conteúdo [1]</a>
    `;

    const backdrop = document.getElementById('backdrop') as HTMLElement;
    const link = document.getElementById('stacked-skip') as HTMLElement;
    Object.defineProperty(link, 'getBoundingClientRect', {
      configurable: true,
      value: () => ({
        left: 10,
        top: 10,
        width: 140,
        height: 24,
        right: 150,
        bottom: 34,
        x: 10,
        y: 10,
        toJSON: () => ({}),
      }),
    });

    const originalElementsFromPoint = document.elementsFromPoint;
    document.elementsFromPoint = (): Element[] => [
      link,
      backdrop,
      document.body,
      document.documentElement,
    ];

    try {
      const result = analyzePageContrast(document, window);
      const measurement = result.measurements.find((m) => m.elementSelector === '#stacked-skip');
      expect(measurement?.passed).toBe(true);
      expect(measurement?.backgroundHex).toBe('#000000');
      expect(result.issues).toHaveLength(0);
    } finally {
      document.elementsFromPoint = originalElementsFromPoint;
    }
  });

  it('ignores WordPress screen-reader-text clip(1px) with padding and fixed offscreen skip-links during scroll', () => {
    document.body.innerHTML = `
      <a id="wp-sr-skip" href="#conteudo" style="position: absolute; clip: rect(1px, 1px, 1px, 1px); width: 1px; height: 1px; overflow: hidden; padding: 12px; color: #ffffff;">Ir para o Conteúdo [1]</a>
      <a id="fixed-top-skip" href="#menu" style="position: fixed; top: -40px; color: #ffffff;">Ir para o Menu [2]</a>
    `;

    const wpSkip = document.getElementById('wp-sr-skip') as HTMLElement;
    const fixedSkip = document.getElementById('fixed-top-skip') as HTMLElement;
    Object.defineProperty(wpSkip, 'getBoundingClientRect', {
      configurable: true,
      value: () => ({
        left: 10,
        top: 10,
        width: 25,
        height: 25,
        right: 35,
        bottom: 35,
        x: 10,
        y: 10,
        toJSON: () => ({}),
      }),
    });
    Object.defineProperty(fixedSkip, 'getBoundingClientRect', {
      configurable: true,
      value: () => ({
        left: 10,
        top: -40,
        width: 140,
        height: 30,
        right: 150,
        bottom: -10,
        x: 10,
        y: -40,
        toJSON: () => ({}),
      }),
    });

    const originalScrollY = window.scrollY;
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 300 });
    try {
      const result = analyzePageContrast(document, window);
      expect(result.measurements).toHaveLength(0);
      expect(result.issues).toHaveLength(0);
    } finally {
      Object.defineProperty(window, 'scrollY', { configurable: true, value: originalScrollY });
    }
  });

  it('keeps DOM ancestor dark bar ahead of body #ffffff when elementsFromPoint hits child span first', () => {
    document.body.style.backgroundColor = '#ffffff';
    document.body.innerHTML = `
      <div id="black-bar" style="background-color: #000000;">
        <a id="skip-parent" href="#conteudo" style="color: #ffffff;">
          Ir para o Conteúdo <span id="skip-badge">[1]</span>
        </a>
      </div>
    `;

    const link = document.getElementById('skip-parent') as HTMLElement;
    const badge = document.getElementById('skip-badge') as HTMLElement;
    const bar = document.getElementById('black-bar') as HTMLElement;
    Object.defineProperty(link, 'getBoundingClientRect', {
      configurable: true,
      value: () => ({
        left: 20,
        top: 8,
        width: 180,
        height: 24,
        right: 200,
        bottom: 32,
        x: 20,
        y: 8,
        toJSON: () => ({}),
      }),
    });

    const originalElementsFromPoint = document.elementsFromPoint;
    document.elementsFromPoint = (): Element[] => [
      badge,
      link,
      bar,
      document.body,
      document.documentElement,
    ];

    try {
      const result = analyzePageContrast(document, window);
      const linkMeasurement = result.measurements.find((m) => m.elementSelector === '#skip-parent');
      expect(linkMeasurement?.backgroundHex).toBe('#000000');
      expect(linkMeasurement?.passed).toBe(true);
      expect(result.issues).toHaveLength(0);
    } finally {
      document.elementsFromPoint = originalElementsFromPoint;
    }
  });

  it('handles TJRS #topo structure where #topo lower area is white, top bar is dark, and links have decorative underline gradient', () => {
    document.body.style.backgroundColor = '#ffffff';
    document.body.innerHTML = `
      <div id="topo" style="background-color: #ffffff;">
        <div id="dark-strip">
          <div id="dark-bg" style="background-color: #212121;">
            <ul>
              <li>
                <a id="tjrs-skip" href="#conteudo" style="color: #ffffff; background-image: linear-gradient(#ffffff, #ffffff); background-size: 0% 2px;">
                  Ir para o conteúdo <span id="tjrs-num">[1]</span>
                </a>
              </li>
            </ul>
          </div>
        </div>
      </div>
    `;

    const topo = document.getElementById('topo') as HTMLElement;
    const darkStrip = document.getElementById('dark-strip') as HTMLElement;
    const darkBg = document.getElementById('dark-bg') as HTMLElement;
    const link = document.getElementById('tjrs-skip') as HTMLElement;
    const span = document.getElementById('tjrs-num') as HTMLElement;

    const assignRect = (el: Element, top: number, height: number): void => {
      Object.defineProperty(el, 'getBoundingClientRect', {
        configurable: true,
        value: () => ({
          left: 0,
          top,
          width: 1200,
          height,
          right: 1200,
          bottom: top + height,
          x: 0,
          y: top,
          toJSON: () => ({}),
        }),
      });
    };

    assignRect(topo, 0, 120);
    assignRect(darkStrip, 0, 40);
    assignRect(darkBg, 0, 40);
    assignRect(link, 8, 24);
    assignRect(span, 8, 24);

    const originalElementsFromPoint = document.elementsFromPoint;
    document.elementsFromPoint = (): Element[] => [
      span,
      link,
      darkBg,
      darkStrip,
      topo,
      document.body,
      document.documentElement,
    ];

    try {
      const result = analyzePageContrast(document, window);
      const linkMeasurement = result.measurements.find((m) => m.elementSelector === '#tjrs-skip');
      const spanMeasurement = result.measurements.find((m) => m.elementSelector === '#tjrs-num');

      expect(linkMeasurement?.backgroundHex).toBe('#212121');
      expect(linkMeasurement?.passed).toBe(true);
      expect(spanMeasurement?.backgroundHex).toBe('#212121');
      expect(spanMeasurement?.passed).toBe(true);
      expect(result.issues).toHaveLength(0);
    } finally {
      document.elementsFromPoint = originalElementsFromPoint;
    }
  });

  it('passes TJRS navbar-inner with sampled dark background-image url() (~15.13:1)', () => {
    document.body.style.backgroundColor = '#ffffff';
    document.body.innerHTML = `
      <header id="topo">
        <div class="navbar">
          <div class="navbar-inner" style="background-image: url('https://www.tjrs.jus.br/novo/wp-content/themes/tjrs/images/img/backgrounds/nav-bar.jpg');">
            <ul>
              <li>
                <a id="tjrs-img-link" href="#conteudo-page" style="color: #ffffff;">
                  Ir para o conteúdo <span id="tjrs-img-span">[1]</span>
                </a>
              </li>
            </ul>
          </div>
        </div>
      </header>
    `;

    const imageLookup: BackgroundImageLookup = (url) =>
      url.includes('nav-bar.jpg')
        ? { status: 'sampled', color: { r: 37, g: 37, b: 37, a: 1 } }
        : undefined;

    const result = analyzePageContrast(document, window, imageLookup);
    const linkMeasurement = result.measurements.find((m) => m.elementSelector === '#tjrs-img-link');
    const spanMeasurement = result.measurements.find((m) => m.elementSelector === '#tjrs-img-span');

    expect(linkMeasurement?.backgroundHex).toBe('#252525');
    expect(linkMeasurement?.contrastRatio).toBeGreaterThan(15);
    expect(linkMeasurement?.passed).toBe(true);
    expect(spanMeasurement?.backgroundHex).toBe('#252525');
    expect(spanMeasurement?.passed).toBe(true);
    expect(result.issues).toHaveLength(0);
  });

  it('downgrades unreadable CORS background-image to manual review warning instead of 1.00:1 error', () => {
    document.body.style.backgroundColor = '#ffffff';
    document.body.innerHTML = `
      <div style="background-image: url('https://cdn.externo.local/banner.jpg');">
        <p id="cors-text" style="color: #ffffff;">Texto sobre banner externo</p>
      </div>
    `;

    const unreadableLookup: BackgroundImageLookup = () => ({
      status: 'unreadable',
      reason: 'Tainted canvases may not be exported.',
    });

    const result = analyzePageContrast(document, window, unreadableLookup);
    const measurement = result.measurements.find((m) => m.elementSelector === '#cors-text');

    expect(measurement?.needsManualReview).toBe(true);
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0].severity).toBe('warning');
    expect(result.issues[0].ruleId).toBe('color-contrast-image-manual');
  });

  it('populates suggested hex color and concrete fixExample on failing contrast', () => {
    document.body.style.backgroundColor = '#ffffff';
    document.body.innerHTML = `
      <p id="weak-text" style="color: #94a3b8; font-size: 14px; background-color: #ffffff;">Texto fraco</p>
    `;

    const result = analyzePageContrast(document, window);
    const measurement = result.measurements.find((m) => m.elementSelector === '#weak-text');
    const issue = result.issues.find((i) => i.selector === '#weak-text');

    expect(measurement?.passed).toBe(false);
    expect(measurement?.sourceType).toBe('text');
    expect(measurement?.suggestedForegroundHex).toMatch(/^#[0-9A-F]{6}$/);
    expect(measurement?.suggestedContrastRatio).toBeGreaterThanOrEqual(4.5);

    expect(issue?.suggestedColorHex).toBe(measurement?.suggestedForegroundHex);
    expect(issue?.fixExample?.before).toContain('#94A3B8');
    expect(issue?.fixExample?.after).toContain(measurement?.suggestedForegroundHex || '');
  });

  it('exempts disabled, aria-disabled, and fieldset[disabled] controls per WCAG 1.4.3', () => {
    document.body.style.backgroundColor = '#ffffff';
    document.body.innerHTML = `
      <button id="disabled-btn" disabled style="color: #cbd5e1; background-color: #ffffff;">Desabilitado</button>
      <div aria-disabled="true">
        <span id="aria-disabled-span" style="color: #cbd5e1; background-color: #ffffff;">Inativo ARIA</span>
      </div>
      <fieldset disabled>
        <legend id="fieldset-legend" style="color: #cbd5e1; background-color: #ffffff;">Legenda ativa</legend>
        <button id="fieldset-btn" style="color: #cbd5e1; background-color: #ffffff;">Botão no fieldset</button>
      </fieldset>
    `;

    const result = analyzePageContrast(document, window);
    const measuredSelectors = result.measurements.map((m) => m.elementSelector);

    expect(measuredSelectors).not.toContain('#disabled-btn');
    expect(measuredSelectors).not.toContain('#aria-disabled-span');
    expect(measuredSelectors).not.toContain('#fieldset-btn');
    expect(measuredSelectors).toContain('#fieldset-legend');
  });

  it('evaluates ::placeholder contrast when pseudo-element style is available', () => {
    document.body.style.backgroundColor = '#ffffff';
    document.body.innerHTML = `
      <input id="cpf-input" type="text" placeholder="Digite seu CPF" style="color: #0f172a; background-color: #ffffff; font-size: 14px;">
    `;

    const originalGetComputedStyle = window.getComputedStyle.bind(window);
    window.getComputedStyle = ((el: Element, pseudoElt?: string | null): CSSStyleDeclaration => {
      const base = originalGetComputedStyle(el);
      if (el.id === 'cpf-input' && pseudoElt === '::placeholder') {
        return {
          color: 'rgb(180, 180, 180)',
          opacity: '1',
          fontSize: '14px',
          fontWeight: '400',
        } as unknown as CSSStyleDeclaration;
      }
      return base;
    }) as typeof window.getComputedStyle;

    try {
      const result = analyzePageContrast(document, window);
      const placeholderMeasurement = result.measurements.find(
        (m) => m.elementSelector === '#cpf-input' && m.sourceType === 'placeholder',
      );
      const placeholderIssue = result.issues.find(
        (i) => i.ruleId === 'color-contrast-placeholder' && i.selector === '#cpf-input',
      );

      expect(placeholderMeasurement).toBeDefined();
      expect(placeholderMeasurement?.passed).toBe(false);
      expect(placeholderMeasurement?.suggestedForegroundHex).toMatch(/^#[0-9A-F]{6}$/);
      expect(placeholderIssue).toBeDefined();
      expect(placeholderIssue?.suggestedColorHex).toBe(
        placeholderMeasurement?.suggestedForegroundHex,
      );
      expect(placeholderIssue?.fixExample?.after).toContain('::placeholder');
    } finally {
      window.getComputedStyle = originalGetComputedStyle;
    }
  });
});
