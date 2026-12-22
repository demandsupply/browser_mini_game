/** Pure pixel-art helpers: character grids and rasters to RGBA buffers (no DOM, no Phaser). */

export type Palette = Readonly<Record<string, string>>;

/** A tightly packed RGBA image (4 bytes per pixel, row-major). */
export interface Rgba {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray;
}

export type Rgb = readonly [number, number, number];

export function hexToRgb(hex: string): Rgb {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m?.[1]) throw new Error(`Invalid colour: ${hex}`);
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function createRgba(width: number, height: number): Rgba {
  return { width, height, data: new Uint8ClampedArray(width * height * 4) };
}

/** Converts a character grid to RGBA. `.` is transparent; unknown characters throw. */
export function gridToRgba(rows: readonly string[], palette: Palette): Rgba {
  const height = rows.length;
  const width = rows[0]?.length ?? 0;
  const img = createRgba(width, height);
  rows.forEach((row, y) => {
    if (row.length !== width) throw new Error(`Row ${y} has width ${row.length}, expected ${width}`);
    for (let x = 0; x < width; x++) {
      const ch = row.charAt(x);
      if (ch === '.') continue;
      const hex = palette[ch];
      if (hex === undefined) throw new Error(`Character "${ch}" is not in the palette`);
      const [r, g, b] = hexToRgb(hex);
      const i = (y * width + x) * 4;
      img.data[i] = r;
      img.data[i + 1] = g;
      img.data[i + 2] = b;
      img.data[i + 3] = 255;
    }
  });
  return img;
}

/** Palette where every colour is replaced by one (silhouette: hurt flash, ghosts). */
export function silhouettePalette(palette: Palette, colour: string): Palette {
  return Object.fromEntries(Object.keys(palette).map((k) => [k, colour]));
}

/** Mixes every colour with its luminance by `k` (0 = unchanged, 1 = grey): `c' = c + k (Y - c)`, `Y = 0.299R + 0.587G + 0.114B`. */
export function desaturate(palette: Palette, k: number): Palette {
  const hex = (n: number): string =>
    Math.round(Math.min(255, Math.max(0, n)))
      .toString(16)
      .padStart(2, '0');
  return Object.fromEntries(
    Object.entries(palette).map(([key, colour]) => {
      const [r, g, b] = hexToRgb(colour);
      const y = 0.299 * r + 0.587 * g + 0.114 * b;
      return [key, `#${hex(r + k * (y - r))}${hex(g + k * (y - g))}${hex(b + k * (y - b))}`];
    }),
  );
}

/** Copies `src` onto a new transparent canvas of the given size at an offset. */
export function placeOnCanvas(src: Rgba, width: number, height: number, ox: number, oy: number): Rgba {
  const out = createRgba(width, height);
  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) {
      const dx = x + ox;
      const dy = y + oy;
      if (dx < 0 || dy < 0 || dx >= width || dy >= height) continue;
      const s = (y * src.width + x) * 4;
      const d = (dy * width + dx) * 4;
      for (let k = 0; k < 4; k++) out.data[d + k] = src.data[s + k] ?? 0;
    }
  }
  return out;
}

/** Integer nearest-neighbour upscale (no smoothing). */
export function scaleNearest(src: Rgba, factor: number): Rgba {
  const out = createRgba(src.width * factor, src.height * factor);
  for (let y = 0; y < out.height; y++) {
    for (let x = 0; x < out.width; x++) {
      const s = (Math.floor(y / factor) * src.width + Math.floor(x / factor)) * 4;
      const d = (y * out.width + x) * 4;
      for (let k = 0; k < 4; k++) out.data[d + k] = src.data[s + k] ?? 0;
    }
  }
  return out;
}

/** Minimal drawing surface for procedural objects (filled rects and single pixels). */
export class Raster {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray;

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.data = new Uint8ClampedArray(width * height * 4);
  }

  pixel(x: number, y: number, colour: string): void {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    const [r, g, b] = hexToRgb(colour);
    const i = (y * this.width + x) * 4;
    this.data[i] = r;
    this.data[i + 1] = g;
    this.data[i + 2] = b;
    this.data[i + 3] = 255;
  }

  rect(x: number, y: number, w: number, h: number, colour: string): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.pixel(x + i, y + j, colour);
  }

  /** Makes a rectangle transparent again. */
  clear(x: number, y: number, w: number, h: number): void {
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const px = x + i;
        const py = y + j;
        if (px >= 0 && py >= 0 && px < this.width && py < this.height) {
          this.data[(py * this.width + px) * 4 + 3] = 0;
        }
      }
    }
  }

  /** Draws a character mask (`#` = set) at an offset. */
  mask(x: number, y: number, rows: readonly string[], colour: string): void {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) if (row.charAt(i) === '#') this.pixel(x + i, y + j, colour);
    });
  }

  /** Filled ellipse inscribed in the box, with a 1 px border. */
  ellipse(x: number, y: number, w: number, h: number, fill: string, border: string): void {
    const rx = w / 2;
    const ry = h / 2;
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const dx = (i + 0.5 - rx) / rx;
        const dy = (j + 0.5 - ry) / ry;
        const d = dx * dx + dy * dy;
        if (d > 1) continue;
        const ex = Math.max(rx - 1, 0.01);
        const ey = Math.max(ry - 1, 0.01);
        const inner = ((i + 0.5 - rx) / ex) ** 2 + ((j + 0.5 - ry) / ey) ** 2 <= 1;
        this.pixel(x + i, y + j, inner ? fill : border);
      }
    }
  }

  toRgba(): Rgba {
    return { width: this.width, height: this.height, data: this.data };
  }
}

/** Luminance of a 0xrrggbb colour as a grey colour (GDD 4.2, palette G). */
export function greyNumber(colour: number): number {
  const y = Math.round(
    0.299 * ((colour >> 16) & 255) + 0.587 * ((colour >> 8) & 255) + 0.114 * (colour & 255),
  );
  return (y << 16) | (y << 8) | y;
}
