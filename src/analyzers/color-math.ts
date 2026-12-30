import { RgbaColor } from '../types/audit';
import { clampAlpha, clampChannel, parseCssColor, tryParseCssColor } from './color-parsers';

export { parseCssColor, tryParseCssColor };

/**
 * Compõe uma cor de primeiro plano com transparência sobre uma cor de fundo usando Porter-Duff source-over.
 */
export function blendColors(foreground: RgbaColor, background: RgbaColor): RgbaColor {
  if (foreground.a >= 1) {
    return { r: foreground.r, g: foreground.g, b: foreground.b, a: 1 };
  }
  if (foreground.a <= 0) {
    return { ...background };
  }

  const outAlpha = foreground.a + background.a * (1 - foreground.a);
  if (outAlpha <= 0) {
    return { r: 0, g: 0, b: 0, a: 0 };
  }

  const r =
    (foreground.r * foreground.a + background.r * background.a * (1 - foreground.a)) / outAlpha;
  const g =
    (foreground.g * foreground.a + background.g * background.a * (1 - foreground.a)) / outAlpha;
  const b =
    (foreground.b * foreground.a + background.b * background.a * (1 - foreground.a)) / outAlpha;

  return {
    r: clampChannel(r),
    g: clampChannel(g),
    b: clampChannel(b),
    a: clampAlpha(outAlpha),
  };
}

/**
 * Converte RGBA para representação hexadecimal `#RRGGBB`.
 */
