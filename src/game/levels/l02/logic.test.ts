import { describe, expect, it } from 'vitest';
import { LEVEL2 } from '../../../config';
import { Action, makeInput } from '../../../core/input';
import type { LevelEvent } from '../../room';
import { L02_CHAIN } from './data';
import {
  createLevel2,
  pageStartPip,
  pulsePx,
  shakeX,
  supportOf,
  validateL2State,
  type Level2,
  type Level2Options,
} from './logic';
import { chainIndexOf, routeInput } from './route';

const fresh = (o: Partial<Level2Options> = {}): Level2 =>
  createLevel2({ checkpoint: null, levelState: {}, ...o });

/** Test driver keeping the previous mask so presses are edges. */
function driver(room: Level2): {
  run(mask: number, n: number): LevelEvent[];
} {
  let prev = 0;
  return {
    run(mask, n) {
      const out: LevelEvent[] = [];
      for (let i = 0; i < n; i++) {
        out.push(...room.tick(makeInput(mask, prev)));
        prev = mask;
      }
      return out;
    },
  };
}

const R = Action.Right;
const has = (ev: readonly LevelEvent[], t: string, extra?: Record<string, unknown>): boolean =>
  ev.some((e) => e.t === t && Object.entries(extra ?? {}).every(([k, v]) => (e as never)[k] === v));

/** Walks to the right edge of the canvas. */
function toEdge(room: Level2, d: ReturnType<typeof driver>): void {
  for (let i = 0; i < 600 && room.pip().wall !== 1; i++) d.run(R, 1);
  expect(room.pip().wall).toBe(1);
  d.run(0, 2);
}

/** Breaks the edge (3 pushes) and returns the events of the whole sequence. */
function breakEdge(room: Level2, d: ReturnType<typeof driver>): LevelEvent[] {
  const out: LevelEvent[] = [];
  toEdge(room, d);
  for (let i = 0; i < 3; i++) {
    out.push(...d.run(0, 2), ...d.run(R, 60));
  }
  return out;
}

describe('level 2 part A', () => {
  it('starts on P and says the intro at the end of the banner', () => {
    const room = fresh();
    const d = driver(room);
    expect(room.pip().x).toBeGreaterThan(60);
    expect(room.snapshot()).toEqual({ cracks: 0, counterTouched: false });
    const ev = d.run(0, LEVEL2.bannerTicks);
    expect(has(ev, 'say', { key: 'l02.intro.01' })).toBe(true);
    const cracked = fresh({ levelState: { cracks: 1, counterTouched: false } });
    expect(has(driver(cracked).run(0, 200), 'say', { key: 'l02.intro.01' })).toBe(false);
  });

  it('cracks after 60 ticks of push, not before, and only once per push', () => {
    const room = fresh();
    const d = driver(room);
    toEdge(room, d);
    d.run(R, 1);
    // `toEdge` already pushed for some ticks: restart the push from a release.
    d.run(0, 1);
    const early = d.run(R, 59);
    expect(room.snapshot().cracks).toBe(0);
    expect(early.some((e) => e.t === 'sfx')).toBe(false);
    const ev = d.run(R, 1);
    expect(room.snapshot().cracks).toBe(1);
    expect(has(ev, 'sfx', { key: 'sfx.crack' })).toBe(true);
    expect(has(ev, 'say', { key: 'l02.push.01' })).toBe(true);
    const save = ev.find((e) => e.t === 'save');
    expect(save).toMatchObject({ checkpoint: null, levelState: { cracks: 1, counterTouched: false } });
    d.run(R, 200);
    expect(room.snapshot().cracks).toBe(1);
  });

  it('needs a release between cracks and breaks at the third', () => {
    const room = fresh();
    const d = driver(room);
    toEdge(room, d);
    d.run(0, 1);
    d.run(R, 60);
    expect(room.snapshot().cracks).toBe(1);
    d.run(0, 1);
    const ev = d.run(R, 60);
    expect(room.snapshot().cracks).toBe(2);
    expect(has(ev, 'say', { key: 'l02.crack.02' })).toBe(true);
    d.run(R, 60);
    expect(room.snapshot().cracks).toBe(2);
    d.run(0, 1);
    const last = d.run(R, 60);
    expect(room.phase()).toBe('shrink');
    expect(last.find((e) => e.t === 'save')).toMatchObject({
      checkpoint: 'page',
      levelState: { cracks: 3 },
    });
    expect(has(last, 'hint-step', { id: null })).toBe(true);
  });

  it('does not crack without the right contact or without the key', () => {
    const room = fresh();
    const d = driver(room);
    d.run(Action.Left, 30);
    d.run(R, 20); // pressing right far from the edge
    expect(room.snapshot().cracks).toBe(0);
    toEdge(room, d);
    d.run(0, 300);
    expect(room.snapshot().cracks).toBe(0);
  });

  it('shrinks the canvas in 48 ticks and opens the break dialogue', () => {
    const room = fresh();
    const d = driver(room);
    breakEdge(room, d);
    expect(room.phase()).toBe('shrink');
    expect(room.page()?.canvasT).toBe(0);
    d.run(0, 24);
    expect(room.page()?.canvasT).toBeCloseTo(0.5, 5);
    expect(room.page()?.where).toBe('canvas');
    const ev = d.run(0, 24);
    expect(room.page()?.canvasT).toBe(1);
    expect(room.page()?.pip).toMatchObject({ x: 542, y: 594 });
    expect(room.pip()).toMatchObject({ x: 542, y: 594 });
    expect(ev.find((e) => e.t === 'dialogue')).toMatchObject({
      keys: ['l02.break.01', 'l02.break.02', 'l02.break.03', 'l02.break.04'],
    });
    expect(room.dialogueDone()).toEqual([{ t: 'hint-step', id: 'climb' }]);
  });

  it('breaks the edge with one push when the S3 aid is on', () => {
    const room = fresh({ levelState: { cracks: 1, counterTouched: false } });
    room.setAid(true);
    const d = driver(room);
    toEdge(room, d);
    d.run(0, 1);
    d.run(R, 60);
    expect(room.phase()).toBe('shrink');
  });
});

