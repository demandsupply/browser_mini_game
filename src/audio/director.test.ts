import { describe, expect, it } from 'vitest';
import { createRng } from '../core/rng';
import { createFakeClock } from '../services/clock.fake';
import { createDirector, HIDDEN_FADE_S, PUMP_MS } from './director';
import { createFakeAudio } from './fake';

function setup() {
  const engine = createFakeAudio();
  const clock = createFakeClock();
  const d = createDirector({ engine, clock, rng: createRng(5) });
  return { engine, clock, d };
}

describe('director', () => {
  it('stays silent until unlocked, then plays the requested theme', () => {
    const { engine, clock, d } = setup();
    d.play({ id: 'T1' });
    clock.advance(100);
    expect(engine.notes).toHaveLength(0);
    expect(d.theme()).toBe('T1');
    d.unlock();
    expect(engine.unlockCalls()).toBe(1);
    expect(d.state()).toBe('running');
    expect(engine.notes.length).toBeGreaterThan(0);
  });

  it('keeps scheduling as the audio clock advances', () => {
    const { engine, clock, d } = setup();
    d.unlock();
    d.play({ id: 'T1' });
    const before = engine.notes.length;
    for (let t = 0; t < 2; t += PUMP_MS / 1000) {
      engine.setTime(t);
      clock.advance(PUMP_MS);
    }
    expect(engine.notes.length).toBeGreaterThan(before + 10);
  });

  it('changes theme and stops', () => {
    const { engine, d } = setup();
    d.unlock();
    d.play({ id: 'T2', level: 3 });
    d.play({ id: 'T2', level: 3 });
    expect(d.theme()).toBe('T2');
    const n = engine.notes.length;
    d.play({ id: 'T3' });
    expect(engine.notes.length).toBeGreaterThan(n);
    d.stop();
    expect(d.theme()).toBeNull();
    d.destroy();
  });

  it('fades the master when hidden or muted and applies volumes', () => {
    const { engine, d } = setup();
    d.settings({ music: 0.2, sfx: 0.4, muted: false });
    expect(engine.volumes).toEqual({ music: 0.2, sfx: 0.4 });
    d.setHidden(true);
    expect(engine.master).toEqual({ target: 0, fade: HIDDEN_FADE_S });
    d.setHidden(false);
    expect(engine.master.target).toBe(1);
    d.settings({ music: 0.2, sfx: 0.4, muted: true });
    expect(engine.master.target).toBe(0);
  });

  it('plays effects only when running; the Pip blip varies within 50 cents', () => {
    const { engine, d } = setup();
    d.sfx('sfx.jump');
    expect(engine.sfxPlayed).toHaveLength(0);
    d.unlock();
    d.sfx('sfx.jump');
    for (let i = 0; i < 20; i++) d.sfx('sfx.blip.pip');
    expect(engine.sfxPlayed[0]?.opts).toBeUndefined();
    const cents = engine.sfxPlayed.slice(1).map((s) => s.opts?.detune ?? 0);
    expect(Math.max(...cents.map(Math.abs))).toBeLessThanOrEqual(50);
    expect(new Set(cents).size).toBeGreaterThan(5);
  });
});

describe('director (mix and lifecycle)', () => {
  it('applies a mute set before the unlock as soon as the context exists', () => {
    const { engine, d } = setup();
    d.settings({ music: 0.5, sfx: 0.7, muted: true });
    d.unlock();
    expect(engine.master.target).toBe(0);
  });

  it('a hidden tab stays silent after unmuting until it is shown again', () => {
    const { engine, d } = setup();
    d.setHidden(true);
    d.settings({ music: 0.5, sfx: 0.7, muted: false });
    expect(engine.master.target).toBe(0);
    d.setHidden(false);
    expect(engine.master).toEqual({ target: 1, fade: HIDDEN_FADE_S });
  });

  it('stop silences the sequencer: no new notes are scheduled afterwards', () => {
    const { engine, clock, d } = setup();
    d.unlock();
    d.play({ id: 'T1' });
    d.stop();
    const n = engine.notes.length;
    for (let t = 0; t < 3; t += PUMP_MS / 1000) {
      engine.setTime(t);
      clock.advance(PUMP_MS);
    }
    expect(engine.notes).toHaveLength(n);
  });

  it('destroy stops the pump timer', () => {
    const { engine, clock, d } = setup();
    d.unlock();
    d.play({ id: 'T1' });
    d.destroy();
    const n = engine.notes.length;
    engine.setTime(5);
    clock.advance(1000);
    expect(engine.notes).toHaveLength(n);
  });
});

describe('director fadeOut', () => {
  it('ramps the music volume down, silences it and restores the volume', () => {
    const { engine, clock, d } = setup();
    d.unlock();
    d.settings({ music: 0.8, sfx: 0.4, muted: false });
    d.play({ id: 'T6' });
    d.fadeOut(6);
    const seen: number[] = [];
    for (let t = 0; t < 3000; t += PUMP_MS) {
      clock.advance(PUMP_MS);
      seen.push(engine.volumes.music);
    }
    expect(engine.volumes.music).toBeLessThan(0.45);
    expect(engine.volumes.music).toBeGreaterThan(0.35);
    expect(seen.every((v, i) => i === 0 || v <= (seen[i - 1] ?? 1))).toBe(true);
    clock.advance(3000 + PUMP_MS);
    expect(d.theme()).toBeNull();
    expect(engine.volumes.music).toBe(0.8);
    expect(engine.volumes.sfx).toBe(0.4);
  });

  it('is cancelled by a new request', () => {
    const { engine, clock, d } = setup();
    d.settings({ music: 0.8, sfx: 1, muted: false });
    d.play({ id: 'T6' });
    d.fadeOut(6);
    clock.advance(2000);
    d.play({ id: 'T1' });
    expect(engine.volumes.music).toBe(0.8);
    clock.advance(6000);
    expect(d.theme()).toBe('T1');
  });
});
