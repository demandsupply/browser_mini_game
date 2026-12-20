import Phaser from 'phaser';
import { createAllTextures } from '../render/textures';
import { loadFonts } from '../render/fonts';

export const BOOT_SCENE_KEY = 'Boot';

/** Loads the fonts, creates every generated texture, then starts the next scene. */
export class BootScene extends Phaser.Scene {
  private readonly next: string | (() => string);

  constructor(next: string | (() => string)) {
    super(BOOT_SCENE_KEY);
    this.next = next;
  }

  create(): void {
    void loadFonts().then(() => {
      createAllTextures(this.textures);
      this.scene.start(typeof this.next === 'function' ? this.next() : this.next);
    });
  }
}
