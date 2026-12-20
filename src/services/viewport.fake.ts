import type { Size, ViewportService } from './types';

export interface FakeViewport extends ViewportService {
  /** Synchronous, with no debounce. */
  resize(w: number, h: number): void;
  setScreenAvail(w: number, h: number): void;
  setFullscreen(on: boolean): void;
  setTouchOnly(on: boolean): void;
}

export function createFakeViewport(size: Size = { w: 1280, h: 720 }): FakeViewport {
  let current = { ...size };
  let avail = { ...size };
  let fullscreen = false;
  let touchOnly = false;
  const handlers = new Set<(s: Size) => void>();
  return {
    size: () => ({ ...current }),
    screenAvail: () => ({ ...avail }),
    isFullscreen: () => fullscreen,
    isTouchOnly: () => touchOnly,
    onResize(h) {
      handlers.add(h);
      return () => handlers.delete(h);
    },
    resize(w, h) {
      current = { w, h };
      for (const fn of [...handlers]) fn({ ...current });
    },
    setScreenAvail(w, h) {
      avail = { w, h };
    },
    setFullscreen(on) {
      fullscreen = on;
    },
    setTouchOnly(on) {
      touchOnly = on;
    },
  };
}
