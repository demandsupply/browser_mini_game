import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { LEVEL_SKY } from '../config';
import {
  PHASES,
  RECOLOURED_PHASES,
  paletteOfLevel,
  phaseOfLevel,
  phaseTextureKey,
  recolour,
} from './palette';
import { brick, cloud, ground } from './procedural';
import { allTextureImages } from '../render/textures';

const gdd = readFileSync(resolve(import.meta.dirname, '../../docs/GDD.md'), 'utf8');

function hexAt(img: { width: number; data: Uint8ClampedArray }, x: number, y: number): string {
  return [0, 1, 2]
    .map((k) => (img.data[(y * img.width + x) * 4 + k] ?? 0).toString(16).padStart(2, '0'))
    .join('');
}

describe('recolour', () => {
  it('phase A leaves the ground untouched', () => {
    const base = ground(true);
    expect([...recolour(base, PHASES.A).data]).toEqual([...base.data]);
  });
  it('does not mutate the source and keeps alpha', () => {
    const base = cloud();
    const copy = [...base.data];
    const out = recolour(base, PHASES.F);
    expect([...base.data]).toEqual(copy);
    for (let i = 3; i < base.data.length; i += 4) expect(out.data[i]).toBe(base.data[i]);
  });
  it('phase F turns every opaque pixel of a cloud into a grey (r = g = b)', () => {
    const out = recolour(cloud(), PHASES.F);
    let seen = 0;
    for (let i = 0; i < out.data.length; i += 4) {
      if (out.data[i + 3] === 0) continue;
      seen++;
      expect(Math.abs((out.data[i] ?? 0) - (out.data[i + 1] ?? 0))).toBeLessThanOrEqual(1);
      expect(Math.abs((out.data[i + 1] ?? 0) - (out.data[i + 2] ?? 0))).toBeLessThanOrEqual(1);
    }
    expect(seen).toBeGreaterThan(0);
  });
  it('phase E replaces the brick colours with the bordeaux ones and phase C desaturates', () => {
    const b = brick();
    const e = recolour(b, PHASES.E);
    const colours = new Set<string>();
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) colours.add(hexAt(e, x, y));
    expect(colours.has('5a2d3c')).toBe(true);
    expect(colours.has('f4a261')).toBe(false);
    const c = recolour(b, PHASES.C);
    expect(hexAt(c, 0, 0)).not.toBe(hexAt(b, 0, 0));
  });
});

describe('levels and phases', () => {
  it('every level 0-10 has a sky colour and it equals the phase sky', () => {
    for (let l = 0; l <= 10; l++) {
      expect(LEVEL_SKY[l], `level ${String(l)}`).toBeDefined();
      expect(paletteOfLevel(l).sky).toBe(PHASES[phaseOfLevel(l)].sky);
    }
  });
  it('each recoloured phase has a texture variant for every phase-dependent texture', () => {
    const all = allTextureImages();
    const bases = [...all.keys()].filter((k) => k.startsWith('tile_') && !k.includes('@'));
    expect(bases.length).toBeGreaterThan(3);
    for (const ph of RECOLOURED_PHASES)
      for (const k of bases) expect(all.has(`${k}@${ph}`), `${k}@${ph}`).toBe(true);
  });
  it('phase variants differ from the base texture', () => {
    const all = allTextureImages();
    const a = all.get('tile_ground_top');
    const f = all.get('tile_ground_top@F');
    expect([...(a?.data ?? [])]).not.toEqual([...(f?.data ?? [])]);
  });
  it('levels 0-1 and the post-game keep the base keys', () => {
    expect(phaseTextureKey('tile_brick', 0)).toBe('tile_brick');
    expect(phaseTextureKey('tile_brick', 1)).toBe('tile_brick');
    expect(phaseTextureKey('tile_brick', 8)).toBe('tile_brick');
    expect(phaseTextureKey('tile_brick', 9)).toBe('tile_brick@E');
    expect(phaseTextureKey('tile_brick', 10)).toBe('tile_brick@F');
  });
  it('the GDD still declares the phase C ground colours used by the palette', () => {
    expect(gdd).toContain('#6b705c');
    expect(gdd).toContain('#3d3a33');
  });
});
