/** Keypad of level 3 (GDD 8.3): 10 digit keys, Clear and OK, also driven by the keyboard, plus the title mirror. */
import { LEVEL3 } from '../../config';
import type { SfxKey } from '../../audio/logic/sfx-defs';
import type { I18n } from '../../i18n/i18n';
import { button, el } from './dom';

export interface Keypad {
  setOpen(open: boolean): void;
  isOpen(): boolean;
  /** Result of the last code: `wrong` shows the message for a while, `right` until the logic closes it. */
  showResult(result: 'wrong' | 'right'): void;
  /** Copy of the tab title below the keypad (S3 aid); `null` hides it. Written with `textContent`. */
  setMirror(text: string | null): void;
  /** One fixed tick: the duration of the wrong-code message. */
  tick(): void;
  destroy(): void;
}

export interface KeypadDeps {
  i18n: I18n;
  layer: HTMLElement;
  sfx(key: SfxKey): void;
  /** True while a panel, a window or a dialogue has the keyboard. */
  blocked(): boolean;
  onSubmit(digits: string): void;
}

const MAX_DIGITS = LEVEL3.codeLength;

export function createKeypad(deps: KeypadDeps): Keypad {
  const { i18n, layer } = deps;
  const box = LEVEL3.keypadBox;
  const mirrorBox = LEVEL3.mirrorBox;
  // The layer starts below the 56 px header of the stage.
  const toLayer = (y: number): string => `${String(y - 56)}px`;

  const root = el('div', {
    class: 'keypad',
    testid: 'keypad',
    role: 'dialog',
    'aria-labelledby': 'keypad-title',
  });
  root.style.cssText = `left:${String(box.x)}px;top:${toLayer(box.y)};width:${String(box.w)}px;height:${String(box.h)}px`;
  root.hidden = true;
  const title = el('div', { class: 'keypad-title', id: 'keypad-title' });
  const display = el('div', { class: 'keypad-display', testid: 'keypad-display' });
  const grid = el('div', { class: 'keypad-grid' });
  const mirror = el('div', { class: 'title-mirror', testid: 'title-mirror' });
  mirror.style.cssText = `left:${String(mirrorBox.x)}px;top:${toLayer(mirrorBox.y)};width:${String(mirrorBox.w)}px;height:${String(mirrorBox.h)}px`;
  mirror.hidden = true;

  let open = false;
  let digits = '';
  let message: 'wrong' | 'right' | null = null;
  let wrongLeft = 0;
  let mirrorText: string | null = null;

  const render = (): void => {
    title.textContent = i18n.t('ui.keypad.title');
    clear.textContent = i18n.t('ui.keypad.clear');
    ok.textContent = i18n.t('ui.keypad.ok');
    display.textContent =
      message === 'wrong'
        ? i18n.t('ui.keypad.wrong')
        : message === 'right'
          ? i18n.t('ui.keypad.right')
          : digits;
  };
  const press = (): void => {
    deps.sfx('sfx.beep');
  };
  const addDigit = (d: string): void => {
    if (message === 'right') return;
    if (message === 'wrong') {
      message = null;
      wrongLeft = 0;
      digits = '';
    }
    if (digits.length < MAX_DIGITS) digits += d;
    press();
    render();
  };
  const backspace = (): void => {
    if (message === 'right') return;
    message = null;
    digits = digits.slice(0, -1);
    press();
    render();
  };
  const clearAll = (): void => {
    if (message === 'right') return;
    message = null;
    digits = '';
    press();
    render();
  };
  const submit = (): void => {
    if (message === 'right') return;
    press();
    deps.onSubmit(digits);
  };

  for (const d of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']) {
    const b = button(
      `keypad-${d}`,
      d,
      () => {
        addDigit(d);
        b.blur();
      },
      'keypad-key',
    );
    grid.append(b);
  }
  const clear = button(
    'keypad-clear',
    '',
    () => {
      clearAll();
      clear.blur();
    },
    'keypad-key keypad-wide',
  );
  const ok = button(
    'keypad-ok',
    '',
    () => {
      submit();
      ok.blur();
    },
    'keypad-key keypad-wide',
  );
  grid.append(clear, ok);
  root.append(title, display, grid);
  layer.append(root, mirror);

  const onKey = (e: KeyboardEvent): void => {
    if (!open || deps.blocked() || e.ctrlKey || e.metaKey || e.altKey) return;
    const digit = /^(?:Digit|Numpad)(\d)$/.exec(e.code)?.[1];
    if (digit !== undefined) {
      e.preventDefault();
      if (!e.repeat) addDigit(digit);
    } else if (e.code === 'Backspace') {
      e.preventDefault();
      if (!e.repeat) backspace();
    } else if (e.code === 'Enter' || e.code === 'NumpadEnter') {
      e.preventDefault();
      if (!e.repeat) submit();
    }
  };
  window.addEventListener('keydown', onKey);
  const offLang = i18n.onLangChange(render);
  render();

  return {
    setOpen(on) {
      if (on === open) return;
      open = on;
      root.hidden = !on;
      if (on) {
        digits = '';
        message = null;
        wrongLeft = 0;
        render();
      }
    },
    isOpen: () => open,
    showResult(result) {
      message = result;
      wrongLeft = result === 'wrong' ? LEVEL3.wrongTicks : 0;
      render();
    },
    setMirror(text) {
      if (text === mirrorText) return;
      mirrorText = text;
      mirror.hidden = text === null;
      mirror.textContent = text ?? '';
    },
    tick() {
      if (message !== 'wrong') return;
      wrongLeft--;
      if (wrongLeft <= 0) {
        message = null;
        digits = '';
        render();
      }
    },
    destroy() {
      window.removeEventListener('keydown', onKey);
      offLang();
      root.remove();
      mirror.remove();
    },
  };
}
