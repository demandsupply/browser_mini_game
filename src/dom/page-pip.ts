/** Pip of the page (GDD 8.2): a 24 x 32 canvas with Pip's sprite at 2x, positioned over the site. */
import { LEVEL2, PHYSICS } from '../config';

export interface PagePipState {
  /** Top-left corner of the hitbox, in stage px. */
  readonly x: number;
  readonly y: number;
  readonly facing: -1 | 1;
}

export interface PagePip {
  readonly canvas: HTMLCanvasElement;
  /** Draws the sprite `key` at the hitbox position, or hides Pip when `pip` is `null`. */
  render(pip: PagePipState | null, key: string): void;
  destroy(): void;
}

const SCALE = LEVEL2.physicsScale;
const W = PHYSICS.spriteW * SCALE;
const H = PHYSICS.spriteH * SCALE;
/** Sprite offset from the hitbox corner: centred in x, feet aligned (as in the canvas, doubled). */
const OFFSET_X = ((PHYSICS.hitboxW - PHYSICS.spriteW) / 2) * SCALE;
const OFFSET_Y = (PHYSICS.hitboxH - PHYSICS.spriteH) * SCALE;

export function mountPagePip(layer: HTMLElement, frame: (key: string) => CanvasImageSource | null): PagePip {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  canvas.className = 'page-pip';
  canvas.dataset.testid = 'page-pip';
  canvas.hidden = true;
  layer.append(canvas);
  const ctx = canvas.getContext('2d');
  let lastKey = '';
  let lastFacing = 0;
  return {
    canvas,
    render(pip, key) {
      canvas.hidden = pip === null;
      if (pip === null || !ctx) return;
      canvas.style.left = `${String(Math.round(pip.x + OFFSET_X))}px`;
      canvas.style.top = `${String(Math.round(pip.y + OFFSET_Y))}px`;
      if (key === lastKey && pip.facing === lastFacing) return;
      const img = frame(key);
      if (!img) return;
      lastKey = key;
      lastFacing = pip.facing;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, W, H);
      ctx.save();
      if (pip.facing < 0) {
        ctx.translate(W, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(img, 0, 0, W, H);
      ctx.restore();
    },
    destroy() {
      canvas.remove();
    },
  };
}
