// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { createI18n } from '../../i18n/i18n';
import en from '../../i18n/en.json';
import it_ from '../../i18n/it.json';
import { mountWidthHandle } from './width-handle';

const setup = () => {
  document.body.innerHTML = '<div id="layer"></div>';
  const layer = document.querySelector<HTMLElement>('#layer');
  if (!layer) throw new Error('no layer');
  const i18n = createI18n({ dictionaries: { it: it_, en }, lang: 'it' });
  const widths: number[] = [];
  const handle = mountWidthHandle({
    layer,
    i18n,
    host: () => ({ left: 0, k: 0.5 }),
    onWidth: (v) => widths.push(v),
  });
  const node = layer.querySelector<HTMLElement>('[data-testid="l4-handle"]');
  if (!node) throw new Error('no handle');
  return { handle, node, widths, i18n };
};

const pointer = (type: string, clientX: number): Event => {
  const e = new Event(type, { bubbles: true });
  Object.assign(e, { clientX, pointerId: 1 });
  return e;
};

describe('width handle', () => {
  it('turns the pointer position into a virtual width while dragging', () => {
    const { node, widths } = setup();
    node.dispatchEvent(pointer('pointerdown', 300));
    node.dispatchEvent(pointer('pointermove', 300));
    expect(widths).toEqual([600]);
    node.dispatchEvent(pointer('pointerup', 300));
    node.dispatchEvent(pointer('pointermove', 400));
    expect(widths).toEqual([600]);
  });

  it('ignores moves without a press', () => {
    const { node, widths } = setup();
    node.dispatchEvent(pointer('pointermove', 300));
    expect(widths).toEqual([]);
  });

  it('has the label as title and follows the language', () => {
    const { node, i18n, handle } = setup();
    expect(node.title).toBe(it_['l04.handle.label']);
    i18n.setLang('en');
    expect(node.title).toBe(en['l04.handle.label']);
    expect(node.hidden).toBe(true);
    handle.setVisible(true);
    expect(node.hidden).toBe(false);
  });
});
