/** `?diag=sprites`: shows every generated frame in a grid (test build only). */
import Phaser from 'phaser';
import { BootScene } from '../scenes/BootScene';

const ZOOM = 2;
const PAD = 6;

class SpritesDiagScene extends Phaser.Scene {
  constructor() {
    super('DiagSprites');
  }

  create(): void {
    const keys = this.textures.getTextureKeys().filter((k) => !k.startsWith('__'));
    const width = this.scale.width;
    this.add.rectangle(0, 0, width, this.scale.height, 0x6ec6ff).setOrigin(0, 0);
    let x = PAD;
    let y = PAD;
    let rowH = 0;
    for (const key of keys) {
      const img = this.add.image(0, 0, key).setOrigin(0, 0).setScale(ZOOM);
      const w = img.displayWidth;
      const h = img.displayHeight;
      if (x + w + PAD > width) {
        x = PAD;
        y += rowH + PAD;
        rowH = 0;
      }
      img.setPosition(x, y);
      x += w + PAD;
      rowH = Math.max(rowH, h);
    }
    const done = document.createElement('div');
    done.dataset.testid = 'diag-sprites-ready';
    done.textContent = String(keys.length);
    done.style.cssText = 'position:absolute;left:0;top:0;width:1px;height:1px;overflow:hidden';
    document.querySelector('#stage')?.appendChild(done);
  }
}

export function mountSpritesDiag(): void {
  const stage = document.querySelector<HTMLElement>('#stage');
  if (!stage) return;
  stage.textContent = '';
  new Phaser.Game({
    type: Phaser.AUTO,
    parent: stage,
    width: 1024,
    height: 640,
    pixelArt: true,
    backgroundColor: '#6ec6ff',
    scene: [new BootScene('DiagSprites'), SpritesDiagScene],
  });
}
