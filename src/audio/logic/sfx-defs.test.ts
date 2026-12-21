import { describe, expect, it } from 'vitest';
import { BLIP_PIP_CENTS, SFX_DEFS, SFX_KEYS, type SfxKey, type SfxPart } from './sfx-defs';

const parts = (k: SfxKey): readonly SfxPart[] => SFX_DEFS[k];
const end = (k: SfxKey): number => Math.max(...parts(k).map((p) => p.at + p.dur));
const freqs = (k: SfxKey): number[] => parts(k).map((x) => (x.kind === 'tone' ? x.from : 0));

describe('sfx definitions against GDD 5.5', () => {
  it('jump glides 300 -> 600 Hz in 120 ms on a square wave, gain 0.15', () => {
    expect(parts('sfx.jump')).toEqual([
      { kind: 'tone', wave: 'square', from: 300, to: 600, at: 0, dur: 0.12, gain: 0.15 },
    ]);
  });

  it('coin is 988 Hz for 60 ms then 1319 Hz for 250 ms with decay', () => {
    const [a, b] = parts('sfx.coin');
    expect(a).toMatchObject({ from: 988, at: 0, dur: 0.06 });
    expect(b).toMatchObject({ from: 1319, at: 0.06, dur: 0.25, decay: true });
  });

  it('hurt and stomp glide downwards', () => {
    expect(parts('sfx.hurt')[0]).toMatchObject({
      wave: 'sawtooth',
      from: 400,
      to: 100,
      dur: 0.3,
      gain: 0.12,
    });
    expect(parts('sfx.stomp')[0]).toMatchObject({ wave: 'triangle', from: 200, to: 80, dur: 0.1 });
  });

  it('door is a C4+E4+G4 arpeggio, 40 ms apart, 300 ms in total at most', () => {
    expect(freqs('sfx.door').map(Math.round)).toEqual([262, 330, 392]);
    expect(parts('sfx.door').map((x) => x.at)).toEqual([0, 0.04, 0.08]);
    expect(end('sfx.door')).toBeLessThanOrEqual(0.3 + 1e-9);
  });

  it('locked is two 60 ms hits at 110 Hz', () => {
    const p = parts('sfx.locked');
    expect(p).toHaveLength(2);
    for (const x of p) expect(x).toMatchObject({ wave: 'square', from: 110, dur: 0.06 });
    expect(p[1]?.at).toBeGreaterThan(p[0]?.at ?? 0);
  });

  it('crack repeats three times every 120 ms with noise and a 60 Hz square', () => {
    const p = parts('sfx.crack');
    expect(p.filter((x) => x.kind === 'noise').map((x) => x.at)).toEqual([0, 0.12, 0.24]);
    expect(p.filter((x) => x.kind === 'tone').map((x) => x.at)).toEqual([0, 0.12, 0.24]);
    expect(freqs('sfx.crack').filter((f) => f > 0)).toEqual([60, 60, 60]);
  });

  it('glitch is bitcrushed in groups of 8, 80 ms, gain 0.1', () => {
    expect(parts('sfx.glitch')[0]).toMatchObject({ kind: 'noise', crush: 8, dur: 0.08, gain: 0.1 });
  });

  it('whoosh sweeps a band-pass 300 -> 3000 Hz in 400 ms', () => {
    expect(parts('sfx.whoosh')[0]).toMatchObject({
      kind: 'noise',
      filter: 'bandpass',
      freq: 300,
      freqTo: 3000,
      dur: 0.4,
    });
  });

  it('beeps: neutral 1000 Hz, correct rises to 1500 Hz, wrong is 200 Hz for 200 ms', () => {
    expect(parts('sfx.beep')[0]).toMatchObject({ wave: 'sine', from: 1000, dur: 0.05 });
    expect(parts('sfx.beep.ok')[0]).toMatchObject({ from: 1000, to: 1500 });
    expect(parts('sfx.beep.bad')[0]).toMatchObject({ from: 200, dur: 0.2 });
  });

  it('plates, toggle, bolt, ghost, reset_fail match the table', () => {
    expect(parts('sfx.plate')[0]).toMatchObject({ from: 440, dur: 0.06 });
    expect(parts('sfx.plate.release')[0]).toMatchObject({ from: 330, dur: 0.06 });
    expect(freqs('sfx.toggle')).toEqual([660, 990]);
    expect(parts('sfx.bolt')[0]).toMatchObject({ from: 600, to: 300, dur: 0.15 });
    expect(parts('sfx.ghost')[0]).toMatchObject({ from: 660, dur: 0.5, gain: 0.06, vibrato: { hz: 6 } });
    expect(parts('sfx.reset_fail')[0]).toMatchObject({ from: 220, dur: 0.4, vibrato: { hz: 8 } });
  });

  it('key is the bells E6 + B6 and note is the bell G5', () => {
    const f = (k: SfxKey): number[] => parts(k).map((x) => (x.kind === 'bell' ? Math.round(x.freq) : 0));
    expect(f('sfx.key')).toEqual([1319, 1976]);
    expect(f('sfx.note')).toEqual([784]);
  });

  it('ui blips: 1200 Hz for 15 ms, confirm 1600 Hz for 30 ms', () => {
    expect(parts('sfx.ui')[0]).toMatchObject({ from: 1200, dur: 0.015 });
    expect(parts('sfx.ui.confirm')[0]).toMatchObject({ from: 1600, dur: 0.03 });
  });

  it('character blips, typing, land and collapse', () => {
    expect(parts('sfx.blip.pip')[0]).toMatchObject({ wave: 'square', from: 880, dur: 0.018 });
    expect(BLIP_PIP_CENTS).toBe(50);
    expect(freqs('sfx.blip.bullone')).toEqual([196, 98]);
    expect(parts('sfx.blip.sistema')[0]).toMatchObject({ filter: 'highpass', freq: 3000, dur: 0.008 });
    expect(parts('sfx.type')[0]).toMatchObject({ filter: 'bandpass', freq: 2500, dur: 0.012 });
    expect(parts('sfx.land')[0]).toMatchObject({ filter: 'lowpass', freq: 400, dur: 0.04 });
    expect(parts('sfx.collapse')[0]).toMatchObject({ filter: 'lowpass', freq: 300, dur: 0.12 });
  });

  it('every effect is shorter than a second', () => {
    for (const k of SFX_KEYS) expect(end(k)).toBeLessThanOrEqual(1);
  });
});
