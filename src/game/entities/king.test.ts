import { describe, expect, it } from 'vitest';
import { LEVEL9 } from '../../config';
import {
  boltAt,
  boltBox,
  createWaveRunner,
  rectsOverlap,
  shockBox,
  type WaveEvent,
  type WaveRunner,
} from './king';

/** Hitbox of Pip standing with his centre at `cx` and his feet at `feet`. */
const pipAt = (cx: number, feet = 240): { x: number; y: number; w: number; h: number } => ({
  x: cx - 5,
  y: feet - 15,
  w: 10,
  h: 15,
});

interface Log {
  tick: number;
  e: WaveEvent;
}

/** Runs `n` ticks with Pip at `cx`; returns the events with their tick number (1-based, from `t0`). */
function run(r: WaveRunner, n: number, cx: number, t0: number, feet = 240): Log[] {
  const log: Log[] = [];
  for (let i = 1; i <= n; i++) for (const e of r.tick(pipAt(cx, feet))) log.push({ tick: t0 + i, e });
  return log;
}

describe('bolt trajectory', () => {
  it('lands on the target x and y after the flight', () => {
    for (const tx of [20, 100, 200, 340]) {
      const end = boltAt(tx, 72, 72);
      expect(Math.abs(end.x - tx)).toBeLessThanOrEqual(2);
      expect(Math.abs(end.y - 236)).toBeLessThanOrEqual(0.5);
      const before = boltAt(tx, 72, 71);
      expect(before.state).toBe('flying');
      expect(before.y).toBeLessThan(236);
    }
  });

  it('with the aid lasts 96 ticks', () => {
    expect(Math.abs(boltAt(200, 96, 96).x - 200)).toBeLessThanOrEqual(2);
    expect(boltAt(200, 96, 80).y).toBeLessThan(230);
    expect(boltAt(200, 96, 80).x).toBeGreaterThan(210);
  });

  it('bounces once, harmlessly, and disappears', () => {
    const a = boltAt(200, 72, 73);
    expect(a.state).toBe('bouncing');
    expect(a.y).toBeLessThan(236);
    let last = 73;
    while (boltAt(200, 72, last).state === 'bouncing') last++;
    expect(boltAt(200, 72, last).state).toBe('gone');
    expect(last).toBeLessThan(72 + 60);
  });
});

