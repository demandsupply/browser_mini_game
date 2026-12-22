import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Looks a text key up in a language dictionary; throws on a missing key. */
export type Tr = (key: string) => string;

function load(lang: 'it' | 'en'): Tr {
  const dict = JSON.parse(readFileSync(join(process.cwd(), 'src', 'i18n', `${lang}.json`), 'utf8')) as Record<
    string,
    string
  >;
  return (key) => {
    const v = dict[key];
    if (v === undefined) throw new Error(`missing key ${key}`);
    return v;
  };
}

export const it: Tr = load('it');
export const en: Tr = load('en');

export function keysOf(lang: 'it' | 'en', prefix: string): string[] {
  const dict = JSON.parse(readFileSync(join(process.cwd(), 'src', 'i18n', `${lang}.json`), 'utf8')) as Record<
    string,
    string
  >;
  return Object.keys(dict).filter((k) => k.startsWith(prefix));
}

/** True if one of the console `logs` contains the first line of `key` (`{n}` replaced). */
export function printed(logs: readonly string[], tr: Tr, key: string, n?: number): boolean {
  const first = tr(key).split('\\n')[0] ?? '';
  const text = n === undefined ? first : first.replace('{n}', String(n));
  return logs.some((l) => l.includes(text));
}
