import type { Page } from '@playwright/test';

export interface ImageStats {
  width: number;
  height: number;
  /** Standard deviation of the luminance (0-255). */
  lumaStd: number;
  /** Colours (0xrrggbb) at the requested points. */
  pixels: number[];
}

/** Decodes a PNG inside the page (no image library in node) and returns its stats and some pixels. */
export function analysePng(
  page: Page,
  png: Buffer,
  points: readonly { x: number; y: number }[],
): Promise<ImageStats> {
  return page.evaluate(
    async ([b64, pts]) => {
      const bytes = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
      const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
      const canvas = new OffscreenCanvas(bmp.width, bmp.height);
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('no 2d context');
      ctx.drawImage(bmp, 0, 0);
      const data = ctx.getImageData(0, 0, bmp.width, bmp.height).data;
      let sum = 0;
      let sumSq = 0;
      const n = bmp.width * bmp.height;
      for (let i = 0; i < n; i++) {
        const l =
          0.2126 * (data[i * 4] ?? 0) + 0.7152 * (data[i * 4 + 1] ?? 0) + 0.0722 * (data[i * 4 + 2] ?? 0);
        sum += l;
        sumSq += l * l;
      }
      const mean = sum / n;
      const pixels = (pts as { x: number; y: number }[]).map(({ x, y }) => {
        const i = (y * bmp.width + x) * 4;
        return ((data[i] ?? 0) << 16) | ((data[i + 1] ?? 0) << 8) | (data[i + 2] ?? 0);
      });
      return {
        width: bmp.width,
        height: bmp.height,
        lumaStd: Math.sqrt(Math.max(0, sumSq / n - mean * mean)),
        pixels,
      };
    },
    [png.toString('base64'), points] as const,
  );
}

function toLab(rgb: number): [number, number, number] {
  const lin = (v: number): number => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const r = lin((rgb >> 16) & 255);
  const g = lin((rgb >> 8) & 255);
  const b = lin(rgb & 255);
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t: number): number => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}

/** CIE76 colour difference between two 0xrrggbb colours (D65). */
export function deltaE76(a: number, b: number): number {
  const [l1, a1, b1] = toLab(a);
  const [l2, a2, b2] = toLab(b);
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

export const hexToNumber = (hex: string): number => parseInt(hex.replace('#', ''), 16);
