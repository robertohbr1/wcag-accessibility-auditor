import { RgbaColor } from '../types/audit';

const NAMED_CSS_COLORS: Record<string, RgbaColor> = {
  black: { r: 0, g: 0, b: 0, a: 1 },
  white: { r: 255, g: 255, b: 255, a: 1 },
  red: { r: 255, g: 0, b: 0, a: 1 },
  green: { r: 0, g: 128, b: 0, a: 1 },
  blue: { r: 0, g: 0, b: 255, a: 1 },
  yellow: { r: 255, g: 255, b: 0, a: 1 },
  gray: { r: 128, g: 128, b: 128, a: 1 },
  grey: { r: 128, g: 128, b: 128, a: 1 },
  silver: { r: 192, g: 192, b: 192, a: 1 },
  navy: { r: 0, g: 0, b: 128, a: 1 },
  teal: { r: 0, g: 128, b: 128, a: 1 },
  orange: { r: 255, g: 165, b: 0, a: 1 },
  purple: { r: 128, g: 0, b: 128, a: 1 },
  maroon: { r: 128, g: 0, b: 0, a: 1 },
  olive: { r: 128, g: 128, b: 0, a: 1 },
  lime: { r: 0, g: 255, b: 0, a: 1 },
  aqua: { r: 0, g: 255, b: 255, a: 1 },
  cyan: { r: 0, g: 255, b: 255, a: 1 },
  fuchsia: { r: 255, g: 0, b: 255, a: 1 },
  magenta: { r: 255, g: 0, b: 255, a: 1 },
  transparent: { r: 0, g: 0, b: 0, a: 0 },
};

/**
 * Limita um canal RGB à faixa válida [0, 255].
 */
export function clampChannel(value: number): number {
  return Math.max(0, Math.min(255, value));
}

/**
 * Limita um canal alfa à faixa válida [0, 1].
 */
