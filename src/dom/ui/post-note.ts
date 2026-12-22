/** The note of Pip in the post-game (GDD 10.1): a clickable spot over the canvas and a lined-paper overlay. */
import type { Rng } from '../../core/rng';
import { LOGICAL_WIDTH, POST_VIEW, TILE } from '../../config';
import type { I18n } from '../../i18n/i18n';
import { button, el } from './dom';

export interface PostNote {
  /** Shows or hides the clickable spot (only in the post-game scene). */
  setActive(active: boolean): void;
  open(): void;
  close(): void;
  isOpen(): boolean;
  destroy(): void;
}

export interface PostNoteDeps {
  i18n: I18n;
  layer: HTMLElement;
  rng: Rng;
  params(): { name: string };
  /** Plays the music box (first two bars of T1). */
  onOpen(): void;
  onClose(): void;
}

const CLOSE_CODES = new Set(['Escape', 'KeyE', 'Enter', 'NumpadEnter']);

export function createPostNote(deps: PostNoteDeps): PostNote {
  const { i18n, layer } = deps;
  let open = false;
  let active = false;

  // The spot covers the sprite; the layer is the canvas at 2x (1024 x 576).
  const k = 1024 / LOGICAL_WIDTH;
  const spot = button(
    'post-note',
    '',
    () => {
      api.open();
    },
    'post-note-spot',
  );
  spot.style.left = `${String(POST_VIEW.noteCol * TILE * k)}px`;
  spot.style.top = `${String(((POST_VIEW.noteRow + 1) * TILE - 12 * POST_VIEW.noteScale) * k)}px`;
  spot.style.width = `${String(10 * POST_VIEW.noteScale * k)}px`;
  spot.style.height = `${String(12 * POST_VIEW.noteScale * k)}px`;
  spot.hidden = true;

  const title = el('div', { class: 'post-note-title' });
  const body = el('div', { class: 'post-note-body', testid: 'post-note-text' });
  const closeBtn = button('post-note-close', '', () => {
    api.close();
  });
  const root = el(
    'section',
    { class: 'post-note', testid: 'post-note-overlay', role: 'dialog' },
    title,
    body,
    closeBtn,
  );
  root.hidden = true;
  layer.append(spot, root);

  /** Seeded tilt of each line, redrawn at every opening. */
  let tilts: number[] = [];
  const render = (): void => {
    spot.hidden = !active || open;
    spot.setAttribute('aria-label', i18n.t('post.note.title'));
    root.hidden = !open;
    if (!open) return;
    title.textContent = i18n.t('post.note.title');
    closeBtn.textContent = i18n.t('ui.note.close');
    const lines = i18n.t('post.note.body', deps.params()).split('\n');
    body.replaceChildren();
    lines.forEach((line, i) => {
      const row = el('div', { class: 'post-note-line' });
      row.textContent = line === '' ? '\u00a0' : line;
      const tilt = (tilts[i] ??= (deps.rng.next() * 2 - 1) * POST_VIEW.lineTiltDeg);
      row.style.transform = `rotate(${tilt.toFixed(3)}deg)`;
      body.append(row);
    });
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    if (!open || e.repeat || !CLOSE_CODES.has(e.code) || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    api.close();
  };
  window.addEventListener('keydown', onKeyDown, true);
  const offLang = i18n.onLangChange(render);

  const api: PostNote = {
    setActive(v) {
      active = v;
      render();
      if (v && !open) spot.focus();
    },
    open() {
      if (open || !active) return;
      open = true;
      tilts = [];
      deps.onOpen();
      render();
      closeBtn.focus();
    },
    close() {
      if (!open) return;
      open = false;
      render();
      if (active) spot.focus();
      deps.onClose();
    },
    isOpen: () => open,
    destroy() {
      window.removeEventListener('keydown', onKeyDown, true);
      offLang();
      spot.remove();
      root.remove();
    },
  };
  return api;
}
