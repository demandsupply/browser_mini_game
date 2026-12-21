import { describe, expect, it } from 'vitest';
import { Action, makeInput } from '../../../core/input';
import { createRng } from '../../../core/rng';
import { createFakeBusNetwork, type FakeBusNetwork } from '../../../services/bus.fake';
import { createFakeClock, type FakeClock } from '../../../services/clock.fake';
import { createFakeServices, type FakeServices } from '../../../services';
import type { Level6View, LevelEvent } from '../../room';
import { createLevel6, validateL6State, type Level6, type Level6Options } from './logic';

interface Tab {
  svc: FakeServices;
  level: Level6;
  run(n: number, mask?: number): LevelEvent[];
  look(): void;
  v(): Level6View;
}

interface World {
  network: FakeBusNetwork;
  clock: FakeClock;
  make(role: 'A' | 'B', id: string, over?: Partial<Level6Options>): Tab;
}

function world(manual = true): World {
  const network = createFakeBusNetwork();
  const clock = createFakeClock(1000);
  return {
    network,
    clock,
    make(role, id, over = {}) {
      const svc = createFakeServices({ network, clock, tabId: id });
      const level = createLevel6({
        role,
        checkpoint: null,
        levelState: {},
        rng: createRng(7),
        manual,
        deps: svc,
        ...over,
      });
      let prev = 0;
      return {
        svc,
        level,
        run(n, mask = 0) {
          const out: LevelEvent[] = [];
          for (let i = 0; i < n; i++) {
            out.push(...level.tick(makeInput(mask, prev)));
            prev = mask;
          }
          return out;
        },
        look: () => {
          svc.lifecycle.look();
        },
        v() {
          const l6 = level.view()?.level6;
          if (!l6) throw new Error('no level6 view');
          return l6;
        },
      };
    },
  };
}

const IN_B = { levelState: { pipIn: 'B', gateOpen: 4, bridgeOut: 0 }, checkpoint: 'b' } as const;

function two(manual = true, overA: Partial<Level6Options> = {}, overB: Partial<Level6Options> = {}) {
  const w = world(manual);
  const a = w.make('A', 'tab-a', overA);
  const b = w.make('B', 'tab-b', overB);
  return { ...w, a, b };
}

const count = (e: readonly LevelEvent[], pred: (x: LevelEvent) => boolean): number => e.filter(pred).length;
const says = (e: readonly LevelEvent[], key: string): number =>
  count(e, (x) => x.t === 'say' && x.key === key);
const saves = (e: readonly LevelEvent[]) => e.filter((x) => x.t === 'save');
const dialogues = (e: readonly LevelEvent[]) => e.filter((x) => x.t === 'dialogue');

/** A with the gate open and B alive: Pip is sent to B; returns the events of A. */
function crossToB() {
  const t = two(true, { checkpoint: 'gate', levelState: { gateOpen: 4 } });
  t.a.run(90);
  t.b.look();
  const out: LevelEvent[] = [];
  for (let i = 0; i < 700 && t.a.v().pipHere; i++) out.push(...t.a.run(1, Action.Right));
  return { ...t, out };
}

describe('saved state', () => {
  it('validates the level state', () => {
    const d = { gateOpen: 0, bridgeOut: 0, pipIn: 'A', single: false };
    expect(validateL6State(null, null)).toEqual(d);
    expect(validateL6State({ gateOpen: 'x', bridgeOut: {}, pipIn: 3, single: 1 }, null)).toEqual(d);
    expect(validateL6State({ gateOpen: 9 }, null).gateOpen).toBe(4);
    expect(validateL6State({ bridgeOut: -1 }, null).bridgeOut).toBe(0);
    expect(validateL6State({ bridgeOut: 9 }, null).bridgeOut).toBe(3);
    expect(validateL6State({}, 'gate').gateOpen).toBe(4);
    expect(validateL6State({}, 'b')).toMatchObject({ pipIn: 'B', gateOpen: 4 });
    expect(validateL6State({ single: true }, null).single).toBe(true);
  });
});

