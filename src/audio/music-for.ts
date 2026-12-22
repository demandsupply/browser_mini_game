import type { Screen } from '../game/game-state';
import { TITLE_VOLUME, type ThemeRequest } from './director';
import { themeForLevel } from './logic/themes';

/** Music of each screen (GDD 5.4): T1 quiet on the title, one theme per group of levels, silence afterwards. */
export function musicFor(screen: Screen, level: number | null, armed = false): ThemeRequest | null {
  if (screen === 'level') {
    // Level 10 with the ending armed: the music has faded out and must not come back (GDD 5.4).
    if (level === 10 && armed) return null;
    const n = Math.max(level ?? 1, 1);
    return { id: themeForLevel(n), level: n };
  }
  if (screen === 'post' || screen === 'iframe') return null;
  return { id: 'T1', volume: TITLE_VOLUME, title: true };
}
