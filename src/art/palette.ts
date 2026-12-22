/** Palette per phase (GDD 4.2) and the recolouring of the generated tiles. Pure: no DOM, no Phaser. */
import { LEVEL_SKY } from '../config';
import { hexToRgb } from './pixelart';
import type { Rgba } from './pixelart';

export type PhaseId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';

export interface PhasePalette {
  readonly id: PhaseId;
  /** Background colour (0xrrggbb). */
  readonly sky: number;
  /** Grass / ground surface and soil / bricks colours (hex), when the phase redefines them. */
  readonly grass?: string;
  readonly soil?: string;
  readonly brick?: string;
  /** Saturation kept on the colours that the phase does not redefine (1 = unchanged). */
  readonly saturation: number;
}

export const PHASES: Readonly<Record<PhaseId, PhasePalette>> = {
  A: { id: 'A', sky: 0x6ec6ff, saturation: 1 },
  B: { id: 'B', sky: 0x7fb8d9, saturation: 0.85 },
  C: { id: 'C', sky: 0x4a4e69, grass: '#6b705c', soil: '#3d3a33', saturation: 0.45 },
  D: { id: 'D', sky: 0x0b0f14, saturation: 1 },
  E: { id: 'E', sky: 0x1a0f14, grass: '#3b1f2b', soil: '#3b1f2b', brick: '#5a2d3c', saturation: 0.5 },
  F: { id: 'F', sky: 0xf4f1ea, grass: '#c8c3b8', soil: '#f4f1ea', brick: '#c8c3b8', saturation: 0 },
  G: { id: 'G', sky: 0x6ec6ff, saturation: 0 },
};

/** Phase of a level (0 = menu, 11 = post-game). */
export function phaseOfLevel(level: number): PhaseId {
  if (level <= 1) return 'A';
  if (level <= 4) return 'B';
  if (level <= 7) return 'C';
  if (level === 8) return 'D';
  if (level === 9) return 'E';
  if (level === 10) return 'F';
  return 'G';
}

/** Active palette of a level; the sky always comes from `LEVEL_SKY`. */
export function paletteOfLevel(level: number): PhasePalette {
  const p = PHASES[phaseOfLevel(level)];
  return { ...p, sky: LEVEL_SKY[level] ?? p.sky };
}

const GRASS_COLOURS = ['#3cb043', '#2a8a32'];
const SOIL_COLOURS = ['#8b5a2b', '#5e3b1a'];
const BRICK_COLOURS = ['#f4a261', '#9c5b2e'];

/** Phases that get their own tile textures (suffix `@<phase>` on the key). */
export const RECOLOURED_PHASES: readonly PhaseId[] = ['B', 'C', 'E', 'F'];

/** Keys of the procedural textures that depend on the phase. */
export function isPhaseTexture(key: string): boolean {
  return key.startsWith('tile_') || key === 'bg_cloud';
}

export function phaseTextureKey(key: string, level: number): string {
  const ph = phaseOfLevel(level);
  return RECOLOURED_PHASES.includes(ph) && isPhaseTexture(key) ? `${key}@${ph}` : key;
}

/** Recolours a raster: phase colours replace the base ones, the rest is desaturated. */
export function recolour(img: Rgba, phase: PhasePalette): Rgba {
  const data = new Uint8ClampedArray(img.data);
  const swap = (hex: string, list: readonly string[], to?: string): number[] | null =>
    to !== undefined && list.includes(hex) ? [...hexToRgb(to)] : null;
  for (let i = 0; i < data.length; i += 4) {
    if ((data[i + 3] ?? 0) === 0) continue;
    const r = data[i] ?? 0;
    const g = data[i + 1] ?? 0;
    const b = data[i + 2] ?? 0;
    const hex = `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
    let out = swap(hex, GRASS_COLOURS, phase.grass) ?? swap(hex, SOIL_COLOURS, phase.soil);
    out ??= swap(hex, BRICK_COLOURS, phase.brick);
    if (!out) {
      const y = 0.299 * r + 0.587 * g + 0.114 * b;
      const k = 1 - phase.saturation;
      out = [r + k * (y - r), g + k * (y - g), b + k * (y - b)];
    }
    data[i] = out[0] ?? 0;
    data[i + 1] = out[1] ?? 0;
    data[i + 2] = out[2] ?? 0;
  }
  return { width: img.width, height: img.height, data };
}