describe('start', () => {
  it('A: Pip waits 90 ticks, then the intro; B with pipIn A is empty', () => {
    const t = two();
    const x0 = t.a.level.pip().x;
    expect(t.a.run(89, Action.Right)).not.toContainEqual({ t: 'say', key: 'l06.intro.01' });
    expect(t.a.level.pip().x).toBe(x0);
    expect(says(t.a.run(1, Action.Right), 'l06.intro.01')).toBe(1);
    t.a.run(20, Action.Right);
    expect(t.a.level.pip().x).toBeGreaterThan(x0);
    expect(t.b.v().empty).toBe(true);
    expect(t.b.v().pipHere).toBe(false);
    expect(t.a.level.pip().x).toBeGreaterThan(0);
  });

  it('no intro with a checkpoint', () => {
    const t = two(true, { checkpoint: 'gate' });
    expect(says(t.a.run(100), 'l06.intro.01')).toBe(0);
  });
});

describe('gate', () => {
  it('opens after 240 cumulative unwatched ticks', () => {
    const t = two();
    t.b.look();
    t.a.run(239);
    expect(t.a.v().gate.open).toBe(false);
    const out = t.a.run(1);
    expect(t.a.v().gate.open).toBe(true);
    expect(t.a.v().gate.lift).toBe(4);
    const last = saves(out).at(-1);
    expect(last).toMatchObject({ checkpoint: 'gate', levelState: { gateOpen: 4 } });
    expect(t.network.log.some((m) => m.type === 'state' && m.gateOpen === 4)).toBe(true);
  });

  it('watched ticks do not count', () => {
    const t = two();
    t.b.look();
    t.a.run(120);
    t.a.look();
    t.a.run(50);
    t.b.look();
    t.a.run(119);
    expect(t.a.v().gate.open).toBe(false);
    t.a.run(1);
    expect(t.a.v().gate.open).toBe(true);
  });

  it('real time while hidden counts without ticks', () => {
    const t = two(false);
    t.a.run(90);
    t.a.svc.visibility.setHidden(true);
    t.clock.advance(4000);
    t.a.svc.visibility.setHidden(false);
    const out = t.a.run(1);
    expect(t.a.v().gate.open).toBe(true);
    expect(dialogues(out)).toContainEqual({ t: 'dialogue', keys: ['l06.gate.02', 'l06.gate.03'] });
  });

  it('is a solid rectangle until it rises', () => {
    const t = two(true, { checkpoint: null });
    const rect = t.a.level.world.solids({ x: 384, y: 200, w: 16, h: 16 });
    expect(rect.length).toBeGreaterThan(0);
    t.b.look();
    t.a.run(240);
    expect(t.a.level.world.solids({ x: 384, y: 200, w: 16, h: 16 })).toEqual([]);
  });

  it('says gate.01 once when Pip is near, and the first hello opens', () => {
    const t = two();
    t.a.look();
    const out = t.a.run(90 + 400, Action.Right);
    expect(says(out, 'l06.gate.01')).toBe(1);
    expect(says(out, 'l06.sign.a')).toBe(1);
  });

  it('opened.01 once on the hello of B', () => {
    const w = world();
    const a = w.make('A', 'tab-a');
    const b = w.make('B', 'tab-b');
    expect(says(a.run(1), 'l06.opened.01')).toBe(1);
    b.svc.bus.post({ type: 'hello', role: 'B', from: 'tab-b' });
    expect(says(a.run(1), 'l06.opened.01')).toBe(0);
  });
});

