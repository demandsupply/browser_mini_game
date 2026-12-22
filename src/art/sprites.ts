/** Character sprites (GDD 3.1-3.4): grids copied from the GDD and derived frames. */
import { LEVEL10 } from '../config';
import { desaturate, gridToRgba, placeOnCanvas, scaleNearest, silhouettePalette } from './pixelart';
import type { Palette, Rgba } from './pixelart';

export interface SpriteFrame {
  /** Texture key, e.g. `pip_walk_1`. */
  readonly key: string;
  readonly rows: readonly string[];
  readonly palette: Palette;
}

export interface AnimDef {
  readonly name: string;
  readonly frames: readonly string[];
  /** Frames per second; 0 for single-frame animations. */
  readonly fps: number;
  readonly loop: boolean;
}

export const PIP_PALETTE: Palette = {
  o: '#2b1d0e',
  y: '#ffd23f',
  Y: '#e0a526',
  w: '#ffffff',
  k: '#1a1a1a',
  p: '#ff8fa3',
  s: '#2ec4b6',
  S: '#1b8a80',
  f: '#7a4a2a',
};

export const PIP_BASE: readonly string[] = [
  '....oooo....',
  '..ooyyyyoo..',
  '.oyyyyyyyyo.',
  '.oyyywwywwo.',
  'oyyyywkywkyo',
  'oyyyywkywkyo',
  'oyyypyyyyypo',
  'oyyyyyyooyyo',
  'osssssssssso',
  'oSSSSSSSSSSo',
  'osyyyyyyyyyo',
  'sSyyyyyyyyYo',
  '.oyyyyyyyYYo',
  '.oYyyyyyyYo.',
  '..oooooooo..',
  '..fff..fff..',
];

export const BULLONE_PALETTE: Palette = {
  o: '#1b1b24',
  g: '#9aa5b1',
  G: '#5f6b78',
  h: '#d9e2ec',
  c: '#ffcc4d',
  C: '#c9922e',
  r: '#c0392b',
  R: '#7d2219',
  w: '#ffffff',
  k: '#111111',
  m: '#3b2a20',
};

export const BULLONE_BASE: readonly string[] = [
  '......c....cc....c......',
  '......cc..cCCc..cc......',
  '......cccccccccccc......',
  '......CCCCCCCCCCCC......',
  '....oooooooooooooooo....',
  '...ohhhhhhhhhhhhhhggo...',
  '..ohgggggggggggggggGGo..',
  '..ohggwwwggggggwwwgGGo..',
  '.ohgggwkwggggggwkwggGGo.',
  '.ohgggwwwggggggwwwggGGo.',
  '.ohggggggggggggggggggGo.',
  '.ohgggmmmmmmmmmmmmgggGo.',
  '.ohggmmmggggggggmmmggGo.',
  '..ohgggggggggggggggGGo..',
  '..ohhgggggggggggggGGGo..',
  '...oooooooooooooooooo...',
  '....rrrooooooooooorrr...',
  '...rrrrogggggggggorrrr..',
  '..rrrrroghgggggGgorrrrr.',
  '..rrrrroghgggggGgorrrrr.',
  '.rrrrrroggccccgGgorrrrrR',
  '.rrrrrrogggccggGgorrrrRR',
  '.rrrrrroghgggggGgorrrRRR',
  '.rrrrrroghgggggGgorrRRRR',
  '.RrrrrroggggggggGorRRRRR',
  '.RRrrrrooooooooooorRRRRR',
  '.RRRrrrr.ogGo.oGgo.RRRRR',
  '.RRRRrr..ogGo.oGgo..RRRR',
  '..RRRR...ogGo.oGgo...RR.',
  '........oogGo.oGgoo.....',
  '........ooooo.ooooo.....',
  '........................',
];

export const MARCO_PALETTE: Palette = {
  k: '#2a1e17',
  s: '#f1c27d',
  o: '#222222',
  b: '#9ad1ff',
  w: '#ffffff',
  m: '#b5523b',
  t: '#3a86ff',
  T: '#ffffff',
};

export const MARCO_PORTRAIT: readonly string[] = [
  '....kkkkkkk.....',
  '...kkkkkkkkkk...',
  '..kkkkkkkkkkkk..',
  '..kksssssssskk..',
  '..ksooosooooks..',
  '..ksobwsowbosk..',
  '..ksooosoooosk..',
  '...sssssssssss..',
  '...sssssmsssss..',
  '....ssmmmmsss...',
  '.....sssssss....',
  '...tTtTtTtTtT...',
  '..TtTtTtTtTtTt..',
  '.tTtTtTtTtTtTtT.',
  '.TtTtTtTtTtTtTt.',
  '.tTtTtTtTtTtTtT.',
];

export const BLOBBO_PALETTE: Palette = {
  o: '#2d0a3a',
  m: '#9b5de5',
  M: '#6a3aa8',
  k: '#1a1a1a',
  w: '#ffffff',
};

