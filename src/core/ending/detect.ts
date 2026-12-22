/** Decision taken at page load about the end of the game (GDD 8.10, "Rilevamento della chiusura"). Pure logic. */
import type { NavType } from '../../services/types';

/** `nav` = navigation type (normal); the others are the fallbacks of the GDD. */
export type EndingMode = 'nav' | 'session' | 'lastHide';
export type LoadVerdict = 'keep' | 'reloaded' | 'closed';

export interface DetectInput {
  readonly ending: 'none' | 'armed' | 'done';
  readonly navType: NavType | null;
  /** The session key was present before this load wrote it. */
  readonly sessionPresent: boolean;
  readonly mode: EndingMode;
  readonly lastHide: number | null;
  readonly now: number;
  readonly reloadWindowMs: number;
}

export function decideEnding(i: DetectInput): LoadVerdict {
  if (i.ending !== 'armed') return 'keep';
  if (i.mode === 'session') return i.sessionPresent ? 'reloaded' : 'closed';
  if (i.mode === 'lastHide') {
    if (i.lastHide === null) return 'closed';
    const delta = i.now - i.lastHide;
    return delta >= 0 && delta <= i.reloadWindowMs ? 'reloaded' : 'closed';
  }
  if (i.navType === 'reload') return 'reloaded';
  if (i.navType === null) return i.sessionPresent ? 'reloaded' : 'closed';
  return 'closed';
}
