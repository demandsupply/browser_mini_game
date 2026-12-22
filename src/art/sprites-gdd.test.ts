import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { hexToRgb, gridToRgba } from './pixelart';
import {
  ALL_ANIMS,
  ALL_SPRITE_FRAMES,
  BLOBBO_PALETTE,
  BULLONE_BASE,
  BULLONE_FRAMES,
  BULLONE_PALETTE,
  BULLONE_PROJECTILE,
  BULLONE_PROJECTILE_OFFSET,
  BULLONE_BOW_ANGLES,
  MARCO_PALETTE,
  PIP_BASE,
  PIP_FRAMES,
  PIP_HURT_PALETTE,
  PIP_PALETTE,
} from './sprites';
import { allTextureImages } from '../render/textures';

const gdd = readFileSync(resolve(import.meta.dirname, '../../docs/GDD.md'), 'utf8').split('\n');

/** Palette from the first markdown table (rows `| \`c\` | \`#rrggbb\``) after the line containing `marker`. */
function gddPalette(marker: string): Record<string, string> {
  const start = gdd.findIndex((l) => l.includes(marker));
  expect(start).toBeGreaterThan(-1);
  const out: Record<string, string> = {};
  let seen = false;
  for (let i = start + 1; i < gdd.length; i++) {
    const line = gdd[i] ?? '';
    const m = /^\|\s*`(.)`\s*\|\s*`(#[0-9a-fA-F]{6})`/.exec(line);
    if (m?.[1] && m[2]) {
      out[m[1]] = m[2];
      seen = true;
    } else if (seen && !line.startsWith('|')) break;
  }
  return out;
}

describe('palettes match the GDD tables', () => {
  it('Pip', () => {
    const p = gddPalette('Palette di Pip');
    expect(Object.keys(p)).toHaveLength(9);
    expect(PIP_PALETTE).toEqual(p);
  });
  it('Re Bullone', () => {
    const p = gddPalette('Palette di Re Bullone');
    expect(Object.keys(p).length).toBeGreaterThan(8);
    expect(BULLONE_PALETTE).toEqual(p);
  });
  it('Marco portrait', () => {
    const p = gddPalette('autoritratto pixel art');
    expect(Object.keys(p).length).toBeGreaterThan(5);
    expect(MARCO_PALETTE).toEqual(p);
  });
  it('Blobbo', () => {
    const p = gddPalette('### 3.4 Blobbo');
    expect(Object.keys(p)).toHaveLength(5);
    expect(BLOBBO_PALETTE).toEqual(p);
  });
});

describe('pixels of the rendered base frames', () => {
  it('Pip outline pixel is #2b1d0e and fully opaque; corner is transparent', () => {
    const img = gridToRgba(PIP_BASE, PIP_PALETTE);
    expect([img.width, img.height]).toEqual([12, 16]);
    expect(img.data[3]).toBe(0);
    const row = PIP_BASE.findIndex((r) => r.includes('o'));
    const x = PIP_BASE[row]?.indexOf('o') ?? 0;
    const i = (row * 12 + x) * 4;
    expect([...img.data.slice(i, i + 4)]).toEqual([...hexToRgb('#2b1d0e'), 255]);
  });
  it('hurt frame is a pure white silhouette with the same shape as the base', () => {
    const base = gridToRgba(PIP_BASE, PIP_PALETTE);
    const hurt = gridToRgba(PIP_FRAMES.hurt?.[0] ?? [], PIP_HURT_PALETTE);
    let opaque = 0;
    for (let i = 0; i < base.data.length; i += 4) {
      expect(hurt.data[i + 3]).toBe(base.data[i + 3]);
      if (hurt.data[i + 3] === 255) {
        opaque++;
        expect([hurt.data[i], hurt.data[i + 1], hurt.data[i + 2]]).toEqual([255, 255, 255]);
      }
    }
    expect(opaque).toBeGreaterThan(60);
  });
});

describe('Bullone frames (GDD 3.2)', () => {
  it('talk f1 opens the mouth on row 12 only', () => {
    const f = BULLONE_FRAMES.talk?.[1] ?? [];
    expect(f[12]).toBe('.ohggmmmgkkkkggmmmgggGo.');
    expect(f.filter((r, i) => r !== BULLONE_BASE[i])).toHaveLength(1);
  });
  it('angry changes exactly rows 6 and 8', () => {
    const f = BULLONE_FRAMES.angry?.[0] ?? [];
    expect(f[6]).toBe('..ohggooogggggggooogGo..');
    expect(f[8]).toBe('.ohgggwwkggggggkwwggGGo.');
    expect(f.flatMap((r, i) => (r !== BULLONE_BASE[i] ? [i] : []))).toEqual([6, 8]);
  });
  it('tired changes exactly rows 7 and 8', () => {
    const f = BULLONE_FRAMES.tired?.[0] ?? [];
    expect(f[7]).toBe('..ohgggggggggggggggGGo..');
    expect(f[8]).toBe('.ohgggoooggggggoooggGGo.');
    expect(f.flatMap((r, i) => (r !== BULLONE_BASE[i] ? [i] : []))).toEqual([7, 8]);
  });
  it('throw f1 and f2 are equal; arm cells moved up by 3 rows', () => {
    const t = BULLONE_FRAMES.throw ?? [];
    expect(t[2]).toEqual(t[1]);
    expect(t[0]).toEqual([...BULLONE_BASE]);
    for (let r = 17; r <= 19; r++) {
      for (let c = 19; c < 24; c++) {
        const ch = BULLONE_BASE[r]?.charAt(c) ?? '.';
        if (ch !== '.') expect(t[1]?.[r - 3]?.charAt(c)).toBe(ch);
      }
    }
    expect(t[1]?.[19]?.slice(19)).toBe('.....');
  });
  it('projectile is 8 x 8 at (16, -6); bow angles are 0, 15, 30', () => {
    expect(BULLONE_PROJECTILE).toHaveLength(8);
    for (const r of BULLONE_PROJECTILE) expect(r).toHaveLength(8);
    expect(BULLONE_PROJECTILE_OFFSET).toEqual({ x: 16, y: -6 });
    expect([...BULLONE_BOW_ANGLES]).toEqual([0, 15, 30]);
  });
});

