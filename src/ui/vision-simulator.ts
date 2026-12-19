import { getElementBoundingBox, isInsideAuditorHost } from '../dom/element-inspector';
import { AUDITOR_HOST_ID, VisionSimulationMode } from '../types/audit';

export const VISION_FILTERS_SVG_ID = 'wcag-vision-filters';
export const VISION_THEME_STYLE_ID = 'wcag-vision-theme-sim';
export const REDUCED_MOTION_STYLE_ID = 'wcag-reduced-motion-sim';
export const KEYBOARD_ONLY_STYLE_ID = 'wcag-keyboard-only-sim';
export const TUNNEL_VISION_OVERLAY_ID = 'wcag-tunnel-vision-overlay';

export const VISION_SIMULATION_LABELS: Record<VisionSimulationMode, string> = {
  none: 'Visão Normal',
  protanopia: 'Protanopia (vermelho)',
  deuteranopia: 'Deuteranopia (verde)',
  tritanopia: 'Tritanopia (azul)',
  achromatopsia: 'Acromatopsia (P&B)',
  'low-vision-blur': 'Baixa Visão (desfoque)',
  'low-contrast': 'Baixo Contraste',
  'tunnel-vision': 'Visão em Túnel (glaucoma)',
  dyslexia: 'Dislexia (leitura embaralhada)',
  'forced-colors': 'Alto Contraste (Forced Colors)',
  'dark-mode': 'Modo Escuro Simulado',
  'high-contrast': 'Contraste Elevado',
  'prefers-contrast-more': 'Preferir Mais Contraste (prefers-contrast: more)',
  'prefers-contrast-less': 'Preferir Menos Contraste (prefers-contrast: less)',
};

type ColorDeficiencyMode = 'protanopia' | 'deuteranopia' | 'tritanopia' | 'achromatopsia';

const SIMULATION_MATRICES: Record<ColorDeficiencyMode, string> = {
  protanopia: '0.567 0.433 0 0 0 0.558 0.442 0 0 0 0 0.242 0.758 0 0 0 0 0 1 0',
  deuteranopia: '0.625 0.375 0 0 0 0.700 0.300 0 0 0 0 0.300 0.700 0 0 0 0 0 1 0',
  tritanopia: '0.950 0.050 0 0 0 0 0.433 0.567 0 0 0 0.475 0.525 0 0 0 0 0 1 0',
  achromatopsia: '0.299 0.587 0.114 0 0 0.299 0.587 0.114 0 0 0.299 0.587 0.114 0 0 0 0 0 1 0',
};

const CSS_VISION_FILTERS: Partial<Record<VisionSimulationMode, string>> = {
  'low-vision-blur': 'blur(2.5px) contrast(0.85)',
  'low-contrast': 'contrast(0.55) brightness(1.1)',
};

const PAGE_SCOPE_SELECTOR = `body > *:not(#${AUDITOR_HOST_ID}):not(#${VISION_FILTERS_SVG_ID}):not(#${TUNNEL_VISION_OVERLAY_ID}), body > *:not(#${AUDITOR_HOST_ID}):not(#${VISION_FILTERS_SVG_ID}):not(#${TUNNEL_VISION_OVERLAY_ID}) *`;

