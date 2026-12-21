// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import en from '../../i18n/en.json';
import it_ from '../../i18n/it.json';
import { createI18n } from '../../i18n/i18n';
import { createKeypad } from './keypad';

function setup(blocked = false): {
  layer: HTMLElement;
  pad: ReturnType<typeof createKeypad>;
  submits: string[];
  sfx: string[];
  i18n: ReturnType<typeof createI18n>;
  block(on: boolean): void;
} {
  const layer = document.createElement('div');
  document.body.append(layer);
  const submits: string[] = [];
  const sfx: string[] = [];
  const i18n = createI18n({ dictionaries: { it: it_, en }, lang: 'it', strict: true });
  let isBlocked = blocked;
  const pad = createKeypad({
    i18n,
    layer,
    sfx: (k) => sfx.push(k),
    blocked: () => isBlocked,
    onSubmit: (d) => submits.push(d),
  });
  return {
    layer,
    pad,
    submits,
    sfx,
    i18n,
    block: (on) => {
      isBlocked = on;
    },
  };
}

const key = (code: string): void => {
  window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true }));
};
const q = (layer: HTMLElement, id: string): HTMLElement => {
  const node = layer.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  if (!node) throw new Error(id);
  return node;
};

describe('keypad', () => {
  it('types digits, ignores the fifth, deletes and submits', () => {
    const s = setup();
    s.pad.setOpen(true);
    for (const c of ['Digit4', 'Numpad7', 'Digit1', 'Digit9', 'Digit5']) key(c);
    expect(q(s.layer, 'keypad-display').textContent).toBe('4719');
    key('Backspace');
    expect(q(s.layer, 'keypad-display').textContent).toBe('471');
    key('Enter');
    expect(s.submits).toEqual(['471']);
    expect(s.sfx.length).toBeGreaterThan(0);
    s.pad.destroy();
  });

  it('works with the buttons and the clear key', () => {
    const s = setup();
    s.pad.setOpen(true);
    q(s.layer, 'keypad-3').click();
    q(s.layer, 'keypad-0').click();
    expect(q(s.layer, 'keypad-display').textContent).toBe('30');
    q(s.layer, 'keypad-clear').click();
    expect(q(s.layer, 'keypad-display').textContent).toBe('');
    q(s.layer, 'keypad-8').click();
    q(s.layer, 'keypad-ok').click();
    expect(s.submits).toEqual(['8']);
    s.pad.destroy();
  });

  it('shows the wrong code message for 60 ticks', () => {
    const s = setup();
    s.pad.setOpen(true);
    key('Digit1');
    s.pad.showResult('wrong');
    expect(q(s.layer, 'keypad-display').textContent).toBe('CODICE ERRATO');
    for (let i = 0; i < 59; i++) s.pad.tick();
    expect(q(s.layer, 'keypad-display').textContent).toBe('CODICE ERRATO');
    s.pad.tick();
    expect(q(s.layer, 'keypad-display').textContent).toBe('');
    s.pad.showResult('wrong');
    key('Digit2');
    expect(q(s.layer, 'keypad-display').textContent).toBe('2');
    s.pad.showResult('right');
    expect(q(s.layer, 'keypad-display').textContent).toBe('APERTO');
    s.pad.destroy();
  });

  it('ignores the keys when closed or blocked', () => {
    const s = setup();
    key('Digit1');
    s.pad.setOpen(true);
    expect(q(s.layer, 'keypad-display').textContent).toBe('');
    s.block(true);
    key('Digit2');
    key('Enter');
    expect(q(s.layer, 'keypad-display').textContent).toBe('');
    expect(s.submits).toEqual([]);
    s.pad.destroy();
  });

  it('follows the language and writes the mirror as text', () => {
    const s = setup();
    s.pad.setOpen(true);
    expect(q(s.layer, 'keypad-clear').textContent).toBe('Cancella');
    s.i18n.setLang('en');
    expect(q(s.layer, 'keypad-clear').textContent).toBe('Clear');
    expect(q(s.layer, 'title-mirror').hidden).toBe(true);
    s.pad.setMirror('<b>x</b>');
    expect(q(s.layer, 'title-mirror').hidden).toBe(false);
    expect(q(s.layer, 'title-mirror').textContent).toBe('<b>x</b>');
    expect(q(s.layer, 'title-mirror').children).toHaveLength(0);
    s.pad.setMirror(null);
    expect(q(s.layer, 'title-mirror').hidden).toBe(true);
    s.pad.destroy();
    vi.restoreAllMocks();
  });
});
