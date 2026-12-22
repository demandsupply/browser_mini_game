import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PHASES, paletteOfLevel, phaseOfLevel, phaseTextureKey, recolour } from './palette';
import { ground } from './procedural';
import { allTextureImages } from '../render/textures';

const gdd = readFileSync(resolve(import.meta.dirname, '../../docs/GDD.md'), 'utf8').split('\n');

/** Background colour of each phase letter from the GDD 4.2 table (first hex of the "Sfondo" column). */
function gddSky(): Record<string, number> {
  const start = gdd.findIndex((l) => l.startsWith('### 4.2'));
  const out: Record<string, number> = {};
  for (let i = start; i < start + 14; i++) {
    const m = /^\|\s*([A-G])\s*[—-][^|]*\|[^|]*\|\s*[^|`]*`#([0-9a-f]{6})`/i.exec(gdd[i] ?? '');
    if (m?.[1] && m[2]) out[m[1]] = parseInt(m[2], 16);
  }
  return out;
}

describe('palette per phase (GDD 4.2)', () => {
  const sky = gddSky();
  it('reads the five phases with a sky colour from the GDD', () => {
    expect(Object.keys(sky).sort()).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
  });
  it('the active palette of each level is the one of its phase', () => {
    const expected: [number, string][] = [
      [0, 'A'],
      [1, 'A'],
      [2, 'B'],
      [3, 'B'],
      [4, 'B'],
      [5, 'C'],
      [6, 'C'],
      [7, 'C'],
      [8, 'D'],
      [9, 'E'],
      [10, 'F'],
    ];
    for (const [level, phase] of expected) {
      expect(phaseOfLevel(level)).toBe(phase);
      expect(paletteOfLevel(level).sky, `level ${String(level)}`).toBe(sky[phase]);
      expect(PHASES[phase as 'A'].sky).toBe(sky[phase]);
    }
  });
  it('post-game is phase G', () => {
    expect(phaseOfLevel(11)).toBe('G');
  });
  it('recolours terrain with the phase colours', () => {
    const img = recolour(ground(true), PHASES.C);
    const px = (x: number, y: number): string =>
      [0, 1, 2].map((k) => (img.data[(y * 16 + x) * 4 + k] ?? 0).toString(16).padStart(2, '0')).join('');
    expect(px(0, 0)).toBe('6b705c');
    expect(px(0, 15)).toBe('3d3a33');
  });
  it('phase variants exist as textures and keys map to them', () => {
    const all = allTextureImages();
    expect(all.has('tile_ground_top@C')).toBe(true);
    expect(phaseTextureKey('tile_ground_top', 6)).toBe('tile_ground_top@C');
    expect(phaseTextureKey('tile_ground_top', 1)).toBe('tile_ground_top');
    expect(phaseTextureKey('obj_key', 6)).toBe('obj_key');
    for (const k of ['tile_brick', 'tile_platform', 'bg_cloud', 'tile_crumbling', 'tile_coinblock_used'])
      for (const lvl of [2, 5, 9, 10]) expect(all.has(phaseTextureKey(k, lvl))).toBe(true);
  });
});
