/** Level 10 data (GDD 8.10): the map copied from the GDD, the dialogue sequences and the hints. */
import type { HintStep } from '../../../core/hints/scheduler';
import type { TextKey } from '../../../i18n/keys';

export const L10_MAP: readonly string[] = [
  ...Array.from({ length: 14 }, () => '................................'),
  '................P...............',
  '________________________________',
  '................................',
  '................................',
];

const nn = (n: number): string => String(n).padStart(2, '0');
const mainKeys = (from: number): TextKey[] =>
  Array.from({ length: 13 - from }, (_, i) => `l10.${nn(from + i)}` as TextKey);

/** `l10.01` to `l10.12`. */
export const MAIN_KEYS: readonly TextKey[] = mainKeys(1);
/** After a closure during the dialogue: `l10.early.01`, then from `l10.03`. */
export const EARLY_KEYS: readonly TextKey[] = ['l10.early.01', ...mainKeys(3)];
/** Back to the level from the menu: from `l10.03`. */
export const RESUME_KEYS: readonly TextKey[] = mainKeys(3);
export const RELOADED_KEYS: readonly TextKey[] = ['l10.reloaded.01', 'l10.reloaded.02'];
export const WAIT_KEYS: readonly TextKey[] = ['l10.wait.1', 'l10.wait.2', 'l10.wait.3'];
/** The line where Pip starts to look at the player, and the one that arms the ending. */
export const LOOK_LINE: TextKey = 'l10.03';
export const ARM_LINE: TextKey = 'l10.12';

export const L10_HINTS: Readonly<Record<'close', HintStep>> = {
  close: { id: 'close', keys: ['l10.hint.s1', 'l10.hint.s2', 'l10.hint.s3'] },
};