const THEME_SIMULATION_CSS: Partial<Record<VisionSimulationMode, string>> = {
  'forced-colors':
    `${PAGE_SCOPE_SELECTOR}{background:#000!important;background-image:none!important;color:#fff!important;border-color:#fff!important;box-shadow:none!important;text-shadow:none!important}` +
    `body > *:not(#${AUDITOR_HOST_ID}) a,body > *:not(#${AUDITOR_HOST_ID}) a *{color:#ff0!important}` +
    `body > *:not(#${AUDITOR_HOST_ID}) button,body > *:not(#${AUDITOR_HOST_ID}) input,body > *:not(#${AUDITOR_HOST_ID}) select{border:1px solid #1ae6ff!important;color:#fff!important;background:#000!important}` +
    `body > *:not(#${AUDITOR_HOST_ID}) svg,body > *:not(#${AUDITOR_HOST_ID}) svg *{fill:currentColor!important;stroke:currentColor!important}` +
    `body > *:not(#${AUDITOR_HOST_ID}) :focus,body > *:not(#${AUDITOR_HOST_ID}) :focus-visible{outline:2px solid #1ae6ff!important;outline-offset:2px!important}`,
  'dark-mode':
    `${PAGE_SCOPE_SELECTOR}{background-color:#0f172a!important;color:#f1f5f9!important;border-color:#475569!important}` +
    `body > *:not(#${AUDITOR_HOST_ID}) a{color:#93c5fd!important}`,
  'high-contrast':
    `${PAGE_SCOPE_SELECTOR}{background-color:#fff!important;color:#000!important;border-color:#000!important;text-shadow:none!important}` +
    `body > *:not(#${AUDITOR_HOST_ID}) a{color:#0000ee!important;text-decoration:underline!important}`,
  'prefers-contrast-more':
    `${PAGE_SCOPE_SELECTOR}{background-color:#fff!important;color:#000!important;border-color:#000!important;box-shadow:none!important;text-shadow:none!important;filter:contrast(1.35)}` +
    `body > *:not(#${AUDITOR_HOST_ID}) a{color:#0000c8!important;text-decoration:underline!important;font-weight:700!important}` +
    `body > *:not(#${AUDITOR_HOST_ID}) button,body > *:not(#${AUDITOR_HOST_ID}) input,body > *:not(#${AUDITOR_HOST_ID}) select{border:2px solid #000!important}`,
  'prefers-contrast-less': `${PAGE_SCOPE_SELECTOR}{filter:contrast(0.75) saturate(0.88)!important}`,
};

const DYSLEXIA_SKIP_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'CODE',
  'PRE',
  'TEXTAREA',
  'INPUT',
  'SELECT',
]);

function scrambleWordForDyslexia(word: string): string {
  if (word.length < 5) {
    return word;
  }
  const chars = Array.from(word);
  // Transposição determinística no meio da palavra preservando a primeira e a última letra
  const mid = Math.floor(chars.length / 2);
  const swapIdx = mid > 1 ? mid - 1 : 1;
  const tmp = chars[swapIdx];
  chars[swapIdx] = chars[swapIdx + 1];
  chars[swapIdx + 1] = tmp;
  return chars.join('');
}

function scrambleTextForDyslexia(raw: string): string {
  return raw.replace(/\p{L}{5,}/gu, scrambleWordForDyslexia);
}

/**
 * Controla a simulação visual de deficiências de visão de cores, visão em túnel, dislexia,
 * temas de contraste e modo somente teclado sem distorcer o painel do validador (`AUDITOR_HOST_ID`).
 */
export class VisionSimulatorController {
  private readonly doc: Document;
  private readonly originalFilters = new Map<HTMLElement, string>();
  private readonly originalDyslexiaTexts = new Map<Text, string>();
  private tunnelMoveHandler: ((event: MouseEvent) => void) | null = null;
  private tunnelFocusHandler: ((event: FocusEvent) => void) | null = null;

  constructor(doc: Document) {
    this.doc = doc;
  }

  private ensureFilterSvgElement(): SVGSVGElement | null {
    if (!this.doc.body) {
      return null;
    }
    const existing = this.doc.getElementById(VISION_FILTERS_SVG_ID);
    if (existing && existing.tagName.toLowerCase() === 'svg') {
      return existing as unknown as SVGSVGElement;
    }

    const svgNs = 'http://www.w3.org/2000/svg';
    const svg = this.doc.createElementNS(svgNs, 'svg');
    svg.id = VISION_FILTERS_SVG_ID;
    svg.setAttribute('aria-hidden', 'true');
    svg.style.position = 'fixed';
    svg.style.width = '0';
    svg.style.height = '0';
    svg.style.pointerEvents = 'none';

    const defs = this.doc.createElementNS(svgNs, 'defs');
    for (const [mode, matrix] of Object.entries(SIMULATION_MATRICES)) {
      const filter = this.doc.createElementNS(svgNs, 'filter');
      filter.id = `wcag-sim-${mode}`;
      const colorMatrix = this.doc.createElementNS(svgNs, 'feColorMatrix');
      colorMatrix.setAttribute('type', 'matrix');
      colorMatrix.setAttribute('values', matrix);
      filter.appendChild(colorMatrix);
      defs.appendChild(filter);
    }

    svg.appendChild(defs);
    this.doc.body.appendChild(svg);
    return svg;
  }

