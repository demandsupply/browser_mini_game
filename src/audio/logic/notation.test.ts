import { describe, expect, it } from 'vitest';
import { barBeats, parseToken, parseVoice, pitchToHz } from './notation';

describe('notation', () => {
  it('parses C5e as 523.25 Hz for half a beat', () => {
    const e = parseToken('C5e');
    expect(e.freqs[0]).toBeCloseTo(523.25, 2);
    expect(e.dur).toBe(0.5);
  });
  it('parses Bb1q as 58.27 Hz', () => {
    expect(pitchToHz('Bb1')).toBeCloseTo(58.27, 2);
    expect(parseToken('Bb1q').dur).toBe(1);
  });
  it('handles sharps, A4 and C4', () => {
    expect(pitchToHz('F#4')).toBeCloseTo(369.99, 2);
    expect(pitchToHz('A4')).toBeCloseTo(440, 5);
    expect(pitchToHz('C4')).toBeCloseTo(261.63, 2);
    expect(parseToken('F#4s').dur).toBe(0.25);
  });
  it('handles rests, dotted notes and triplets', () => {
    const r = parseToken('re');
    expect(r.rest).toBe(true);
    expect(r.dur).toBe(0.5);
    expect(parseToken('E5h.').dur).toBe(3);
    expect(parseToken('C5q.').dur).toBe(1.5);
    expect(parseToken('xt').dur).toBeCloseTo(1 / 3, 10);
    expect(parseToken('xt').hit).toBe(true);
  });
  it('parses chords with one duration', () => {
    const c = parseToken('F3+A3+C4h');
    expect(c.freqs).toHaveLength(3);
    expect(c.dur).toBe(2);
  });
  it('accumulates starts across bars', () => {
    const v = parseVoice('C5e re D5q | rw');
    expect(v.events.map((e) => e.start)).toEqual([0, 0.5, 1, 2]);
    expect(v.beats).toBe(6);
  });
  it('reports the beats of each bar', () => {
    expect(barBeats('C5q C5q C5h | rw')).toEqual([4, 4]);
  });
  it('rejects invalid input', () => {
    expect(() => pitchToHz('H4')).toThrow();
    expect(() => parseToken('C5')).toThrow();
    expect(() => parseToken('C5z')).toThrow();
  });
});
