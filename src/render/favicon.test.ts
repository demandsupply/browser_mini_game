// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { faviconCanvas } from './favicon';

describe('favicon', () => {
  it('the post-game favicon is a 16 x 16 canvas', () => {
    const c = faviconCanvas('empty');
    expect(c.width).toBe(16);
    expect(c.height).toBe(16);
  });
});
