/** Test-only hooks. Imported by main.ts only in the test build. */
import type { Services } from '../services/types';
import { mountServicesDiag } from './diag-services';

export function install(ctx: { services: Services }): 'diag' | 'game' {
  if (ctx.services.nav.params().get('diag') === 'services') {
    mountServicesDiag(ctx.services);
    return 'diag';
  }
  return 'game';
}
