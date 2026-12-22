import { faviconFace } from '../art/sprites';
import { coin } from '../art/procedural';
import { placeOnCanvas, scaleNearest, type Rgba } from '../art/pixelart';

export type FaviconKind = 'coin' | 'face' | 'face-closed' | 'empty';

function toCanvas(img: Rgba): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  c.getContext('2d')?.putImageData(
    new ImageData(new Uint8ClampedArray(img.data), img.width, img.height),
    0,
    0,
  );
  return c;
}

/** Gold coin (title, levels 1-2) or Pip's face (from level 3), 16 x 16 logical px at 2x. */
export function faviconCanvas(kind: FaviconKind): HTMLCanvasElement {
  // Post-game (GDD 10.1): fully transparent 16 x 16.
  if (kind === 'empty') {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 16;
    return c;
  }
  return toCanvas(
    kind === 'coin'
      ? scaleNearest(placeOnCanvas(coin(0), 16, 16, 4, 4), 2)
      : faviconFace(kind === 'face-closed'),
  );
}