export const BLOBBO_BASE: readonly string[] = [
  '............',
  '..oooooooo..',
  '.ommmmmmmmo.',
  'omkkmmmmkkmo',
  'ommwkmmkwmmo',
  'ommwwmmwwmmo',
  'ommmmmmmmmmo',
  'omMmmooommMo',
  'oMMMMMMMMMMo',
  '.oooooooooo.',
];

/** Bullone's projectile (8 x 8), drawn separately: offset of its top-left corner from the sprite. */
export const BULLONE_PROJECTILE_OFFSET = { x: 16, y: -6 } as const;
export const BULLONE_PROJECTILE: readonly string[] = [
  '..oooo..',
  '.oggggo.',
  'oggggggo',
  'oggGGggo',
  'oggGGggo',
  'oggggggo',
  '.oggggo.',
  '..oooo..',
];

type Edits = Readonly<Record<number, string>>;

function withRows(base: readonly string[], edits: Edits): string[] {
  return base.map((row, i) => edits[i] ?? row);
}

function setCell(rows: readonly string[], r: number, c: number, ch: string): string[] {
  return rows.map((row, i) => (i === r ? row.slice(0, c) + ch + row.slice(c + 1) : row));
}

function blank(width: number): string {
  return '.'.repeat(width);
}

/**
 * Moves the block (rows r0-r1, columns c0-c1) up by `dy` px. The source cells become transparent;
 * only opaque cells overwrite the destination (D-029).
 */
function moveBlockUp(
  rows: readonly string[],
  r0: number,
  r1: number,
  c0: number,
  c1: number,
  dy: number,
): string[] {
  const out = rows.map((r) => r.split(''));
  const put = (r: number, c: number, ch: string): void => {
    const row = out[r];
    if (row) row[c] = ch;
  };
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) put(r, c, '.');
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const ch = rows[r]?.charAt(c) ?? '.';
      if (ch !== '.') put(r - dy, c, ch);
    }
  }
  return out.map((r) => r.join(''));
}

// ---- Pip --------------------------------------------------------------------------------------

const pipIdle1 = [blank(12), ...PIP_BASE.slice(0, 14), PIP_BASE[15] ?? ''];
const walkFeet = ['..fff..fff..', '...ff.fff...', '..fff..fff..', '.fff...ff...'];
const walkScarf = { 10: 'ssyyyyyyyyyo', 11: 'SSyyyyyyyyYo' } as const;
const lookBase = withRows(PIP_BASE, {
  3: '.oywwwyywwwo',
  4: 'oyywkwyywkwo',
  5: 'oyywwwyywwwo',
});

export const PIP_FRAMES: Readonly<Record<string, readonly (readonly string[])[]>> = {
  idle: [PIP_BASE, pipIdle1],
  walk: walkFeet.map((feet, i) => withRows(PIP_BASE, { 15: feet, ...(i % 2 === 1 ? walkScarf : {}) })),
  jump: [withRows(PIP_BASE, { 15: '...ff..ff...', 5: 'oyyyywwywwyo' })],
  fall: [withRows(PIP_BASE, { 15: '..f......f..', 4: 'oyyyywwywwyo' })],
  look: [lookBase, withRows(lookBase, { 6: 'oyyyyyyyyyyo' })],
  sad: [withRows(PIP_BASE, { 3: '.oyyyyyyyyyo', 4: 'oyyyyoyyyoyo', 5: 'oyyyywkywkyo' })],
  wave: [setCell(PIP_BASE, 5, 11, 'y'), setCell(setCell(PIP_BASE, 3, 11, 'y'), 5, 11, 'o')],
  /** Same grid as the base; the white flash is the `PIP_HURT_PALETTE` palette. */
  hurt: [PIP_BASE],
};

export const PIP_HURT_PALETTE: Palette = silhouettePalette(PIP_PALETTE, '#ffffff');
export const PIP_GHOST_COLOUR = '#9be7ff';
export const PIP_ANCESTOR_COLOUR = '#c8c8c8';

export const PIP_ANIMS: readonly AnimDef[] = [
  { name: 'idle', frames: [], fps: 2, loop: true },
  { name: 'walk', frames: [], fps: 10, loop: true },
  { name: 'jump', frames: [], fps: 0, loop: false },
  { name: 'fall', frames: [], fps: 0, loop: false },
  { name: 'look', frames: [], fps: 4, loop: true },
  { name: 'sad', frames: [], fps: 0, loop: false },
  { name: 'wave', frames: [], fps: 3, loop: true },
  { name: 'hurt', frames: [], fps: 0, loop: false },
].map((a) => ({ ...a, frames: framesOf('pip', a.name, PIP_FRAMES[a.name]?.length ?? 0) }));

function framesOf(sprite: string, anim: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => `${sprite}_${anim}_${i}`);
}

// ---- Re Bullone ---------------------------------------------------------------------------------

