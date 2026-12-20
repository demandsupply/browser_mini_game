import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gridToRgba } from './pixelart';
import { proceduralTextures } from './procedural';
import {
  ALL_ANIMS,
  ALL_SPRITE_FRAMES,
  BLOBBO_BASE,
  BLOBBO_FRAMES,
  BULLONE_BASE,
  BULLONE_FRAMES,
  BULLONE_PALETTE,
  MARCO_PORTRAIT,
  PIP_BASE,
  PIP_FRAMES,
  PIP_PALETTE,
  faviconFace,
  faviconFaceRows,
} from './sprites';

const gdd = readFileSync(resolve(import.meta.dirname, '../../docs/GDD.md'), 'utf8').split('\n');

/** The grid in the first code fence after the line containing `marker`. */
function gddGrid(marker: string): string[] {
  const start = gdd.findIndex((l) => l.includes(marker));
  expect(start).toBeGreaterThan(-1);
  const open = gdd.findIndex((l, i) => i > start && l.startsWith('```'));
  const close = gdd.findIndex((l, i) => i > open && l.startsWith('```'));
  return gdd.slice(open + 1, close);
}

function dims(frames: readonly (readonly string[])[], w: number, h: number): void {
  for (const f of frames) {
    expect(f).toHaveLength(h);
    for (const row of f) expect(row).toHaveLength(w);
  }
}

describe('sprite grids match the GDD', () => {
  it('pip_idle_0', () => {
    expect([...PIP_BASE]).toEqual(gddGrid('`pip_idle_0`'));
  });
  it('bullone_idle_0', () => {
    expect([...BULLONE_BASE]).toEqual(gddGrid('`bullone_idle_0`'));
  });
  it('Marco portrait', () => {
    expect([...MARCO_PORTRAIT]).toEqual(gddGrid('**16 × 16 px**'));
  });
  it('Blobbo', () => {
    expect([...BLOBBO_BASE]).toEqual(gddGrid('### 3.4 Blobbo'));
  });
});

describe('frame dimensions', () => {
  it('Pip 12 x 16', () => {
    dims(Object.values(PIP_FRAMES).flat(), 12, 16);
  });
  it('Bullone 24 x 32', () => {
    dims(Object.values(BULLONE_FRAMES).flat(), 24, 32);
  });
  it('Marco 16 x 16', () => {
    dims([MARCO_PORTRAIT], 16, 16);
  });
  it('Blobbo 12 x 10', () => {
    dims(Object.values(BLOBBO_FRAMES).flat(), 12, 10);
  });
});

describe('palettes and keys', () => {
  it('every character of every frame is in its palette (builds without throwing)', () => {
    for (const f of ALL_SPRITE_FRAMES) expect(() => gridToRgba(f.rows, f.palette)).not.toThrow();
  });
  it('frame keys are unique and animations point at existing frames', () => {
    const keys = ALL_SPRITE_FRAMES.map((f) => f.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const a of ALL_ANIMS) for (const k of a.frames) expect(keys).toContain(k);
  });
  it('frame counts follow the GDD', () => {
    const n = (k: string): number => PIP_FRAMES[k]?.length ?? 0;
    expect([n('idle'), n('walk'), n('jump'), n('fall'), n('look'), n('sad'), n('wave'), n('hurt')]).toEqual([
      2, 4, 1, 1, 2, 1, 2, 1,
    ]);
    expect(BULLONE_FRAMES.throw).toHaveLength(3);
    expect(BLOBBO_FRAMES.walk).toHaveLength(2);
  });
});

