/** Test-only hooks. Imported by main.ts only in the test build. */
import type { Services } from '../services/types';
import { mountServicesDiag } from './diag-services';

export function install(ctx: { services: Services }): 'diag' | 'game' {
  const diag = ctx.services.nav.params().get('diag');
  if (diag === 'services') {
    mountServicesDiag(ctx.services);
    return 'diag';
  }
  if (diag === 'sprites') {
    void import('./diag-sprites').then((m) => {
      m.mountSpritesDiag();
    });
    return 'diag';
  }
  return 'game';
}
