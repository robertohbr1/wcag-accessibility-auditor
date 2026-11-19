import { describe, expect, it } from 'vitest';
import { computeContrastRatio, parseCssColor } from '../src/analyzers/color-math';
import { suggestAccessibleForegroundColor } from '../src/analyzers/color-suggestions';

describe('color-suggestions', () => {
  it('suggests the closest darker hex preserving hue on white background for normal text (4.5:1)', () => {
    const fg = parseCssColor('#94a3b8');
    const bg = parseCssColor('#ffffff');

    const suggestion = suggestAccessibleForegroundColor(fg, bg, 4.5);
    expect(suggestion).not.toBeNull();
    expect(suggestion?.direction).toBe('darker');
    expect(suggestion?.hex).toMatch(/^#[0-9A-F]{6}$/);
    expect(suggestion?.contrastRatio).toBeGreaterThanOrEqual(4.5);

    const verifiedColor = parseCssColor(suggestion!.hex);
    expect(computeContrastRatio(verifiedColor, bg)).toBeGreaterThanOrEqual(4.5);
  });

  it('suggests a lighter hex on dark background (#0f172a)', () => {
    const fg = parseCssColor('#475569');
    const bg = parseCssColor('#0f172a');

    const suggestion = suggestAccessibleForegroundColor(fg, bg, 4.5);
    expect(suggestion).not.toBeNull();
    expect(suggestion?.direction).toBe('lighter');
    expect(suggestion?.contrastRatio).toBeGreaterThanOrEqual(4.5);

    const verifiedColor = parseCssColor(suggestion!.hex);
    expect(computeContrastRatio(verifiedColor, bg)).toBeGreaterThanOrEqual(4.5);
  });

  it('respects 3.0:1 threshold for large text', () => {
    const fg = parseCssColor('#a8a29e');
    const bg = parseCssColor('#ffffff');

    const suggestion = suggestAccessibleForegroundColor(fg, bg, 3.0);
    expect(suggestion).not.toBeNull();
    expect(suggestion?.contrastRatio).toBeGreaterThanOrEqual(3.0);
    expect(suggestion?.contrastRatio).toBeLessThan(4.5);
  });

  it('returns null when foreground already satisfies required contrast ratio', () => {
    const fg = parseCssColor('#0f172a');
    const bg = parseCssColor('#ffffff');

    expect(suggestAccessibleForegroundColor(fg, bg, 4.5)).toBeNull();
  });

  it('throws descriptive error including offending value and expected shape for invalid requiredRatio', () => {
    const fg = parseCssColor('#777777');
    const bg = parseCssColor('#ffffff');

    expect(() => suggestAccessibleForegroundColor(fg, bg, 1)).toThrow(/1.*Expected/);
    expect(() => suggestAccessibleForegroundColor(fg, bg, 22)).toThrow(/22.*Expected/);
    expect(() => suggestAccessibleForegroundColor(fg, bg, Number.NaN)).toThrow(/NaN.*Expected/);
  });
});
