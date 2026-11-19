import { describe, expect, it } from 'vitest';
import {
  blendColors,
  computeContrastRatio,
  computeRelativeLuminance,
  getRequiredContrastRatio,
  isLargeScaleText,
  parseCssColor,
  parseFontWeightNumber,
  rgbaToHex,
} from '../src/analyzers/color-math';

describe('color-math', () => {
  it('parses rgb, rgba, hex, and named CSS colors', () => {
    expect(parseCssColor('rgb(255, 0, 128)')).toEqual({ r: 255, g: 0, b: 128, a: 1 });
    expect(parseCssColor('rgba(10, 20, 30, 0.5)')).toEqual({ r: 10, g: 20, b: 30, a: 0.5 });
    expect(parseCssColor('rgb(0 128 255 / 50%)')).toEqual({ r: 0, g: 128, b: 255, a: 0.5 });
    expect(parseCssColor('hsl(120, 100%, 50%)')).toEqual({ r: 0, g: 255, b: 0, a: 1 });
    expect(parseCssColor('hsla(240 100% 50% / 0.25)')).toEqual({ r: 0, g: 0, b: 255, a: 0.25 });
    expect(parseCssColor('color(srgb 1 0 0.5 / 0.8)')).toEqual({
      r: 255,
      g: 0,
      b: 127.5,
      a: 0.8,
    });
    expect(parseCssColor('#0f172a')).toEqual({ r: 15, g: 23, b: 42, a: 1 });
    expect(parseCssColor('#abc')).toEqual({ r: 170, g: 187, b: 204, a: 1 });
    expect(parseCssColor('transparent')).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  });

  it('throws descriptive error including offending value and expected shape for invalid color', () => {
    expect(() => parseCssColor('oklch(0.6 0.15 240)')).toThrow(/oklch\(0\.6 0\.15 240\).*Expected/);
    expect(() => parseCssColor('#12345')).toThrow(/#12345.*Expected/);
  });

  it('computes exact WCAG contrast ratios for black/white and #767676 on white', () => {
    const black = parseCssColor('#000000');
    const white = parseCssColor('#ffffff');
    const midGray = parseCssColor('#767676');

    expect(computeRelativeLuminance(black)).toBeCloseTo(0, 5);
    expect(computeRelativeLuminance(white)).toBeCloseTo(1, 5);
    expect(computeContrastRatio(black, white)).toBeCloseTo(21, 2);
    expect(computeContrastRatio(midGray, white)).toBeGreaterThanOrEqual(4.5);
  });

  it('blends translucent foreground over background before measuring contrast', () => {
    const halfBlack = { r: 0, g: 0, b: 0, a: 0.5 };
    const white = { r: 255, g: 255, b: 255, a: 1 };
    const blended = blendColors(halfBlack, white);

    expect(rgbaToHex(blended)).toBe('#808080');
    expect(computeContrastRatio(halfBlack, white)).toBeLessThan(4.5);
  });

  it('classifies large text vs normal text according to WCAG 1.4.3 thresholds', () => {
    expect(isLargeScaleText(24, 400)).toBe(true);
    expect(isLargeScaleText(23.9, 400)).toBe(false);
    expect(isLargeScaleText(18.66, 700)).toBe(true);
    expect(isLargeScaleText(18.66, 400)).toBe(false);

    expect(getRequiredContrastRatio(16, 400)).toBe(4.5);
    expect(getRequiredContrastRatio(24, 400)).toBe(3.0);
    expect(getRequiredContrastRatio(19, 700)).toBe(3.0);
    expect(parseFontWeightNumber('bold')).toBe(700);
    expect(parseFontWeightNumber('normal')).toBe(400);
  });
});
