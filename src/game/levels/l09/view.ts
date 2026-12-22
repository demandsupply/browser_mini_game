/** Drawing of level 9, room 1 (GDD 8.9): Bolt King, bolts, shock waves and the tube prompt. Called by `LevelScene`. */
import type Phaser from 'phaser';
import { LEVEL9, TILE } from '../../../config';
import type { Level9View } from '../../room';
import { TUBE_COL } from './data';

export interface Level9Objects {
  king: Phaser.GameObjects.Image;
  bolts: Phaser.GameObjects.Image[];
  fx: Phaser.GameObjects.Graphics;
}

const TUBE_X = TUBE_COL * TILE + TILE / 2;
const WAVE_COLOR = 0xffd23f;

/** Creates the dynamic objects of room 1 (the static tiles are built by the scene). */
export function buildLevel9(
  scene: Phaser.Scene,
  add: <T extends Phaser.GameObjects.GameObject>(o: T) => T,
): Level9Objects {
  return {
    king: add(scene.add.image(0, 0, 'bullone_idle_0').setOrigin(0, 1).setDepth(1).setVisible(false)),
    bolts: [],
    fx: add(scene.add.graphics().setDepth(6)),
  };
}

/** Frame of the king: `animT` counts ticks since the start of the animation. */
export function kingFrame(anim: 'idle' | 'talk' | 'throw' | 'angry' | 'tired', animT: number): string {
  switch (anim) {
    case 'idle':
      return `bullone_idle_${String(Math.floor(animT / 40) % 2)}`;
    case 'talk':
      return `bullone_talk_${String(Math.floor(animT / 10) % 2)}`;
    case 'throw':
      return `bullone_throw_${String(Math.min(2, Math.max(0, Math.floor(animT / 7.5))))}`;
    case 'angry':
      return 'bullone_angry_0';
    case 'tired':
      return 'bullone_tired_0';
  }
}

export function drawLevel9(
  scene: Phaser.Scene,
  o: Level9Objects,
  v: Level9View,
  gate: { img: Phaser.GameObjects.Image; y: number }[],
  ticks: number,
): void {
  for (const g of gate) g.img.setY(g.y - v.gateLift * 4 * TILE);
  const k = v.king;
  o.king.setVisible(k !== null);
  if (k) o.king.setTexture(kingFrame(k.anim, k.animT)).setPosition(k.x, k.y);
  while (o.bolts.length < v.bolts.length) {
    o.bolts.push(scene.add.image(0, 0, 'bullone_bolt').setOrigin(0.5, 0.5).setDepth(6));
  }
  o.bolts.forEach((img, i) => {
    const b = v.bolts[i];
    img.setVisible(b !== undefined);
    if (b) img.setPosition(b.x, b.y).setAngle(b.age * 12);
  });
  const g = o.fx;
  g.clear();
  const S = LEVEL9.shock;
  g.fillStyle(WAVE_COLOR, 1);
  for (const s of v.shocks) g.fillRect(s.x, S.floorY - S.size, S.size, S.size);
  if (v.tubePrompt) {
    const bob = Math.floor(ticks / 15) % 2 === 0 ? 0 : 2;
    g.fillStyle(0xffffff, 1);
    g.fillTriangle(TUBE_X, 188 + bob, TUBE_X - 7, 198 + bob, TUBE_X + 7, 198 + bob);
    g.fillRect(TUBE_X - 3, 198 + bob, 6, 6);
  }
}
