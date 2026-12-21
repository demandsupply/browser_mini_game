import { describe, expect, it } from 'vitest';
import { Action, makeInput } from '../../../core/input';
import { createPip, hasFallenOut, stepPip, type PipState } from '../../entities/pip';
import { createL4World, layoutL4 } from './layout';

/** The chasm can never be jumped over with a slack rope (GDD 8.4): every take-off is tried. */
describe('chasm', () => {
  it.each([192, 219, 300, 347, 585, 933, 1536])('W = %i cannot be jumped', (W) => {
    const layout = layoutL4(W, 0, false);
    expect(layout.x1 - layout.x0).toBeGreaterThanOrEqual(96);
    const world = createL4World(() => layout);
    let tried = 0;
    const maxOff = Math.min(60, layout.x0 - layout.bx1 - 10);
    for (let off = 0; off <= maxOff; off += 0.5) {
      for (let late = 0; late <= 8; late++) {
        // Running at full speed; the jump is pressed `late` ticks after the first tick past the edge.
        let pip: PipState = {
          ...createPip(0, 0),
          x: layout.x0 - off - 10,
          y: 225,
          vx: 110,
          facing: 1,
        };
        let airborne = 0;
        let prev = 0;
        let pressedAt = -1;
        let landedRight = false;
        let fell = false;
        for (let i = 0; i < 400 && !fell; i++) {
          let mask = Action.Right;
          const pastEdge = pip.x + 10 > layout.x0 + 0 && !pip.grounded;
          if (pastEdge) airborne++;
          const wantJump = off === 0 ? i === late : airborne > late || i === 0;
          if (wantJump && pressedAt < 0 && (pip.grounded || pip.coyote > 0)) pressedAt = i;
          if (pressedAt >= 0 && i - pressedAt < 60) mask |= Action.Jump;
          const res = stepPip(pip, makeInput(mask, prev), world);
          prev = mask;
          pip = res.state;
          if (pip.grounded && pip.x + 10 > layout.x1) landedRight = true;
          if (hasFallenOut(pip, world)) fell = true;
        }
        tried++;
        expect(landedRight).toBe(false);
        expect(fell).toBe(true);
      }
    }
    expect(tried).toBeGreaterThan(0);
  });
});
