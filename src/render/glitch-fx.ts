/**
 * Renders the GlitchDirector frame on a scene's main camera (GDD 4.3).
 * WebGL: ColorMatrix (bleed, chroma as hue shift), Quantize, Vignette on the camera filters.
 * Canvas: CSS filter on the canvas element. Scanline, blocks and flash are game objects in both.
 */
import Phaser from 'phaser';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from '../config';
import type { GlitchFrame } from '../core/glitch/director';
import { cssFilterFor } from './glitch-css';

const MAX_BLOCKS = 4;

export interface GlitchFx {
  /** `scrollX` is the horizontal scroll of the level camera (the jitter is added to it). */
  apply(frame: GlitchFrame, scrollX?: number, scrollY?: number): void;
  destroy(): void;
}

interface Filters {
  colorMatrix: Phaser.Filters.ColorMatrix;
  quantize: Phaser.Filters.Quantize;
  vignette: Phaser.Filters.Vignette;
}

export function createGlitchFx(scene: Phaser.Scene): GlitchFx {
  const cam = scene.cameras.main;
  const webgl = scene.sys.game.renderer.type === Phaser.WEBGL;
  const canvas = scene.sys.game.canvas;

  let filters: Filters | null = null;
  if (webgl) {
    const list = cam.filters.external;
    const colorMatrix = list.addColorMatrix();
    const quantize = list.addQuantize({ steps: [32, 32, 32, 32] });
    const vignette = list.addVignette(0.5, 0.5, 0.75, 0);
    colorMatrix.active = false;
    quantize.active = false;
    vignette.active = false;
    filters = { colorMatrix, quantize, vignette };
  }

  const band = scene.add
    .rectangle(0, 0, LOGICAL_WIDTH, 4, 0xffffff, 0.35)
    .setOrigin(0, 0)
    .setDepth(1000)
    .setScrollFactor(0)
    .setVisible(false);
  const blockRects = Array.from({ length: MAX_BLOCKS }, (_, i) =>
    scene.add
      .rectangle(0, 0, 8, 8, i % 2 === 0 ? 0xff2bd6 : 0x00f0ff, 0.35)
      .setOrigin(0, 0)
      .setDepth(1000)
      .setScrollFactor(0)
      .setVisible(false),
  );
  const flash = scene.add
    .rectangle(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT, 0xffffff, 0.5)
    .setOrigin(0, 0)
    .setDepth(1001)
    .setScrollFactor(0)
    .setVisible(false);

  return {
    apply(f, scrollX = 0, scrollY = 0) {
      cam.setScroll(scrollX - f.jitterX, scrollY);
      band.setVisible(f.scanline !== null);
      if (f.scanline) {
        band.setPosition(f.scanline.dx, f.scanline.y);
        band.setSize(LOGICAL_WIDTH, f.scanline.h);
      }
      blockRects.forEach((r, i) => {
        const b = f.blocks[i];
        r.setVisible(b !== undefined);
        if (b) {
          r.setPosition(b.x + b.dx, b.y + b.dy);
          r.setSize(b.w, b.h);
        }
      });
      flash.setVisible(f.flash !== null);
      if (f.flash) flash.setFillStyle(f.flash === 'magenta' ? 0xff2bd6 : 0xffffff, 0.5);

      if (filters) {
        const hue = f.bleed.hue + f.chroma * 6;
        const cm = filters.colorMatrix;
        cm.active = f.bleed.sat < 1 || hue !== 0;
        if (cm.active) {
          cm.colorMatrix.reset();
          cm.colorMatrix.saturate(f.bleed.sat - 1, false);
          cm.colorMatrix.hue(hue, true);
        }
        filters.quantize.active = f.quantize !== null;
        if (f.quantize !== null) {
          const s = f.quantize;
          filters.quantize.steps = [s, s, s, 32];
        }
        filters.vignette.active = f.vignette > 0;
        filters.vignette.strength = f.vignette;
      } else {
        canvas.style.filter = cssFilterFor(f);
      }
    },
    destroy() {
      if (!filters) canvas.style.filter = '';
      cam.setScroll(0, 0);
      [band, flash, ...blockRects].forEach((o) => {
        o.destroy();
      });
      if (filters) {
        cam.filters.external.clear();
        filters = null;
      }
    },
  };
}
