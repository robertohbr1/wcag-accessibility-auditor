import { describe, expect, it } from 'vitest';
import {
  averagePixelColor,
  extractBackgroundImageUrls,
  normalizeImageUrl,
} from '../src/analyzers/background-image-sampler';

describe('background-image-sampler', () => {
  it('extracts one or more CSS background-image URLs in paint order', () => {
    expect(extractBackgroundImageUrls('none')).toEqual([]);
    expect(
      extractBackgroundImageUrls(
        'url("https://www.tjrs.jus.br/novo/wp-content/themes/tjrs/images/img/backgrounds/nav-bar.jpg")',
      ),
    ).toEqual([
      'https://www.tjrs.jus.br/novo/wp-content/themes/tjrs/images/img/backgrounds/nav-bar.jpg',
    ]);
    expect(extractBackgroundImageUrls("url('/img/overlay.png'), url(../img/base.jpg)")).toEqual([
      '/img/overlay.png',
      '../img/base.jpg',
    ]);
  });

  it('normalizes relative URLs against baseURI', () => {
    expect(normalizeImageUrl('../img/nav-bar.jpg', 'https://portal.empresa.local/app/home')).toBe(
      'https://portal.empresa.local/img/nav-bar.jpg',
    );
  });

  it('computes alpha-weighted average RGB so transparent pixels do not wash out color', () => {
    const pixels = new Uint8ClampedArray([
      37, 37, 37, 255, 37, 37, 37, 255, 255, 255, 255, 0, 255, 255, 255, 0,
    ]);

    const avg = averagePixelColor(pixels);
    expect(avg).not.toBeNull();
    expect(avg?.r).toBeCloseTo(37, 5);
    expect(avg?.g).toBeCloseTo(37, 5);
    expect(avg?.b).toBeCloseTo(37, 5);
    expect(avg?.a).toBeCloseTo(0.5, 5);
  });

  it('returns null when image has zero alpha everywhere', () => {
    const transparent = new Uint8ClampedArray([0, 0, 0, 0, 255, 255, 255, 0]);
    expect(averagePixelColor(transparent)).toBeNull();
  });
});