describe('derived frames', () => {
  it('Pip idle f1 shifts rows 0-14 down by one, feet unchanged', () => {
    const f = PIP_FRAMES.idle?.[1] ?? [];
    expect(f[0]).toBe('............');
    expect(f[1]).toBe(PIP_BASE[0]);
    expect(f[14]).toBe(PIP_BASE[13]);
    expect(f[15]).toBe(PIP_BASE[15]);
  });
  it('Pip walk f1 moves feet and flaps the scarf', () => {
    const f = PIP_FRAMES.walk?.[1] ?? [];
    expect(f[15]).toBe('...ff.fff...');
    expect(f[10]).toBe('ssyyyyyyyyyo');
    expect(f[11]).toBe('SSyyyyyyyyYo');
    expect(PIP_FRAMES.walk?.[2]?.[10]).toBe(PIP_BASE[10]);
  });
  it('Pip wave edits single cells', () => {
    expect(PIP_FRAMES.wave?.[0]?.[5]).toBe('oyyyywkywkyy');
    expect(PIP_FRAMES.wave?.[1]?.[3]).toBe('.oyyywwywwoy');
    expect(PIP_FRAMES.wave?.[1]?.[5]).toBe(PIP_BASE[5]);
  });
  it('Bullone idle f1 raises the crown by one row', () => {
    const f = BULLONE_FRAMES.idle?.[1] ?? [];
    expect(f[0]).toBe(BULLONE_BASE[1]);
    expect(f[3]).toBe('......cccccccccccc......');
    expect(f[4]).toBe(BULLONE_BASE[4]);
  });
  it('Bullone throw f1 raises the arm by 3 px', () => {
    const f = BULLONE_FRAMES.throw?.[1] ?? [];
    expect(f[17]?.slice(19)).toBe('.....');
    expect(f[14]?.slice(19)).toBe(BULLONE_BASE[17]?.slice(19));
  });
  it('Blobbo f1 shrinks row 8 and flattens row 9', () => {
    expect(BLOBBO_FRAMES.walk?.[1]?.[9]).toBe('..oooooooo..');
    expect(BLOBBO_FRAMES.walk?.[1]?.[8]).toBe('.oMMMMMMMMo.');
  });
});

describe('favicon face', () => {
  it('takes rows 0-8 and closes the eyes on rows 4-5', () => {
    expect(faviconFaceRows(false)).toHaveLength(9);
    expect(faviconFaceRows(true)[4]).toBe('oyyyyoyyyoyo');
    expect(faviconFaceRows(true)[5]).toBe('oyyyyoyyyoyo');
  });
  it('is 32 x 32', () => {
    const img = faviconFace(false);
    expect([img.width, img.height]).toEqual([32, 32]);
  });
});

describe('procedural textures', () => {
  it('have the GDD sizes', () => {
    const t = proceduralTextures();
    const size = (k: string): number[] => [t[k]?.width ?? 0, t[k]?.height ?? 0];
    expect(size('tile_ground_top')).toEqual([16, 16]);
    expect(size('tile_platform')).toEqual([16, 6]);
    expect(size('obj_coin_0')).toEqual([8, 8]);
    expect(size('obj_flag_0')).toEqual([16, 112]);
    expect(size('obj_note')).toEqual([10, 12]);
    expect(size('obj_door')).toEqual([16, 32]);
    expect(size('obj_key')).toEqual([12, 6]);
    expect(size('obj_keypad')).toEqual([12, 16]);
    expect(size('obj_pad_pressed')).toEqual([16, 2]);
    expect(size('bg_cloud')).toEqual([32, 16]);
  });
  it('terrain: grass on top, dirt below', () => {
    const g = proceduralTextures().tile_ground_top;
    if (!g) throw new Error('missing');
    const px = (x: number, y: number): string =>
      [0, 1, 2].map((k) => (g.data[(y * 16 + x) * 4 + k] ?? 0).toString(16).padStart(2, '0')).join('');
    expect(px(0, 0)).toBe('3cb043');
    expect(px(2, 3)).toBe('2a8a32');
    expect(px(0, 4)).toBe('8b5a2b');
  });
  it('Bullone palette keys exist (guards the projectile)', () => {
    expect(Object.keys(BULLONE_PALETTE)).toContain('G');
    expect(Object.keys(PIP_PALETTE)).toContain('f');
  });
});
