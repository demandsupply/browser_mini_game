import Phaser from 'phaser';
import { LOGICAL_HEIGHT, POST_VIEW, TILE, TITLE_VIEW } from '../config';
import { L01_MAP } from '../game/levels/l01/data';
import { allTextureImages } from '../render/textures';
import { greyNumber, type Rgba } from '../art/pixelart';
import type { SceneBridge } from './bridge';

export const POST_SCENE_KEY = 'Post';

const GREY_PREFIX = 'g_';

function toGrey(img: Rgba): Rgba {
  const data = new Uint8ClampedArray(img.data);
  for (let i = 0; i < data.length; i += 4) {
    const y = Math.round(0.299 * (data[i] ?? 0) + 0.587 * (data[i + 1] ?? 0) + 0.114 * (data[i + 2] ?? 0));
    data[i] = data[i + 1] = data[i + 2] = y;
  }
  return { ...img, data };
}

/** GDD 10.1: the first screen of level 1, greyscale, empty. The note of Pip is a DOM button over it. */
export class PostScene extends Phaser.Scene {
  private readonly bridge: SceneBridge;
  private clouds: Phaser.GameObjects.Image[] = [];
  private note?: Phaser.GameObjects.Image;
  private images: Map<string, Rgba> | null = null;

  constructor(bridge: SceneBridge) {
    super(POST_SCENE_KEY);
    this.bridge = bridge;
  }

  private grey(key: string): string {
    const gk = GREY_PREFIX + key;
    if (!this.textures.exists(gk)) {
      this.images ??= allTextureImages();
      const img = this.images.get(key);
      if (!img) throw new Error(`Missing texture ${key}`);
      const tex = this.textures.createCanvas(gk, img.width, img.height);
      if (!tex) throw new Error(`Cannot create texture ${gk}`);
      const g = toGrey(img);
      tex.context.putImageData(new ImageData(new Uint8ClampedArray(g.data), g.width, g.height), 0, 0);
      tex.refresh();
    }
    return gk;
  }

  create(): void {
    this.cameras.main.setBackgroundColor(greyNumber(TITLE_VIEW.sky));
    this.clouds = [60, 220, 380].map((x, i) =>
      this.add
        .image(x, 90 + i * 22, this.grey('bg_cloud'))
        .setOrigin(0, 0)
        .setAlpha(0.95),
    );
    const rows = L01_MAP.length;
    const at = (c: number, r: number): string => L01_MAP[r]?.charAt(c) ?? '.';
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < POST_VIEW.cols; c++) {
        const ch = at(c, r);
        let key: string | null = null;
        if (ch === '#') key = at(c, r - 1) === '#' ? 'tile_ground_fill' : 'tile_ground_top';
        else if (ch === '=' || ch === '?') key = 'tile_brick';
        else if (ch === '-') key = 'tile_platform';
        if (key === null) continue;
        this.add.image(c * TILE, r * TILE + (LOGICAL_HEIGHT - rows * TILE), this.grey(key)).setOrigin(0, 0);
      }
    }
    // Pip's note, 2x, on his start tile (feet on the tile row below).
    this.note = this.add
      .image(POST_VIEW.noteCol * TILE, (POST_VIEW.noteRow + 1) * TILE, 'obj_note')
      .setOrigin(0, 1)
      .setScale(POST_VIEW.noteScale);
    this.bridge.sceneReady(POST_SCENE_KEY);
  }

  override update(_time: number, delta: number): void {
    this.bridge.frame(delta);
    const phase = (this.bridge.ticks() / POST_VIEW.floatPeriodTicks) * Math.PI * 2;
    this.note?.setY(
      (POST_VIEW.noteRow + 1) * TILE - POST_VIEW.floatAmp - Math.sin(phase) * POST_VIEW.floatAmp,
    );
    for (const c of this.clouds) {
      c.x = ((c.x + (TITLE_VIEW.cloudSpeed * delta) / 1000 + 64) % (512 + 128)) - 64;
    }
  }
}
