import Phaser from 'phaser';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH, PHYSICS, TILE } from '../config';
import { createGlitchFx, type GlitchFx } from '../render/glitch-fx';
import type { SceneBridge } from './bridge';

export const LEVEL_SCENE_KEY = 'Level';

/** Hosts the current level's logic and draws it. Until the real levels exist it draws the test room. */
export class LevelScene extends Phaser.Scene {
  private readonly bridge: SceneBridge;
  private pip?: Phaser.GameObjects.Image;
  private fx: GlitchFx | undefined;

  constructor(bridge: SceneBridge) {
    super(LEVEL_SCENE_KEY);
    this.bridge = bridge;
  }

  create(): void {
    this.cameras.main.setBackgroundColor(0x6ec6ff);
    const rows = Math.floor(LOGICAL_HEIGHT / TILE);
    for (let x = 0; x < LOGICAL_WIDTH; x += TILE) {
      this.add.image(x, (rows - 1) * TILE, 'tile_ground_top').setOrigin(0, 0);
    }
    this.pip = this.add.image(0, 0, 'pip_idle_0').setOrigin(0, 0);
    this.fx = createGlitchFx(this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.fx?.destroy();
      this.fx = undefined;
    });
    this.draw();
    this.bridge.sceneReady(LEVEL_SCENE_KEY);
  }

  /** Reads the logic and positions the sprite; also called after a manual `step`. */
  draw(): void {
    const pip = this.bridge.room().pip();
    if (!this.pip) return;
    const moving = Math.abs(pip.vx) > 5;
    const key = !pip.grounded
      ? pip.vy < 0
        ? 'pip_jump_0'
        : 'pip_fall_0'
      : moving
        ? `pip_walk_${String(Math.floor(this.bridge.ticks() / 6) % 4)}`
        : `pip_idle_${String(Math.floor(this.bridge.ticks() / 30) % 2)}`;
    this.pip.setTexture(key);
    // Sprite 12 x 16 over a hitbox 10 x 15 centred in x, feet aligned.
    this.pip.setPosition(
      pip.x - (PHYSICS.spriteW - PHYSICS.hitboxW) / 2,
      pip.y + PHYSICS.hitboxH - PHYSICS.spriteH,
    );
    this.pip.setFlipX(pip.facing < 0);
    this.fx?.apply(this.bridge.glitch());
  }

  override update(_time: number, delta: number): void {
    this.bridge.frame(delta);
    this.draw();
  }
}
