import { Action } from '../core/input';

/** Physical key (`KeyboardEvent.code`) to action mask (GDD 1.3). Esc is handled by the UI. */
const KEY_MASKS: Readonly<Record<string, number>> = {
  ArrowLeft: Action.Left,
  KeyA: Action.Left,
  ArrowRight: Action.Right,
  KeyD: Action.Right,
  Space: Action.Jump,
  ArrowUp: Action.Jump,
  KeyW: Action.Jump,
  KeyZ: Action.Jump,
  KeyE: Action.Interact,
  Enter: Action.Interact,
  NumpadEnter: Action.Interact,
  ArrowDown: Action.Interact,
  KeyH: Action.Hint,
  KeyR: Action.Restart,
  KeyC: Action.Eyes,
};

export interface KeyReader {
  /** Mask of the keys currently held. */
  mask(): number;
  /** While disabled keys are ignored (and not swallowed): a DOM panel is open. */
  setEnabled(on: boolean): void;
  destroy(): void;
}

export function createKeyReader(target: Window): KeyReader {
  const held = new Set<string>();
  let enabled = true;
  const onDown = (e: KeyboardEvent): void => {
    if (!enabled || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!(e.code in KEY_MASKS)) return;
    held.add(e.code);
    e.preventDefault();
  };
  const onUp = (e: KeyboardEvent): void => {
    held.delete(e.code);
  };
  const onBlur = (): void => {
    held.clear();
  };
  target.addEventListener('keydown', onDown);
  target.addEventListener('keyup', onUp);
  target.addEventListener('blur', onBlur);
  return {
    mask() {
      let m = 0;
      for (const code of held) m |= KEY_MASKS[code] ?? 0;
      return m;
    },
    setEnabled(on) {
      enabled = on;
      if (!on) held.clear();
    },
    destroy() {
      target.removeEventListener('keydown', onDown);
      target.removeEventListener('keyup', onUp);
      target.removeEventListener('blur', onBlur);
    },
  };
}
