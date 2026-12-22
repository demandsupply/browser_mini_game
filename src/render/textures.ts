/** Registers every generated texture (sprites + procedural objects) in the Phaser texture manager. */
import type Phaser from 'phaser';
import { gridToRgba } from '../art/pixelart';
import type { Rgba } from '../art/pixelart';
import { proceduralTextures } from '../art/procedural';
import { ALL_SPRITE_FRAMES } from '../art/sprites';
import { PHASES, RECOLOURED_PHASES, isPhaseTexture, recolour } from '../art/palette';

function addRgba(textures: Phaser.Textures.TextureManager, key: string, img: Rgba): void {
  if (textures.exists(key)) return;
  const tex = textures.createCanvas(key, img.width, img.height);
  if (!tex) throw new Error(`Cannot create texture ${key}`);
  tex.context.putImageData(new ImageData(new Uint8ClampedArray(img.data), img.width, img.height), 0, 0);
  tex.refresh();
}

/** Every texture key and its pixels (sprites first, then procedural objects). */
export function allTextureImages(): Map<string, Rgba> {
  const out = new Map<string, Rgba>();
  for (const f of ALL_SPRITE_FRAMES) out.set(f.key, gridToRgba(f.rows, f.palette));
  for (const [key, img] of Object.entries(proceduralTextures())) {
    out.set(key, img);
    if (!isPhaseTexture(key)) continue;
    for (const ph of RECOLOURED_PHASES) out.set(`${key}@${ph}`, recolour(img, PHASES[ph]));
  }
  return out;
}

export function createAllTextures(textures: Phaser.Textures.TextureManager): string[] {
  const keys: string[] = [];
  for (const [key, img] of allTextureImages()) {
    addRgba(textures, key, img);
    keys.push(key);
  }
  return keys;
}