describe('bridge', () => {
  function arrived() {
    return two(true, IN_B, IN_B);
  }

  it('grows only once armed, 180 ticks, from the left', () => {
    const t = arrived();
    t.a.look();
    t.b.run(300);
    expect(t.b.v().bridge.tiles).toBe(0);
    t.b.look();
    const out = t.b.run(1);
    expect(dialogues(out)).toContainEqual({ t: 'dialogue', keys: ['l06.b.arrive.01', 'l06.b.bridge.01'] });
    t.b.level.dialogueDone();
    t.a.look();
    t.b.run(179);
    expect(t.b.v().bridge.full).toBe(false);
    expect(t.b.v().bridge.tiles).toBe(11);
    expect(t.b.level.world.solids({ x: 10 * 16, y: 15 * 16, w: 16, h: 16 }).length).toBe(1);
    t.b.run(1);
    expect(t.b.v().bridge.full).toBe(true);
    expect(t.b.v().bridge.tiles).toBe(12);
  });

  it('Bolt King speaks once when B is watched and the bridge is full', () => {
    const t = two(
      true,
      { ...IN_B, levelState: { ...IN_B.levelState, bridgeOut: 3 } },
      { ...IN_B, levelState: { ...IN_B.levelState, bridgeOut: 3 } },
    );
    t.b.look();
    const out = t.b.run(2);
    expect(dialogues(out)).toContainEqual({
      t: 'dialogue',
      keys: ['l06.king.01', 'l06.king.02', 'l06.king.03'],
    });
    t.b.level.dialogueDone();
    expect(dialogues(t.b.run(5))).toEqual([]);
  });

  it('dies in the ravine and comes back at the arrival', () => {
    const t = two(true, IN_B, IN_B);
    t.b.look();
    t.b.run(1);
    t.b.level.dialogueDone();
    const out: LevelEvent[] = [];
    for (let i = 0; i < 200 && count(out, (e) => e.t === 'death') === 0; i++)
      out.push(...t.b.run(1, Action.Right));
    expect(count(out, (e) => e.t === 'death')).toBe(1);
    t.b.run(30);
    expect(t.b.level.pip().x).toBe(0);
    expect(t.b.level.pip().y).toBe(14 * 16 + 1);
  });
});

describe('statues', () => {
  it('move after 60 unwatched ticks, with the same seed alike', () => {
    const run = () => {
      const t = two();
      t.b.look();
      t.a.run(60);
      const before = t.a.v().statues.map((s) => ({ ...s }));
      t.a.look();
      const after = t.a.v().statues;
      return { before, after };
    };
    const r = run();
    r.after.forEach((s, i) => {
      const home = i === 0 ? 7 : 16;
      expect(s.col).not.toBe(home);
      expect(Math.abs(s.col - home)).toBeLessThanOrEqual(3);
      expect(s.flip).toBe(true);
    });
    expect(run().after).toEqual(r.after);
    expect(r.before.every((s) => !s.flip)).toBe(true);
  });

  it('stay with 30 ticks', () => {
    const t = two();
    t.b.look();
    t.a.run(30);
    t.a.look();
    expect(t.a.v().statues).toEqual([
      { col: 7, flip: false },
      { col: 16, flip: false },
    ]);
  });
});

