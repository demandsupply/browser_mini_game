/** CSS fallback of the filter effects for the Canvas renderer (GDD 4.3): `saturate()` and `hue-rotate()`. */
import type { GlitchFrame } from '../core/glitch/director';

export function cssFilterFor(f: Pick<GlitchFrame, 'bleed' | 'chroma'>): string {
  const sat = f.bleed.sat;
  // Chroma is approximated with a small hue shift (see DECISIONI).
  const hue = f.bleed.hue + f.chroma * 6;
  if (sat >= 1 && hue === 0) return '';
  return `saturate(${sat.toFixed(2)}) hue-rotate(${hue.toFixed(0)}deg)`;
}
