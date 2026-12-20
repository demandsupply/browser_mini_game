import Phaser from 'phaser';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH, TILE, TITLE_VIEW } from '../config';
import { FONT_TITLE } from '../render/fonts';
import type { SceneBridge } from './bridge';

export const TITLE_SCENE_KEY = 'Title';

/** GDD 6.3: sky, scrolling clouds, Pip idle on a grass strip and the logo. */
export class TitleScene extends Phaser.Scene {
  private readonly bridge: SceneBridge;
  private pip?: Phaser.GameObjects.Image;
  private logo?: Phaser.GameObjects.Text;
  private clouds: Phaser.GameObjects.Image[] = [];
  private offLang?: () => void;

  constructor(bridge: SceneBridge) {
    super(TITLE_SCENE_KEY);
    this.bridge = bridge;
  }

  create(): void {
    this.cameras.main.setBackgroundColor(TITLE_VIEW.sky);
    this.clouds = [60, 220, 380].map((x, i) =>
      this.add
        .image(x, 90 + i * 22, 'bg_cloud')
        .setOrigin(0, 0)
        .setAlpha(0.95),
    );
    for (let x = 0; x < LOGICAL_WIDTH; x += TILE) {
      this.add.image(x, TITLE_VIEW.grassY, 'tile_ground_top').setOrigin(0, 0);
      for (let y = TITLE_VIEW.grassY + TILE; y < LOGICAL_HEIGHT; y += TILE) {
        this.add.image(x, y, 'tile_ground_fill').setOrigin(0, 0);
      }
    }
    this.pip = this.add.image(LOGICAL_WIDTH / 2, TITLE_VIEW.grassY, 'pip_idle_0').setOrigin(0.5, 1);
    this.logo = this.add
      .text(LOGICAL_WIDTH / 2, TITLE_VIEW.logoY, '', {
        fontFamily: FONT_TITLE,
        fontSize: '16px',
        color: TITLE_VIEW.logoColor,
        stroke: TITLE_VIEW.logoStroke,
        strokeThickness: 1,
      })
      .setOrigin(0.5, 0.5);
    this.refreshTexts();
    this.offLang = this.bridge.i18n.onLangChange(() => {
      this.refreshTexts();
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.offLang?.();
    });
    this.bridge.sceneReady(TITLE_SCENE_KEY);
  }

  private refreshTexts(): void {
    this.logo?.setText(this.logoText(false));
  }

  private logoText(glitch: boolean): string {
    const i18n = this.bridge.i18n;
    return (glitch ? i18n.t('ui.title.glitch') : i18n.t('titolo.menu')).toUpperCase();
  }

  override update(_time: number, delta: number): void {
    this.bridge.frame(delta);
    const ticks = this.bridge.ticks();
    const frame = this.bridge.titleFrame();
    const idle = Math.floor(ticks / 30) % 2;
    this.pip?.setTexture(
      frame.looking ? `pip_look_${String(Math.floor(ticks / 8) % 2)}` : `pip_idle_${String(idle)}`,
    );
    this.logo?.setText(this.logoText(frame.logoGlitch));
    for (const c of this.clouds) {
      c.x = ((c.x + (TITLE_VIEW.cloudSpeed * delta) / 1000 + 64) % (LOGICAL_WIDTH + 128)) - 64;
    }
  }
}
