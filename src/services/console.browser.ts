import { CONSOLE_STYLES } from '../config';
import type { ConsoleService } from './types';

interface ConsoleDeps {
  console?: Pick<Console, 'log'>;
  window?: object;
}

export function createConsoleService(deps: ConsoleDeps = {}): ConsoleService {
  const out = deps.console ?? console;
  const win = deps.window ?? window;
  return {
    print({ text, style }) {
      out.log('%c' + text.replaceAll('%', '%%'), CONSOLE_STYLES[style]);
    },
    installGlobal(name, api) {
      Object.defineProperty(win, name, {
        value: api,
        configurable: true,
        enumerable: false,
        writable: false,
      });
    },
  };
}