export function clampAlpha(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function parseHexColor(hexBody: string, rawColor: string): RgbaColor {
  if (hexBody.length === 3 || hexBody.length === 4) {
    const r = parseInt(hexBody[0] + hexBody[0], 16);
    const g = parseInt(hexBody[1] + hexBody[1], 16);
    const b = parseInt(hexBody[2] + hexBody[2], 16);
    const a = hexBody.length === 4 ? parseInt(hexBody[3] + hexBody[3], 16) / 255 : 1;
    if ([r, g, b, a].some(Number.isNaN)) {
      throw new Error(
        `Invalid CSS hex color "${rawColor}". Expected #RGB, #RGBA, #RRGGBB, or #RRGGBBAA.`,
      );
    }
    return { r, g, b, a };
  }

  if (hexBody.length === 6 || hexBody.length === 8) {
    const r = parseInt(hexBody.slice(0, 2), 16);
    const g = parseInt(hexBody.slice(2, 4), 16);
    const b = parseInt(hexBody.slice(4, 6), 16);
    const a = hexBody.length === 8 ? parseInt(hexBody.slice(6, 8), 16) / 255 : 1;
    if ([r, g, b, a].some(Number.isNaN)) {
      throw new Error(
        `Invalid CSS hex color "${rawColor}". Expected #RGB, #RGBA, #RRGGBB, or #RRGGBBAA.`,
      );
    }
    return { r, g, b, a };
  }

  throw new Error(
    `Invalid CSS hex color "${rawColor}". Expected 3, 4, 6, or 8 hex digits after "#".`,
  );
}

function parseRgbToken(token: string, rawColor: string): number {
  const trimmed = token.trim();
  if (trimmed.endsWith('%')) {
    const pct = parseFloat(trimmed.slice(0, -1));
    if (Number.isNaN(pct)) {
      throw new Error(`Invalid CSS rgb percentage "${rawColor}". Expected 0%-100%.`);
    }
    return clampChannel((pct / 100) * 255);
  }
  const num = parseFloat(trimmed);
  if (Number.isNaN(num)) {
    throw new Error(`Invalid CSS rgb channel "${rawColor}". Expected 0-255 or percentage.`);
  }
  return clampChannel(num);
}

function parseAlphaToken(token: string, rawColor: string): number {
  const trimmed = token.trim();
  if (trimmed.endsWith('%')) {
    const pct = parseFloat(trimmed.slice(0, -1));
    if (Number.isNaN(pct)) {
      throw new Error(`Invalid CSS alpha percentage "${rawColor}". Expected 0%-100%.`);
    }
    return clampAlpha(pct / 100);
  }
  const num = parseFloat(trimmed);
  if (Number.isNaN(num)) {
    throw new Error(`Invalid CSS alpha value "${rawColor}". Expected 0-1 or percentage.`);
  }
  return clampAlpha(num);
}

function parseRgbFunction(normalized: string, rawColor: string): RgbaColor {
  const innerMatch = normalized.match(/^rgba?\((.+)\)$/);
  if (!innerMatch) {
    throw new Error(
      `Invalid CSS color "${rawColor}". Expected rgb(r, g, b), rgba(r, g, b, a), #hex, or named color.`,
    );
  }

  const inner = innerMatch[1].trim();
  if (inner.includes(',')) {
    const parts = inner.split(',').map((part) => part.trim());
    if (parts.length !== 3 && parts.length !== 4) {
      throw new Error(
        `Invalid CSS color "${rawColor}". Expected 3 or 4 comma-separated arguments in rgb()/rgba().`,
      );
    }
    return {
      r: parseRgbToken(parts[0], rawColor),
      g: parseRgbToken(parts[1], rawColor),
      b: parseRgbToken(parts[2], rawColor),
      a: parts.length === 4 ? parseAlphaToken(parts[3], rawColor) : 1,
    };
  }

  const slashParts = inner.split('/').map((part) => part.trim());
  if (slashParts.length > 2) {
    throw new Error(`Invalid CSS color "${rawColor}". Unexpected "/" delimiter in rgb().`);
  }
  const channelParts = slashParts[0].split(/\s+/).filter(Boolean);
  if (channelParts.length !== 3) {
    throw new Error(`Invalid CSS color "${rawColor}". Expected 3 space-separated RGB channels.`);
  }
  const alpha = slashParts.length === 2 ? parseAlphaToken(slashParts[1], rawColor) : 1;
  return {
    r: parseRgbToken(channelParts[0], rawColor),
    g: parseRgbToken(channelParts[1], rawColor),
    b: parseRgbToken(channelParts[2], rawColor),
    a: alpha,
  };
}

function parseChannelOrUnit(token: string, scale255: number, rawColor: string): number {
  const trimmed = token.trim();
  if (trimmed.endsWith('%')) {
    const pct = parseFloat(trimmed.slice(0, -1));
    if (Number.isNaN(pct)) {
      throw new Error(`Invalid CSS color percentage "${rawColor}". Expected 0%-100%.`);
    }
    return clampChannel((pct / 100) * 255);
  }
  const num = parseFloat(trimmed);
  if (Number.isNaN(num)) {
    throw new Error(`Invalid CSS color channel "${rawColor}". Expected numeric value.`);
  }
  return clampChannel(num * scale255);
}

function parseColorSrgbFunction(normalized: string, rawColor: string): RgbaColor {
  const match = normalized.match(/^color\(\s*srgb\s+(.+)\)$/);
  if (!match) {
    throw new Error(
      `Invalid CSS color() "${rawColor}". Expected color(srgb r g b) or color(srgb r g b / a).`,
    );
  }
  const slashParts = match[1].split('/').map((part) => part.trim());
  if (slashParts.length > 2) {
    throw new Error(`Invalid CSS color() "${rawColor}". Unexpected "/" delimiter.`);
  }
  const channels = slashParts[0].split(/\s+/).filter(Boolean);
  if (channels.length !== 3) {
    throw new Error(`Invalid CSS color() "${rawColor}". Expected 3 sRGB channel values.`);
  }
  const alpha = slashParts.length === 2 ? parseAlphaToken(slashParts[1], rawColor) : 1;
  return {
    r: parseChannelOrUnit(channels[0], 255, rawColor),
    g: parseChannelOrUnit(channels[1], 255, rawColor),
    b: parseChannelOrUnit(channels[2], 255, rawColor),
    a: alpha,
  };
}

function parseHueDegrees(token: string, rawColor: string): number {
  const trimmed = token.trim();
  const num = parseFloat(trimmed);
  if (Number.isNaN(num)) {
    throw new Error(`Invalid CSS hue "${rawColor}". Expected degrees, rad, grad, or turn.`);
  }
  let deg = num;
  if (trimmed.endsWith('turn')) {
    deg = num * 360;
  } else if (trimmed.endsWith('rad')) {
    deg = (num * 180) / Math.PI;
  } else if (trimmed.endsWith('grad')) {
    deg = num * 0.9;
  }
  return ((deg % 360) + 360) % 360;
}

function parsePercentFraction(token: string, rawColor: string): number {
  const pct = parseFloat(token.trim().replace('%', ''));
  if (Number.isNaN(pct)) {
    throw new Error(`Invalid CSS hsl percentage "${rawColor}". Expected 0%-100%.`);
  }
  return Math.max(0, Math.min(1, pct / 100));
}

/**
 * Converte valores HSL (`hDeg` em [0, 360), `s` e `l` em [0, 1]) e alfa para `RgbaColor`.
 */
export function hslToRgba(hDeg: number, s: number, l: number, a: number): RgbaColor {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hDeg / 60) % 2) - 1));
  const m = l - c / 2;
  const sectors: Array<[number, number, number]> = [
    [c, x, 0],
    [x, c, 0],
    [0, c, x],
    [0, x, c],
    [x, 0, c],
    [c, 0, x],
  ];
  const [r1, g1, b1] = sectors[Math.floor(hDeg / 60) % 6];
  return {
    r: clampChannel((r1 + m) * 255),
    g: clampChannel((g1 + m) * 255),
    b: clampChannel((b1 + m) * 255),
    a,
  };
}

