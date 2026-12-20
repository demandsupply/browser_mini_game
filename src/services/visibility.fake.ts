import type { VisibilityService } from './types';

export interface FakeVisibility extends VisibilityService {
  setHidden(hidden: boolean): void;
}

export function createFakeVisibility(hidden = false): FakeVisibility {
  let value = hidden;
  const handlers = new Set<(h: boolean) => void>();
  return {
    isHidden: () => value,
    onChange(h) {
      handlers.add(h);
      return () => handlers.delete(h);
    },
    setHidden(next) {
      if (next === value) return;
      value = next;
      for (const h of [...handlers]) h(next);
    },
  };
}
