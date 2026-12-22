/** Speech bubble above Pip for moving lines and hints (GDD 6.2): max 2 lines, 4 s + 60 ms per character. */
import { BUBBLE } from '../../config';
import type { I18n, TextParams } from '../../i18n/i18n';
import type { TextKey } from '../../i18n/keys';
import { el } from './dom';

export interface Bubbles {
  /** Shows a bubble (replaces the current one). `anchor` gives Pip's head in layer px, or `null` for the top of the stage. */
  show(
    key: TextKey,
    params?: TextParams,
    anchor?: () => { x: number; y: number } | null,
    /** Optional label written before the text (hints: `ui.hint.label`). */
    label?: TextKey,
    /** Fixed lifetime in ticks instead of the length-based default. */
    ticks?: number,
  ): void;
  /** One fixed tick: lifetime and position. */
  tick(): void;
  /** Key of the visible bubble, or `null`. */
  current(): TextKey | null;
  hide(): void;
  destroy(): void;
}

export function createBubbles(deps: {
  i18n: I18n;
  layer: HTMLElement;
  params(): TextParams;
  /** `data-testid` of the bubble (default `bubble`; hints use `hint`). */
  testid?: string;
}): Bubbles {
  const { i18n, layer } = deps;
  const node = el('div', { class: 'bubble', testid: deps.testid ?? 'bubble', role: 'status' });
  node.hidden = true;
  layer.append(node);

  let key: TextKey | null = null;
  let extra: TextParams = {};
  let anchor: (() => { x: number; y: number } | null) | undefined;
  let left = 0;
  let label: TextKey | null = null;

  const full = (k: TextKey): string => {
    const body = i18n.t(k, { ...deps.params(), ...extra });
    return label === null ? body : `${i18n.t(label)}: ${body}`;
  };
  const draw = (): void => {
    node.hidden = key === null;
    if (key === null) return;
    node.textContent = full(key);
  };
  const place = (): void => {
    const p = anchor?.() ?? null;
    if (p) {
      // Clamp inside the layer so the bubble is never cut by the canvas edge.
      const w = node.offsetWidth;
      const h = node.offsetHeight;
      const x = layer.clientWidth > 0 ? Math.min(Math.max(p.x, w / 2), layer.clientWidth - w / 2) : p.x;
      const y = Math.max(p.y - BUBBLE.gapAbove, h);
      node.style.left = `${String(Math.round(x))}px`;
      node.style.top = `${String(Math.round(y))}px`;
      node.classList.remove('bubble-top');
    } else {
      node.style.left = '50%';
      node.style.top = '16px';
      node.classList.add('bubble-top');
    }
  };

  const offLang = i18n.onLangChange(draw);

  return {
    show(k, params = {}, a, l, lifetime) {
      key = k;
      extra = params;
      anchor = a;
      label = l ?? null;
      left = lifetime ?? Math.round(BUBBLE.baseTicks + BUBBLE.perCharTicks * full(k).length);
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