function parseHslFunction(normalized: string, rawColor: string): RgbaColor {
  const match = normalized.match(/^hsla?\((.+)\)$/);
  if (!match) {
    throw new Error(`Invalid CSS hsl color "${rawColor}". Expected hsl(h, s%, l%).`);
  }
  const inner = match[1].trim();
  if (inner.includes(',')) {
    const parts = inner.split(',').map((p) => p.trim());
    if (parts.length !== 3 && parts.length !== 4) {
      throw new Error(`Invalid CSS hsl color "${rawColor}". Expected 3 or 4 arguments.`);
    }
    return hslToRgba(
      parseHueDegrees(parts[0], rawColor),
      parsePercentFraction(parts[1], rawColor),
      parsePercentFraction(parts[2], rawColor),
      parts.length === 4 ? parseAlphaToken(parts[3], rawColor) : 1,
    );
  }
  const slashParts = inner.split('/').map((p) => p.trim());
  const channels = slashParts[0].split(/\s+/).filter(Boolean);
  if (channels.length !== 3 || slashParts.length > 2) {
    throw new Error(`Invalid CSS hsl color "${rawColor}". Expected 3 space-separated channels.`);
  }
  return hslToRgba(
    parseHueDegrees(channels[0], rawColor),
    parsePercentFraction(channels[1], rawColor),
    parsePercentFraction(channels[2], rawColor),
    slashParts.length === 2 ? parseAlphaToken(slashParts[1], rawColor) : 1,
  );
}

let cachedCanvasCtx: CanvasRenderingContext2D | null | undefined;

function tryParseViaCanvas2d(rawColor: string): RgbaColor | null {
  if (
    typeof document === 'undefined' ||
    typeof CSS === 'undefined' ||
    !CSS.supports('color', rawColor)
  ) {
    return null;
  }
  try {
    if (cachedCanvasCtx === undefined) {
      const canvas = document.createElement('canvas');
      canvas.width = 1;
      canvas.height = 1;
      cachedCanvasCtx = canvas.getContext('2d', { willReadFrequently: true });
    }
    if (!cachedCanvasCtx) {
      return null;
    }
    cachedCanvasCtx.clearRect(0, 0, 1, 1);
    cachedCanvasCtx.fillStyle = rawColor;
    cachedCanvasCtx.fillRect(0, 0, 1, 1);
    const data = cachedCanvasCtx.getImageData(0, 0, 1, 1).data;
    return { r: data[0], g: data[1], b: data[2], a: data[3] / 255 };
  } catch {
    return null;
  }
}

/**
 * Converte uma string de cor CSS (`rgb`, `rgba`, `hsl`, `hsla`, `color(srgb ...)`, `#hex` ou nome) em RGBA.
 * Lança erro descritivo contendo o valor inválido e o formato esperado.
 */
export function parseCssColor(rawColor: string): RgbaColor {
  const normalized = rawColor.trim().toLowerCase();
  if (!normalized) {
    throw new Error(
      `Invalid CSS color "${rawColor}". Expected non-empty rgb(), rgba(), hsl(), #hex, or named color.`,
    );
  }

  const named = NAMED_CSS_COLORS[normalized];
  if (named) {
    return { ...named };
  }

  if (normalized.startsWith('#')) {
    return parseHexColor(normalized.slice(1), rawColor);
  }

  if (normalized.startsWith('rgb(') || normalized.startsWith('rgba(')) {
    return parseRgbFunction(normalized, rawColor);
  }

  if (normalized.startsWith('hsl(') || normalized.startsWith('hsla(')) {
    return parseHslFunction(normalized, rawColor);
  }

  if (normalized.startsWith('color(')) {
    return parseColorSrgbFunction(normalized, rawColor);
  }

  throw new Error(
    `Unsupported CSS color "${rawColor}". Expected rgb(), rgba(), hsl(), color(srgb ...), #hex, or basic named color.`,
  );
}

/**
 * Variante segura de `parseCssColor` que tenta fallback via Canvas 2D no navegador e retorna `null` se falhar.
 */
export function tryParseCssColor(rawColor: string): RgbaColor | null {
  try {
    return parseCssColor(rawColor);
  } catch {
    return tryParseViaCanvas2d(rawColor);
  }
}
