/** Drawing of level 9, room 1 (GDD 8.9): Bolt King, bolts, shock waves and the tube prompt. Called by `LevelScene`. */
import Phaser from 'phaser';
import { FONT_TEXT } from '../../../render/fonts';
import { LEVEL7, LEVEL8, LEVEL9, LOGICAL_HEIGHT, LOGICAL_WIDTH, PHYSICS, TILE } from '../../../config';
import type { Level9View } from '../../room';
import { BASE5, BRIDGE3, DOOR4, LEVER, TUBE_COL } from './data';

export interface Level9Objects {
  king: Phaser.GameObjects.Image;
  bolts: Phaser.GameObjects.Image[];
  fx: Phaser.GameObjects.Graphics;
  /** Room 3: the tiles of the bridge, filled by the scene while it builds the map. */
  bridge: { img: Phaser.GameObjects.Image; col: number }[];
  /** Room 3: the dark screen of the key C. */
  dark: Phaser.GameObjects.Rectangle;
  /** Room 5: the 7 ghosts that make the ladder. */
  ghosts: Phaser.GameObjects.Image[];
  /** Room 6: the line of code (head, value, tail) over a glowing box. */
  code: Phaser.GameObjects.Text[];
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
    code: [0, 1, 2].map((i) =>
      add(
        scene.add
          .text(0, 0, '', {
            fontFamily: FONT_TEXT,
            fontSize: `${String(LEVEL8.fontSize)}px`,
            color: i === 1 ? LEVEL8.colors.keyword : LEVEL8.colors.text,
          })
          .setOrigin(0, 0)
          .setDepth(7)
          .setVisible(false),
      ),
    ),
    fx: add(scene.add.graphics().setDepth(6)),
    bridge: [],
    ghosts: Array.from({ length: LEVEL9.room5.ghosts }, () =>
      add(
        scene.add
          .image(0, 0, 'pip_idle_0')
          .setOrigin(0, 0)
          .setDepth(4)
          .setTintMode(Phaser.TintModes.FILL)
          .setVisible(false),
      ),
    ),
    dark: add(
      scene.add
        .rectangle(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT, 0x000000, 1)
        .setOrigin(0, 0)
        .setScrollFactor(0)
        .setDepth(100)
        .setVisible(false),
    ),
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
  if (k) {
    // Origin at the feet (centre of the base) so that the bow of room 6 rotates about them.
    o.king
      .setOrigin(0.5, 1)
      .setTexture(kingFrame(k.anim, k.animT))
      .setPosition(k.x + o.king.width / 2, k.y)
      .setAngle(k.angle ?? 0);
  }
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
  for (const b of o.bridge) b.img.setVisible(b.col - BRIDGE3.col0 < (v.bridgeTiles ?? 0));
  const dark = v.darkness ?? 0;
  o.dark.setVisible(dark > 0).setAlpha(dark);
  if (v.room === 3) drawLever(g, v.leverUsed === true);
  if (v.room === 4) drawBars(g, v.doorOpen === true);
  if (v.room === 5) drawLadder(o, v, g, ticks);
  drawCodeLine(o, v, g, ticks);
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

/** The lever of room 3 (cell `V`): a base and a handle that leans to the right once pulled. */
function drawLever(g: Phaser.GameObjects.Graphics, used: boolean): void {
  const x = LEVER.col * TILE + TILE / 2;
  const y = (LEVER.row + 1) * TILE;
  g.fillStyle(0x5f6b78, 1).fillRect(x - 6, y - 4, 12, 4);
  g.lineStyle(2, 0xffd23f, 1);
  g.beginPath();
  g.moveTo(x, y - 4);
  g.lineTo(x + (used ? 6 : -6), y - 13);
  g.strokePath();
  g.fillStyle(0xff2bd6, 1).fillCircle(x + (used ? 6 : -6), y - 13, 2);
}

/** The door of room 4 is barred until the test is passed. */
function drawBars(g: Phaser.GameObjects.Graphics, open: boolean): void {
  if (open) return;
  const x = DOOR4.col * TILE;
  const y = (DOOR4.row + 1) * TILE - 32;
  g.fillStyle(0x5f6b78, 1);
  for (let i = 1; i < 4; i++) g.fillRect(x + i * 4 - 1, y, 2, 32);
  g.fillRect(x, y + 6, TILE, 2).fillRect(x, y + 24, TILE, 2);
}

/** Room 5: the base `E`, and the ghosts with their one-way platforms (top edge on the top of the cell). */
function drawLadder(o: Level9Objects, v: Level9View, g: Phaser.GameObjects.Graphics, ticks: number): void {
  const cx = BASE5.col * TILE + TILE / 2;
  g.fillStyle(0x9be7ff, 0.4).fillEllipse(cx, (BASE5.row + 1) * TILE - 2, TILE, 5);
  const list = v.ghosts ?? [];
  o.ghosts.forEach((img, i) => {
    const gh = list[i];
    img.setVisible(gh !== undefined);
    if (!gh) return;
    const echo = gh.echo;
    img
      .setTint(echo ? LEVEL7.echoTint : LEVEL7.ancestorTint)
      .setAlpha(echo ? LEVEL7.echoAlpha : (v.ancestorAlpha ?? LEVEL7.echoAlpha))
      .setTexture(`pip_idle_${String(Math.floor(ticks / 30) % 2)}`)
      .setPosition(gh.col * TILE + (TILE - PHYSICS.spriteW) / 2, (gh.row + 1) * TILE - PHYSICS.spriteH);
    g.fillStyle(echo ? LEVEL7.echoTint : LEVEL7.ancestorTint, 0.9);
    g.fillRect(gh.col * TILE, gh.row * TILE, TILE, LEVEL9.room5.platformH);
  });
}

/** Room 6: the floating line of code of the throne; a pulsing box marks the value that Pip can change. */
function drawCodeLine(o: Level9Objects, v: Level9View, g: Phaser.GameObjects.Graphics, ticks: number): void {
  const c = v.codeLine ?? null;
  for (const t of o.code) t.setVisible(c !== null);
  if (!c) return;
  const P = LEVEL8.pulse;
  const phase = (ticks % P.periodTicks) / P.periodTicks;
  const a = P.min + ((P.max - P.min) * (1 - Math.cos(phase * 2 * Math.PI))) / 2;
  const cell = LEVEL8.cellW;
  g.fillStyle(0x0b0f14, 0.8).fillRect(c.x, c.y, c.w, c.h);
  g.fillStyle(0xffffff, a * 0.5).fillRect(c.x + c.valueStart * cell, c.y, c.valueLen * cell, c.h);
  g.fillStyle(0xffd23f, 1).fillRect(c.x, c.y, c.w, 1);
  const parts = [
    c.text.slice(0, c.valueStart),
    c.text.slice(c.valueStart, c.valueStart + c.valueLen),
    c.text.slice(c.valueStart + c.valueLen),
  ];
  let at = 0;
  parts.forEach((p, i) => {
    o.code[i]?.setText(p).setPosition(c.x + at * cell, c.y);
    at += p.length;
  });
}
