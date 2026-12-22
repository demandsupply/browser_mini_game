// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { DIALOGUE_BOX } from '../../config';
import en from '../../i18n/en.json';
import it_ from '../../i18n/it.json';
import { createI18n } from '../../i18n/i18n';
import type { TextKey } from '../../i18n/keys';
import { createDialogueUi } from './dialogue';

const KEY = Object.keys(it_).find((k) => k.startsWith('l1.')) as TextKey;

function setup(anchor: { x: number; y: number } | null, level: number | null = 1) {
  const layer = document.createElement('div');
  document.body.append(layer);
  const i18n = createI18n({ dictionaries: { it: it_, en }, lang: 'it', strict: true });
  const ui = createDialogueUi({
    i18n,
    layer,
    params: () => ({}),
    sfx: () => undefined,
    blocked: () => false,
    instant: true,
    pipAnchor: () => anchor,
    onChange: () => undefined,
  });
  ui.setLevel(level);
  ui.open([KEY]);
  const box = layer.querySelector<HTMLElement>('[data-testid="dialog"]');
  if (box === null) throw new Error('dialog box missing');
  return { ui, box };
}

const BOTTOM_TOP = `${String(DIALOGUE_BOX.bottom.y - 56)}px`;
const TOP = `${String(DIALOGUE_BOX.topY - 56)}px`;

describe('dialogue box placement (F27B: never covers Pip)', () => {
  it('stays at the bottom when Pip is far above it', () => {
    const { box } = setup({ x: 100, y: 100 });
    expect(box.style.top).toBe(BOTTOM_TOP);
  });

  it('stays at the bottom without an anchor', () => {
    const { box } = setup(null);
    expect(box.style.top).toBe(BOTTOM_TOP);
  });

  it('moves to the top when Pip head is inside the box band', () => {
    const { box } = setup({ x: 100, y: DIALOGUE_BOX.bottom.y - 56 + 10 });
    expect(box.style.top).toBe(TOP);
    expect(box.style.left).toBe(`${String(DIALOGUE_BOX.bottom.x)}px`);
  });

  it('moves up exactly at the margin edge, not one pixel before', () => {
    const edge = DIALOGUE_BOX.bottom.y - 56 - DIALOGUE_BOX.avoidMargin;
    expect(setup({ x: 0, y: edge }).box.style.top).toBe(TOP);
    expect(setup({ x: 0, y: edge - 1 }).box.style.top).toBe(BOTTOM_TOP);
  });

  it('does not move when Pip is below the box', () => {
    const { box } = setup({ x: 0, y: DIALOGUE_BOX.bottom.y - 56 + DIALOGUE_BOX.bottom.h + 1 });
    expect(box.style.top).toBe(BOTTOM_TOP);
  });

  it('level 2 keeps the fixed top-left box regardless of Pip', () => {
    const { box } = setup({ x: 100, y: DIALOGUE_BOX.bottom.y }, DIALOGUE_BOX.topLeftLevel);
    expect(box.style.left).toBe(`${String(DIALOGUE_BOX.topLeft.x)}px`);
    expect(box.style.top).toBe(`${String(DIALOGUE_BOX.topLeft.y - 56)}px`);
  });

  it('is dark from the configured level on', () => {
    expect(setup(null, DIALOGUE_BOX.darkFromLevel).box.classList.contains('dialogue-dark')).toBe(true);
    expect(setup(null, DIALOGUE_BOX.darkFromLevel - 1).box.classList.contains('dialogue-dark')).toBe(false);
  });
});
