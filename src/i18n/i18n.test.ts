import { describe, expect, it } from 'vitest';
import enJson from './en.json';
import { createI18n, i18n, t } from './i18n';
import itJson from './it.json';
import type { TextKey } from './keys';

const dictionaries = {
  it: { 'a.hello': 'Ciao {name}', 'a.lines': 'Uno\\nDue' },
  en: { 'a.hello': 'Hello {name}', 'a.lines': 'One\\nTwo' },
};
const key = (k: string): TextKey => k as TextKey;

describe('i18n', () => {
  it('substitutes placeholders and turns \\n into a newline', () => {
    const x = createI18n({ dictionaries, strict: true });
    expect(x.t(key('a.hello'), { name: 'Pip' })).toBe('Ciao Pip');
    expect(x.t(key('a.lines'))).toBe('Uno\nDue');
  });

  it('throws on a missing placeholder in development', () => {
    const x = createI18n({ dictionaries, strict: true });
    expect(() => x.t(key('a.hello'))).toThrow(/name/);
    expect(() => x.t(key('a.missing'))).toThrow(/missing key/);
  });

  it('keeps {name} in the string in production', () => {
    const x = createI18n({ dictionaries, strict: false });
    expect(x.t(key('a.hello'))).toBe('Ciao {name}');
    expect(x.t(key('a.missing'))).toBe('a.missing');
  });

  it('emits an event on language change, only when it changes', () => {
    const x = createI18n({ dictionaries });
    const seen: string[] = [];
    const off = x.onLangChange((e) => seen.push(e.lang));
    x.setLang('it');
    x.setLang('en');
    expect(x.t(key('a.hello'), { name: 'Pip' })).toBe('Hello Pip');
    off();
    x.setLang('it');
    expect(seen).toEqual(['en']);
    expect(x.getLang()).toBe('it');
  });

  it('exposes the real dictionaries', () => {
    expect(Object.keys(itJson)).toEqual(Object.keys(enJson));
    expect(Object.keys(itJson).length).toBeGreaterThanOrEqual(420);
    expect(i18n.getLang()).toBe('it');
    expect(t('ui.lang.title')).toBe('Scegli la lingua');
  });
});
