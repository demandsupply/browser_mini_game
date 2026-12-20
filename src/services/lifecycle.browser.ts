import type { LifecycleService } from './types';

export function createLifecycleService(
  deps: { window?: Window; document?: Document } = {},
): LifecycleService {
  const win = deps.window ?? window;
  const doc = deps.document ?? document;
  return {
    onPageHide(h) {
      const fn = (): void => {
        h();
      };
      win.addEventListener('pagehide', fn);
      return () => {
        win.removeEventListener('pagehide', fn);
      };
    },
    onUserLook(h) {
      const fn = (): void => {
        h();
      };
      const onVis = (): void => {
        if (doc.visibilityState === 'visible') h();
      };
      const opts = { capture: true, passive: true } as const;
      win.addEventListener('focus', fn);
      doc.addEventListener('visibilitychange', onVis);
      doc.addEventListener('pointerdown', fn, opts);
      doc.addEventListener('keydown', fn, opts);
      return () => {
        win.removeEventListener('focus', fn);
        doc.removeEventListener('visibilitychange', onVis);
        doc.removeEventListener('pointerdown', fn, opts);
        doc.removeEventListener('keydown', fn, opts);
      };
    },
  };
}
