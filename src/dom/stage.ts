/** Stage DOM (GDD 4.5, 4.6, 8.4): scaled 1024 x 640 box with the 2006 site header and the canvas host. */
import { STAGE } from '../config';
import { freeWidthLayout, type FreeWidthLayout } from '../core/free-width';
import type { I18n } from '../i18n/i18n';
import type { ViewportService } from '../services/types';

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** `s = min(innerWidth / 1024, innerHeight / 640)` clamped to [0.75, 2] (GDD 4.6). */
export function computeScale(w: number, h: number): number {
  return clamp(Math.min(w / STAGE.width, h / STAGE.height), STAGE.minScale, STAGE.maxScale);
}

export { freeWidthLayout, type FreeWidthLayout };

/** True when the window is below the supported minimum (GDD 7.5); free-width levels allow 480 wide. */
export function isWindowTooSmall(w: number, h: number, freeWidth = false): boolean {
  return w < (freeWidth ? STAGE.freeMinWindowW : STAGE.minWindowW) || h < STAGE.minWindowH;
}

export interface Stage {
  readonly root: HTMLElement;
  /** Parent of the Phaser canvas. */
  readonly canvasHost: HTMLElement;
  /** Level 2: the 2006 site, behind the header and the canvas. */
  readonly siteLayer: HTMLElement;
  /** Level 2: Pip of the page, above the canvas. */
  readonly pageLayer: HTMLElement;
  /** Layer for DOM panels (menus, dialogues...), above the canvas. */
  readonly uiLayer: HTMLElement;
  /** Slot in the header for the language button. */
  readonly headerTools: HTMLElement;
  scale(): number;
  setFreeWidth(on: boolean): void;
  /** Geometry of the free-width mode, or `null` in the normal one. */
  freeLayout(): FreeWidthLayout | null;
  /** Size of the canvas host in stage px (level 4 handle); the normal size is 1024 x 576. */
  setCanvasBox(w: number, h: number): void;
  /** Ratio of the canvas box to its normal height (1 when it is not reduced). */
  canvasFit(): number;
  isTooSmall(): boolean;
  onTooSmall(h: (small: boolean) => void): () => void;
  destroy(): void;
}

function div(testId: string | null, cls: string): HTMLDivElement {
  const d = document.createElement('div');
  d.className = cls;
  if (testId) d.dataset.testid = testId;
  return d;
}

/** Builds the stage inside `root` (the `#stage` element) and keeps it scaled to the window. */
export function mountStage(root: HTMLElement, viewport: ViewportService, i18n: I18n): Stage {
  root.textContent = '';
  root.classList.add('stage');

  const header = div('site-header', 'stage-header');
  const title = document.createElement('span');
  title.className = 'stage-header-title';
  const counter = document.createElement('span');
  counter.className = 'stage-header-counter';
  const tools = div(null, 'stage-header-tools');
  header.append(title, counter, tools);

  const canvasHost = div('canvas-host', 'stage-canvas');
  const uiLayer = div('ui-layer', 'stage-ui');
  const siteLayer = div('site-layer', 'site-layer');
  siteLayer.hidden = true;
  const pageLayer = div('page-layer', 'page-layer');
  root.append(siteLayer, header, canvasHost, pageLayer, uiLayer);

  const small = div('small-overlay', 'small-overlay');
  small.hidden = true;
  small.setAttribute('role', 'alert');
  const smallTitle = document.createElement('h2');
  const smallBody = document.createElement('p');
  small.append(smallTitle, smallBody);
  document.body.append(small);

  let freeWidth = false;
  let free: FreeWidthLayout | null = null;
  let fit = 1;
  let scale = 1;
  let tooSmall = false;
  const handlers = new Set<(small: boolean) => void>();

  const texts = (): void => {
    title.textContent = i18n.t('sito.header');
    counter.textContent = i18n.t('sito.counter_small');
    smallTitle.textContent = i18n.t('ui.small.title');
    smallBody.textContent = i18n.t('ui.small.body', {
      n: freeWidth ? STAGE.freeMinWindowW : STAGE.minWindowW,
    });
  };

  const layout = (): void => {
    const { w, h } = viewport.size();
    free = freeWidth ? freeWidthLayout(w, h) : null;
    scale = free ? free.scale : computeScale(w, h);
    root.classList.toggle('free', free !== null);
    root.style.width = free ? `${String(free.stageWidth)}px` : '';
    root.style.transform = `translate(-50%, -50%) scale(${String(scale)})`;
    const nowSmall = isWindowTooSmall(w, h, freeWidth);
    small.hidden = !nowSmall;
    if (nowSmall !== tooSmall) {
      tooSmall = nowSmall;
      handlers.forEach((fn) => {
        fn(nowSmall);
      });
    }
  };

  texts();
  layout();
  const offResize = viewport.onResize(layout);
  const offLang = i18n.onLangChange(texts);

  return {
    root,
    canvasHost,
    siteLayer,
    pageLayer,
    uiLayer,
    headerTools: tools,
    scale: () => scale,
    setFreeWidth(on) {
      freeWidth = on;
      texts();
      layout();
    },
    freeLayout: () => free,
    setCanvasBox(bw, bh) {
      const normal = bw === STAGE.canvasWidth && bh === STAGE.canvasHeight;
      canvasHost.style.width = normal ? '' : `${String(bw)}px`;
      canvasHost.style.height = normal ? '' : `${String(bh)}px`;
      fit = bh / STAGE.canvasHeight;
    },
    canvasFit: () => fit,
    isTooSmall: () => tooSmall,
    onTooSmall(h) {
      handlers.add(h);
      return () => handlers.delete(h);
    },
    destroy() {
      offResize();
      offLang();
      small.remove();
    },
  };
}
