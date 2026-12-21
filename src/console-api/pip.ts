/** `window.pip` (GDD 7.6): a frozen object with fixed functions and accessors. Never interprets strings. */
import type { TextKey } from '../i18n/keys';
import type { ConsoleMessages } from './messages';

/** Level 8 hooks (GDD 8.8); `null` outside that level. */
export interface Level8Hooks {
  /** True when the value is allowed and has been applied. */
  setGravity(n: number): boolean;
  /** True when `s` matches the player name (trimmed, case-insensitive) and the name line was activated. */
  setPlayerName(s: string): boolean;
  setLoop(v: boolean): void;
}

export interface PipApiContext {
  messages: ConsoleMessages;
  /** True in the post-game (GDD 10.4). */
  postGame(): boolean;
  /** Full reset (GDD 10.4); only called in the post-game. */
  reset(): void;
  level8(): Level8Hooks | null;
}

export interface PipApi {
  readonly aiuto: () => void;
  readonly help: () => void;
  readonly torna: () => void;
  readonly comeBack: () => void;
  gravity: unknown;
  playerName: unknown;
  loop: unknown;
}

export function createPipApi(ctx: PipApiContext): PipApi {
  const { messages } = ctx;
  const notNow = (): void => {
    messages.say('console.notnow');
  };
  const bad = (): void => {
    messages.say('console.l08.badvalue');
  };
  const help = (): void => {
    const lines: TextKey[] = ['console.aiuto.title', 'console.aiuto.help'];
    if (ctx.level8() !== null) lines.push('console.aiuto.l08');
    if (ctx.postGame()) lines.push('console.aiuto.torna');
    lines.forEach((k) => {
      messages.say(k);
    });
  };
  const back = (): void => {
    if (!ctx.postGame()) {
      notNow();
      return;
    }
    messages.say('console.reset.done');
    ctx.reset();
  };

  const api = {
    aiuto: help,
    help,
    torna: back,
    comeBack: back,
  } as PipApi;
  Object.defineProperties(api, {
    gravity: {
      enumerable: true,
      get: () => undefined,
      set: (n: unknown) => {
        const h = ctx.level8();
        if (h === null) notNow();
        else if (typeof n !== 'number' || !h.setGravity(n)) bad();
      },
    },
    playerName: {
      enumerable: true,
      get: () => undefined,
      set: (s: unknown) => {
        const h = ctx.level8();
        if (h === null) notNow();
        else if (typeof s !== 'string' || !h.setPlayerName(s)) bad();
      },
    },
    loop: {
      enumerable: true,
      get: () => undefined,
      set: (v: unknown) => {
        const h = ctx.level8();
        if (h === null) notNow();
        else if (v === false) h.setLoop(false);
        else bad();
      },
    },
  });
  return Object.freeze(api);
}
