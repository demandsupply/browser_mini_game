/** Objects and tiles drawn with primitives (GDD 3.5). Pure: returns RGBA rasters, no DOM. */
import { Raster } from './pixelart';
import type { Rgba } from './pixelart';

const GRASS = '#3cb043';
const GRASS_DARK = '#2a8a32';
const DIRT = '#8b5a2b';
const DIRT_DOT = '#5e3b1a';
const GOLD = '#ffd700';
const GOLD_DARK = '#b8860b';
const YELLOW = '#ffcc4d';

const QUESTION = ['.###.', '#...#', '....#', '..##.', '..#..', '.....', '..#..'];

export function ground(topOpen: boolean): Rgba {
  const r = new Raster(16, 16);
  if (!topOpen) {
    r.rect(0, 0, 16, 16, DIRT);
  } else {
    r.rect(0, 0, 16, 4, GRASS);
    for (const x of [2, 7, 11, 14]) r.pixel(x, 3, GRASS_DARK);
    r.rect(0, 4, 16, 12, DIRT);
  }
  for (const [x, y] of [
    [3, 7],
    [10, 5],
    [6, 12],
    [13, 11],
  ] as const) {
    r.rect(x, y, 2, 2, DIRT_DOT);
  }
  return r.toRgba();
}

function brickBase(): Raster {
  const r = new Raster(16, 16);
  r.rect(0, 0, 16, 16, '#f4a261');
  r.rect(0, 0, 16, 1, '#9c5b2e');
  r.rect(0, 8, 16, 1, '#9c5b2e');
  r.rect(0, 0, 1, 8, '#9c5b2e');
  r.rect(8, 8, 1, 8, '#9c5b2e');
  return r;
}

export function brick(): Rgba {
  return brickBase().toRgba();
}

export function crumblingTile(): Rgba {
  const r = brickBase();
  r.mask(3, 2, ['#...', '##..', '.#..', '.###', '...#'], DIRT_DOT);
  r.mask(10, 9, ['..#', '.#.', '##.', '#..', '#..'], DIRT_DOT);
  return r.toRgba();
}

export function coinBlock(used: boolean): Rgba {
  const r = new Raster(16, 16);
  if (used) {
    r.rect(0, 0, 16, 16, '#8a6d3b');
    return r.toRgba();
  }
  r.rect(0, 0, 16, 16, '#9c6b00');
  r.rect(1, 1, 14, 14, YELLOW);
  r.mask(5, 4, QUESTION, '#ffffff');
  return r.toRgba();
}

export function platform(): Rgba {
  const r = new Raster(16, 6);
  r.rect(0, 0, 16, 6, '#c68642');
  r.rect(0, 0, 16, 1, '#e0a96d');
  return r.toRgba();
}

/** Coin frame widths (GDD 3.5): 8, 6, 2, 6. */
export const COIN_WIDTHS: readonly number[] = [8, 6, 2, 6];

export function coin(frame: number): Rgba {
  const w = COIN_WIDTHS[frame] ?? 8;
  const r = new Raster(8, 8);
  r.ellipse((8 - w) / 2, 0, w, 8, GOLD, GOLD_DARK);
  return r.toRgba();
}

/** Flag: 16 x 112, pole from the `F` cell upwards (96 px), ball on top, waving cloth (2 frames). */
export function flag(frame: number): Rgba {
  const r = new Raster(16, 112);
  r.rect(1, 16, 2, 96, '#dddddd');
  r.rect(0, 12, 4, 4, GOLD);
  const wave = frame % 2;
  for (let j = 0; j < 10; j++) {
    const half = j < 5 ? j : 9 - j;
    const len = Math.min(12, 12 - Math.abs(4 - half) * 2 - (wave === 1 && j % 2 === 1 ? 1 : 0));
    r.rect(3, 18 + j, Math.max(len, 1), 1, '#e63946');
  }
  return r.toRgba();
}

export function checkpoint(active: boolean): Rgba {
  const r = new Raster(16, 16);
  r.rect(3, 4, 2, 12, '#dddddd');
  r.rect(5, 4, 6, 4, active ? '#ffd23f' : '#2ec4b6');
  return r.toRgba();
}

export function note(): Rgba {
  const r = new Raster(10, 12);
  r.rect(0, 0, 10, 12, '#fdf6e3');
  r.rect(7, 0, 3, 3, '#e8dcc0');
  for (const y of [5, 7, 9]) r.rect(2, y, 6, 1, '#8a8a8a');
  return r.toRgba();
}

