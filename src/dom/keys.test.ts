// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { Action } from '../core/input';
import { createKeyReader, type KeyReader } from './keys';

const press = (type: 'keydown' | 'keyup', code: string, init: KeyboardEventInit = {}): KeyboardEvent => {
  const e = new KeyboardEvent(type, { code, cancelable: true, ...init });
  window.dispatchEvent(e);
  return e;
};

describe('keyboard map (GDD 1.3)', () => {
  let reader: KeyReader | null = null;
  afterEach(() => {
    reader?.destroy();
    reader = null;
  });

  it.each([
    ['ArrowLeft', Action.Left],
    ['KeyA', Action.Left],
    ['ArrowRight', Action.Right],
    ['KeyD', Action.Right],
    ['Space', Action.Jump],
    ['ArrowUp', Action.Jump],
    ['KeyW', Action.Jump],
    ['KeyZ', Action.Jump],
    ['KeyE', Action.Interact],
    ['Enter', Action.Interact],
    ['ArrowDown', Action.Interact],
    ['KeyH', Action.Hint],
    ['KeyR', Action.Restart],
    ['KeyC', Action.Eyes],
  ])('%s maps to its action, and releasing clears it', (code, action) => {
    reader = createKeyReader(window);
    const e = press('keydown', code);
    expect(e.defaultPrevented).toBe(true);
    expect(reader.mask()).toBe(action);
    press('keyup', code);
    expect(reader.mask()).toBe(0);
  });

  it('combines keys, ignores unmapped keys and modifier chords', () => {
    reader = createKeyReader(window);
    press('keydown', 'KeyD');
    press('keydown', 'Space');
    expect(reader.mask()).toBe(Action.Right | Action.Jump);
    const esc = press('keydown', 'Escape');
    expect(esc.defaultPrevented).toBe(false);
    press('keydown', 'KeyR', { ctrlKey: true });
    expect(reader.mask()).toBe(Action.Right | Action.Jump);
  });

  it('disabling clears held keys and ignores new ones; blur clears', () => {
    reader = createKeyReader(window);
    press('keydown', 'KeyA');
    reader.setEnabled(false);
    expect(reader.mask()).toBe(0);
    const e = press('keydown', 'KeyA');
    expect(e.defaultPrevented).toBe(false);
    expect(reader.mask()).toBe(0);
    reader.setEnabled(true);
    press('keydown', 'KeyA');
    expect(reader.mask()).toBe(Action.Left);
    window.dispatchEvent(new Event('blur'));
    expect(reader.mask()).toBe(0);
  });
});
