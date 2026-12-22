import Phaser from 'phaser';
import { phaseTextureKey } from '../art/palette';
import {
  LEVEL1,
  LEVEL3,
  LEVEL4,
  LEVEL5,
  LEVEL7,
  LEVEL10,
  LEVEL8,
  LEVEL_SKY,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  PHYSICS,
  TILE,
} from '../config';
import type { PipState } from '../game/entities/pip';
import type { TextKey } from '../i18n/keys';
import type { Level4View, LevelView } from '../game/room';
import { L04_Y } from '../game/levels/l04/data';
import { PLATE_A_CELL, PLATE_B_CELL } from '../game/levels/l07/data';
import { tokenize, type TokenKind } from '../game/levels/l08/code';
import {
  barrierRects,
  CAGE_BARRIER,
  DOOR_BARRIER,
  EXIT_RECT,
  FLOOR_RECT,
  gapRect,
  COMMENTS,
} from '../game/levels/l08/data';
import { createGlitchFx, type GlitchFx } from '../render/glitch-fx';
import { FONT_TEXT, FONT_TITLE } from '../render/fonts';
import { TUBE_COL } from '../game/levels/l03/data';
import { BRIDGE } from '../game/levels/l05/data';
import { buildLevel9, drawLevel9, type Level9Objects } from '../game/levels/l09/view';
import type { SceneBridge } from './bridge';

export const LEVEL_SCENE_KEY = 'Level';

/** Texture of Pip for a state: used by the scene and by Pip of the page (level 2). */
export function pipFrameKey(
  pip: PipState,
  ticks: number,
  pose: 'normal' | 'look' | 'wave' = 'normal',
  hurt = false,
  prefix = 'pip',
): string {
  const moving = Math.abs(pip.vx) > 5;
  if (hurt) return `${prefix}_hurt_0`;
  if (pose === 'look') return `${prefix}_look_${String(Math.floor(ticks / 15) % 2)}`;
  if (pose === 'wave') return `${prefix}_wave_${String(Math.floor(ticks / 20) % 2)}`;
  if (!pip.grounded) return pip.vy < 0 ? `${prefix}_jump_0` : `${prefix}_fall_0`;
  return moving
    ? `${prefix}_walk_${String(Math.floor(ticks / 6) % 4)}`
    : `${prefix}_idle_${String(Math.floor(ticks / 30) % 2)}`;
}

const SKY = LEVEL_SKY[1] ?? 0x6ec6ff;
const HUD_POSITION = { x: 6, y: 6 } as const;
const FALL_GRAVITY = 0.35;
const LEVEL3_NOOK_ALPHA = 0.35;
/** The gate rises its own height (4 tiles). */
const GATE_LIFT_PX = 4 * TILE;
const TUBE_ROW = 14;
const TUBE_X = TUBE_COL * TILE + TILE / 2;

interface Built {
  /** Identity of what is built: the level map, or `null` for the test room. */
  key: unknown;
  objects: Phaser.GameObjects.GameObject[];
  blocks: Map<string, Phaser.GameObjects.Image>;
  coins: Map<string, Phaser.GameObjects.Image>;
  blobbi: Phaser.GameObjects.Image[];
  checkpoints: Phaser.GameObjects.Image[];
  flag: Phaser.GameObjects.Image | null;
  /** Level 3: gate cells with their rest y, the cone of the light, the tube prompt and King Bolt. */
  gate: { img: Phaser.GameObjects.Image; y: number }[];
  cone: Phaser.GameObjects.Graphics | null;
  prompt: Phaser.GameObjects.Graphics | null;
  king: Phaser.GameObjects.Image | null;
  /** Level 4: the terrain tiles, the beam and the rope, and the sprites of the objects. */
  l5: {
    bricks: Phaser.GameObjects.Image[];
    door: Phaser.GameObjects.Image;
    key: Phaser.GameObjects.Image;
    cp: Phaser.GameObjects.Image;
    black: Phaser.GameObjects.Rectangle;
  } | null;
  /** Level 6: the gate tiles (rest y), the bridge tiles, the statues and the dark screen of the fallback. */
  l6: {
    gate: { img: Phaser.GameObjects.Image; y: number; top: boolean }[];
    bridge: { img: Phaser.GameObjects.Image; col: number }[];
    statues: Phaser.GameObjects.Graphics;
    dark: Phaser.GameObjects.Rectangle;
  } | null;
  /** Level 7: plates, door, king, the clock, the cycle banner and the pools of echoes and ancestors. */
  l7: {
    plateA: Phaser.GameObjects.Image;
    plateB: Phaser.GameObjects.Image;
    door: Phaser.GameObjects.Image;
    king: Phaser.GameObjects.Image;
    clock: Phaser.GameObjects.Text;
    banner: Phaser.GameObjects.Text;
    echoes: Phaser.GameObjects.Image[];
    ancestors: Phaser.GameObjects.Image[];
  } | null;
  /** Level 8: the text of each code line (rebuilt when it changes), the value highlight, the door and the cage. */
  l8: {
    lines: { segs: Phaser.GameObjects.Text[]; shown: string; box: Phaser.GameObjects.Rectangle }[];
    comments: Phaser.GameObjects.Text[];
    portrait: Phaser.GameObjects.Image;
    door: Phaser.GameObjects.Container;
    cage: Phaser.GameObjects.Graphics;
  } | null;
  /** Level 9: king, bolts, waves. */
  l9: Level9Objects | null;
  l4: {
    g: Phaser.GameObjects.Graphics;
    tiles: Phaser.GameObjects.TileSprite[];
    cp: Phaser.GameObjects.Image;
    note: Phaser.GameObjects.Image;
    door: Phaser.GameObjects.Image;
    king: Phaser.GameObjects.Image;
    sig: string;
  } | null;
}