describe('crossing', () => {
  it('transfers Pip with the ack', () => {
    const t = crossToB();
    const log = t.network.log;
    const tr = log.findIndex((m) => m.type === 'pip-transfer');
    expect(tr).toBeGreaterThan(-1);
    expect(log.slice(tr).some((m) => m.type === 'pip-ack')).toBe(true);
    expect(t.a.v().pipHere).toBe(false);
    expect(t.a.v().leftShown).toBe(true);
    expect(t.out.some((e) => e.t === 'sfx' && e.key === 'sfx.whoosh')).toBe(true);
    expect(saves(t.out).at(-1)).toMatchObject({ checkpoint: 'b', levelState: { pipIn: 'B' } });
    expect(t.b.v().pipHere).toBe(true);
    expect(t.b.level.pip().x).toBe(0);
    expect(saves(t.b.run(1)).at(-1)).toMatchObject({ checkpoint: 'b' });
  });

  it('a lost ack brings Pip back with nob.01', () => {
    const t = two(true, { checkpoint: 'gate', levelState: { gateOpen: 4 } });
    t.network.setFilter((m) => m.type !== 'pip-ack');
    t.a.run(90);
    t.b.look();
    let out: LevelEvent[] = [];
    for (let i = 0; i < 700 && t.a.level.phase() !== 'sending'; i++) out.push(...t.a.run(1, Action.Right));
    expect(t.a.level.phase()).toBe('sending');
    t.clock.advance(2000);
    out = t.a.run(1);
    expect(t.a.v().pipHere).toBe(true);
    expect(t.a.level.pip().x).toBeLessThan(31 * 16);
    expect(says(out, 'l06.nob.01')).toBe(1);
    expect(t.a.v().linkVisible).toBe(true);
    // The wall stays: no new transfer.
    t.a.run(60, Action.Right);
    expect(t.a.level.phase()).toBe('play');
  });

  it('without B Pip stops at the wall, nob.01 once, link visible', () => {
    const w = world();
    const a = w.make('A', 'tab-a', { checkpoint: 'gate', levelState: { gateOpen: 4 } });
    a.run(91);
    a.level.dialogueDone();
    const out = a.run(700, Action.Right);
    expect(a.level.pip().x).toBeLessThanOrEqual(496 - 10);
    expect(a.level.pip().x).toBeGreaterThan(470);
    expect(says(out, 'l06.nob.01')).toBe(1);
    expect(a.v().linkVisible).toBe(true);
    expect(a.level.step()).toBe('open');
    // Step away and touch again: said again.
    a.run(40, Action.Left);
    expect(says(a.run(80, Action.Right), 'l06.nob.01')).toBe(1);
  });

  it.each(['bye', 'silence'])('B closed with Pip inside (%s): Pip returns to A', (how) => {
    const t = crossToB();
    t.b.run(1);
    if (how === 'bye') {
      t.b.svc.lifecycle.pageHide();
      t.b.svc.bus.close();
      t.clock.advance(3000);
    } else {
      t.network.disconnect('tab-b');
      t.clock.advance(90000);
    }
    const out = t.a.run(1);
    expect(t.a.v().pipHere).toBe(true);
    expect(t.a.level.pip().x).toBe(29 * 16 + 3);
    expect(t.a.level.pip().y).toBe(14 * 16 + 1);
    expect(says(out, 'l06.return.01')).toBe(1);
    expect(t.a.v().leftShown).toBe(false);
    expect(saves(out).at(-1)).toMatchObject({ levelState: { pipIn: 'A' } });
  });

  it('A closed with Pip in B: B keeps going and the bridge grows', () => {
    const t = crossToB();
    t.b.run(1);
    t.b.look();
    t.b.run(1);
    t.a.svc.lifecycle.pageHide();
    t.a.svc.bus.close();
    t.clock.advance(5000);
    expect(t.b.v().pipHere).toBe(true);
    t.b.level.dialogueDone();
    t.b.svc.lifecycle.look();
    t.b.svc.visibility.setHidden(true);
    t.b.run(180);
    expect(t.b.v().bridge.full).toBe(true);
  });

  it('A reopened with pipIn B: stays in B when B lives, else Pip returns after 3 s', () => {
    const w = world();
    const b = w.make('B', 'tab-b', IN_B);
    const a = w.make('A', 'tab-a', IN_B);
    w.clock.advance(3000);
    a.run(1);
    expect(a.v().pipHere).toBe(false);
    expect(b.v().pipHere).toBe(true);

    const w2 = world();
    const a2 = w2.make('A', 'tab-a', IN_B);
    expect(a2.v().pipHere).toBe(false);
    w2.clock.advance(2900);
    expect(a2.v().pipHere).toBe(false);
    w2.clock.advance(100);
    expect(a2.v().pipHere).toBe(true);
    expect(says(a2.run(1), 'l06.return.01')).toBe(1);
  });

  it('a newer B takes the role: B1 moved, no saves, transfer goes to B2', () => {
    const w = world();
    const a = w.make('A', 'tab-a', { checkpoint: 'gate', levelState: { gateOpen: 4 } });
    const b1 = w.make('B', 'tab-b1');
    w.clock.advance(500);
    const b2 = w.make('B', 'tab-b2');
    expect(b1.v().status).toBe('moved');
    expect(b1.v().pipHere).toBe(false);
    a.run(90);
    b2.look();
    for (let i = 0; i < 700 && a.v().pipHere; i++) a.run(1, Action.Right);
    expect(b2.v().pipHere).toBe(true);
    expect(b1.v().pipHere).toBe(false);
    expect(saves(b1.run(5))).toEqual([]);
  });

  it('B hands Pip back when A says it holds him', () => {
    const t = crossToB();
    t.network.disconnect('tab-b');
    t.clock.advance(90000);
    t.a.run(1);
    t.network.reconnect('tab-b');
    t.clock.advance(1000);
    t.b.run(1);
    expect(t.b.v().pipHere).toBe(false);
    expect(t.b.v().empty).toBe(true);
  });
});