export function door(open: boolean, locked: boolean): Rgba {
  const r = new Raster(16, 32);
  r.rect(0, 0, 16, 32, '#3d2b1f');
  r.rect(2, 2, 12, 30, open ? '#000000' : '#7a5230');
  if (!open) r.rect(7, 2, 2, 30, '#3d2b1f');
  if (locked && !open) r.rect(5, 15, 6, 6, YELLOW);
  return r.toRgba();
}

export function key(): Rgba {
  const r = new Raster(12, 6);
  r.rect(0, 0, 6, 6, YELLOW);
  r.clear(2, 2, 2, 2);
  r.rect(6, 2, 6, 2, YELLOW);
  r.rect(9, 4, 1, 2, YELLOW);
  r.rect(11, 4, 1, 2, YELLOW);
  return r.toRgba();
}

function closedEye(r: Raster, ox: number, oy: number): void {
  r.rect(ox + 1, oy, 4, 1, '#1a1a1a');
  r.pixel(ox, oy + 1, '#1a1a1a');
  r.pixel(ox + 5, oy + 1, '#1a1a1a');
}

export function gate(shy = false): Rgba {
  const r = new Raster(16, 16);
  for (let x = 0; x < 16; x += 4) r.rect(x, 0, 2, 16, '#5f6b78');
  r.rect(0, 0, 16, 2, '#5f6b78');
  if (shy) closedEye(r, 5, 7);
  return r.toRgba();
}

export function shyBridge(): Rgba {
  const r = new Raster(16, 6);
  r.rect(0, 0, 16, 6, '#c68642');
  r.rect(0, 0, 16, 1, '#e0a96d');
  closedEye(r, 5, 2);
  return r.toRgba();
}

export function pipe(mouth: boolean): Rgba {
  const r = new Raster(16, 16);
  const x = mouth ? 0 : 2;
  const w = mouth ? 16 : 12;
  r.rect(x, 0, w, 16, '#0d4f49');
  r.rect(x + 2, 0, w - 4, 16, '#1b8a80');
  return r.toRgba();
}

export function keypad(): Rgba {
  const r = new Raster(12, 16);
  r.rect(0, 0, 12, 16, '#3a3a46');
  r.rect(2, 2, 8, 3, '#7fdbca');
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) r.rect(2 + i * 3, 7 + j * 3, 2, 2, '#c8c8c8');
  return r.toRgba();
}

export function pad(pressed: boolean): Rgba {
  const r = new Raster(16, pressed ? 2 : 4);
  r.rect(0, 0, 16, pressed ? 2 : 4, pressed ? '#2ec4b6' : '#7a7a8c');
  return r.toRgba();
}

export function sign(): Rgba {
  const r = new Raster(16, 16);
  r.rect(7, 8, 2, 8, '#7a4a2a');
  r.rect(1, 0, 14, 8, '#c68642');
  for (const y of [1, 3, 5]) r.rect(3, y, 10, 1, DIRT_DOT);
  return r.toRgba();
}

export function cloud(): Rgba {
  const r = new Raster(32, 16);
  r.ellipse(2, 5, 14, 11, '#ffffff', '#ffffff');
  r.ellipse(9, 0, 16, 16, '#ffffff', '#ffffff');
  r.ellipse(18, 5, 13, 11, '#ffffff', '#ffffff');
  return r.toRgba();
}

/** Every procedural texture, by key. */
export function proceduralTextures(): Readonly<Record<string, Rgba>> {
  const out: Record<string, Rgba> = {
    tile_ground_top: ground(true),
    tile_ground_fill: ground(false),
    tile_brick: brick(),
    tile_crumbling: crumblingTile(),
    tile_coinblock: coinBlock(false),
    tile_coinblock_used: coinBlock(true),
    tile_platform: platform(),
    tile_platform_shy: shyBridge(),
    obj_checkpoint_off: checkpoint(false),
    obj_checkpoint_on: checkpoint(true),
    obj_note: note(),
    obj_door: door(false, false),
    obj_door_open: door(true, false),
    obj_door_locked: door(false, true),
    obj_key: key(),
    obj_gate: gate(),
    obj_gate_shy: gate(true),
    obj_pipe: pipe(false),
    obj_pipe_mouth: pipe(true),
    obj_keypad: keypad(),
    obj_pad: pad(false),
    obj_pad_pressed: pad(true),
    obj_sign: sign(),
    bg_cloud: cloud(),
  };
  COIN_WIDTHS.forEach((_, i) => (out[`obj_coin_${i}`] = coin(i)));
  for (let i = 0; i < 2; i++) out[`obj_flag_${i}`] = flag(i);
  return out;
}
