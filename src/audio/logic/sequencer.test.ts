import { describe, expect, it } from 'vitest';
import { createRng } from '../../core/rng';
import { createFakeAudio } from '../fake';
import { createSequencer, LOOKAHEAD_S, OUT_OF_TUNE_BARS } from './sequencer';
import { THEMES, TICKET_THEME } from './themes';

function run(opts: Parameters<typeof createSequencer>[0], untilS: number) {
  const seq = createSequencer(opts);
  for (let t = 0; t <= untilS; t += 0.025) seq.pump(t);
  return seq;
}

describe('sequencer', () => {
  it('starts the third note of the T1 lead at 0.4286 s at 140 BPM', () => {
    const engine = createFakeAudio();
    run({ engine, theme: THEMES.T1, startTime: 0 }, 1);
    const lead = engine.notes.filter((n) => n.inst === 'square');
    expect(lead[2]?.start).toBeCloseTo(0.4286, 3);
    expect(lead[0]?.start).toBe(0);
  });

  it('never schedules more than the lookahead ahead of the clock', () => {
    const engine = createFakeAudio();
    const seq = createSequencer({ engine, theme: THEMES.T1, startTime: 0 });
    seq.pump(0);
    for (const n of engine.notes) expect(n.start).toBeLessThan(LOOKAHEAD_S);
    expect(engine.notes.length).toBeGreaterThan(0);
  });

  it('applies the volume and the T2 vibrato to the lead only', () => {
    const engine = createFakeAudio();
    run({ engine, theme: THEMES.T2, startTime: 0, volume: 0.5, vibratoCents: 15 }, 0.5);
    const lead = engine.notes.find((n) => n.inst === 'square');
    const bass = engine.notes.find((n) => n.inst === 'triangle');
    expect(lead?.vibrato).toEqual({ hz: 5, cents: 15 });
    expect(bass?.vibrato).toBeNull();
    expect(lead?.gain).toBe(0.5);
  });

  it('loops each voice on its own length', () => {
    const engine = createFakeAudio();
    const spb = 60 / 72;
    run({ engine, theme: THEMES.T4, startTime: 0 }, 9 * 4 * spb);
    const chords = engine.notes.filter((n) => n.freq > 0 && n.dur === 2 * spb && n.start < 1e-9);
    expect(chords.length).toBe(3);
    const second = engine.notes.filter((n) => Math.abs(n.start - 8 * spb) < 1e-9);
    expect(second.length).toBeGreaterThan(3);
  });

  it('puts one out-of-tune lead note in every 16 bars on the title screen', () => {
    const engine = createFakeAudio();
    const bars = OUT_OF_TUNE_BARS * 3;
    const seconds = (bars * 4 * 60) / 140;
    run({ engine, theme: THEMES.T1, startTime: 0, outOfTune: createRng(7) }, seconds + 1);
    const lead = engine.notes.filter((n) => n.inst === 'square');
    const windowS = (OUT_OF_TUNE_BARS * 4 * 60) / 140;
    for (let w = 0; w < 3; w++) {
      const inWindow = lead.filter(
        (n) => n.start >= w * windowS - 1e-9 && n.start < (w + 1) * windowS - 1e-9,
      );
      expect(inWindow.filter((n) => n.detune === 100)).toHaveLength(1);
    }
    expect(engine.notes.filter((n) => n.inst !== 'square' && n.detune !== 0)).toHaveLength(0);
  });

  it('plays the ticket theme once', () => {
    const engine = createFakeAudio();
    const seq = run({ engine, theme: TICKET_THEME, startTime: 0, once: true }, 20);
    expect(seq.finished()).toBe(true);
    const count = engine.notes.length;
    seq.pump(100);
    expect(engine.notes.length).toBe(count);
    expect(engine.notes.every((n) => n.inst === 'bell')).toBe(true);
  });

  it('rejects incomplete bars', () => {
    const engine = createFakeAudio();
    expect(() =>
      createSequencer({
        engine,
        startTime: 0,
        theme: { id: 'T1', bpm: 100, voices: [{ name: 'x', inst: 'square', notes: 'C5q' }] },
      }),
    ).toThrow();
  });
});

describe('every theme', () => {
  it('can be scheduled for a full loop without errors', () => {
    for (const theme of Object.values(THEMES)) {
      const engine = createFakeAudio();
      run({ engine, theme, startTime: 0 }, 70);
      expect(engine.notes.length, theme.id).toBeGreaterThan(20);
    }
  });
});
