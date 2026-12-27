import { getOwnerWindow } from '../dom/dom-traverser';
import { isElementVisible, isInsideAuditorHost } from '../dom/element-inspector';
import { getCachedComputedStyle } from '../dom/layout-snapshot-cache';
import { RgbaColor } from '../types/audit';
import { computeApcaLc } from './apca-contrast';
import { computeContrastRatio, rgbaToHex, tryParseCssColor } from './color-math';

export interface PaletteColorSwatch {
  hex: string;
  rgb: RgbaColor;
  count: number;
}

export interface PaletteMatrixCell {
  fgHex: string;
  bgHex: string;
  wcagRatio: number;
  apcaLc: number;
  level: 'AAA' | 'AA' | 'AA-large' | 'fail';
}

export interface PagePaletteMatrixReport {
  foregrounds: PaletteColorSwatch[];
  backgrounds: PaletteColorSwatch[];
  cells: PaletteMatrixCell[];
  totalPairs: number;
  passedAACount: number;
  passedAAACount: number;
  failedCount: number;
}

function addColorCount(map: Map<string, PaletteColorSwatch>, rawCssColor: string): void {
  const parsed = tryParseCssColor(rawCssColor);
  if (!parsed || parsed.a < 0.25) {
    return;
  }
  const hex = rgbaToHex({ r: parsed.r, g: parsed.g, b: parsed.b, a: 1 }).toLowerCase();
  const existing = map.get(hex);
  if (existing) {
    existing.count += 1;
    return;
  }
  map.set(hex, {
    hex,
    rgb: { r: parsed.r, g: parsed.g, b: parsed.b, a: 1 },
    count: 1,
  });
}

/**
 * Extrai as cores de texto e fundo mais frequentes entre os elementos visíveis da página.
 */
export function extractPageColorPalette(
  doc: Document,
  win: Window,
  maxColors: number = 6,
): { foregrounds: PaletteColorSwatch[]; backgrounds: PaletteColorSwatch[] } {
  const fgMap = new Map<string, PaletteColorSwatch>();
  const bgMap = new Map<string, PaletteColorSwatch>();

  const nodes = Array.from(
    doc.querySelectorAll(
      'body, header, nav, main, footer, h1, h2, h3, p, a, button, span, li, td, th, label, .badge, .btn',
    ),
  );
  for (const el of nodes.slice(0, 400)) {
    if (isInsideAuditorHost(el) || !isElementVisible(el, win)) {
      continue;
    }
    const style = getCachedComputedStyle(el, getOwnerWindow(el, win));
    addColorCount(fgMap, style.color);
    addColorCount(bgMap, style.backgroundColor);
  }

  if (bgMap.size === 0) {
    bgMap.set('#ffffff', { hex: '#ffffff', rgb: { r: 255, g: 255, b: 255, a: 1 }, count: 1 });
  }
  if (fgMap.size === 0) {
    fgMap.set('#111827', { hex: '#111827', rgb: { r: 17, g: 24, b: 39, a: 1 }, count: 1 });
  }

  const sortDesc = (a: PaletteColorSwatch, b: PaletteColorSwatch): number => b.count - a.count;
  return {
    foregrounds: Array.from(fgMap.values()).sort(sortDesc).slice(0, maxColors),
    backgrounds: Array.from(bgMap.values()).sort(sortDesc).slice(0, maxColors),
  };
}

/**
 * Constrói a matriz cruzada de contraste (WCAG 2.2 AA/AAA + APCA Lc) entre as cores
 * de texto e fundo extraídas da página.
 */
export function buildPagePaletteMatrix(
  doc: Document,
  win: Window,
  maxColors: number = 6,
): PagePaletteMatrixReport {
  const { foregrounds, backgrounds } = extractPageColorPalette(doc, win, maxColors);
  const cells: PaletteMatrixCell[] = [];
  let passedAACount = 0;
  let passedAAACount = 0;
  let failedCount = 0;

  for (const fg of foregrounds) {
    for (const bg of backgrounds) {
      const ratio = Number(computeContrastRatio(fg.rgb, bg.rgb).toFixed(2));
      const apcaLc = Number(computeApcaLc(fg.rgb, bg.rgb).toFixed(1));
      let level: PaletteMatrixCell['level'] = 'fail';
      if (ratio >= 7) {
        level = 'AAA';
        passedAAACount += 1;
        passedAACount += 1;
      } else if (ratio >= 4.5) {
        level = 'AA';
        passedAACount += 1;
      } else if (ratio >= 3) {
        level = 'AA-large';
        failedCount += 1;
      } else {
        failedCount += 1;
      }
      cells.push({
        fgHex: fg.hex,
        bgHex: bg.hex,
        wcagRatio: ratio,
        apcaLc,
        level,
      });
    }
  }

  return {
    foregrounds,
    backgrounds,
    cells,
    totalPairs: cells.length,
    passedAACount,
    passedAAACount,
    failedCount,
  };
}
