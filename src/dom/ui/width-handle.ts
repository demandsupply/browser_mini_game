/** The handle of the virtual width (GDD 8.4 fallback): a vertical bar on the right edge of the canvas. */
import { LEVEL4 } from '../../config';
import type { I18n } from '../../i18n/i18n';
import { el } from './dom';

export interface WidthHandle {
  setVisible(on: boolean): void;
  /** Position in stage px, relative to the layer. */
  place(left: number, top: number): void;
  destroy(): void;
}

export function mountWidthHandle(deps: {
  layer: HTMLElement;
  i18n: I18n;
  /** Left edge of the canvas in window px and the ratio of window px to virtual px (`k`). */
  host(): { left: number; k: number };
  /** Window px of the stage to window px conversion is done by the caller: it gets the virtual width. */
  onWidth(v: number): void;
}): WidthHandle {
  const { layer, i18n } = deps;
  const node = el('div', { class: 'width-handle', testid: 'l4-handle' }, '\u2194');
  node.style.width = `${String(LEVEL4.handle.w)}px`;
  node.style.height = `${String(LEVEL4.handle.h)}px`;
  node.hidden = true;
  layer.append(node);

  const texts = (): void => {
    node.title = i18n.t('l04.handle.label');
    node.setAttribute('aria-label', i18n.t('l04.handle.label'));
  };
  texts();
  const offLang = i18n.onLangChange(texts);

  let dragging = false;
  const move = (clientX: number): void => {
    const { left, k } = deps.host();
    deps.onWidth((clientX - left) / k);
  };
  node.addEventListener('pointerdown', (e) => {
    dragging = true;
    try {
      node.setPointerCapture(e.pointerId);
    } catch {
      // The pointer may be gone already (synthetic events).
    }
    e.preventDefault();
  });
  node.addEventListener('pointermove', (e) => {
    if (dragging) move(e.clientX);
  });
  const end = (): void => {
    dragging = false;
  };
  node.addEventListener('pointerup', end);
  node.addEventListener('pointercancel', end);

  return {
    setVisible(on) {
      node.hidden = !on;
    },
    place(left, top) {
      node.style.left = `${String(left)}px`;
      node.style.top = `${String(top)}px`;
    },
    destroy() {
      offLang();
      node.remove();
    },
  };
}
