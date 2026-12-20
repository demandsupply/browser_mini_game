import type { NavigationService, NavType } from './types';

export interface FakeNavigation extends NavigationService {
  setNavType(t: NavType | null): void;
  setParams(p: URLSearchParams | string): void;
  setFramed(framed: boolean): void;
  setLanguage(lang: string): void;
  /** Number of `reload()` calls. */
  readonly reloads: number;
}

export function createFakeNavigation(
  opts: { navType?: NavType | null; params?: string } = {},
): FakeNavigation {
  let navType: NavType | null = opts.navType ?? 'navigate';
  let params = new URLSearchParams(opts.params ?? '');
  let framed = false;
  let reloads = 0;
  let language = 'en-US';
  const href = (): string => {
    const q = params.toString();
    return `http://localhost/${q ? `?${q}` : ''}`;
  };
  return {
    get reloads() {
      return reloads;
    },
    navType: () => navType,
    params: () => new URLSearchParams(params),
    replaceParams(p) {
      params = new URLSearchParams(p);
    },
    reload() {
      reloads++;
    },
    isFramed: () => framed,
    href,
    language: () => language,
    setLanguage(l) {
      language = l;
    },
    setNavType(t) {
      navType = t;
    },
    setParams(p) {
      params = new URLSearchParams(p);
    },
    setFramed(f) {
      framed = f;
    },
  };
}
