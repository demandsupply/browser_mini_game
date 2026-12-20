import { SERVICES } from '../config';
import type { ClockService, Size, ViewportService } from './types';

interface ViewportDeps {
  clock: Pick<ClockService, 'after'>;
  window?: Window;
  document?: Document;
}

export function createViewportService(deps: ViewportDeps): ViewportService {
  const win = deps.window ?? window;
  const doc = deps.document ?? document;
  const size = (): Size => ({ w: win.innerWidth, h: win.innerHeight });
  return {
    size,
    screenAvail: () => ({ w: win.screen.availWidth, h: win.screen.availHeight }),
    isFullscreen: () => (doc.fullscreenElement ?? null) !== null,
    isTouchOnly() {
      try {
        return !win.matchMedia('(pointer: fine)').matches && win.matchMedia('(pointer: coarse)').matches;
      } catch {
        return false;
      }
    },
    onResize(h) {
      let cancel: (() => void) | null = null;
      const fn = (): void => {
        cancel?.();
        cancel = deps.clock.after(SERVICES.resizeDebounceMs, () => {
          cancel = null;
          h(size());
        });
      };
      win.addEventListener('resize', fn);
      return () => {
        win.removeEventListener('resize', fn);
        cancel?.();
        cancel = null;
      };
    },
  };
}
