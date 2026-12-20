import type { LifecycleService } from './types';

export interface FakeLifecycle extends LifecycleService {
  pageHide(): void;
  look(): void;
}

export function createFakeLifecycle(): FakeLifecycle {
  const hide = new Set<() => void>();
  const looks = new Set<() => void>();
  return {
    onPageHide(h) {
      hide.add(h);
      return () => hide.delete(h);
    },
    onUserLook(h) {
      looks.add(h);
      return () => looks.delete(h);
    },
    pageHide() {
      for (const h of [...hide]) h();
    },
    look() {
      for (const h of [...looks]) h();
    },
  };
}
