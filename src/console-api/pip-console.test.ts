import { describe, expect, it } from 'vitest';
import { createFakeConsole } from '../services/console.fake';
import { createI18n } from '../i18n/i18n';
import en from '../i18n/en.json';
import it_ from '../i18n/it.json';
import { createConsoleMessages } from './messages';
import { createPipApi, type Level8Hooks } from './pip';

function make(opts: { post?: boolean; l8?: Level8Hooks | null } = {}) {
  const con = createFakeConsole();
  const i18n = createI18n({ dictionaries: { it: it_, en }, lang: 'en', strict: true });
  const messages = createConsoleMessages({ console: con, i18n });
  let resets = 0;
  const api = createPipApi({
    messages,
    postGame: () => opts.post === true,
    reset: () => {
      resets++;
    },
    level8: () => opts.l8 ?? null,
  });
  return { con, api, messages, i18n, resets: () => resets };
}
const texts = (c: ReturnType<typeof make>): string[] => c.con.printed.map((p) => p.text);

describe('window.pip', () => {
  it('is frozen and only exposes fixed members', () => {
    const { api } = make();
    expect(Object.isFrozen(api)).toBe(true);
    expect(Object.keys(api).sort()).toEqual([
      'aiuto',
      'comeBack',
      'gravity',
      'help',
      'loop',
      'playerName',
      'torna',
    ]);
    for (const k of ['aiuto', 'help', 'torna', 'comeBack'] as const) {
      expect(api[k].length).toBe(0);
    }
  });

  it('help lists the commands of the context', () => {
    const plain = make();
    plain.api.aiuto();
    expect(texts(plain)).toEqual(['Commands I know:', 'pip.help() - this list']);
    const l8 = make({ l8: { setGravity: () => true, setPlayerName: () => true, setLoop: () => undefined } });
    l8.api.help();
    expect(texts(l8)).toHaveLength(3);
    expect(texts(l8)[2]).toContain('pip.gravity');
    const post = make({ post: true });
    post.api.help();
    expect(texts(post)).toHaveLength(3);
    expect(texts(post)[2]).toContain('comeBack');
  });

  it('torna outside the post-game prints console.notnow and resets nothing', () => {
    const c = make();
    c.api.torna();
    c.api.comeBack();
    expect(texts(c)).toEqual(['Not here. Not now.', 'Not here. Not now.']);
    expect(c.resets()).toBe(0);
  });

  it('torna in the post-game resets', () => {
    const c = make({ post: true });
    c.api.comeBack();
    expect(c.resets()).toBe(1);
    expect(texts(c)).toHaveLength(1);
  });

  it('setters outside level 8 print console.notnow', () => {
    const c = make();
    c.api.gravity = 700;
    c.api.playerName = 'x';
    c.api.loop = false;
    expect(texts(c)).toEqual(Array(3).fill('Not here. Not now.'));
  });

  it('setters in level 8 validate the value', () => {
    const calls: string[] = [];
    const c = make({
      l8: {
        setGravity: (n) => {
          calls.push(`g${String(n)}`);
          return n === 700 || n === 1400;
        },
        setPlayerName: (s) => s.trim().toLowerCase() === 'ada',
        setLoop: () => {
          calls.push('loop');
        },
      },
    });
    c.api.gravity = 700;
    c.api.gravity = 5;
    c.api.gravity = '700';
    c.api.playerName = ' ADA ';
    c.api.playerName = 'bob';
    c.api.playerName = 42;
    c.api.loop = false;
    c.api.loop = true;
    expect(calls).toEqual(['g700', 'g5', 'loop']);
    expect(texts(c).filter((t) => t.startsWith('Hmm'))).toHaveLength(5);
  });

  it('messages: once per page load, marco style, current language', () => {
    const c = make();
    expect(c.messages.once('console.boot.marco')).toBe(true);
    expect(c.messages.once('console.boot.marco')).toBe(false);
    c.messages.say('console.boot.banner');
    c.i18n.setLang('it');
    c.messages.once('console.l04', { n: 800 });
    expect(c.con.printed.map((p) => p.style)).toEqual(['marco', 'pip', 'pip']);
    expect(texts(c)[2]).toBe('window.innerWidth = 800');
    expect(texts(c)[1]).toContain('\n');
  });
});