/** A level already on the page. */
const onPage = (counterTouched = false): Level2 =>
  fresh({ checkpoint: 'page', levelState: { cracks: 3, counterTouched } });

describe('level 2 part B', () => {
  it('uses the doubled physics', () => {
    const room = onPage();
    const d = driver(room);
    let top = room.pip().y;
    d.run(Action.Jump, 1);
    for (let i = 0; i < 60; i++) {
      d.run(Action.Jump, 1);
      top = Math.min(top, room.pip().y);
    }
    expect(594 - top).toBeGreaterThan(117);
    expect(594 - top).toBeLessThan(121);
    d.run(0, 60);
    d.run(Action.Left, 60);
    expect(Math.abs(room.pip().vx)).toBeCloseTo(220, 3);
  });

  it('lands on one-way elements from below and falls back to the footer without dying', () => {
    const room = onPage();
    const d = driver(room);
    const all: LevelEvent[] = [];
    // Under the counter (E2: x 600..760): jump from the footer, pass through and land on top.
    d.run(R, 12);
    all.push(...d.run(Action.Jump | R, 25), ...d.run(Action.Jump, 35));
    d.run(0, 40);
    expect(supportOf(room.pip())).toBe('E2');
    // Walk off to the left: lands on the footer.
    d.run(Action.Left, 120);
    expect(supportOf(room.pip())).toBe('E0');
    expect(all.some((e) => e.t === 'death')).toBe(false);
  });

  it('touches the counter once: 000004, dialogue and save', () => {
    const room = onPage();
    const d = driver(room);
    expect(room.page()?.counter).toBe(3);
    const ev = climbTo(room, d, 0);
    expect(ev.find((e) => e.t === 'dialogue')).toMatchObject({ keys: ['l02.counter.01', 'l02.counter.02'] });
    expect(ev.find((e) => e.t === 'save')).toMatchObject({
      checkpoint: 'page',
      levelState: { cracks: 3, counterTouched: true },
    });
    expect(room.page()?.counter).toBe(4);
    room.dialogueDone();
    // Down and up again: no events.
    d.run(Action.Left, 80);
    const again = climbTo(room, d, -1, 0);
    expect(again.some((e) => e.t === 'dialogue' || e.t === 'save')).toBe(false);
    const resumed = onPage(true);
    expect(resumed.page()?.counter).toBe(4);
    expect(resumed.page()?.pip).toMatchObject({ x: 542, y: 594 });
  });

  it('comments the guestbook once and runs the link sequence', () => {
    const room = onPage(true);
    const d = driver(room);
    const ev = climbTo(room, d, 5, -1, true);
    const says = ev.filter((e) => e.t === 'say').map((e) => (e as { key: string }).key);
    expect(says).toEqual(['l02.guest.3', 'l02.guest.2', 'l02.guest.1']);
    expect(ev.filter((e) => e.t === 'dialogue').pop()).toMatchObject({
      keys: ['l02.link.01', 'l02.link.02', 'l02.link.03'],
    });
    expect(room.page()?.link.armed).toBe(false);
    expect(room.dialogueDone()).toEqual([{ t: 'hint-step', id: 'click' }]);
    expect(room.phase()).toBe('armed');
    expect(room.page()?.link.armed).toBe(true);
  });

  it('pulses the link between 1 and 3 px at 1 Hz', () => {
    expect([pulsePx(0), pulsePx(15), pulsePx(30), pulsePx(45), pulsePx(60)]).toEqual([1, 2, 3, 2, 1]);
  });

  it('trembles and answers when clicked too early, then does nothing else', () => {
    const room = onPage(true);
    const d = driver(room);
    const ev = room.linkClicked();
    expect(ev).toEqual([{ t: 'say', key: 'l02.wait.01' }]);
    const xs: number[] = [];
    for (let i = 0; i < 20; i++) {
      xs.push(room.page()?.link.shakeX ?? 99);
      d.run(0, 1);
    }
    expect(xs.slice(0, 18).every((x) => Math.abs(x) === 2)).toBe(true);
    expect(xs[0]).toBe(2);
    expect(xs[2]).toBe(-2);
    expect(xs.slice(18)).toEqual([0, 0]);
    expect(shakeX(0)).toBe(2);
    expect(room.phase()).toBe('page');
  });

  it('ignores the click while a dialogue is open', () => {
    const room = fresh();
    const d = driver(room);
    breakEdge(room, d);
    d.run(0, 48);
    expect(room.linkClicked()).toEqual([]);
    room.dialogueDone();
    expect(room.linkClicked()).toEqual([{ t: 'say', key: 'l02.wait.01' }]);
  });

  it('completes exactly once after the regroup', () => {
    const room = onPage(true);
    const d = driver(room);
    climbTo(room, d, 5, -1, true);
    room.dialogueDone();
    const ev = room.linkClicked();
    expect(ev).toEqual([{ t: 'dialogue', keys: ['l02.link.04'] }]);
    expect(room.linkClicked()).toEqual([]);
    expect(room.dialogueDone()).toEqual([{ t: 'hint-step', id: null }]);
    expect(room.phase()).toBe('regroup');
    expect(room.page()).toMatchObject({ where: 'none', canvasT: 1, siteAlpha: 1 });
    d.run(0, 24);
    expect(room.page()?.canvasT).toBeCloseTo(0.5, 5);
    expect(room.page()?.siteAlpha).toBeCloseTo(0.5, 5);
    const out = d.run(0, 24);
    expect(out.filter((e) => e.t === 'complete')).toHaveLength(1);
    expect(room.page()).toMatchObject({ canvasT: 0, siteAlpha: 0 });
    expect(d.run(0, 100).some((e) => e.t === 'complete')).toBe(false);
  });

  it('validates the saved state and points the help arrow', () => {
    expect(validateL2State(null)).toEqual({ cracks: 0, counterTouched: false });
    expect(validateL2State({ cracks: 5 })).toEqual({ cracks: 0, counterTouched: false });
    expect(validateL2State({ cracks: '2' })).toEqual({ cracks: 0, counterTouched: false });
    expect(validateL2State({ entered: true })).toEqual({ cracks: 0, counterTouched: false });
    expect(validateL2State({ cracks: 2, counterTouched: true })).toEqual({ cracks: 2, counterTouched: true });
    const room = onPage(true);
    expect(room.page()?.arrow).toBeNull();
    room.setAid(true);
    expect(room.page()?.arrow).toBe('E3');
    expect(room.snapshot()).toEqual({ cracks: 3, counterTouched: true });
  });
});

