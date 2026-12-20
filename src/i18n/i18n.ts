import { createEventBus } from '../core/events';
import en from './en.json';
import it from './it.json';
import type { TextKey } from './keys';

export type Lang = 'it' | 'en';
export type TextParams = Readonly<Record<string, string | number>>;
export type Dictionary = Readonly<Record<string, string>>;

export interface LangChangeEvent {
  lang: Lang;
}

export interface I18nOptions {
  dictionaries: Readonly<Record<Lang, Dictionary>>;
  lang?: Lang;
  /** Development mode: a missing key or placeholder throws. In production it is left visible. */
  strict?: boolean;
}

export interface I18n {
  t(key: TextKey, params?: TextParams): string;
  getLang(): Lang;
  setLang(lang: Lang): void;
  /** Subscribes to language changes; returns the unsubscribe function. */
  onLangChange(handler: (event: LangChangeEvent) => void): () => void;
}

export function createI18n(options: I18nOptions): I18n {
  const strict = options.strict ?? false;
  let lang: Lang = options.lang ?? 'it';
  const bus = createEventBus<LangChangeEvent>();

  return {
    t(key, params = {}) {
      const raw = options.dictionaries[lang][key];
      if (raw === undefined) {
        if (strict) throw new Error(`i18n: missing key "${key}" (${lang})`);
        return key;
      }
      return raw
        .replace(/\{([a-z]+)\}/g, (whole, name: string) => {
          const value = params[name];
          if (value === undefined) {
            if (strict) throw new Error(`i18n: missing parameter "${name}" for "${key}"`);
            return whole;
          }
          return String(value);
        })
        .replace(/\\n/g, '\n');
    },
    getLang: () => lang,
    setLang(next) {
      if (next === lang) return;
      lang = next;
      bus.emit({ lang });
    },
    onLangChange: (handler) => bus.on(handler),
  };
}

/** Application-wide instance. Strict outside production builds. */
export const i18n: I18n = createI18n({
  dictionaries: { it, en },
  strict: import.meta.env.DEV,
});

export const t: I18n['t'] = (key, params) => i18n.t(key, params);
