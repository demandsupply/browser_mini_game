// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import {
  Raster,
  desaturate,
  gridToRgba,
  hexToRgb,
  placeOnCanvas,
  scaleNearest,
  silhouettePalette,
} from './pixelart';

/** jsdom has no canvas: a tiny fake context records putImageData. */
function fakeCanvasPixels(img: { width: number; height: number; data: Uint8ClampedArray }): number[][] {
  const put: ImageData[] = [];
  const ctx = { putImageData: (d: ImageData) => put.push(d) };
  const image = { width: img.width, height: img.height, data: img.data } as ImageData;
  ctx.putImageData(image);
  const d = put[0]?.data ?? new Uint8ClampedArray();
  const px: number[][] = [];
  for (let i = 0; i < d.length; i += 4) px.push([d[i] ?? 0, d[i + 1] ?? 0, d[i + 2] ?? 0, d[i + 3] ?? 0]);
  return px;
}

describe('gridToRgba', () => {
  it('turns a 2x2 grid into the four expected RGBA pixels, "." transparent', () => {
    const img = gridToRgba(['ab', '.a'], { a: '#ff0000', b: '#00ff80' });
    expect(fakeCanvasPixels(img)).toEqual([
      [255, 0, 0, 255],
      [0, 255, 128, 255],
      [0, 0, 0, 0],
      [255, 0, 0, 255],
    ]);
  });
  it('rejects unknown characters and ragged rows', () => {
    expect(() => gridToRgba(['z'], { a: '#000000' })).toThrow();
    expect(() => gridToRgba(['aa', 'a'], { a: '#000000' })).toThrow();
  });
});

describe('helpers', () => {
  it('parses colours and rejects bad ones', () => {
    expect(hexToRgb('#102030')).toEqual([16, 32, 48]);
    expect(() => hexToRgb('red')).toThrow();
  });
  it('silhouette palette maps everything to one colour', () => {
    expect(silhouettePalette({ a: '#111111', b: '#222222' }, '#ffffff')).toEqual({
      a: '#ffffff',
      b: '#ffffff',
    });
  });
  it('places and scales without smoothing', () => {
    const one = gridToRgba(['a'], { a: '#0000ff' });
    const placed = placeOnCanvas(one, 3, 3, 1, 2);
    expect(placed.data[(2 * 3 + 1) * 4 + 3]).toBe(255);
    expect(placed.data[3]).toBe(0);
    const big = scaleNearest(one, 4);
    expect(big.width).toBe(4);
    expect(big.data[(3 * 4 + 3) * 4 + 2]).toBe(255);
  });
  it('Raster draws rects, masks and ellipses inside bounds only', () => {
    const r = new Raster(4, 4);
    r.rect(-1, -1, 2, 2, '#ffffff');
    r.mask(2, 2, ['#.', '.#'], '#ff0000');
    r.ellipse(0, 0, 4, 4, '#00ff00', '#0000ff');
    const a = (x: number, y: number): number => r.data[(y * 4 + x) * 4 + 3] ?? 0;
    expect(a(0, 0)).toBe(255);
    expect(a(0, 3)).toBe(0);
    expect(r.toRgba().width).toBe(4);
  });
});

describe('desaturate', () => {
  it('mixes with the luminance and keeps greys', () => {
    expect(desaturate({ a: '#ff0000', g: '#808080' }, 0.3)).toEqual({ a: '#c91717', g: '#808080' });
    expect(desaturate({ a: '#ff0000' }, 0)).toEqual({ a: '#ff0000' });
  });
});
