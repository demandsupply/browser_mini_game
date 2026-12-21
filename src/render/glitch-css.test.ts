import { describe, expect, it } from 'vitest';
import { cssFilterFor } from './glitch-css';

describe('cssFilterFor', () => {
  it('is empty without bleed or chroma', () => {
    expect(cssFilterFor({ bleed: { sat: 1, hue: 0 }, chroma: 0 })).toBe('');
  });
  it('uses saturate and hue-rotate', () => {
    expect(cssFilterFor({ bleed: { sat: 0.5, hue: 25 }, chroma: 2 })).toBe(
      'saturate(0.50) hue-rotate(37deg)',
    );
  });
});
