/** Speech bubble above Pip for moving lines and hints (GDD 6.2): max 2 lines, 4 s + 60 ms per character. */
import { BUBBLE } from '../../config';
import type { I18n, TextParams } from '../../i18n/i18n';
import type { TextKey } from '../../i18n/keys';
import { el } from './dom';

export interface Bubbles {
  /** Shows a bubble (replaces the current one). `anchor` gives Pip's head in layer px, or `null` for the top of the stage. */
  show(key: TextKey, params?: TextParams, anchor?: () => { x: number; y: number } | null): void;
  /** One fixed tick: lifetime and position. */
  tick(): void;
  /** Key of the visible bubble, or `null`. */
  current(): TextKey | null;
  hide(): void;
  destroy(): void;
}

export function createBubbles(deps: { i18n: I18n; layer: HTMLElement; params(): TextParams }): Bubbles {
  const { i18n, layer } = deps;
  const node = el('div', { class: 'bubble', testid: 'bubble', role: 'status' });
  node.hidden = true;
  layer.append(node);

  let key: TextKey | null = null;
  let extra: TextParams = {};
  let anchor: (() => { x: number; y: number } | null) | undefined;
  let left = 0;

  const draw = (): void => {
    node.hidden = key === null;
    if (key === null) return;
    node.textContent = i18n.t(key, { ...deps.params(), ...extra });
  };
  const place = (): void => {
    const p = anchor?.() ?? null;
    if (p) {
      node.style.left = `${String(Math.round(p.x))}px`;
      node.style.top = `${String(Math.round(p.y - BUBBLE.gapAbove))}px`;
      node.classList.remove('bubble-top');
    } else {
      node.style.left = '50%';
      node.style.top = '16px';
      node.classList.add('bubble-top');
    }
  };

  const offLang = i18n.onLangChange(draw);

  return {
    show(k, params = {}, a) {
      key = k;
      extra = params;
      anchor = a;
      left = Math.round(
        BUBBLE.baseTicks + BUBBLE.perCharTicks * i18n.t(k, { ...deps.params(), ...params }).length,
      );
      draw();
      place();
    },
    tick() {
      if (key === null) return;
      left--;
      if (left <= 0) {
        key = null;
        draw();
        return;
      }
      place();
    },
    current: () => key,
    hide() {
      key = null;
      draw();
    },
    destroy() {
      offLang();
      node.remove();
    },
  };
}
