/** The 2006 site behind the canvas (GDD 4.5, 8.2): fixed boxes at the coordinates of the level 2 data. */
import { LEVEL2 } from '../config';
import { L02_ELEMENTS, L02_NEWS_KEYS, type SiteElement } from '../game/levels/l02/data';
import type { PageView } from '../game/room';
import type { I18n } from '../i18n/i18n';
import type { TextKey } from '../i18n/keys';

export interface Site {
  /** The site exists only in level 2. */
  setVisible(on: boolean): void;
  /** Draws a frame of the page: canvas geometry, opacity, counter, link effects, help arrow. */
  render(page: PageView | null): void;
  destroy(): void;
}

export interface SiteDeps {
  siteLayer: HTMLElement;
  canvasHost: HTMLElement;
  i18n: I18n;
  /** The player clicked the goal link. */
  onLinkClick(): void;
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const px = (n: number): string => `${String(Math.round(n * 100) / 100)}px`;
const digits = (n: number): string => String(n).padStart(6, '0');

export function mountSite(deps: SiteDeps): Site {
  const { siteLayer, canvasHost, i18n } = deps;
  const boxes = new Map<string, HTMLElement>();
  const refresh: (() => void)[] = [];
  let counter = LEVEL2.counterBefore as number;

  const make = (e: SiteElement): HTMLElement => {
    const box = document.createElement('div');
    box.className = `site-box site-${e.id === 'guestTitle' ? 'guest-title' : e.id.toLowerCase()}`;
    box.dataset.testid = e.id === 'guestTitle' ? 'site-guest-title' : `site-${e.id.toLowerCase()}`;
    box.style.left = px(e.x);
    box.style.top = px(e.y);
    box.style.width = px(e.w);
    box.style.height = px(e.h);
    return box;
  };

  const text = (node: HTMLElement, key: TextKey, params?: () => Record<string, string | number>): void => {
    const draw = (): void => {
      node.textContent = i18n.t(key, params?.());
    };
    draw();
    refresh.push(draw);
  };

  let linkButton: HTMLButtonElement | null = null;
  let linkBox: HTMLElement | null = null;
  for (const e of L02_ELEMENTS) {
    const box = make(e);
    boxes.set(e.id, box);
    siteLayer.append(box);
    if (e.id === 'E1') continue;
    if (e.id === 'E3') {
      const title = document.createElement('div');
      title.className = 'site-title';
      text(title, 'sito.news.title');
      box.append(title);
      for (const k of L02_NEWS_KEYS) {
        const line = document.createElement('div');
        line.className = 'site-line';
        text(line, k);
        box.append(line);
      }
    } else if (e.id === 'E8') {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'site-link';
      button.dataset.testid = 'l2-link';
      text(button, 'sito.level2');
      button.addEventListener('click', () => {
        button.blur();
        deps.onLinkClick();
      });
      box.append(button);
      linkButton = button;
      linkBox = box;
    } else if (e.key) {
      text(box, e.key, e.id === 'E2' ? () => ({ n: digits(counter) }) : undefined);
    }
  }

  const arrow = document.createElement('div');
  arrow.className = 'site-arrow';
  arrow.dataset.testid = 'site-arrow';
  arrow.hidden = true;
  siteLayer.append(arrow);

  const offLang = i18n.onLangChange(() => {
    refresh.forEach((fn) => {
      fn();
    });
  });

  const resetCanvas = (): void => {
    for (const p of ['left', 'top', 'width', 'height'] as const) canvasHost.style[p] = '';
  };

  return {
    setVisible(on) {
      siteLayer.hidden = !on;
      if (!on) resetCanvas();
    },
    render(page) {
      if (siteLayer.hidden || page === null) return;
      const full = LEVEL2.canvasFull;
      const small = LEVEL2.canvasSmall;
      const t = page.canvasT;
      canvasHost.style.left = px(lerp(full.x, small.x, t));
      canvasHost.style.top = px(lerp(full.y, small.y, t));
      canvasHost.style.width = px(lerp(full.w, small.w, t));
      canvasHost.style.height = px(lerp(full.h, small.h, t));
      siteLayer.style.opacity = String(page.siteAlpha);
      siteLayer.dataset.cracks = String(page.cracks);
      if (page.counter !== counter) {
        counter = page.counter;
        refresh.forEach((fn) => {
          fn();
        });
      }
      if (linkButton && linkBox) {
        linkButton.style.outline = page.link.armed ? `${String(page.link.pulsePx)}px solid #0000ee` : '';
        linkButton.style.outlineOffset = page.link.armed ? `-${String(page.link.pulsePx)}px` : '';
        linkButton.dataset.armed = page.link.armed ? '1' : '0';
        linkBox.style.transform = page.link.shakeX === 0 ? '' : `translateX(${String(page.link.shakeX)}px)`;
      }
      const target = page.arrow ? L02_ELEMENTS.find((e) => e.id === page.arrow) : undefined;
      arrow.hidden = !(target && page.arrowOn);
      if (target) {
        arrow.style.left = px(target.x + target.w / 2 - 6);
        arrow.style.top = px(target.y - 18);
      }
    },
    destroy() {
      offLang();
      siteLayer.textContent = '';
    },
  };
}