const bulloneIdle1 = [...BULLONE_BASE.slice(1, 4), '......cccccccccccc......', ...BULLONE_BASE.slice(4)];
const bulloneThrow1 = moveBlockUp(BULLONE_BASE, 17, 19, 19, 23, 3);

export const BULLONE_FRAMES: Readonly<Record<string, readonly (readonly string[])[]>> = {
  idle: [BULLONE_BASE, bulloneIdle1],
  talk: [BULLONE_BASE, withRows(BULLONE_BASE, { 12: '.ohggmmmgkkkkggmmmgggGo.' })],
  throw: [BULLONE_BASE, bulloneThrow1, bulloneThrow1],
  angry: [withRows(BULLONE_BASE, { 6: '..ohggooogggggggooogGo..', 8: '.ohgggwwkggggggkwwggGGo.' })],
  tired: [withRows(BULLONE_BASE, { 7: '..ohgggggggggggggggGGo..', 8: '.ohgggoooggggggoooggGGo.' })],
};

export const BULLONE_ANIMS: readonly AnimDef[] = [
  { name: 'idle', fps: 1.5, loop: true },
  { name: 'talk', fps: 6, loop: true },
  { name: 'throw', fps: 8, loop: false },
  { name: 'angry', fps: 0, loop: false },
  { name: 'tired', fps: 0, loop: false },
].map((a) => ({ ...a, frames: framesOf('bullone', a.name, BULLONE_FRAMES[a.name]?.length ?? 0) }));

/** `bow`: rotation of the base frame about the feet, in degrees, one per frame (4 fps, once). */
export const BULLONE_BOW_ANGLES: readonly number[] = [0, 15, 30];

// ---- Blobbo -------------------------------------------------------------------------------------

export const BLOBBO_FRAMES: Readonly<Record<string, readonly (readonly string[])[]>> = {
  walk: [BLOBBO_BASE, withRows(BLOBBO_BASE, { 8: '.oMMMMMMMMo.', 9: '..oooooooo..' })],
};

export const BLOBBO_ANIMS: readonly AnimDef[] = [
  { name: 'walk', frames: framesOf('blobbo', 'walk', 2), fps: 4, loop: true },
];

// ---- Flat list of every frame --------------------------------------------------------------------

function collect(
  sprite: string,
  frames: Readonly<Record<string, readonly (readonly string[])[]>>,
  palette: Palette,
  overrides: Readonly<Record<string, Palette>> = {},
): SpriteFrame[] {
  return Object.entries(frames).flatMap(([anim, list]) =>
    list.map((rows, i) => ({
      key: `${sprite}_${anim}_${i}`,
      rows,
      palette: overrides[anim] ?? palette,
    })),
  );
}

export const ALL_SPRITE_FRAMES: readonly SpriteFrame[] = [
  ...collect('pip', PIP_FRAMES, PIP_PALETTE, { hurt: PIP_HURT_PALETTE }),
  // Level 10: Pip 30% desaturated (GDD 8.10), separate textures so that no filter is needed.
  ...collect('pipf', PIP_FRAMES, desaturate(PIP_PALETTE, LEVEL10.pipDesaturate), {
    hurt: desaturate(PIP_HURT_PALETTE, LEVEL10.pipDesaturate),
  }),
  ...collect('bullone', BULLONE_FRAMES, BULLONE_PALETTE),
  ...collect('blobbo', BLOBBO_FRAMES, BLOBBO_PALETTE),
  { key: 'marco_portrait', rows: MARCO_PORTRAIT, palette: MARCO_PALETTE },
  { key: 'bullone_bolt', rows: BULLONE_PROJECTILE, palette: BULLONE_PALETTE },
];

export const ALL_ANIMS: readonly (AnimDef & { readonly sprite: string })[] = [
  ...PIP_ANIMS.map((a) => ({ ...a, sprite: 'pip' })),
  ...BULLONE_ANIMS.map((a) => ({ ...a, sprite: 'bullone' })),
  ...BLOBBO_ANIMS.map((a) => ({ ...a, sprite: 'blobbo' })),
];

// ---- Favicon face (GDD 3.1) ---------------------------------------------------------------------

/** Rows 0-8 of the base frame (12 x 9); `closed` replaces rows 4-5 with the closed-eye row. */
export function faviconFaceRows(closed: boolean): string[] {
  const face = PIP_BASE.slice(0, 9);
  return closed ? withRows(face, { 4: 'oyyyyoyyyoyo', 5: 'oyyyyoyyyoyo' }) : face;
}

/** 12 x 9 face centred on a 16 x 16 canvas (offset 2, 4), scaled to 32 x 32 without smoothing. */
export function faviconFace(closed: boolean): Rgba {
  const face = gridToRgba(faviconFaceRows(closed), PIP_PALETTE);
  return scaleNearest(placeOnCanvas(face, 16, 16, 2, 4), 2);
}
