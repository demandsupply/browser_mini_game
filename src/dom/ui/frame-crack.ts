/** `frame-crack` effect (GDD 4.3, 8.2): cracks drawn over the border of the canvas, in the DOM. */
import type { FrameCrackState } from '../../core/glitch/director';

export interface FrameCrack {
  readonly element: HTMLElement;
  /** The optional line count (0-3) overrides how many cracks are drawn; without it: cracked = 2, broken = 3. */
  set(state: FrameCrackState, lines?: 0 | 1 | 2 | 3): void;
  state(): FrameCrackState;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Polylines (in a 100 x 100 box) of the cracks on the right side; 1 for cracked, 3 for broken. */
const CRACK_PATHS: readonly string[] = [
  'M100,18 L88,24 L92,34 L78,40',
  'M100,52 L90,56 L94,66 L82,72 L86,80',
  'M100,86 L91,90 L95,97',
];

export function mountFrameCrack(host: HTMLElement): FrameCrack {
  const el = document.createElement('div');
  el.className = 'frame-crack';
  el.dataset.testid = 'frame-crack';
  el.dataset.state = 'intact';
  el.dataset.cracks = '0';
  el.hidden = true;
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  const paths = CRACK_PATHS.map((d) => {
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', d);
    p.setAttribute('class', 'frame-crack-line');
    svg.append(p);
    return p;
  });
  el.append(svg);
  host.append(el);
  let current: FrameCrackState = 'intact';
  let shown = 0;
  return {
    element: el,
    state: () => current,
    set(state, lines) {
      const visible = lines ?? (state === 'broken' ? 3 : state === 'cracked' ? 2 : 0);
      if (state === current && visible === shown) return;
      current = state;
      shown = visible;
      el.dataset.state = state;
      el.dataset.cracks = String(visible);
      el.hidden = state === 'intact';
      paths.forEach((p, i) => {
        p.style.display = i < visible ? '' : 'none';
      });
    },
  };
}