export function rgbaToHex(color: RgbaColor): string {
  const toHex = (channel: number): string =>
    Math.round(clampChannel(channel)).toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(color.r)}${toHex(color.g)}${toHex(color.b)}`;
}

function linearizeChannel(channel255: number): number {
  const srgb = clampChannel(channel255) / 255;
  // Limiar 0.04045 conforme especificação oficial WCAG 2.1 / 2.2
  if (srgb <= 0.04045) {
    return srgb / 12.92;
  }
  return Math.pow((srgb + 0.055) / 1.055, 2.4);
}

/**
 * Calcula a luminância relativa WCAG 2.1/2.2 entre 0 (preto) e 1 (branco).
 */
export function computeRelativeLuminance(color: RgbaColor): number {
  const r = linearizeChannel(color.r);
  const g = linearizeChannel(color.g);
  const b = linearizeChannel(color.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Calcula a razão de contraste WCAG (entre 1:1 e 21:1), compondo eventual transparência do texto sobre o fundo.
 */
export function computeContrastRatio(foreground: RgbaColor, background: RgbaColor): number {
  const opaqueBackground =
    background.a < 1 ? blendColors(background, { r: 255, g: 255, b: 255, a: 1 }) : background;
  const effectiveForeground =
    foreground.a < 1 ? blendColors(foreground, opaqueBackground) : foreground;

  const lumFg = computeRelativeLuminance(effectiveForeground);
  const lumBg = computeRelativeLuminance(opaqueBackground);
  const lighter = Math.max(lumFg, lumBg);
  const darker = Math.min(lumFg, lumBg);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Normaliza o `font-weight` computado (ex.: `bold`, `normal`, `700`) para escala numérica.
 */
export function parseFontWeightNumber(rawFontWeight: string): number {
  const normalized = rawFontWeight.trim().toLowerCase();
  if (normalized === 'bold' || normalized === 'bolder') {
    return 700;
  }
  if (normalized === 'normal') {
    return 400;
  }
  if (normalized === 'lighter') {
    return 300;
  }
  const numeric = parseInt(normalized, 10);
  return Number.isNaN(numeric) ? 400 : numeric;
}

/**
 * Determina se o texto é considerado "Grande" no critério WCAG 1.4.3:
 * >= 24px (18pt) normal OU >= 18.66px (14pt) com peso >= 700 (negrito).
 */
export function isLargeScaleText(fontSizePx: number, fontWeight: number): boolean {
  if (fontSizePx >= 24) {
    return true;
  }
  return fontSizePx >= 18.66 && fontWeight >= 700;
}

/**
 * Retorna a razão de contraste mínima exigida pelo WCAG 1.4.3 conforme o tamanho e peso da fonte.
 */
export function getRequiredContrastRatio(fontSizePx: number, fontWeight: number): number {
  return isLargeScaleText(fontSizePx, fontWeight) ? 3.0 : 4.5;
}

/**
 * Extrai uma cor média representativa de gradientes CSS (`linear-gradient` / `radial-gradient`)
 * quando o fundo do componente não usa `background-color` sólido.
 */
export function extractGradientBackgroundColor(backgroundImage: string): RgbaColor | null {
  if (!backgroundImage || backgroundImage === 'none' || !backgroundImage.includes('gradient(')) {
    return null;
  }

  const colorTokens = backgroundImage.match(
    /(?:rgba?|hsla?)\([^)]+\)|color\([^)]+\)|#[0-9a-fA-F]{3,8}/g,
  );
  if (!colorTokens || colorTokens.length === 0) {
    return null;
  }

  const parsedStops = colorTokens
    .map((token) => tryParseCssColor(token))
    .filter((stop): stop is RgbaColor => stop !== null && stop.a > 0);

  if (parsedStops.length === 0) {
    return null;
  }

  const totals = parsedStops.reduce(
    (acc, stop) => ({
      r: acc.r + stop.r,
      g: acc.g + stop.g,
      b: acc.b + stop.b,
      a: acc.a + stop.a,
    }),
    { r: 0, g: 0, b: 0, a: 0 },
  );

  return {
    r: totals.r / parsedStops.length,
    g: totals.g / parsedStops.length,
    b: totals.b / parsedStops.length,
    a: totals.a / parsedStops.length,
  };
}

/**
 * Extrai todas as cores sólidas/translúcidas válidas (stops) de um gradiente CSS.
 */
export function extractAllGradientStopColors(backgroundImage: string): RgbaColor[] {
  if (!backgroundImage || backgroundImage === 'none' || !backgroundImage.includes('gradient(')) {
    return [];
  }
  const colorTokens = backgroundImage.match(
    /(?:rgba?|hsla?)\([^)]+\)|color\([^)]+\)|#[0-9a-fA-F]{3,8}/g,
  );
  if (!colorTokens) {
    return [];
  }
  return colorTokens
    .map((token) => tryParseCssColor(token))
    .filter((stop): stop is RgbaColor => stop !== null && stop.a > 0);
}

/**
 * Avalia o pior contraste entre todos os stops de um gradiente CSS sob o texto
 * e sugere um overlay mínimo (scrim escuro ou claro) quando abaixo do mínimo WCAG.
 */
export function evaluateWorstGradientContrast(
  foreground: RgbaColor,
  backgroundImage: string,
  requiredRatio: number = 4.5,
): {
  worstRatio: number;
  worstStop: RgbaColor;
  passed: boolean;
  suggestedScrimCss?: string;
} | null {
  const stops = extractAllGradientStopColors(backgroundImage);
  if (stops.length === 0) {
    return null;
  }
  let worstStop = stops[0];
  let worstRatio = computeContrastRatio(foreground, stops[0]);
  for (let i = 1; i < stops.length; i += 1) {
    const ratio = computeContrastRatio(foreground, stops[i]);
    if (ratio < worstRatio) {
      worstRatio = ratio;
      worstStop = stops[i];
    }
  }
  const passed = worstRatio >= requiredRatio;
  if (passed) {
    return {
      worstRatio: Math.round(worstRatio * 100) / 100,
      worstStop,
      passed: true,
    };
  }
  const fgLum = computeRelativeLuminance(foreground);
  const scrimColor = fgLum >= 0.4 ? 'rgba(0,0,0,0.6)' : 'rgba(255,255,255,0.75)';
  return {
    worstRatio: Math.round(worstRatio * 100) / 100,
    worstStop,
    passed: false,
    suggestedScrimCss: `background-image: linear-gradient(${scrimColor}, ${scrimColor}), ${backgroundImage};`,
  };
}
