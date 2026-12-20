import type { ClockService } from './types';

export function createClockService(): ClockService {
  return {
    now: () => Date.now(),
    after(ms, h) {
      const id = setTimeout(h, ms);
      return () => {
        clearTimeout(id);
      };
    },
    every(ms, h) {
      const id = setInterval(h, ms);
      return () => {
        clearInterval(id);
      };
    },
  };
}
