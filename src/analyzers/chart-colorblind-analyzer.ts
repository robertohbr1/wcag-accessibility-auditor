import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
} from '../dom/element-inspector';
import { AuditIssue, RgbaColor } from '../types/audit';
import { computeContrastRatio, rgbaToHex, tryParseCssColor } from './color-math';
import { clampChannel } from './color-parsers';

export type ColorBlindnessSimulationType = 'protanopia' | 'deuteranopia' | 'tritanopia';

const DALTONISM_MATRICES: Record<ColorBlindnessSimulationType, ReadonlyArray<number>> = {
  protanopia: [0.567, 0.433, 0, 0.558, 0.442, 0, 0, 0.242, 0.758],
  deuteranopia: [0.625, 0.375, 0, 0.7, 0.3, 0, 0, 0.3, 0.7],
  tritanopia: [0.95, 0.05, 0, 0, 0.433, 0.567, 0, 0.475, 0.525],
};

/**
 * Simula a percepção de uma cor RGBA sob Protanopia, Deuteranopia ou Tritanopia usando matrizes sRGB lineares.
 */
export function simulateColorBlindness(
  color: RgbaColor,
  mode: ColorBlindnessSimulationType,
): RgbaColor {
  const m = DALTONISM_MATRICES[mode];
  return {
    r: clampChannel(Math.round(color.r * m[0] + color.g * m[1] + color.b * m[2])),
    g: clampChannel(Math.round(color.r * m[3] + color.g * m[4] + color.b * m[5])),
    b: clampChannel(Math.round(color.r * m[6] + color.g * m[7] + color.b * m[8])),
    a: color.a,
  };
}

function collectSeriesColorsFromSvg(svg: Element): RgbaColor[] {
  const byHex = new Map<string, RgbaColor>();
  const shapes = Array.from(svg.querySelectorAll('rect, path, circle, polygon, line'));

  for (const shape of shapes) {
    for (const attr of ['fill', 'stroke']) {
      const raw = (shape.getAttribute(attr) || '').trim().toLowerCase();
      if (!raw || raw === 'none' || raw === 'transparent' || raw.startsWith('url(')) {
        continue;
      }
      const parsed = tryParseCssColor(raw);
      if (!parsed || parsed.a <= 0.1) {
        continue;
      }
      const hex = rgbaToHex(parsed);
      if (hex === '#FFFFFF' || hex === '#000000') {
        continue;
      }
      byHex.set(hex, parsed);
    }
  }
  return Array.from(byHex.values());
}

/**
 * Verifica se gráficos `<svg>` usam apenas cores de séries que se tornam indistinguíveis em Protanopia/Deuteranopia (WCAG 1.4.1).
 */
export function analyzeChartColorBlindness(
  _doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    if (el.tagName.toLowerCase() !== 'svg') {
      continue;
    }
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    const role = (el.getAttribute('role') || '').toLowerCase();
    if (role === 'presentation' || role === 'none') {
      continue;
    }
    if (el.querySelector('pattern, [stroke-dasharray]')) {
      continue;
    }

    const colors = collectSeriesColorsFromSvg(el);
    if (colors.length < 2) {
      continue;
    }
    const textLabelsCount = el.querySelectorAll('text').length;
    if (textLabelsCount >= colors.length) {
      continue;
    }

    let collidingDesc = '';
    for (let i = 0; i < colors.length && !collidingDesc; i += 1) {
      for (let j = i + 1; j < colors.length; j += 1) {
        const origRatio = computeContrastRatio(colors[i], colors[j]);
        if (origRatio < 1.25) {
          continue;
        }
        for (const mode of ['protanopia', 'deuteranopia'] as const) {
          const simA = simulateColorBlindness(colors[i], mode);
          const simB = simulateColorBlindness(colors[j], mode);
          const simRatio = computeContrastRatio(simA, simB);
          if (simRatio < 1.25) {
            collidingDesc = `${rgbaToHex(colors[i])} × ${rgbaToHex(colors[j])} (${mode}: ${simRatio.toFixed(2)}:1)`;
            break;
          }
        }
      }
    }

    if (!collidingDesc) {
      continue;
    }

    issueCounter.value += 1;
    issues.push({
      id: `chart-cb-${issueCounter.value}`,
      ruleId: 'chart-series-colorblind-indistinguishable',
      wcagCriterion: '1.4.1 Uso da Cor',
      wcagLevel: 'A',
      category: 'contrast',
      severity: 'warning',
      title: `Séries do gráfico SVG ficam indistinguíveis em daltonismo (${collidingDesc})`,
      description:
        'As cores usadas para diferenciar séries adjacentes no gráfico perdem contraste quando simuladas em Protanopia/Deuteranopia, sem hachura ou rótulo direto.',
      recommendation:
        'Adicione padrões (<pattern>), linhas tracejadas (stroke-dasharray), marcadores distintos ou rótulos <text> diretos em cada série.',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }

  return issues;
}
