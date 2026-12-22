// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import en from '../../i18n/en.json';
import it_ from '../../i18n/it.json';
import { createI18n } from '../../i18n/i18n';
import { createRng } from '../../core/rng';
import { POST_VIEW } from '../../config';
import { createPostNote } from './post-note';

const created: { destroy(): void }[] = [];
afterEach(() => {
  for (const n of created.splice(0)) n.destroy();
});

function setup(seed = 1) {
  const layer = document.createElement('div');
  document.body.append(layer);
  const i18n = createI18n({ dictionaries: { it: it_, en }, lang: 'it', strict: true });
  const onOpen = vi.fn();
  const onClose = vi.fn();
  const note = createPostNote({
    i18n,
    layer,
    rng: createRng(seed),
    params: () => ({ name: 'Ada' }),
    onOpen,
    onClose,
  });
  created.push(note);
  const q = (id: string): HTMLElement | null => layer.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  return { layer, i18n, note, onOpen, onClose, q };
}

describe('post-game note', () => {
  it('the clickable spot is hidden until the scene activates it', () => {
    const { note, q } = setup();
    expect(q('post-note')?.hidden).toBe(true);
    note.setActive(true);
    expect(q('post-note')?.hidden).toBe(false);
  });

  it('cannot open while inactive', () => {
    const { note, onOpen } = setup();
    note.open();
    expect(note.isOpen()).toBe(false);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('opens on click with the player name and the music box request', () => {
    const { note, q, onOpen } = setup();
    note.setActive(true);
    q('post-note')?.click();
    expect(note.isOpen()).toBe(true);
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(q('post-note-overlay')?.hidden).toBe(false);
    expect(q('post-note')?.hidden).toBe(true);
    expect(q('post-note-text')?.textContent).toContain('Caro Ada,');
    expect(q('post-note-text')?.textContent).toContain('- Pip');
  });

  it('inserts the name as text, never as markup', () => {
    const layer = document.createElement('div');
    document.body.append(layer);
    const i18n = createI18n({ dictionaries: { it: it_, en }, lang: 'it', strict: true });
    const note = createPostNote({
      i18n,
      layer,
      rng: createRng(1),
      params: () => ({ name: '<img src=x>' }),
      onOpen: () => undefined,
      onClose: () => undefined,
    });
    note.setActive(true);
    created.push(note);
    note.open();
    expect(layer.querySelector('img')).toBeNull();
    expect(layer.textContent).toContain('<img src=x>');
  });

  it('every line is tilted within the configured bound, and the lines differ', () => {
    const { note, q } = setup();
    note.setActive(true);
    note.open();
    const rows = [...(q('post-note-text')?.querySelectorAll<HTMLElement>('.post-note-line') ?? [])];
    expect(rows.length).toBeGreaterThanOrEqual(6);
    const angles = rows.map((r) =>
      parseFloat(/rotate\((-?[\d.]+)deg\)/.exec(r.style.transform)?.[1] ?? 'NaN'),
    );
    for (const a of angles) {
      expect(Number.isNaN(a)).toBe(false);
      expect(Math.abs(a)).toBeLessThanOrEqual(POST_VIEW.lineTiltDeg);
    }
    expect(new Set(angles).size).toBeGreaterThan(1);
  });

  it('is deterministic for a given seed', () => {
    const tilts = (seed: number): string[] => {
      const { note, q } = setup(seed);
      note.setActive(true);
      note.open();
      return [...(q('post-note-text')?.querySelectorAll<HTMLElement>('.post-note-line') ?? [])].map(
        (r) => r.style.transform,
      );
    };
    expect(tilts(7)).toEqual(tilts(7));
    expect(tilts(7)).not.toEqual(tilts(8));
  });

  it.each(['Escape', 'KeyE', 'Enter'])('%s closes the note and notifies once', (code) => {
    const { note, onClose, q } = setup();
    note.setActive(true);
    note.open();
    window.dispatchEvent(new KeyboardEvent('keydown', { code, cancelable: true }));
    expect(note.isOpen()).toBe(false);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(q('post-note-overlay')?.hidden).toBe(true);
    expect(q('post-note')?.hidden).toBe(false);
  });

  it('other keys and modified keys do not close it', () => {
    const { note } = setup();
    note.setActive(true);
    note.open();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyA' }));
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', ctrlKey: true }));
    expect(note.isOpen()).toBe(true);
  });

  it('re-renders in the new language while open', () => {
    const { note, i18n, q } = setup();
    note.setActive(true);
    note.open();
    i18n.setLang('en');
    expect(q('post-note-text')?.textContent).toContain('Dear Ada,');
    expect(q('post-note-overlay')?.textContent).toContain('A note');
  });

  it('destroy removes the elements and the key listener', () => {
    const { note, layer, onClose } = setup();
    note.setActive(true);
    note.open();
    note.destroy();
    expect(layer.children.length).toBe(0);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
    expect(onClose).not.toHaveBeenCalled();
  });
});
