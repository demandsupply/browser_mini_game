import { describe, expect, it } from 'vitest';
import { Action, makeInput } from '../../../core/input';
import { createRng } from '../../../core/rng';
import { createFakeBusNetwork } from '../../../services/bus.fake';
import { createFakeClock } from '../../../services/clock.fake';
import { createFakeServices } from '../../../services';
import type { LevelEvent } from '../../room';
import { createLevel6 } from './logic';

function pair() {
  const network = createFakeBusNetwork();
  const clock = createFakeClock(1000);
  const mk = (role: 'A' | 'B', id: string) => {
    const svc = createFakeServices({ network, clock, tabId: id });
    const level = createLevel6({
      role,
      checkpoint: null,
      levelState: {},
      rng: createRng(7),
      manual: true,
      deps: svc,
    });
    let prev = 0;
    return {
      svc,
      level,
      run(n: number, mask = 0): LevelEvent[] {
        const out: LevelEvent[] = [];
        for (let i = 0; i < n; i++) {
          out.push(...level.tick(makeInput(mask, prev)));
          prev = mask;
        }
        return out;
      },
    };
  };
  return { network, clock, a: mk('A', 'tab-a'), b: mk('B', 'tab-b') };
}

describe('level 6 gate: progress and physics', () => {
  it('saves and shares the state at each whole second, in order, 4 times', () => {
    const t = pair();
    t.b.svc.lifecycle.look();
    const saves: number[] = [];
    for (let i = 0; i < 240; i++) {
      for (const e of t.a.run(1)) {
        if (e.t === 'save') saves.push((e.levelState as { gateOpen: number }).gateOpen);
      }
    }
    expect(saves.filter((s, i) => i === 0 || s !== saves[i - 1])).toEqual([1, 2, 3, 4]);
    const states = t.network.log
      .filter((m) => m.type === 'state' && m.from === 'tab-a')
      .map((m) => (m.type === 'state' ? m.gateOpen : -1));
    expect(Math.max(...states)).toBe(4);
    expect(states).toContain(2);
  });

  it('keeps no time while watched: after 600 watched ticks the gate is still shut', () => {
    const t = pair();
    t.a.svc.lifecycle.look();
    t.a.run(600);
    expect(t.a.level.entity('gate')).toMatchObject({ open: false });
    expect(t.a.level.view()?.level6?.gate.lift).toBe(0);
  });

  it('a closed gate stops Pip before its column; an open one lets him through', () => {
    const closed = pair();
    closed.a.svc.lifecycle.look();
    closed.a.run(90 + 900, Action.Right);
    expect(closed.a.level.pip().x + 10).toBeLessThanOrEqual(384);

    const open = pair();
    open.b.svc.lifecycle.look();
    open.a.run(240);
    open.a.run(500, Action.Right);
    expect(open.a.level.pip().x).toBeGreaterThan(400);
  });

  it('gate.02/gate.03 are said once, at the first watched tick after it rises', () => {
    const t = pair();
    t.b.svc.lifecycle.look();
    t.a.run(240);
    t.a.svc.lifecycle.look();
    const first = t.a.run(1).filter((e) => e.t === 'dialogue');
    expect(first).toEqual([{ t: 'dialogue', keys: ['l06.gate.02', 'l06.gate.03'] }]);
    t.a.level.dialogueDone();
    expect(t.a.run(30).filter((e) => e.t === 'dialogue')).toEqual([]);
  });
});
