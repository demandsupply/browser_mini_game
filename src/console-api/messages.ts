/** Console messages (GDD 9.2): text from the dictionary, style by speaker, once per page load when asked. */
import type { I18n, TextParams } from '../i18n/i18n';
import { SPEAKER, type TextKey } from '../i18n/keys';
import type { ConsoleService } from '../services/types';

export interface ConsoleMessages {
  /** Prints now, in the current language. */
  say(key: TextKey, params?: TextParams): void;
  /** Prints only the first time `key` is asked for in this page load. Returns whether it printed. */
  once(key: TextKey, params?: TextParams): boolean;
}

export function createConsoleMessages(deps: { console: ConsoleService; i18n: I18n }): ConsoleMessages {
  const done = new Set<TextKey>();
  const say = (key: TextKey, params: TextParams = {}): void => {
    deps.console.print({
      text: deps.i18n.t(key, params),
      style: SPEAKER[key] === 'marco' ? 'marco' : 'pip',
    });
  };
  return {
    say,
    once(key, params) {
      if (done.has(key)) return false;
      done.add(key);
      say(key, params);
      return true;
    },
  };
}
