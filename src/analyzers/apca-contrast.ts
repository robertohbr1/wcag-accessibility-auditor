import { ApcaContrastEvaluation, RgbaColor } from '../types/audit';
import { blendColors } from './color-math';

const APCA_S_RCOEFF = 0.2126729;
const APCA_S_GCOEFF = 0.7151522;
const APCA_S_BCOEFF = 0.072175;
const APCA_BLK_THRS = 0.022;
const APCA_BLK_CLAMP = 1.414;
const APCA_SCALE_BOW = 1.14;
const APCA_SCALE_WOB = 1.14;
const APCA_LO_BOW_OFFSET = 0.027;
const APCA_LO_WOB_OFFSET = 0.027;
const APCA_DELTA_Y_MIN = 0.0005;
const APCA_LO_CLIP = 0.1;

function apcaChannelLuminance(channel255: number): number {
  const normalized = Math.min(255, Math.max(0, channel255)) / 255;
  return Math.pow(normalized, 2.4);
}

function computeApcaY(color: RgbaColor): number {
  const y =
    APCA_S_RCOEFF * apcaChannelLuminance(color.r) +
    APCA_S_GCOEFF * apcaChannelLuminance(color.g) +
    APCA_S_BCOEFF * apcaChannelLuminance(color.b);
  if (y < APCA_BLK_THRS) {
    return y + Math.pow(APCA_BLK_THRS - y, APCA_BLK_CLAMP);
  }
  return y;
}

/**
 * Calcula o contraste perceptual APCA-W3 (`Lc` entre -108 e +106) conforme rascunho da WCAG 3.0.
 * Valores positivos indicam texto escuro em fundo claro; valores negativos indicam texto claro em fundo escuro.
 */
export function computeApcaLc(foreground: RgbaColor, background: RgbaColor): number {
  const opaqueBg =
    background.a < 1 ? blendColors(background, { r: 255, g: 255, b: 255, a: 1 }) : background;
  const effectiveFg = foreground.a < 1 ? blendColors(foreground, opaqueBg) : foreground;

  const yTxt = computeApcaY(effectiveFg);
  const yBg = computeApcaY(opaqueBg);

  if (Math.abs(yBg - yTxt) < APCA_DELTA_Y_MIN) {
    return 0;
  }

  let sapc = 0;
  let outputContrast = 0;

  if (yBg > yTxt) {
    // Polaridade normal: texto escuro sobre fundo claro
    sapc = (Math.pow(yBg, 0.56) - Math.pow(yTxt, 0.57)) * APCA_SCALE_BOW;
    outputContrast = sapc < APCA_LO_CLIP ? 0 : (sapc - APCA_LO_BOW_OFFSET) * 100;
  } else {
    // Polaridade reversa: texto claro sobre fundo escuro
    sapc = (Math.pow(yBg, 0.65) - Math.pow(yTxt, 0.62)) * APCA_SCALE_WOB;
    outputContrast = sapc > -APCA_LO_CLIP ? 0 : (sapc + APCA_LO_WOB_OFFSET) * 100;
  }

  return Math.round(outputContrast * 10) / 10;
}

/**
 * Retorna o valor mínimo absoluto `|Lc|` recomendado pelo APCA-W3 conforme tamanho e peso da fonte.
 */
export function getRequiredApcaLc(fontSizePx: number, fontWeight: number): number {
  if (fontSizePx >= 24 || (fontSizePx >= 18.66 && fontWeight >= 700)) {
    return 45;
  }
  if (fontSizePx >= 18 || (fontSizePx >= 16 && fontWeight >= 600)) {
    return 60;
  }
  if (fontSizePx >= 14) {
    return 75;
  }
  return 90;
}

/**
 * Avalia um par de cores e tipografia sob a métrica perceptual APCA (WCAG 3.0 Draft).
 */
export function evaluateApcaContrast(
  foreground: RgbaColor,
  background: RgbaColor,
  fontSizePx: number,
  fontWeight: number,
): ApcaContrastEvaluation {
  const apcaLc = computeApcaLc(foreground, background);
  const apcaRequiredLc = getRequiredApcaLc(fontSizePx, fontWeight);
  const polarity = apcaLc < 0 ? 'light-on-dark' : 'dark-on-light';

  return {
    apcaLc,
    apcaRequiredLc,
    apcaPassed: Math.abs(apcaLc) >= apcaRequiredLc,
    polarity,
  };
}