describe('wave runner', () => {
  it('starts with an announcement, aims for 60 ticks and throws at the target x', () => {
    const r = createWaveRunner();
    expect(r.start()).toEqual([{ t: 'wave', n: 1 }]);
    const log = run(r, 61, 150, 0);
    const launch = log.find((l) => l.e.t === 'launch');
    expect(launch?.tick).toBe(60);
    expect(launch?.e).toEqual({ t: 'launch', targetX: 150 });
    expect(r.bolts()).toHaveLength(1);
  });

  it('hits Pip standing still no later than the landing', () => {
    const r = createWaveRunner();
    r.start();
    const log = run(r, 60 + 72, 150, 0);
    const hit = log.find((l) => l.e.t === 'hit');
    expect(hit).toBeDefined();
    expect(hit?.tick ?? 999).toBeLessThanOrEqual(60 + 72);
    expect(r.phase()).toBe('hit');
    expect(r.bolts()).toHaveLength(0);
    expect(r.thrown()).toBe(0);
  });

  it('does not hit Pip 30 px away from the target, nor with a bouncing bolt', () => {
    const r = createWaveRunner();
    r.start();
    run(r, 60, 150, 0);
    const log = run(r, 90, 180, 60);
    expect(log.some((l) => l.e.t === 'hit')).toBe(false);
    expect(boltAt(150, 72, 80).state).toBe('bouncing');
    expect(boltBox(150, 236).w).toBe(6);
  });

  it('throws on the cadence of each wave and pauses between waves', () => {
    const r = createWaveRunner();
    r.start();
    const launches: number[][] = [[], [], []];
    const waves: number[] = [0];
    let tickNo = 0;
    for (let i = 0; i < 4000 && r.phase() !== 'done'; i++) {
      tickNo++;
      // Pip far from every bolt: always at x = 20 while the bolts target his place at the launch.
      const cx = 20;
      for (const e of r.tick(pipAt(cx, 100))) {
        if (e.t === 'launch') launches[r.wave() - 1]?.push(tickNo);
        if (e.t === 'wave') waves.push(tickNo);
      }
    }
    expect(r.phase()).toBe('done');
    const rel = (a: number[]): number[] => a.map((x) => x - (a[0] ?? 0));
    expect(rel(launches[0] ?? [])).toEqual([0, 72, 144, 216, 288]);
    expect(rel(launches[1] ?? [])).toEqual(Array.from({ length: 8 }, (_, i) => i * 48));
    expect(rel(launches[2] ?? [])).toEqual(Array.from({ length: 10 }, (_, i) => i * 48));
    expect(waves).toHaveLength(3);
    // Announcement of wave n+1 comes 120 ticks after the last bolt of wave n has disappeared; lead is 60 ticks.
    for (let n = 0; n < 3; n++) expect((launches[n]?.[0] ?? 0) - (waves[n] ?? 0)).toBe(60);
  });

  it('spawns shock waves only in wave 3, at ticks 180 and 360, and removes them at the left edge', () => {
    const r = createWaveRunner();
    r.start();
    // Pip high in the air: nothing can hit him.
    let shockSeen = 0;
    let maxShocks = 0;
    let wave3Start = -1;
    const spawnTicks: number[] = [];
    let prev = 0;
    for (let i = 1; i < 4000 && r.phase() !== 'done'; i++) {
      r.tick(pipAt(100, 100));
      const s = r.shocks();
      if (r.wave() < 3) expect(s).toHaveLength(0);
      if (r.wave() === 3 && wave3Start < 0) wave3Start = i;
      if (s.length > prev) {
        spawnTicks.push(i);
        shockSeen++;
        expect(s[s.length - 1]?.x).toBe(352);
      }
      prev = s.length;
      maxShocks = Math.max(maxShocks, s.length);
    }
    expect(shockSeen).toBe(2);
    expect(maxShocks).toBeGreaterThanOrEqual(1);
    // The throwing phase of wave 3 starts 60 ticks after the announcement.
    expect((spawnTicks[1] ?? 0) - (spawnTicks[0] ?? 0)).toBe(180);
    expect(r.shocks()).toHaveLength(0);
    expect(shockBox(100)).toEqual({ x: 100, y: 232, w: 8, h: 8 });
  });

  function toWave3Throwing(r: WaveRunner): void {
    r.start();
    while (r.wave() < 3 || r.phase() !== 'throwing') r.tick(pipAt(100, 100));
  }

  it('a shock wave hurts Pip on the ground but not with the feet above y = 232', () => {
    const box = shockBox(100);
    expect(rectsOverlap(box, pipAt(103, 240))).toBe(true);
    expect(rectsOverlap(box, pipAt(103, 232))).toBe(false);
    expect(rectsOverlap(box, pipAt(103, 231))).toBe(false);
    expect(rectsOverlap(box, pipAt(120, 240))).toBe(false);
  });

  it('a shock wave in the runner hits Pip standing on its way', () => {
    const r = createWaveRunner();
    toWave3Throwing(r);
    let fromShock = false;
    // Bolts target the place where Pip stood at the throw: keep him high until the shock arrives.
    for (let i = 0; i < 450 && !fromShock; i++) {
      const sx = r.shocks()[0]?.x;
      const feet = sx !== undefined && sx < 120 ? 240 : 100;
      for (const e of r.tick(pipAt(60, feet)))
        if (e.t === 'hit' && e.fromX >= 50 && e.fromX <= 70) fromShock = true;
    }
    expect(fromShock).toBe(true);
  });

  it('the aid removes the shock waves and lengthens later bolts only', () => {
    const r = createWaveRunner();
    toWave3Throwing(r);
    for (let i = 0; i < 200; i++) r.tick(pipAt(100, 100));
    expect(r.shocks().length).toBeGreaterThan(0);
    const inFlight = r.bolts().length;
    expect(inFlight).toBeGreaterThan(0);
    r.setAid(true);
    expect(r.shocks()).toHaveLength(0);
    expect(r.flight()).toBe(LEVEL9.aidFlightTicks);
    for (let i = 0; i < 300; i++) {
      r.tick(pipAt(100, 100));
      expect(r.shocks()).toHaveLength(0);
    }
  });

  it('restarts the same wave after a hit without repeating the announcement', () => {
    const r = createWaveRunner();
    r.start();
    const first = run(r, 60 + 72, 150, 0);
    const hitTick = first.find((l) => l.e.t === 'hit')?.tick ?? 0;
    expect(hitTick).toBeGreaterThan(0);
    const after = run(r, 400, 150, 60 + 72);
    expect(after.some((l) => l.e.t === 'wave')).toBe(false);
    const next = after.find((l) => l.e.t === 'launch');
    expect(next?.tick).toBe(hitTick + LEVEL9.hitPauseTicks + LEVEL9.leadTicks);
    expect(r.wave()).toBe(1);
  });

  it('reports the throw animation 15 ticks before each launch', () => {
    const r = createWaveRunner();
    r.start();
    const seen: (number | null)[] = [];
    for (let i = 1; i <= 75; i++) {
      r.tick(pipAt(20, 100));
      seen.push(r.throwAnimT());
    }
    expect(seen[43]).toBeNull();
    expect(seen[44]).toBe(0);
    expect(seen[59]).toBe(15);
    expect(seen[66]).toBe(22);
    expect(seen[67]).toBeNull();
  });
});
