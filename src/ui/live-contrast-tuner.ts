import { evaluateApcaContrast } from '../analyzers/apca-contrast';
import { resolveEffectiveBackground } from '../analyzers/background-resolver';
import {
  blendColors,
  computeContrastRatio,
  getRequiredContrastRatio,
  isLargeScaleText,
  parseCssColor,
  parseFontWeightNumber,
  rgbaToHex,
} from '../analyzers/color-math';
import { clampChannel, hslToRgba } from '../analyzers/color-parsers';
import { suggestAccessibleForegroundColor } from '../analyzers/color-suggestions';

export const CONTRAST_TUNER_RULE_IDS: readonly string[] = [
  'color-contrast-minimum',
  'color-contrast-placeholder',
  'color-contrast-image-manual',
  'contrast-enhanced-aaa',
  'non-text-contrast-border',
  'non-text-contrast-icon',
  'apca-contrast-low',
];

const CONTRAST_TUNER_RULE_SET = new Set<string>(CONTRAST_TUNER_RULE_IDS);

export interface LiveContrastMetrics {
  fgHex: string;
  bgHex: string;
  ratio: number;
  requiredAa: number;
  requiredAaa: number;
  passesAa: boolean;
  passesAaa: boolean;
  apcaLc: number;
  apcaRequiredLc: number;
  passesApca: boolean;
}

export interface ElementContrastInitialState {
  fgHex: string;
  bgHex: string;
  fontSizePx: number;
  fontWeight: number;
  lightnessPercent: number;
}

export function isContrastTunerRule(ruleId: string): boolean {
  return CONTRAST_TUNER_RULE_SET.has(ruleId);
}

/**
 * Converte uma cor hexadecimal para HSL (`h` 0–360, `s` 0–1, `l` 0–1).
 */
export function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const rgba = parseCssColor(hex);
  const r = clampChannel(rgba.r) / 255;
  const g = clampChannel(rgba.g) / 255;
  const b = clampChannel(rgba.b) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  const l = (max + min) / 2;

  if (delta === 0) {
    return { h: 0, s: 0, l };
  }
  const s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
  let hSector = 0;
  if (max === r) {
    hSector = (g - b) / delta + (g < b ? 6 : 0);
  } else if (max === g) {
    hSector = (b - r) / delta + 2;
  } else {
    hSector = (r - g) / delta + 4;
  }
  return { h: hSector * 60, s, l };
}

/**
 * Ajusta apenas a luminosidade (`0` a `100`) de uma cor hexadecimal preservando matiz e saturação.
 */
export function adjustHexLightness(hex: string, lightnessPercent: number): string {
  const { h, s } = hexToHsl(hex);
  const clampedL = Math.max(0, Math.min(100, lightnessPercent)) / 100;
  return rgbaToHex(hslToRgba(h, s, clampedL, 1));
}

/**
 * Avalia em tempo real um par de cores sob WCAG 2.2 (AA/AAA) e APCA-W3 (WCAG 3.0 Draft).
 */
export function evaluateLiveContrastPair(
  fgHex: string,
  bgHex: string,
  fontSizePx = 14,
  fontWeight = 400,
  ruleId = 'color-contrast-minimum',
): LiveContrastMetrics {
  const fg = parseCssColor(fgHex);
  const bg = parseCssColor(bgHex);
  const rawRatio = computeContrastRatio(fg, bg);
  const ratio = Math.round(rawRatio * 100) / 100;
  const isNonText = ruleId === 'non-text-contrast-border' || ruleId === 'non-text-contrast-icon';
  const requiredAa = isNonText ? 3.0 : getRequiredContrastRatio(fontSizePx, fontWeight);
  const requiredAaa = isNonText ? 4.5 : isLargeScaleText(fontSizePx, fontWeight) ? 4.5 : 7.0;
  const apca = evaluateApcaContrast(fg, bg, fontSizePx, fontWeight);

  return {
    fgHex: rgbaToHex(fg),
    bgHex: rgbaToHex(bg),
    ratio,
    requiredAa,
    requiredAaa,
    passesAa: rawRatio >= requiredAa,
    passesAaa: rawRatio >= requiredAaa,
    apcaLc: apca.apcaLc,
    apcaRequiredLc: apca.apcaRequiredLc,
    passesApca: apca.apcaPassed,
  };
}