/**
 * Drives the room with the route controller until Pip stands on chain element `until`
 * (index in `L02_CHAIN`) or `stopAt`; returns the events. Open dialogues are closed at once.
 */
function climbTo(
  room: Level2,
  d: ReturnType<typeof driver>,
  until: number,
  from = -1,
  keepLink = false,
): LevelEvent[] {
  const out: LevelEvent[] = [];
  let reached = from;
  const target = until;
  for (let i = 0; i < 2400; i++) {
    const idx = chainIndexOf(room.pip());
    if (idx !== null && idx >= 0) reached = Math.max(reached, idx);
    if (reached >= target && idx === target) break;
    const ev = d.run(routeInput(room.pip(), reached), 1);
    out.push(...ev);
    const talk = ev.find((e) => e.t === 'dialogue');
    if (talk && !(keepLink && talk.keys[0] === 'l02.link.01')) out.push(...room.dialogueDone());
  }
  expect(chainIndexOf(room.pip())).toBe(target);
  return out;
}

describe('level 2 route', () => {
  it('reaches E7 from the start in at most 2400 ticks, through the whole chain', () => {
    const room = fresh();
    const d = driver(room);
    const events = breakEdge(room, d);
    d.run(0, 48);
    room.dialogueDone();
    expect(events.length).toBeGreaterThan(0);
    const order: string[] = [];
    let reached = -1;
    let ticks = 0;
    for (; ticks < 2400; ticks++) {
      const idx = chainIndexOf(room.pip());
      if (idx !== null && idx > reached) {
        reached = idx;
        order.push(L02_CHAIN[idx] ?? '?');
      }
      if (reached === L02_CHAIN.length - 1) break;
      const ev = d.run(routeInput(room.pip(), reached), 1);
      if (ev.some((e) => e.t === 'dialogue')) room.dialogueDone();
    }
    expect(order).toEqual([...L02_CHAIN]);
    expect(ticks).toBeLessThanOrEqual(2400);
    expect(pageStartPip()).toMatchObject({ x: 542, y: 594 });
  });
});
