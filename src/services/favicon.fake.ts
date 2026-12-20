import type { FaviconService } from './types';

export interface FakeFavicon extends FaviconService {
  readonly history: (HTMLCanvasElement | null)[];
  readonly last: HTMLCanvasElement | null;
}

export function createFakeFavicon(): FakeFavicon {
  const history: (HTMLCanvasElement | null)[] = [];
  return {
    history,
    get last() {
      return history.length > 0 ? (history[history.length - 1] ?? null) : null;
    },
    set: (image) => {
      history.push(image);
    },
  };
}
