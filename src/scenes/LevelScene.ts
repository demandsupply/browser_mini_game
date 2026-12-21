import Phaser from 'phaser';
import { LEVEL1, LEVEL_SKY, LOGICAL_HEIGHT, LOGICAL_WIDTH, PHYSICS, TILE } from '../config';
import type { PipState } from '../game/entities/pip';
import type { TextKey } from '../i18n/keys';
import type { LevelView } from '../game/room';
import { createGlitchFx, type GlitchFx } from '../render/glitch-fx';
import { FONT_TITLE } from '../render/fonts';
import type { SceneBridge } from './bridge';

export const LEVEL_SCENE_KEY = 'Level';

/** Texture of Pip for a state: used by the scene and by Pip of the page (level 2). */
export function pipFrameKey(
  pip: PipState,
  ticks: number,
  pose: 'normal' | 'look' = 'normal',
  hurt = false,
): string {
  const moving = Math.abs(pip.vx) > 5;
  if (hurt) return 'pip_hurt_0';
  if (pose === 'look') return `pip_look_${String(Math.floor(ticks / 15) % 2)}`;
  if (!pip.grounded) return pip.vy < 0 ? 'pip_jump_0' : 'pip_fall_0';
  return moving
    ? `pip_walk_${String(Math.floor(ticks / 6) % 4)}`
    : `pip_idle_${String(Math.floor(ticks / 30) % 2)}`;
}

const SKY = LEVEL_SKY[1] ?? 0x6ec6ff;
const HUD_POSITION = { x: 6, y: 6 } as const;
const FALL_GRAVITY = 0.35;

interface Built {
  /** Identity of what is built: the level map, or `null` for the test room. */
  key: unknown;
  objects: Phaser.GameObjects.GameObject[];
  blocks: Map<string, Phaser.GameObjects.Image>;
  coins: Map<string, Phaser.GameObjects.Image>;
  blobbi: Phaser.GameObjects.Image[];
  checkpoints: Phaser.GameObjects.Image[];
  flag: Phaser.GameObjects.Image | null;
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
    };
    const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      b.objects.push(o);
      return o;
    };
    if (!view) {
      const rows = Math.floor(LOGICAL_HEIGHT / TILE);
      for (let x = 0; x < LOGICAL_WIDTH; x += TILE) {
        add(this.add.image(x, (rows - 1) * TILE, 'tile_ground_top').setOrigin(0, 0));
      }
      return b;
    }
    const map = view.map;
    for (let i = 0; i < 9; i++) {
      add(
        this.add
          .image(30 + i * 130, 24 + ((i * 37) % 70), 'bg_cloud')
          .setOrigin(0, 0)
          .setScrollFactor(0.3, 1)
          .setDepth(-10)
          .setAlpha(0.95),
      );
    }
    for (let row = 0; row < map.rows; row++) {
      for (let col = 0; col < map.cols; col++) {
        const ch = map.at(col, row);
        const x = col * TILE;
        const y = row * TILE;
        const tile = (key: string): Phaser.GameObjects.Image =>
          add(this.add.image(x, y, key).setOrigin(0, 0).setDepth(0));
        if (ch === '#') tile(map.at(col, row - 1) === '#' ? 'tile_ground_fill' : 'tile_ground_top');
        else if (ch === '=') tile('tile_brick');
        else if (ch === '?') b.blocks.set(`${String(col)},${String(row)}`, tile('tile_coinblock'));
        else if (ch === '-') tile('tile_platform');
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
    this.pip.setTexture(pipFrameKey(pip, ticks, view?.pose ?? 'normal', view?.dead ?? false));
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
    this.fx?.apply(bridge.glitch(), view ? Math.round(view.cameraX) : 0);
  }

  private drawView(view: LevelView, built: Built, ticks: number): void {
    for (const [id, img] of built.blocks) {
      img.setTexture(view.usedBlocks.has(id) ? 'tile_coinblock_used' : 'tile_coinblock');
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
    this.hud?.setVisible(view !== null);
    if (view) {
      this.hud?.setText(i18n.t('ui.hud.coins', { n: String(view.coins).padStart(2, '0') }));
      const jitter = this.bridge.reduceGlitch() ? 0 : view.hudJitter;
      this.hud?.setPosition(HUD_POSITION.x + jitter, HUD_POSITION.y);
    }
    const banner = level >= 1 && level < 10 && this.bridge.levelTicks() < LEVEL1.bannerTicks;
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
