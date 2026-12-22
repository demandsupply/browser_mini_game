/** Marco's notes overlay (GDD 9.1): graph paper, typewriter text, closes with the button, Esc, E or Enter. */
import { createDialogueRunner, type DialogueRunner } from '../../core/dialogue/runner';
import type { SfxKey } from '../../audio/logic/sfx-defs';
import type { I18n } from '../../i18n/i18n';
import type { TextKey } from '../../i18n/keys';
import { button, el } from './dom';

export const NOTE_IDS = ['n1', 'n2', 'n3', 'n4', 'n5', 'n6'] as const;
export type NoteId = (typeof NOTE_IDS)[number];

export const noteBodyKey = (id: NoteId): TextKey => `note.${id}.body` as TextKey;
export const noteDateKey = (id: NoteId): TextKey => `note.${id}.date` as TextKey;

export interface NoteOverlay {
  open(id: NoteId): void;
  isOpen(): boolean;
  current(): NoteId | null;
  /** One fixed tick: typewriter and `sfx.type`. */
  tick(): void;
  close(): void;
  destroy(): void;
}

export interface NoteDeps {
  i18n: I18n;
  layer: HTMLElement;
  sfx(key: SfxKey): void;
  /** `fast=1` in the test build: no typewriter. */
  instant?: boolean;
  /** Closed by the player (the game resumes). */
  onClose(id: NoteId): void;
}

const CLOSE_CODES = new Set(['Escape', 'KeyE', 'Enter', 'NumpadEnter']);

export function createNoteOverlay(deps: NoteDeps): NoteOverlay {
  const { i18n, layer } = deps;
  let id: NoteId | null = null;

  const runner: DialogueRunner = createDialogueRunner({
    render: (key) => i18n.t(key),
    // Marco's speed: 55 characters per second, a blip for every character.
    speakerOf: () => 'marco',
    instant: deps.instant ?? false,
  });

  const title = el('div', { class: 'note-title', id: 'note-title' });
  const date = el('div', { class: 'note-date', testid: 'note-date' });
  const text = el('div', { class: 'note-text', testid: 'note-text', 'aria-live': 'polite' });
  const closeBtn = button('note-close', '', () => {
    api.close();
  });
  const root = el(
    'section',
    {
      class: 'note',
      testid: 'note',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'note-title',
    },
    title,
    date,
    text,
    closeBtn,
  );
  root.hidden = true;
  layer.append(root);

  const render = (): void => {
    root.hidden = id === null;
    if (id === null) return;
    title.textContent = i18n.t('ui.note.title');
    date.textContent = i18n.t(noteDateKey(id));
    closeBtn.textContent = i18n.t('ui.note.close');
    text.textContent = runner.view()?.shown ?? i18n.t(noteBodyKey(id));
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    if (id === null || e.repeat || !CLOSE_CODES.has(e.code) || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    api.close();
  };
  window.addEventListener('keydown', onKeyDown, true);
  const offLang = i18n.onLangChange(() => {
    if (id === null) return;
    runner.relocalize();
    render();
  });

  const api: NoteOverlay = {
    open(next) {
      if (id !== null) return;
      id = next;
      runner.open([noteBodyKey(next)]);
      deps.sfx('sfx.note');
      render();
      closeBtn.focus();
    },
    isOpen: () => id !== null,
    current: () => id,
    tick() {
      if (id === null) return;
      if (runner.tick() > 0) deps.sfx('sfx.type');
      render();
    },
    close() {
      if (id === null) return;
      const closed = id;
      id = null;
      // Drains the queue: the runner is reused by the next note.
      for (let i = 0; i < 4 && runner.isOpen(); i++) runner.advance();
      render();
      deps.onClose(closed);
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown, true);
      offLang();
      root.remove();
    },
  };
  return api;
}