/** Hosts the current level's logic and draws it. Until the real levels exist it draws the test room. */
export class LevelScene extends Phaser.Scene {
  private readonly bridge: SceneBridge;
  private pip?: Phaser.GameObjects.Image;
  private fx: GlitchFx | undefined;
  private built: Built | null = null;
  private hud?: Phaser.GameObjects.Text;
  private bannerTitle?: Phaser.GameObjects.Text;
  private bannerName?: Phaser.GameObjects.Text;
  private letters: Phaser.GameObjects.Text[] = [];
  private lettersFor = '';

  constructor(bridge: SceneBridge) {
    super(LEVEL_SCENE_KEY);
    this.bridge = bridge;
  }

  create(): void {
    this.cameras.main.setBackgroundColor(SKY);
    this.pip = this.add.image(0, 0, 'pip_idle_0').setOrigin(0, 0).setDepth(5);
    const text = (size: number, color: string): Phaser.GameObjects.Text =>
      this.add
        .text(0, 0, '', { fontFamily: FONT_TITLE, fontSize: `${String(size)}px`, color })
        .setScrollFactor(0)
        .setDepth(20);
    this.hud = text(8, '#ffffff')
      .setPosition(HUD_POSITION.x, HUD_POSITION.y)
      .setShadow(1, 1, '#000000', 0, false, true)
      .setVisible(false);
    this.bannerTitle = text(16, '#ffffff')
      .setOrigin(0.5, 0.5)
      .setPosition(LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 - 12)
      .setShadow(1, 1, '#000000', 0, false, true)
      .setVisible(false);
    this.bannerName = text(8, '#ffd23f')
      .setOrigin(0.5, 0.5)
      .setPosition(LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 + 12)
      .setShadow(1, 1, '#000000', 0, false, true)
      .setVisible(false);
    this.fx = createGlitchFx(this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.fx?.destroy();
      this.fx = undefined;
      this.built = null;
      this.letters = [];
      this.lettersFor = '';
    });
    this.draw();
    this.bridge.sceneReady(LEVEL_SCENE_KEY);
  }

  /** Texture key recoloured for the palette of the current level (GDD 4.2). */
  private tk(key: string): string {
    return phaseTextureKey(key, this.bridge.levelNumber());
  }

  /** Builds the static part of the room (tiles, clouds, objects) once per level. */
  private build(view: LevelView | null): Built {
    const b: Built = {
      key: view?.map ?? null,
      objects: [],
      blocks: new Map(),
      coins: new Map(),
      blobbi: [],
      checkpoints: [],
      flag: null,
      gate: [],
      cone: null,
      prompt: null,
      king: null,
      l5: null,
      l6: null,
      l7: null,
      l8: null,
      l9: null,
      l4: null,
    };
    const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      b.objects.push(o);
      return o;
    };
    if (!view) {
      const rows = Math.floor(LOGICAL_HEIGHT / TILE);
      for (let x = 0; x < LOGICAL_WIDTH; x += TILE) {
        add(this.add.image(x, (rows - 1) * TILE, this.tk('tile_ground_top')).setOrigin(0, 0));
      }
      return b;
    }
    if (view.level8) {
      b.l8 = this.buildLevel8(view.level8, add);
      return b;
    }
    const map = view.map;
    if (view.level10) {
      // White room: no clouds, only the floor line (GDD 8.10).
      add(
        this.add
          .rectangle(0, LEVEL10.floorY, LOGICAL_WIDTH, 2, LEVEL10.floorColour)
          .setOrigin(0, 0)
          .setDepth(0),
      );
      return b;
    }
    for (let i = 0; i < 9; i++) {
      add(
        this.add
          .image(30 + i * 130, 24 + ((i * 37) % 70), this.tk('bg_cloud'))
          .setOrigin(0, 0)
          .setScrollFactor(0.3, 1)
          .setDepth(-10)
          .setAlpha(0.95),
      );
    }
    if (view.level4 !== null) {
      this.buildLevel4(b, add);
      return b;
    }
    const level3 = view.level3 !== null;
    const tubes = level3 || (view.level9 ?? null) !== null;
    if ((view.level9 ?? null) !== null) b.l9 = buildLevel9(this, add);
    if (view.level5 !== null) b.l5 = this.buildLevel5(add);
    if (view.level6 !== null) b.l6 = this.buildLevel6(add);
    if (view.level7 !== null) b.l7 = this.buildLevel7(add);
    if (level3) this.buildLevel3(b, map, add);
    for (let row = 0; row < map.rows; row++) {
      for (let col = 0; col < map.cols; col++) {
        const ch = map.at(col, row);
        const x = col * TILE;
        const y = row * TILE;
        const tile = (key: string): Phaser.GameObjects.Image =>
          add(this.add.image(x, y, key).setOrigin(0, 0).setDepth(0));
        if (b.l5 && this.buildLevel5Cell(b.l5, ch, col, row, add)) continue;
        if (b.l6 && this.buildLevel6Cell(b.l6, ch, col, row, add)) continue;
        if (b.l7 && this.buildLevel7Cell(b.l7, ch, col, row, add)) continue;
        if (ch === '#')
          tile(map.at(col, row - 1) === '#' ? this.tk('tile_ground_fill') : this.tk('tile_ground_top'));
        else if (ch === '=') tile(this.tk('tile_brick'));
        else if (b.l9 && ch === 'b') b.l9.bridge.push({ img: tile(this.tk('tile_ground_top')), col });
        else if (tubes && ch === 'U') tile(row === TUBE_ROW ? 'obj_pipe_mouth' : 'obj_pipe').setDepth(1);
        else if (level3 && ch === 'A') {
          add(this.add.rectangle(x, y, TILE, TILE, 0x000000, LEVEL3_NOOK_ALPHA).setOrigin(0, 0).setDepth(1));
        } else if (tubes && ch === 'K') {
          add(
            this.add
              .image(x + 2, y, 'obj_keypad')
              .setOrigin(0, 0)
              .setDepth(1),
          );
        } else if (tubes && ch === 'G') b.gate.push({ img: tile('obj_gate').setDepth(1), y });
        else if (tubes && ch === 'D') {
          add(
            this.add
              .image(x, y + TILE - 32, 'obj_door')
              .setOrigin(0, 0)
              .setDepth(1),
          );
        } else if ((level3 || b.l9) && ch === 'N') {
          add(
            this.add
              .image(x + 3, y + 4, 'obj_note')
              .setOrigin(0, 0)
              .setDepth(1),
          );
        } else if (ch === '?') b.blocks.set(`${String(col)},${String(row)}`, tile(this.tk('tile_coinblock')));
        else if (ch === '-') tile(this.tk('tile_platform'));
        else if (ch === 'o') {
          b.coins.set(
            `${String(col)},${String(row)}`,
            add(this.add.image(x + TILE / 2, y + TILE / 2, 'obj_coin_0').setDepth(1)),
          );
        } else if (ch === 'C') b.checkpoints.push(tile('obj_checkpoint_off').setDepth(1));
        else if (ch === 'F') {
          b.flag = add(
            this.add
              .image(x, y + TILE, 'obj_flag_0')
              .setOrigin(0, 1)
              .setDepth(1),
          );
        }
      }
    }
    return b;
  }

  /** Level 8: floor, barriers with their door and cage; the code text is placed by `drawLevel8`. */
  private buildLevel8(
    v: NonNullable<LevelView['level8']>,
    add: <T extends Phaser.GameObjects.GameObject>(o: T) => T,
  ): NonNullable<Built['l8']> {
    const C = LEVEL8.colors;
    const style = (color: string): Phaser.Types.GameObjects.Text.TextStyle => ({
      fontFamily: FONT_TEXT,
      fontSize: `${String(LEVEL8.fontSize)}px`,
      color,
    });
    const rect = (r: { x: number; y: number; w: number; h: number }, color: number, alpha = 1) =>
      add(this.add.rectangle(r.x, r.y, r.w, r.h, color, alpha).setOrigin(0, 0).setDepth(0));
    rect(FLOOR_RECT, C.floor);
    for (const bar of [DOOR_BARRIER, CAGE_BARRIER]) {
      for (const r of barrierRects(bar)) {
        add(
          this.add
            .text(r.x, r.y, '/'.repeat(r.w / LEVEL8.cellW), style(C.comment))
            .setOrigin(0, 0)
            .setDepth(1),
        );
      }
    }
    const doorRect = gapRect(DOOR_BARRIER);
    const door = add(
      this.add
        .container(doorRect.x, doorRect.y, [
          this.add.rectangle(0, 0, doorRect.w, doorRect.h, C.door).setOrigin(0, 0),
          this.add.text(doorRect.w / 2, doorRect.h / 2, 'DOOR', style('#0b0f14')).setOrigin(0.5, 0.5),
        ])
        .setDepth(2),
    );
    const cageRect = gapRect(CAGE_BARRIER);
    const cage = add(this.add.graphics().setDepth(2));
    cage.fillStyle(C.cage, 1);
    for (let x = cageRect.x + 1; x < cageRect.x + cageRect.w; x += 8) {
      cage.fillRect(x, cageRect.y, 2, cageRect.h);
    }
    cage.fillRect(cageRect.x, cageRect.y + 6, cageRect.w, 2);
    add(this.add.image(EXIT_RECT.x, EXIT_RECT.y, 'obj_door').setOrigin(0, 0).setDepth(1));
    const comments = COMMENTS.map((c) =>
      add(
        this.add
          .text(LEVEL8.commentCol * LEVEL8.cellW, c.row * LEVEL8.cellH, '', style(C.comment))
          .setOrigin(0, 0)
          .setDepth(1),
      ),
    );
    const P = LEVEL8.portrait;
    const portrait = add(
      this.add.image(P.x, P.y, 'marco_portrait').setOrigin(0, 0).setScale(P.scale).setDepth(1),
    );
    return {
      comments,
      portrait,
      lines: v.lines.map(() => ({
        segs: [],
        shown: '',
        box: add(this.add.rectangle(0, 0, 0, LEVEL8.cellH, 0xffffff, 0.4).setOrigin(0, 0).setDepth(1)),
      })),
      door,
      cage,
    };
  }

  /** Test-only: the comment and code texts of level 8 as drawn. */
  level8Texts(): { comments: string[]; code: string[] } | null {
    const l8 = this.built?.l8;
    if (!l8) return null;
    return { comments: l8.comments.map((c) => c.text), code: l8.lines.map((l) => l.shown) };
  }

  private drawLevel8(view: LevelView, built: Built, ticks: number): void {
    const v = view.level8;
    const l8 = built.l8;
    if (!v || !l8) return;
    const C = LEVEL8.colors;
    const color: Record<TokenKind, string> = {
      text: C.text,
      keyword: C.keyword,
      string: C.string,
      number: C.number,
    };
    v.lines.forEach((line, i) => {
      const slot = l8.lines[i];
      if (!slot) return;
      if (slot.shown !== line.text) {
        for (const o of slot.segs) o.destroy();
        slot.shown = line.text;
        slot.segs = tokenize(line.text)
          .filter((t) => t.kind !== 'text' || t.text.trim() !== '')
          .map((t) =>
            this.add
              .text((line.col + t.at) * LEVEL8.cellW, line.row * LEVEL8.cellH, t.text, {
                fontFamily: FONT_TEXT,
                fontSize: `${String(LEVEL8.fontSize)}px`,
                color: color[t.kind],
              })
              .setOrigin(0, 0)
              .setDepth(2),
          );
      }
      slot.box.setVisible(line.editable);
      if (line.editable) {
        const P = LEVEL8.pulse;
        const phase = (ticks % P.periodTicks) / P.periodTicks;
        const a = P.min + ((P.max - P.min) * (1 - Math.cos(phase * 2 * Math.PI))) / 2;
        slot.box
          .setPosition((line.col + line.valueStart) * LEVEL8.cellW, line.row * LEVEL8.cellH)
          .setSize(line.valueLen * LEVEL8.cellW, LEVEL8.cellH)
          .setAlpha(a * 0.5);
      }
    });
    COMMENTS.forEach((c, i) => {
      const o = l8.comments[i];
      const text = this.bridge.i18n.t(c.key);
      if (o && o.text !== text) o.setText(text);
    });
    l8.portrait.setVisible(v.portrait);
    l8.door.setVisible(!v.doorOpen);
    l8.cage.setVisible(!v.cageOpen);
  }

  /** Level 5: the objects are created empty and placed by `drawLevel5`. */
  private buildLevel5(add: <T extends Phaser.GameObjects.GameObject>(o: T) => T): NonNullable<Built['l5']> {
    return {
      bricks: [],
      door: add(this.add.image(0, 0, 'obj_door_locked').setOrigin(0, 0).setDepth(1)).setVisible(false),
      key: add(this.add.image(0, 0, 'obj_key').setOrigin(0.5, 0.5).setDepth(6)),
      cp: add(this.add.image(0, 0, 'obj_checkpoint_off').setOrigin(0, 0).setDepth(1)).setVisible(false),
      black: add(
        this.add
          .rectangle(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT, 0x000000, 1)
          .setOrigin(0, 0)
          .setScrollFactor(0)
          .setDepth(100)
          .setVisible(false),
      ),
    };
  }

  /** Places the static objects of level 5; true when the character was handled. */
  private buildLevel5Cell(
    l5: NonNullable<Built['l5']>,
    ch: string,
    col: number,
    row: number,
    add: <T extends Phaser.GameObjects.GameObject>(o: T) => T,
  ): boolean {
    const x = col * TILE;
    const y = row * TILE;
    switch (ch) {
      case 'x':
        l5.bricks[col - BRIDGE.col0] = add(
          this.add.image(x, y, this.tk('tile_crumbling')).setOrigin(0, 0).setDepth(0),
        );
        return true;
      case 'L':
        l5.door.setPosition(x, y + TILE - 32).setVisible(true);
        return true;
      case 'S':
        add(this.add.image(x, y, 'obj_sign').setOrigin(0, 0).setDepth(1));
        return true;
      case 'N':
        add(
          this.add
            .image(x + 3, y + 4, 'obj_note')
            .setOrigin(0, 0)
            .setDepth(1),
        );
        return true;
      case 'C':
        l5.cp.setPosition(x, y).setVisible(true);
        return true;
      case 'k':
      case 'P':
        return true;
      default:
        return false;
    }
  }

  private drawLevel5(view: LevelView, built: Built): void {
    const v = view.level5;
    const l5 = built.l5;
    if (!v || !l5) return;
    l5.bricks.forEach((img, i) => {
      const t = v.bricks[i] ?? null;
      img.setVisible(t === null || t < LEVEL5.brickFallTicks);
      img.setY(BRIDGE.row * TILE + (t === null ? 0 : t * LEVEL5.brickFallSpeed));
    });
    l5.door.setTexture(v.doorOpen ? 'obj_door_open' : 'obj_door_locked');
    l5.key.setPosition(v.key.x, v.key.y);
    l5.cp.setTexture(v.cp.active ? 'obj_checkpoint_on' : 'obj_checkpoint_off');
    l5.black.setVisible(v.blackout);
  }

  /** Level 7: the objects are created here and moved by `drawLevel7`. */
  private buildLevel7(add: <T extends Phaser.GameObjects.GameObject>(o: T) => T): NonNullable<Built['l7']> {
    const L = LEVEL7;
    const text = (size: number, color: string): Phaser.GameObjects.Text =>
      add(
        this.add
          .text(LOGICAL_WIDTH / 2, 0, '', { fontFamily: FONT_TITLE, fontSize: `${String(size)}px`, color })
          .setOrigin(0.5, 0)
          .setScrollFactor(0)
          .setDepth(20),
      );
    const ghostImage = (alpha: number, tint: number): Phaser.GameObjects.Image =>
      add(
        this.add
          .image(0, 0, 'pip_idle_0')
          .setOrigin(0, 0)
          .setDepth(4)
          .setTintMode(Phaser.TintModes.FILL)
          .setTint(tint)
          .setAlpha(alpha),
      );
    return {
      plateA: add(this.add.image(0, 0, 'obj_pad').setOrigin(0, 0).setDepth(1)),
      plateB: add(this.add.image(0, 0, 'obj_pad').setOrigin(0, 0).setDepth(1)),
      door: add(this.add.image(0, 0, 'obj_door_locked').setOrigin(0, 0).setDepth(1)),
      king: add(this.add.image(0, 0, 'bullone_idle_0').setOrigin(0, 1).setDepth(1).setVisible(false)),
      clock: text(L.clock.size, L.clock.color).setY(L.clock.y),
      banner: text(L.banner.size, L.clock.color).setY(L.banner.y).setVisible(false),
      echoes: [0, 1, 2].map(() => ghostImage(L.echoAlpha, L.echoTint).setVisible(false)),
      ancestors: Array.from({ length: L.ancestors.count }, () =>
        ghostImage(L.ancestors.alpha[0], L.ancestorTint).setDepth(0),
      ),
    };
  }

  /** Places the static objects of level 7; true when the character was handled. */
  private buildLevel7Cell(
    l7: NonNullable<Built['l7']>,
    ch: string,
    col: number,
    row: number,
    add: <T extends Phaser.GameObjects.GameObject>(o: T) => T,
  ): boolean {
    const x = col * TILE;
    const y = row * TILE;
    switch (ch) {
      case 'a':
      case 'b': {
        const plate = ch === 'a' ? l7.plateA : l7.plateB;
        plate.setPosition(x, y + TILE - LEVEL7.plateH);
        return true;
      }
      case 'D':
        l7.door.setPosition(x, y + TILE - 32);
        l7.king.setPosition(x - 28, y + TILE);
        return true;
      case 'N':
        add(
          this.add
            .image(x + 3, y + 4, 'obj_note')
            .setOrigin(0, 0)
            .setDepth(1),
        );
        return true;
      case 'P':
        return true;
      default:
        return false;
    }
  }

  private drawLevel7(view: LevelView, built: Built, ticks: number): void {
    const v = view.level7;
    const l7 = built.l7;
    if (!v || !l7) return;
    const L = LEVEL7;
    l7.plateA.setTexture(v.plates.a ? 'obj_pad_pressed' : 'obj_pad');
    l7.plateB.setTexture(v.plates.b ? 'obj_pad_pressed' : 'obj_pad');
    l7.plateA.setY((PLATE_A_CELL.row + 1) * TILE - (v.plates.a ? 2 : LEVEL7.plateH));
    l7.plateB.setY((PLATE_B_CELL.row + 1) * TILE - (v.plates.b ? 2 : LEVEL7.plateH));
    l7.door.setTexture(v.door.open ? 'obj_door_open' : 'obj_door_locked');
    l7.king.setVisible(v.king).setTexture(`bullone_idle_${String(Math.floor(ticks / 40) % 2)}`);
    // The "broken" digital clock: the seconds left, flickering in the last ones.
    const seconds = Math.ceil(v.ticksLeft / 60);
    const flicker = !this.bridge.reduceGlitch() && seconds <= L.clock.flickerSeconds && ticks % 12 < 3;
    l7.clock.setText(String(seconds).padStart(2, '0')).setAlpha(flicker ? 0.35 : 1);
    l7.banner.setVisible(v.banner > 0);
    if (v.banner > 0) l7.banner.setText(this.bridge.i18n.t('l07.cycle_banner', { n: v.cycle }));
    const sprite = (
      img: Phaser.GameObjects.Image,
      g: { x: number; y: number; facing: -1 | 1 },
      key: string,
    ): void => {
      img
        .setTexture(key)
        .setPosition(g.x - (PHYSICS.spriteW - PHYSICS.hitboxW) / 2, g.y + PHYSICS.hitboxH - PHYSICS.spriteH)
        .setFlipX(g.facing < 0);
    };
    l7.echoes.forEach((img, i) => {
      const e = v.echoes[i];
      img.setVisible(e !== undefined);
      if (!e) return;
      const moving = Math.abs(e.vx) > 5;
      const key = !e.grounded
        ? 'pip_jump_0'
        : moving
          ? `pip_walk_${String(Math.floor(ticks / 6) % 4)}`
          : `pip_idle_${String(Math.floor(ticks / 30) % 2)}`;
      sprite(img, e, key);
    });
    l7.ancestors.forEach((img, i) => {
      const a = v.ancestors[i];
      img.setVisible(a !== undefined).setAlpha(v.ancestorAlpha);
      if (!a) return;
      const key =
        a.anim === 'jump'
          ? 'pip_jump_0'
          : a.anim === 'run'
            ? `pip_walk_${String(Math.floor(ticks / 6) % 4)}`
            : `pip_idle_${String(Math.floor(ticks / 30) % 2)}`;
      sprite(img, a, key);
    });
  }

  /** Level 6: the shy objects are placed by `drawLevel6`. */
  private buildLevel6(add: <T extends Phaser.GameObjects.GameObject>(o: T) => T): NonNullable<Built['l6']> {
    return {
      gate: [],
      bridge: [],
      statues: add(this.add.graphics().setDepth(1)),
      dark: add(
        this.add
          .rectangle(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT, 0x000000, 1)
          .setOrigin(0, 0)
          .setScrollFactor(0)
          .setDepth(100)
          .setVisible(false),
      ),
    };
  }

  /** Places the static objects of level 6; true when the character was handled. */
  private buildLevel6Cell(
    l6: NonNullable<Built['l6']>,
    ch: string,
    col: number,
    row: number,
    add: <T extends Phaser.GameObjects.GameObject>(o: T) => T,
  ): boolean {
    const x = col * TILE;
    const y = row * TILE;
    const still = (key: string, dx = 0, dy = 0): void => {
      add(
        this.add
          .image(x + dx, y + dy, key)
          .setOrigin(0, 0)
          .setDepth(1),
      );
    };
    switch (ch) {
      case 'G': {
        const top = row === 11;
        l6.gate.push({
          img: add(
            this.add
              .image(x, y, top ? 'obj_gate_shy' : 'obj_gate')
              .setOrigin(0, 0)
              .setDepth(1),
          ),
          y,
          top,
        });
        return true;
      }
      case 'b':
        l6.bridge.push({
          img: add(this.add.image(x, y, this.tk('tile_platform_shy')).setOrigin(0, 0).setDepth(0)),
          col,
        });
        return true;
      case 'S':
        still('obj_sign');
        return true;
      case 'N':
        still('obj_note', 3, 4);
        return true;
      case 'D':
        still('obj_door', 0, TILE - 32);
        return true;
      case 'P':
      case 'Z':
      case '<':
      case '>':
        return true;
      default:
        return false;
    }
  }

  private drawLevel6(view: LevelView, built: Built): void {
    const v = view.level6;
    const l6 = built.l6;
    if (!v || !l6) return;
    for (const g of l6.gate) {
      g.img.setY(g.y - v.gate.lift * TILE);
      if (g.top) g.img.setTexture(v.gate.open ? 'obj_gate' : 'obj_gate_shy');
    }
    for (const b of l6.bridge) b.img.setVisible(b.col - v.bridgeCol0 < v.bridge.tiles);
    const g = l6.statues;
    g.clear();
    for (const s of v.statues) {
      const x = s.col * TILE + 2;
      const y = 14 * TILE;
      g.fillStyle(0x8d99ae, 1).fillRect(x, y, 12, 16);
      g.fillStyle(0x2b2d42, 1).fillRect(x + (s.flip ? 6 : 2), y + 5, 4, 1);
    }
    l6.dark.setVisible(v.darkness > 0).setAlpha(v.darkness);
  }

  /** Level 3: tinted bricks behind the room, the lamp, the cone and the tube prompt. */
  private buildLevel3(
    b: Built,
    map: LevelView['map'],
    add: <T extends Phaser.GameObjects.GameObject>(o: T) => T,
  ): void {
    const bricks = add(this.add.graphics().setDepth(-5));
    bricks.fillStyle(LEVEL3.brick.color, LEVEL3.brick.alpha);
    for (let row = 0; row < map.rows; row++) {
      for (let col = 0; col < map.cols; col++) {
        if ((col + row) % 2 === 0) bricks.fillRect(col * TILE, row * TILE, TILE, TILE);
      }
    }
    const lamp = add(this.add.graphics().setDepth(1));
    lamp.fillStyle(0x3b3b3b, 1).fillRect(LEVEL3.lamp.x - 8, 0, 16, LEVEL3.lamp.y - 6);
    lamp.fillStyle(0xfff3b0, 1).fillRect(LEVEL3.lamp.x - 6, LEVEL3.lamp.y - 6, 12, 6);
    b.cone = add(this.add.graphics().setDepth(2));
    b.prompt = add(this.add.graphics().setDepth(6));
    b.king = add(this.add.image(0, 0, 'bullone_idle_0').setOrigin(0, 1).setDepth(1).setVisible(false));
  }

  /** Level 4: the pieces are placed by `drawLevel4`, which follows the width of the world. */
  private buildLevel4(b: Built, add: <T extends Phaser.GameObjects.GameObject>(o: T) => T): void {
    const tile = (key: string): Phaser.GameObjects.TileSprite =>
      add(this.add.tileSprite(0, 0, TILE, TILE, key).setOrigin(0, 0).setDepth(0));
    const tiles = [
      tile(this.tk('tile_brick')),
      tile(this.tk('tile_brick')),
      tile(this.tk('tile_ground_top')),
      tile(this.tk('tile_ground_fill')),
      tile(this.tk('tile_ground_top')),
      tile(this.tk('tile_ground_fill')),
    ];
    b.l4 = {
      g: add(this.add.graphics().setDepth(2)),
      tiles,
      cp: add(this.add.image(0, 0, 'obj_checkpoint_off').setOrigin(0, 0).setDepth(1)),
      note: add(this.add.image(0, 0, 'obj_note').setOrigin(0, 0).setDepth(1)),
      door: add(this.add.image(0, 0, 'obj_door').setOrigin(0, 0).setDepth(1)),
      king: add(this.add.image(0, 0, 'bullone_idle_0').setOrigin(0, 1).setDepth(1).setVisible(false)),
      sig: '',
    };
  }

  private drawLevel4(view: LevelView, built: Built, ticks: number): void {
    const v = view.level4;
    const l4 = built.l4;
    if (!v || !l4) return;
    const sig = [v.W, v.beam.arch, v.rope.tight].join('|');
    if (sig !== l4.sig) {
      l4.sig = sig;
      this.placeLevel4(v, l4);
    }
    l4.cp
      .setTexture(v.cp.active ? 'obj_checkpoint_on' : 'obj_checkpoint_off')
      .setPosition(v.cp.x - 8, L04_Y.floor - TILE);
    l4.note.setPosition(v.note.x - 5, L04_Y.floor - 12);
    l4.door.setPosition(v.door.x - 8, L04_Y.floor - 32);
    const king = l4.king;
    king.setVisible(v.king !== null);
    if (v.king) {
      const frame = v.king.talking ? Math.floor(ticks / 10) % 2 : Math.floor(ticks / 40) % 2;
      king.setTexture(`bullone_${v.king.talking ? 'talk' : 'idle'}_${String(frame)}`);
      king.setPosition(v.king.x - 12, L04_Y.floor).setAlpha(v.king.alpha);
    }
  }

  /** Redraws the terrain, the beam and the rope (only when `W`, the arch or the rope change). */
  private placeLevel4(v: Level4View, l4: NonNullable<Built['l4']>): void {
    const [ceiling, wall, floorTopL, floorFillL, floorTopR, floorFillR] = l4.tiles;
    const put = (
      t: Phaser.GameObjects.TileSprite | undefined,
      x: number,
      y: number,
      w: number,
      h: number,
    ): void => {
      t?.setPosition(x, y)
        .setSize(Math.max(0, w), h)
        .setVisible(w > 0);
    };
    const { x0, x1 } = v.rope;
    put(ceiling, 0, 0, v.W, L04_Y.ceiling);
    put(wall, v.beam.x0, L04_Y.ceiling, v.beam.x1 - v.beam.x0, L04_Y.beamTop - L04_Y.ceiling);
    put(floorTopL, 0, L04_Y.floor, x0, TILE);
    put(floorFillL, 0, L04_Y.floor + TILE, x0, L04_Y.worldHeight - L04_Y.floor - TILE);
    put(floorTopR, x1, L04_Y.floor, v.W - x1, TILE);
    put(floorFillR, x1, L04_Y.floor + TILE, v.W - x1, L04_Y.worldHeight - L04_Y.floor - TILE);
    const g = l4.g;
    g.clear();
    const hex = (c: string): number => Number.parseInt(c.slice(1), 16);
    const point = (t: number, xa: number, xb: number, y: number, ctrl: number): { x: number; y: number } => ({
      x: xa + (xb - xa) * t,
      y: (1 - t) * (1 - t) * y + 2 * (1 - t) * t * ctrl + t * t * y,
    });
    // Beam: an 8 px plank, flat or a quadratic arch rising by `archLift * arch`.
    const rest = L04_Y.beamBottom - LEVEL4.beamThickness / 2;
    const lift = LEVEL4.archLift * v.beam.arch;
    g.lineStyle(LEVEL4.beamThickness, hex(LEVEL4.beamColor), 1);
    g.beginPath();
    const steps = 24;
    for (let i = 0; i <= steps; i++) {
      const p = point(i / steps, v.beam.x0, v.beam.x1, rest, rest - 2 * lift);
      if (i === 0) g.moveTo(p.x, p.y);
      else g.lineTo(p.x, p.y);
    }
    g.strokePath();
    g.fillStyle(hex(LEVEL4.beamNail), 1);
    for (const nx of [v.beam.x0 + 2, v.beam.x1 - 4]) g.fillRect(nx, rest - 2, 2, 4);
    // Rope: straight when tight, a quadratic curve with an arrow of `ropeSag` when slack.
    const ctrl = v.rope.tight ? L04_Y.floor : L04_Y.floor + 2 * LEVEL4.ropeSag;
    g.lineStyle(LEVEL4.ropeThickness, hex(LEVEL4.ropeColor), 1);
    g.beginPath();
    const ropeSteps = 32;
    for (let i = 0; i <= ropeSteps; i++) {
      const p = point(i / ropeSteps, x0, x1, L04_Y.floor, ctrl);
      if (i === 0) g.moveTo(p.x, p.y);
      else g.lineTo(p.x, p.y);
    }
    g.strokePath();
    g.fillStyle(hex(LEVEL4.ropeColor), 1);
    for (let kx = x0; kx <= x1 + 0.001; kx += LEVEL4.knotEvery) {
      const t = (kx - x0) / (x1 - x0);
      g.fillRect(kx - 2, point(t, x0, x1, L04_Y.floor, ctrl).y - 2, 4, 4);
    }
  }

  private drawLevel3(view: LevelView, built: Built, ticks: number): void {
    const l3 = view.level3;
    if (!l3) return;
    const L = LEVEL3.light;
    const cone = built.cone;
    if (cone) {
      cone.clear();
      if (l3.light.on) {
        cone.fillStyle(L.color, L.alpha);
        cone.fillTriangle(
          LEVEL3.lamp.x,
          LEVEL3.lamp.y,
          l3.light.x - l3.light.halfWidth,
          L.floorY,
          l3.light.x + l3.light.halfWidth,
          L.floorY,
        );
      }
    }
    for (const g of built.gate) g.img.setY(g.y - l3.gateLift * GATE_LIFT_PX);
    const prompt = built.prompt;
    if (prompt) {
      prompt.clear();
      if (l3.tubePrompt) {
        const cx = TUBE_X;
        const bob = Math.floor(ticks / 15) % 2 === 0 ? 0 : 2;
        prompt.fillStyle(0xffffff, 1);
        prompt.fillTriangle(cx, 188 + bob, cx - 7, 198 + bob, cx + 7, 198 + bob);
        prompt.fillRect(cx - 3, 198 + bob, 6, 6);
      }
    }
    const king = built.king;
    if (king) {
      king.setVisible(l3.king !== null);
      if (l3.king) {
        const frame = l3.king.talking ? Math.floor(ticks / 10) % 2 : Math.floor(ticks / 40) % 2;
        king.setTexture(`bullone_${l3.king.talking ? 'talk' : 'idle'}_${String(frame)}`);
        king.setPosition(l3.king.x, l3.king.y).setAlpha(l3.king.alpha);
      }
    }
  }

  private clearBuilt(): void {
    if (!this.built) return;
    for (const o of this.built.objects) o.destroy();
    for (const o of this.built.blobbi) o.destroy();
    this.built = null;
  }

  /** Reads the logic and positions the sprite; also called after a manual `step`. */
  draw(): void {
    const bridge = this.bridge;
    const room = bridge.room();
    const view = room.view();
    if (!this.pip) return;
    if (this.built?.key !== (view?.map ?? null)) {
      this.clearBuilt();
      this.built = this.build(view);
    }
    const built = this.built;
    const ticks = bridge.ticks();
    const pip = room.pip();
    this.pip.setTexture(
      pipFrameKey(
        pip,
        ticks,
        view?.pose ?? 'normal',
        (view?.dead ?? false) || (view?.level9?.pipHurt ?? 0) > 0,
        view?.level10 ? 'pipf' : 'pip',
      ),
    );
    this.pip.setVisible(view?.pipInCanvas ?? true);
    this.cameras.main.setBackgroundColor(LEVEL_SKY[bridge.levelNumber()] ?? SKY);
    // Sprite 12 x 16 over a hitbox 10 x 15 centred in x, feet aligned.
    this.pip.setPosition(
      pip.x - (PHYSICS.spriteW - PHYSICS.hitboxW) / 2,
      pip.y + PHYSICS.hitboxH - PHYSICS.spriteH,
    );
    this.pip.setFlipX(pip.facing < 0);

    if (view) this.drawView(view, built, ticks);
    this.drawTexts(view);
    this.fx?.apply(bridge.glitch(), view ? Math.round(view.cameraX) : 0, view?.cameraY ?? 0);
  }

  private drawView(view: LevelView, built: Built, ticks: number): void {
    this.drawLevel3(view, built, ticks);
    this.drawLevel4(view, built, ticks);
    this.drawLevel5(view, built);
    this.drawLevel6(view, built);
    this.drawLevel7(view, built, ticks);
    this.drawLevel8(view, built, ticks);
    if (view.level9 && built.l9) drawLevel9(this, built.l9, view.level9, built.gate, ticks);
    for (const [id, img] of built.blocks) {
      img.setTexture(view.usedBlocks.has(id) ? this.tk('tile_coinblock_used') : this.tk('tile_coinblock'));
    }
    const live = new Set(view.coinCells.map((c) => `${String(c.col)},${String(c.row)}`));
    const frame = `obj_coin_${String(Math.floor(ticks / 7.5) % 4)}`;
    for (const [id, img] of built.coins) {
      img.setVisible(live.has(id));
      if (live.has(id)) img.setTexture(frame);
    }
    view.checkpoints.forEach((c, i) => {
      built.checkpoints[i]?.setTexture(c.active ? 'obj_checkpoint_on' : 'obj_checkpoint_off');
    });
    built.flag?.setTexture(`obj_flag_${String(Math.floor(ticks / 20) % 2)}`);
    while (built.blobbi.length < view.blobbi.length) {
      built.blobbi.push(this.add.image(0, 0, 'blobbo_walk_0').setOrigin(0, 1).setDepth(2));
    }
    built.blobbi.forEach((img, i) => {
      const b = view.blobbi[i];
      img.setVisible(b !== undefined);
      if (!b) return;
      img.setTexture(`blobbo_walk_${String(Math.floor(ticks / 15) % 2)}`);
      img.setPosition(b.x, b.y + LEVEL1.blobbo.h);
      img.setScale(1, b.squashed !== null ? 0.5 : 1);
    });
  }

  private drawTexts(view: LevelView | null): void {
    const i18n = this.bridge.i18n;
    const level = this.bridge.levelNumber();
    this.hud?.setVisible(view?.hudVisible === true);
    if (view) {
      this.hud?.setText(i18n.t('ui.hud.coins', { n: String(view.coins).padStart(2, '0') }));
      const jitter = this.bridge.reduceGlitch() ? 0 : view.hudJitter;
      this.hud?.setPosition(HUD_POSITION.x + jitter, HUD_POSITION.y);
    }
    const banner = level >= 1 && level < 10 && this.bridge.levelTicks() < LEVEL1.bannerTicks;
    const centre = (view?.level4?.W ?? LOGICAL_WIDTH) / 2;
    this.bannerTitle?.setX(centre);
    this.bannerName?.setX(centre);
    this.bannerTitle?.setVisible(banner);
    this.bannerName?.setVisible(banner);
    if (banner) {
      this.bannerTitle?.setText(i18n.t('lvl.banner', { n: level }).toUpperCase());
      this.bannerName?.setText(i18n.t(`lvl.name.${String(level)}` as TextKey));
    }
    this.drawClear(view?.clearTicks ?? null);
  }

  /** `l01.clear`: still for 1 s, then the letters fall one at a time (GDD 8.1). */
  private drawClear(clearTicks: number | null): void {
    if (clearTicks === null) {
      for (const l of this.letters) l.setVisible(false);
      return;
    }
    const text = this.bridge.i18n.t('l01.clear').toUpperCase();
    if (text !== this.lettersFor) {
      for (const l of this.letters) l.destroy();
      const chars = Array.from(text);
      const advance = 16;
      const x0 = (LOGICAL_WIDTH - chars.length * advance) / 2 + advance / 2;
      this.letters = chars.map((ch, i) =>
        this.add
          .text(x0 + i * advance, LOGICAL_HEIGHT / 2, ch, {
            fontFamily: FONT_TITLE,
            fontSize: '16px',
            color: '#ffd23f',
          })
          .setOrigin(0.5, 0.5)
          .setScrollFactor(0)
          .setDepth(20)
          .setShadow(1, 1, '#000000', 0, false, true),
      );
      this.lettersFor = text;
    }
    this.letters.forEach((l, i) => {
      const t = clearTicks - LEVEL1.clearHoldTicks - i * LEVEL1.letterFallTicks;
      l.setVisible(t < 40);
      l.y = LOGICAL_HEIGHT / 2 + (t > 0 ? FALL_GRAVITY * t * t : 0);
    });
  }

  override update(_time: number, delta: number): void {
    this.bridge.frame(delta);
    this.draw();
  }
}