describe('Pip frames (GDD 3.1)', () => {
  it('jump looks up (pupils only on row 4), fall looks down (row 5)', () => {
    const jump = PIP_FRAMES.jump?.[0] ?? [];
    const fall = PIP_FRAMES.fall?.[0] ?? [];
    expect(jump[4]).toContain('k');
    expect(jump[5]).not.toContain('k');
    expect(fall[5]).toContain('k');
    expect(fall[4]).not.toContain('k');
    expect(jump[15]).toBe('...ff..ff...');
    expect(fall[15]).toBe('..f......f..');
  });
  it('look f0 has big frontal eyes, f1 drops the cheeks on row 6', () => {
    const l = PIP_FRAMES.look ?? [];
    expect(l[0]?.slice(3, 6)).toEqual(['.oywwwyywwwo', 'oyywkwyywkwo', 'oyywwwyywwwo']);
    expect(l[1]?.[6]).toBe('oyyyyyyyyyyo');
    expect(l[0]?.[6]).toBe(PIP_BASE[6]);
  });
  it('sad has eyelids on row 4', () => {
    expect(PIP_FRAMES.sad?.[0]?.[3]).toBe('.oyyyyyyyyyo');
    expect(PIP_FRAMES.sad?.[0]?.[4]).toBe('oyyyyoyyyoyo');
  });
});

describe('animation definitions', () => {
  const anim = (sprite: string, name: string) =>
    ALL_ANIMS.find((a) => a.sprite === sprite && a.name === name);
  it('fps and loop follow the GDD tables', () => {
    const expected: [string, string, number, boolean][] = [
      ['pip', 'idle', 2, true],
      ['pip', 'walk', 10, true],
      ['pip', 'look', 4, true],
      ['pip', 'wave', 3, true],
      ['bullone', 'idle', 1.5, true],
      ['bullone', 'talk', 6, true],
      ['bullone', 'throw', 8, false],
      ['blobbo', 'walk', 4, true],
    ];
    for (const [s, n, fps, loop] of expected) {
      const a = anim(s, n);
      expect(a, `${s}_${n}`).toBeDefined();
      expect(a?.fps).toBe(fps);
      expect(a?.loop).toBe(loop);
    }
  });
});

describe('texture set', () => {
  it('every sprite frame yields a texture of its grid size with visible pixels', () => {
    const imgs = allTextureImages();
    for (const f of ALL_SPRITE_FRAMES) {
      const img = imgs.get(f.key);
      expect(img, f.key).toBeDefined();
      expect([img?.width, img?.height]).toEqual([f.rows[0]?.length, f.rows.length]);
      expect(
        img?.data.some((v, i) => i % 4 === 3 && v > 0),
        f.key,
      ).toBe(true);
    }
  });
  it('contains the characters and procedural objects under stable keys', () => {
    const keys = [...allTextureImages().keys()];
    for (const k of [
      'pip_idle_0',
      'bullone_throw_2',
      'blobbo_walk_1',
      'marco_portrait',
      'tile_ground_top',
      'obj_coin_0',
    ])
      expect(keys).toContain(k);
  });
});

describe('animation frame counts from GDD 3 tables', () => {
  /** Rows `| \`name\` ... | N | ...` of the animation table that follows the first line containing `marker`. */
  function counts(from: number): Record<string, number> {
    const out: Record<string, number> = {};
    for (let i = from; i < gdd.length; i++) {
      const m = /^\|\s*`(\w+)`[^|]*\|\s*(\d+)\s*\|/.exec(gdd[i] ?? '');
      if (m?.[1] && m[2]) out[m[1]] = Number(m[2]);
      else if (Object.keys(out).length > 0 && !(gdd[i] ?? '').startsWith('|')) break;
    }
    return out;
  }
  const tableAfter = (heading: string): number => gdd.findIndex((l) => l.startsWith(heading));
  it('Pip and Re Bullone have the frames listed in the GDD', () => {
    const pip = counts(gdd.findIndex((l) => l.startsWith('Animazioni (tutti i fotogrammi')));
    expect(Object.keys(pip).length).toBeGreaterThanOrEqual(8);
    for (const [n, c] of Object.entries(pip))
      expect(ALL_ANIMS.find((a) => a.sprite === 'pip' && a.name === n)?.frames, n).toHaveLength(c);
    const bStart = tableAfter('### 3.2');
    const bul = counts(gdd.findIndex((l, i) => i > bStart && l.startsWith('| Animazione')));
    expect(Object.keys(bul).length).toBeGreaterThanOrEqual(6);
    // `bow` is a rotation of the sprite, not a drawn frame (GDD 3.2).
    expect(BULLONE_BOW_ANGLES).toHaveLength(bul.bow ?? 0);
    for (const [n, c] of Object.entries(bul).filter(([n]) => n !== 'bow'))
      expect(ALL_ANIMS.find((a) => a.sprite === 'bullone' && a.name === n)?.frames, n).toHaveLength(c);
  });
  it('Blobbo walk has 2 frames', () => {
    expect(ALL_ANIMS.find((a) => a.sprite === 'blobbo' && a.name === 'walk')?.frames).toHaveLength(2);
  });
});
