import { describe, expect, it } from 'vitest';
import enJson from './en.json';
import { createI18n } from './i18n';
import itJson from './it.json';
import { SPEAKER } from './keys';
import type { TextKey } from './keys';

const it_ = itJson as Record<string, string>;
const en_ = enJson as Record<string, string>;
const placeholders = (s: string): string[] => [...s.matchAll(/\{([^{}]*)\}/g)].map((m) => m[1] ?? '').sort();
const keys = Object.keys(it_);

describe('generated dictionaries', () => {
  it('SPEAKER, it.json and en.json have exactly the same keys', () => {
    expect(Object.keys(SPEAKER).sort()).toEqual([...keys].sort());
    expect(Object.keys(en_).sort()).toEqual([...keys].sort());
  });

  it('has no empty text and no unbalanced braces', () => {
    for (const k of keys) {
      for (const d of [it_, en_]) {
        const s = d[k] ?? '';
        expect(s.trim(), k).not.toBe('');
        expect((s.match(/\{/g) ?? []).length, k).toBe((s.match(/\}/g) ?? []).length);
      }
    }
  });

  it('uses the same placeholders in Italian and English, only from the allowed set', () => {
    for (const k of keys) {
      const p = placeholders(it_[k] ?? '');
      expect(placeholders(en_[k] ?? ''), k).toEqual(p);
      for (const name of p) expect(['name', 'code', 'n', 'key'], k).toContain(name);
    }
  });

  it('contains texts for every level 1..10 and the ending', () => {
    for (let n = 1; n <= 10; n++) {
      const prefix = `l${String(n).padStart(2, '0')}.`;
      expect(
        keys.some((k) => k.startsWith(prefix)),
        prefix,
      ).toBe(true);
    }
    expect(keys.some((k) => k.startsWith('post.'))).toBe(true);
  });

  it('assigns only known speakers', () => {
    const allowed = new Set([
      'pip',
      'bullone',
      'marco',
      'sistema',
      'ui',
      'titolo',
      'console',
      'nota',
      'sito',
      'codice',
    ]);
    for (const s of Object.values(SPEAKER)) expect(allowed.has(s)).toBe(true);
  });

  it('renders every real key in both languages in strict mode when given all parameters', () => {
    const x = createI18n({ dictionaries: { it: it_, en: en_ }, strict: true });
    const params = { name: 'Ada', code: 'XK-1', n: 3, key: 'Q' };
    for (const lang of ['it', 'en'] as const) {
      x.setLang(lang);
      for (const k of keys) {
        const out = x.t(k as TextKey, params);
        expect(out, k).not.toMatch(/\{[a-z]+\}/);
        expect(out, k).not.toContain('\\n');
      }
    }
  });
});

describe('i18n edge cases', () => {
  const dictionaries = {
    it: { 'a.twice': '{name} e {name}: {n}', 'a.plain': 'nessun segnaposto' },
    en: { 'a.twice': '{name} and {name}: {n}', 'a.plain': 'no placeholder' },
  };
  const key = (k: string): TextKey => k as TextKey;

  it('replaces every occurrence and formats numbers, including 0', () => {
    const x = createI18n({ dictionaries, strict: true, lang: 'en' });
    expect(x.t(key('a.twice'), { name: 'Pip', n: 0 })).toBe('Pip and Pip: 0');
  });

  it('ignores unused parameters and starts in the requested language', () => {
    const x = createI18n({ dictionaries, strict: true, lang: 'en' });
    expect(x.getLang()).toBe('en');
    expect(x.t(key('a.plain'), { name: 'x' })).toBe('no placeholder');
  });

  it('does not re-expand placeholders contained in parameter values', () => {
    const x = createI18n({ dictionaries, strict: true });
    expect(x.t(key('a.twice'), { name: '{n}', n: 1 })).toBe('{n} e {n}: 1');
  });

  it('notifies several listeners and unsubscribe stops only the right one', () => {
    const x = createI18n({ dictionaries });
    const a: string[] = [];
    const b: string[] = [];
    const offA = x.onLangChange((e) => a.push(e.lang));
    x.onLangChange((e) => b.push(e.lang));
    x.setLang('en');
    offA();
    x.setLang('it');
    expect(a).toEqual(['en']);
    expect(b).toEqual(['en', 'it']);
  });
});
