import type { NavigationService, NavType } from './types';

interface NavDeps {
  window?: Window;
  performance?: Pick<Performance, 'getEntriesByType'> | Record<string, never>;
  history?: Pick<History, 'replaceState' | 'state'>;
  location?: Location;
}

const NAV_TYPES: readonly string[] = ['navigate', 'reload', 'back_forward', 'prerender'];

export function createNavigationService(deps: NavDeps = {}): NavigationService {
  const win = deps.window ?? window;
  const loc = deps.location ?? win.location;
  const hist = deps.history ?? win.history;
  const perf = deps.performance ?? win.performance;
  return {
    navType() {
      try {
        if (!('getEntriesByType' in perf)) return null;
        const entry = perf.getEntriesByType('navigation')[0] as { type?: unknown } | undefined;
        const type = entry?.type;
        return typeof type === 'string' && NAV_TYPES.includes(type) ? (type as NavType) : null;
      } catch {
        return null;
      }
    },
    params: () => new URLSearchParams(loc.search),
    replaceParams(p) {
      const q = p.toString();
      hist.replaceState(hist.state, '', loc.pathname + (q ? `?${q}` : '') + loc.hash);
    },
    reload() {
      loc.reload();
    },
    isFramed() {
      try {
        return win.top !== win.self;
      } catch {
        return true;
      }
    },
    href: () => loc.href,
    language: () => win.navigator.language,
  };
}
