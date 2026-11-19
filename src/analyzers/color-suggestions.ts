import { RgbaColor } from '../types/audit';
import { blendColors, computeContrastRatio, rgbaToHex } from './color-math';
import { clampChannel, hslToRgba } from './color-parsers';

const WHITE: RgbaColor = { r: 255, g: 255, b: 255, a: 1 };
const BLACK: RgbaColor = { r: 0, g: 0, b: 0, a: 1 };
const BINARY_SEARCH_STEPS = 24;

export interface ColorContrastSuggestion {
  hex: string;
  color: RgbaColor;
  contrastRatio: number;
  direction: 'darker' | 'lighter';
}

interface HslColor {
  h: number;
  s: number;
  l: number;
}

interface SearchCandidate {
  l: number;
  color: RgbaColor;
  ratio: number;
  direction: 'darker' | 'lighter';
}

function toRoundedRgb(color: RgbaColor): RgbaColor {
  return {
    r: Math.round(clampChannel(color.r)),
    g: Math.round(clampChannel(color.g)),
    b: Math.round(clampChannel(color.b)),
    a: 1,
  };
}

function rgbToHsl(color: RgbaColor): HslColor {
  const r = clampChannel(color.r) / 255;
  const g = clampChannel(color.g) / 255;
  const b = clampChannel(color.b) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  const l = (max + min) / 2;

  if (delta === 0) {
    return { h: 0, s: 0, l };
  }

  const s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
  let hueSector = 0;
  if (max === r) {
    hueSector = (g - b) / delta + (g < b ? 6 : 0);
  } else if (max === g) {
    hueSector = (b - r) / delta + 2;
  } else {
    hueSector = (r - g) / delta + 4;
  }

  return { h: hueSector * 60, s, l };
}

function evaluateHslCandidate(
  h: number,
  s: number,
  l: number,
  opaqueBg: RgbaColor,
  requiredRatio: number,
  direction: 'darker' | 'lighter',
): SearchCandidate | null {
  const clampedL = Math.max(0, Math.min(1, l));
  const roundedColor = toRoundedRgb(hslToRgba(h, s, clampedL, 1));
  const ratio = computeContrastRatio(roundedColor, opaqueBg);
  if (ratio < requiredRatio) {
    return null;
  }
  return { l: clampedL, color: roundedColor, ratio, direction };
}

function nudgeToEnsureRoundedThreshold(
  candidate: SearchCandidate,
  h: number,
  s: number,
  opaqueBg: RgbaColor,
  requiredRatio: number,
): SearchCandidate {
  if (candidate.ratio >= requiredRatio) {
    return candidate;
  }

  const step = candidate.direction === 'darker' ? -1 / 255 : 1 / 255;
  let currentL = candidate.l;
  for (let i = 0; i < 6; i += 1) {
    currentL = Math.max(0, Math.min(1, currentL + step));
    const verified = evaluateHslCandidate(
      h,
      s,
      currentL,
      opaqueBg,
      requiredRatio,
      candidate.direction,
    );
    if (verified) {
      return verified;
    }
  }
  return candidate;
}

function searchDirection(
  hsl: HslColor,
  opaqueBg: RgbaColor,
  requiredRatio: number,
  direction: 'darker' | 'lighter',
): SearchCandidate | null {
  let low = direction === 'darker' ? 0 : hsl.l;
  let high = direction === 'darker' ? hsl.l : 1;
  const endpointL = direction === 'darker' ? 0 : 1;
  let best = evaluateHslCandidate(hsl.h, hsl.s, endpointL, opaqueBg, requiredRatio, direction);

  for (let i = 0; i < BINARY_SEARCH_STEPS; i += 1) {
    const mid = (low + high) / 2;
    const candidate = evaluateHslCandidate(hsl.h, hsl.s, mid, opaqueBg, requiredRatio, direction);
    if (candidate) {
      best = candidate;
      if (direction === 'darker') {
        low = mid;
      } else {
        high = mid;
      }
      continue;
    }

    if (direction === 'darker') {
      high = mid;
    } else {
      low = mid;
    }
  }

  if (!best) {
    return null;
  }
  return nudgeToEnsureRoundedThreshold(best, hsl.h, hsl.s, opaqueBg, requiredRatio);
}

function fallbackExtremeColor(
  opaqueBg: RgbaColor,
  requiredRatio: number,
): ColorContrastSuggestion | null {
  const blackRatio = computeContrastRatio(BLACK, opaqueBg);
  const whiteRatio = computeContrastRatio(WHITE, opaqueBg);

  const candidates: ColorContrastSuggestion[] = [];
  if (blackRatio >= requiredRatio) {
    candidates.push({
      hex: rgbaToHex(BLACK),
      color: { ...BLACK },
      contrastRatio: Math.round(blackRatio * 100) / 100,
      direction: 'darker',
    });
  }
  if (whiteRatio >= requiredRatio) {
    candidates.push({
      hex: rgbaToHex(WHITE),
      color: { ...WHITE },
      contrastRatio: Math.round(whiteRatio * 100) / 100,
      direction: 'lighter',
    });
  }

  if (candidates.length === 0) {
    return null;
  }
  return candidates.sort((a, b) => b.contrastRatio - a.contrastRatio)[0];
}

/**
 * Calcula a cor de texto acessível mais próxima (preservando matiz e saturação quando possível)
 * que atinge `requiredRatio` sobre `background`. Retorna `null` se a cor atual já atende ao mínimo.
 */
export function suggestAccessibleForegroundColor(
  foreground: RgbaColor,
  background: RgbaColor,
  requiredRatio: number,
): ColorContrastSuggestion | null {
  if (!Number.isFinite(requiredRatio) || requiredRatio <= 1 || requiredRatio > 21) {
    throw new Error(
      `Invalid required contrast ratio "${requiredRatio}". Expected finite number in (1, 21].`,
    );
  }

  const opaqueBg = background.a < 1 ? blendColors(background, WHITE) : { ...background, a: 1 };
  const opaqueFg = foreground.a < 1 ? blendColors(foreground, opaqueBg) : { ...foreground, a: 1 };

  if (computeContrastRatio(opaqueFg, opaqueBg) >= requiredRatio) {
    return null;
  }

  const hsl = rgbToHsl(opaqueFg);
  const darker = searchDirection(hsl, opaqueBg, requiredRatio, 'darker');
  const lighter = searchDirection(hsl, opaqueBg, requiredRatio, 'lighter');

  let chosen: SearchCandidate | null = null;
  if (darker && lighter) {
    const darkerDist = Math.abs(hsl.l - darker.l);
    const lighterDist = Math.abs(lighter.l - hsl.l);
    chosen = darkerDist <= lighterDist ? darker : lighter;
  } else {
    chosen = darker || lighter;
  }

  if (!chosen) {
    return fallbackExtremeColor(opaqueBg, requiredRatio);
  }

  return {
    hex: rgbaToHex(chosen.color),
    color: chosen.color,
    contrastRatio: Math.round(chosen.ratio * 100) / 100,
    direction: chosen.direction,
  };
}