/**
 * Lê as cores computadas iniciais (texto/borda/ícone e fundo efetivo) de um elemento na página.
 */
export function readElementInitialContrastState(
  element: Element,
  win: Window,
  ruleId: string,
  suggestedHex?: string,
): ElementContrastInitialState {
  const style = win.getComputedStyle(element);
  const rawFg =
    ruleId === 'non-text-contrast-border'
      ? style.borderTopColor || style.borderColor || style.color
      : ruleId === 'non-text-contrast-icon'
        ? style.fill && style.fill !== 'none'
          ? style.fill
          : style.color
        : style.color;

  const fgHex = suggestedHex?.trim()
    ? rgbaToHex(parseCssColor(suggestedHex))
    : rgbaToHex(parseCssColor(rawFg || '#334155'));
  const bgHex = rgbaToHex(resolveEffectiveBackground(element, win).color);
  const fontSizePx = Number.parseFloat(style.fontSize) || 14;
  const fontWeight = parseFontWeightNumber(style.fontWeight || '400');
  const lightnessPercent = Math.round(hexToHsl(fgHex).l * 100);

  return { fgHex, bgHex, fontSizePx, fontWeight, lightnessPercent };
}

/**
 * Calcula a cor de primeiro plano mais próxima que atinge o contraste mínimo desejado.
 */
export function suggestTunedColorForLevel(
  fgHex: string,
  bgHex: string,
  requiredRatio: number,
): string {
  const fg = parseCssColor(fgHex);
  const bg = parseCssColor(bgHex);
  const suggestion = suggestAccessibleForegroundColor(fg, bg, requiredRatio);
  return suggestion ? suggestion.hex : rgbaToHex(fg);
}

/**
 * Gera a regra CSS correspondente à propriedade avaliada pela regra de contraste.
 */
export function buildContrastCssRule(
  selector: string,
  ruleId: string,
  fgHex: string,
  bgHex?: string,
): string {
  const safeSel = selector.trim() || '*';
  if (ruleId === 'color-contrast-placeholder') {
    return `${safeSel}::placeholder {\n  color: ${fgHex};\n  opacity: 1;\n}`;
  }
  if (ruleId === 'non-text-contrast-border') {
    return bgHex
      ? `${safeSel} {\n  border-color: ${fgHex};\n  background-color: ${bgHex};\n}`
      : `${safeSel} {\n  border-color: ${fgHex};\n}`;
  }
  if (ruleId === 'non-text-contrast-icon') {
    return bgHex
      ? `${safeSel} {\n  fill: ${fgHex};\n  color: ${fgHex};\n  background-color: ${bgHex};\n}`
      : `${safeSel} {\n  fill: ${fgHex};\n  color: ${fgHex};\n}`;
  }
  return bgHex
    ? `${safeSel} {\n  color: ${fgHex};\n  background-color: ${bgHex};\n}`
    : `${safeSel} {\n  color: ${fgHex};\n}`;
}

/**
 * Avalia o contraste de texto sobre fundo escurecido por um scrim/overlay preto semitransparente.
 */
export function evaluateScrimContrast(
  fgHex: string,
  bgHex: string,
  scrimOpacity: number,
  fontSizePx = 16,
  fontWeight = 400,
): LiveContrastMetrics {
  const clampedAlpha = Math.max(0, Math.min(0.95, scrimOpacity));
  const baseBg = parseCssColor(bgHex);
  const effectiveBg = blendColors({ r: 0, g: 0, b: 0, a: clampedAlpha }, baseBg);
  return evaluateLiveContrastPair(fgHex, rgbaToHex(effectiveBg), fontSizePx, fontWeight);
}

/**
 * Gera regra CSS aplicando um scrim escuro via `linear-gradient` + `background-blend-mode: darken`
 * para melhorar legibilidade de texto sobre `background-image`.
 */
export function buildScrimCssRule(selector: string, scrimOpacity: number, fgHex?: string): string {
  const safeSel = selector.trim() || '*';
  const alpha = Math.max(0, Math.min(0.95, scrimOpacity)).toFixed(2);
  const lines = [`background-color: rgba(0, 0, 0, ${alpha});`, 'background-blend-mode: darken;'];
  if (fgHex) {
    lines.unshift(`color: ${fgHex};`);
  }
  return `${safeSel} {\n  ${lines.join('\n  ')}\n}`;
}