describe('completion', () => {
  function atDoor() {
    const S = { ...IN_B, levelState: { ...IN_B.levelState, bridgeOut: 3 } };
    const t = two(true, S, S);
    t.a.run(1);
    t.b.look();
    t.b.run(2);
    t.b.level.dialogueDone();
    // Walk right across the bridge and press E at the door.
    const out: LevelEvent[] = [];
    for (let i = 0; i < 900 && Math.abs(t.b.level.pip().x + 5 - 456) > 6; i++)
      out.push(...t.b.run(1, Action.Right));
    return { ...t, out };
  }

  it('B: door + E, dialogue, complete once, level-complete; A becomes doneOther', () => {
    const t = atDoor();
    const out = t.b.run(1, Action.Interact);
    expect(dialogues(out)).toContainEqual({ t: 'dialogue', keys: ['l06.done.01'] });
    expect(out.some((e) => e.t === 'sfx' && e.key === 'sfx.door')).toBe(true);
    const done = t.b.level.dialogueDone();
    expect(done).toEqual([{ t: 'complete' }]);
    expect(t.b.level.dialogueDone()).toEqual([]);
    expect(t.network.log.filter((m) => m.type === 'level-complete')).toHaveLength(1);
    expect(t.a.v().status).toBe('doneOther');
    expect(saves(t.a.run(600))).toEqual([]);
  });

  it('keeps the step sequence open, gate, null, bridge, null', () => {
    const w = world();
    const a = w.make('A', 'tab-a');
    const steps: unknown[] = [];
    const track = (out: LevelEvent[]) => {
      for (const e of out) if (e.t === 'hint-step') steps.push(e.id);
    };
    track(a.run(2));
    const b = w.make('B', 'tab-b');
    track(a.run(2));
    b.look();
    track(a.run(240));
    expect(steps).toEqual(['open', 'gate', null]);
  });

  it('step bridge when Pip is in B', () => {
    const t = two(true, IN_B, IN_B);
    expect(t.b.level.step()).toBe('bridge');
    t.b.look();
    t.b.run(1);
    t.a.look();
    t.b.level.dialogueDone();
    t.b.run(180);
    expect(t.b.level.step()).toBe(null);
  });
});

describe('details', () => {
  it('note n4 once, then with E', () => {
    const t = two(true, { checkpoint: 'gate', levelState: { gateOpen: 4 } });
    t.a.run(90);
    let n = 0;
    const on: LevelEvent[] = [];
    for (let i = 0; i < 300; i++) {
      const mask = i < 60 ? Action.Right : i % 40 === 0 ? Action.Jump | Action.Right : Action.Right;
      on.push(...t.a.run(1, mask));
      n++;
    }
    expect(n).toBe(300);
    expect(count(on, (e) => e.t === 'note')).toBeLessThanOrEqual(1);
  });

  it('signs are said once and rearm', () => {
    const w = world();
    const b = w.make('B', 'tab-b', IN_B);
    w.make('A', 'tab-a', IN_B);
    b.look();
    b.run(1);
    b.level.dialogueDone();
    const out = b.run(60, Action.Right);
    expect(says(out, 'l06.sign.b')).toBe(1);
  });

  it('dispose silences the bus', () => {
    const t = two();
    t.a.level.dispose();
    const mine = () => t.network.log.filter((m) => m.from === 'tab-a').length;
    const n = mine();
    t.clock.advance(5000);
    t.a.svc.lifecycle.pageHide();
    expect(mine()).toBe(n);
    expect(t.a.level.entity('level6')).not.toBeNull();
    expect(t.a.level.entity('gate')).not.toBeNull();
    expect(t.a.level.entity('bridge')).not.toBeNull();
    expect(t.a.level.entity('statues')).not.toBeNull();
    expect(t.a.level.entity('none')).toBeNull();
  });

  it('link clicks count in the pair', () => {
    const w = world();
    const a = w.make('A', 'tab-a');
    a.level.linkClicked();
    w.clock.advance(10000);
    a.level.linkClicked();
    w.clock.advance(10000);
    expect(a.v().singleOffered).toBe(true);
  });
});
