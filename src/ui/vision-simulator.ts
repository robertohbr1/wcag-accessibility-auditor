import { AUDITOR_HOST_ID, VisionSimulationMode } from '../types/audit';

export const VISION_FILTERS_SVG_ID = 'wcag-vision-filters';

export const VISION_SIMULATION_LABELS: Record<VisionSimulationMode, string> = {
  none: 'Visão Normal',
  protanopia: 'Protanopia (vermelho)',
  deuteranopia: 'Deuteranopia (verde)',
  tritanopia: 'Tritanopia (azul)',
  achromatopsia: 'Acromatopsia (P&B)',
};

const SIMULATION_MATRICES: Record<Exclude<VisionSimulationMode, 'none'>, string> = {
  protanopia: '0.567 0.433 0 0 0 0.558 0.442 0 0 0 0 0.242 0.758 0 0 0 0 0 1 0',
  deuteranopia: '0.625 0.375 0 0 0 0.700 0.300 0 0 0 0 0.300 0.700 0 0 0 0 0 1 0',
  tritanopia: '0.950 0.050 0 0 0 0 0.433 0.567 0 0 0 0.475 0.525 0 0 0 0 0 1 0',
  achromatopsia: '0.299 0.587 0.114 0 0 0.299 0.587 0.114 0 0 0.299 0.587 0.114 0 0 0 0 0 1 0',
};

/**
 * Controla a simulação visual de deficiências de visão de cores aplicando filtros SVG
 * nos containers da página sem distorcer o painel do validador (`AUDITOR_HOST_ID`).
 */
export class VisionSimulatorController {
  private readonly doc: Document;
  private readonly originalFilters = new Map<HTMLElement, string>();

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

  /**
   * Aplica o modo de simulação selecionado nos filhos diretos do `<body>` (exceto o próprio auditor).
   */
  public apply(mode: VisionSimulationMode): void {
    if (mode === 'none') {
      this.reset();
      return;
    }
    if (!this.doc.body || !this.ensureFilterSvgElement()) {
      return;
    }

    const filterCss = `url(#wcag-sim-${mode})`;
    for (const child of Array.from(this.doc.body.children)) {
      if (child.id === AUDITOR_HOST_ID || child.id === VISION_FILTERS_SVG_ID) {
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
   * Restaura o valor original de `style.filter` em todos os elementos alterados pela simulação.
   */
  public reset(): void {
    for (const [el, prevFilter] of this.originalFilters.entries()) {
      el.style.filter = prevFilter;
    }
    this.originalFilters.clear();
  }

  /**
   * Remove os filtros aplicados e descarta o `<svg>` de definições injetado na página.
   */
  public dispose(): void {
    this.reset();
    const svg = this.doc.getElementById(VISION_FILTERS_SVG_ID);
    if (svg) {
      svg.remove();
    }
  }
}