  private clearThemeStyle(): void {
    this.doc.getElementById(VISION_THEME_STYLE_ID)?.remove();
  }

  private applyTunnelVision(): void {
    if (!this.doc.body) {
      return;
    }
    const overlay = this.doc.createElement('div');
    overlay.id = TUNNEL_VISION_OVERLAY_ID;
    overlay.setAttribute('aria-hidden', 'true');
    overlay.style.cssText =
      'position:fixed;inset:0;pointer-events:none;z-index:2147483635;' +
      'background:radial-gradient(circle 140px at 50% 50%, transparent 0, transparent 125px, rgba(2,6,23,0.94) 170px);';

    const updateCenter = (x: number, y: number): void => {
      overlay.style.background =
        `radial-gradient(circle 140px at ${Math.round(x)}px ${Math.round(y)}px, ` +
        'transparent 0, transparent 125px, rgba(2,6,23,0.94) 170px)';
    };

    this.tunnelMoveHandler = (event: MouseEvent): void => {
      updateCenter(event.clientX, event.clientY);
    };
    this.tunnelFocusHandler = (event: FocusEvent): void => {
      const target = event.target instanceof Element ? event.target : null;
      const win = this.doc.defaultView;
      if (!target || !win || isInsideAuditorHost(target)) {
        return;
      }
      const box = getElementBoundingBox(target, win);
      updateCenter(
        box.left - (win.scrollX || 0) + box.width / 2,
        box.top - (win.scrollY || 0) + box.height / 2,
      );
    };

    this.doc.addEventListener('mousemove', this.tunnelMoveHandler, true);
    this.doc.addEventListener('focusin', this.tunnelFocusHandler, true);
    this.doc.body.appendChild(overlay);
  }

  private clearTunnelVision(): void {
    if (this.tunnelMoveHandler) {
      this.doc.removeEventListener('mousemove', this.tunnelMoveHandler, true);
      this.tunnelMoveHandler = null;
    }
    if (this.tunnelFocusHandler) {
      this.doc.removeEventListener('focusin', this.tunnelFocusHandler, true);
      this.tunnelFocusHandler = null;
    }
    this.doc.getElementById(TUNNEL_VISION_OVERLAY_ID)?.remove();
  }

  private applyDyslexiaSimulation(): void {
    if (!this.doc.body) {
      return;
    }
    const walker = this.doc.createTreeWalker(this.doc.body, 4 /* NodeFilter.SHOW_TEXT */);
    let current = walker.nextNode();
    while (current) {
      const textNode = current as Text;
      current = walker.nextNode();
      const parent = textNode.parentElement;
      if (!parent || isInsideAuditorHost(parent) || DYSLEXIA_SKIP_TAGS.has(parent.tagName)) {
        continue;
      }
      const raw = textNode.nodeValue || '';
      if (!raw.trim()) {
        continue;
      }
      const scrambled = scrambleTextForDyslexia(raw);
      if (scrambled !== raw) {
        this.originalDyslexiaTexts.set(textNode, raw);
        textNode.nodeValue = scrambled;
      }
    }
  }

  private clearDyslexiaSimulation(): void {
    for (const [node, original] of this.originalDyslexiaTexts.entries()) {
      node.nodeValue = original;
    }
    this.originalDyslexiaTexts.clear();
  }

