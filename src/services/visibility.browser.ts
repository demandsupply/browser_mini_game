import type { VisibilityService } from './types';

export function createVisibilityService(deps: { document?: Document } = {}): VisibilityService {
  const doc = deps.document ?? document;
  const isHidden = (): boolean => doc.visibilityState === 'hidden';
  return {
    isHidden,
    onChange(h) {
      const fn = (): void => {
        h(isHidden());
      };
      doc.addEventListener('visibilitychange', fn);
      return () => {
        doc.removeEventListener('visibilitychange', fn);
      };
    },
  };
}
