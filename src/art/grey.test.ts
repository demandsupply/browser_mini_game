import { describe, expect, it } from 'vitest';
import { TITLE_VIEW } from '../config';
import { greyNumber } from '../art/pixelart';

describe('post-game palette G (GDD 4.2)', () => {
  it('maps a colour to its luminance grey', () => {
    expect(greyNumber(0xffffff)).toBe(0xffffff);
    expect(greyNumber(0x000000)).toBe(0);
    const g = greyNumber(TITLE_VIEW.sky);
    expect(g >> 16).toBe((g >> 8) & 255);
    expect(g & 255).toBe(g >> 16);
    expect(g >> 16).toBe(Math.round(0.299 * 0x6e + 0.587 * 0xc6 + 0.114 * 0xff));
  });
});