  /**
   * Aplica o modo de simulação selecionado nos filhos diretos do `<body>` (exceto o próprio auditor).
   */
  public apply(mode: VisionSimulationMode): void {
    this.reset();
    if (mode === 'none' || !this.doc.body) {
      return;
    }

    if (mode === 'tunnel-vision') {
      this.applyTunnelVision();
      return;
    }
    if (mode === 'dyslexia') {
      this.applyDyslexiaSimulation();
      return;
    }

    const themeCss = THEME_SIMULATION_CSS[mode];
    if (themeCss) {
      const styleEl = this.doc.createElement('style');
      styleEl.id = VISION_THEME_STYLE_ID;
      styleEl.textContent = themeCss;
      (this.doc.head || this.doc.documentElement).appendChild(styleEl);
      return;
    }

    const cssFilter = CSS_VISION_FILTERS[mode];
    if (!cssFilter && !this.ensureFilterSvgElement()) {
      return;
    }

    const filterCss = cssFilter || `url(#wcag-sim-${mode})`;
    for (const child of Array.from(this.doc.body.children)) {
      if (
        child.id === AUDITOR_HOST_ID ||
        child.id === VISION_FILTERS_SVG_ID ||
        child.id === TUNNEL_VISION_OVERLAY_ID
      ) {
        continue;
      }
      if (!('style' in child)) {
        continue;
      }
      const htmlEl = child as HTMLElement;
      if (!this.originalFilters.has(htmlEl)) {
        this.originalFilters.set(htmlEl, htmlEl.style.filter || '');
      }
      htmlEl.style.filter = filterCss;
    }
  }

  /**
   * Ativa ou desativa a prévia de redução de movimento (pausando animações/transições CSS da página).
   */
  public setReducedMotionPreview(enabled: boolean): void {
    const existing = this.doc.getElementById(REDUCED_MOTION_STYLE_ID);
    if (!enabled) {
      existing?.remove();
      return;
    }
    if (existing) {
      return;
    }
    const styleEl = this.doc.createElement('style');
    styleEl.id = REDUCED_MOTION_STYLE_ID;
    styleEl.textContent =
      `body *:not(#${AUDITOR_HOST_ID}):not(#${AUDITOR_HOST_ID} *),` +
      `body *:not(#${AUDITOR_HOST_ID}):not(#${AUDITOR_HOST_ID} *)::before,` +
      `body *:not(#${AUDITOR_HOST_ID}):not(#${AUDITOR_HOST_ID} *)::after{` +
      'animation-duration:0.001ms!important;animation-iteration-count:1!important;' +
      'transition-duration:0.001ms!important;scroll-behavior:auto!important}';
    (this.doc.head || this.doc.documentElement).appendChild(styleEl);
  }

  /**
   * Ativa ou desativa o modo "Só Teclado" ocultando o cursor do mouse sobre a página auditada.
   */
  public setKeyboardOnlyMode(enabled: boolean): void {
    const existing = this.doc.getElementById(KEYBOARD_ONLY_STYLE_ID);
    if (!enabled) {
      existing?.remove();
      return;
    }
    if (existing) {
      return;
    }
    const styleEl = this.doc.createElement('style');
    styleEl.id = KEYBOARD_ONLY_STYLE_ID;
    styleEl.textContent =
      `body > *:not(#${AUDITOR_HOST_ID}),` +
      `body > *:not(#${AUDITOR_HOST_ID}) *{cursor:none!important}`;
    (this.doc.head || this.doc.documentElement).appendChild(styleEl);
  }

  /**
   * Restaura filtros e estilos de simulação visual aplicados na página.
   */
  public reset(): void {
    for (const [el, prevFilter] of this.originalFilters.entries()) {
      el.style.filter = prevFilter;
    }
    this.originalFilters.clear();
    this.clearThemeStyle();
    this.clearTunnelVision();
    this.clearDyslexiaSimulation();
  }

  /**
   * Remove os filtros aplicados e descarta todos os elementos auxiliares injetados na página.
   */
  public dispose(): void {
    this.reset();
    this.setReducedMotionPreview(false);
    this.setKeyboardOnlyMode(false);
    const svg = this.doc.getElementById(VISION_FILTERS_SVG_ID);
    if (svg) {
      svg.remove();
    }
  }
}
