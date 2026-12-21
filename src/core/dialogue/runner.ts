/** Dialogue queue with typewriter reveal (GDD 6.2). Pure: no DOM, no real time. */
import { DIALOGUE_DEFAULT_SPEED, DIALOGUE_SPEED, TICKS_PER_SECOND } from '../../config';
import type { Speaker, TextKey } from '../../i18n/keys';

export interface SpeakerSpeed {
  cps: number;
  blipEvery: number;
}

export interface DialogueView {
  key: TextKey;
  speaker: Speaker;
  /** Whole text of the line, placeholders resolved. */
  text: string;
  /** Visible part. */
  shown: string;
  complete: boolean;
}

export interface DialogueRunnerDeps {
  /** Text of a key in the current language, placeholders resolved. */
  render(key: TextKey): string;
  speakerOf(key: TextKey): Speaker;
  /** Test build `fast=1`: the whole line appears at once. */
  instant?: boolean;
}

export interface DialogueRunner {
  /** Starts a dialogue, or appends the lines when one is already open. */
  open(keys: readonly TextKey[]): void;
  isOpen(): boolean;
  view(): DialogueView | null;
  /**
   * Advances the typewriter by one tick; returns how many blips must sound now.
   * Does nothing when closed or complete.
   */
  tick(): number;
  /** Key press: completes the line while typing, otherwise moves to the next one. */
  advance(): 'completed' | 'next' | 'closed' | 'none';
  /** Language changed: the current line is rewritten at once, complete (GDD 6.2). */
  relocalize(): void;
}

export const speedOf = (speaker: Speaker): SpeakerSpeed =>
  speaker === 'pip' || speaker === 'sistema' || speaker === 'bullone' || speaker === 'marco'
    ? DIALOGUE_SPEED[speaker]
    : DIALOGUE_DEFAULT_SPEED;

export function createDialogueRunner(deps: DialogueRunnerDeps): DialogueRunner {
  let queue: TextKey[] = [];
  let text = '';
  /** Reveal progress in 1/60 character units (integer arithmetic: no rounding drift). */
  let progress = 0;
  let blipped = 0;

  const chars = (): number => Array.from(text).length;
  const revealed = (): number => Math.floor(progress / TICKS_PER_SECOND);
  const load = (): void => {
    const key = queue[0];
    text = key === undefined ? '' : deps.render(key);
    progress = deps.instant === true ? chars() * TICKS_PER_SECOND : 0;
    blipped = 0;
  };
  const complete = (): boolean => revealed() >= chars();

  return {
    open(keys) {
      if (keys.length === 0) return;
      const wasOpen = queue.length > 0;
      queue = [...queue, ...keys];
      if (!wasOpen) load();
    },
    isOpen: () => queue.length > 0,
    view() {
      const key = queue[0];
      if (key === undefined) return null;
      return {
        key,
        speaker: deps.speakerOf(key),
        text,
        shown: Array.from(text).slice(0, revealed()).join(''),
        complete: complete(),
      };
    },
    tick() {
      const key = queue[0];
      if (key === undefined || complete()) return 0;
      const { cps, blipEvery } = speedOf(deps.speakerOf(key));
      progress = Math.min(chars() * TICKS_PER_SECOND, progress + cps);
      const total = Math.floor(revealed() / blipEvery);
      const n = total - blipped;
      blipped = total;
      return Math.max(0, n);
    },
    advance() {
      if (queue.length === 0) return 'none';
      if (!complete()) {
        progress = chars() * TICKS_PER_SECOND;
        return 'completed';
      }
      queue = queue.slice(1);
      if (queue.length === 0) {
        text = '';
        return 'closed';
      }
      load();
      return 'next';
    },
    relocalize() {
      if (queue.length === 0) return;
      const key = queue[0];
      if (key === undefined) return;
      text = deps.render(key);
      progress = chars() * TICKS_PER_SECOND;
    },
  };
}
