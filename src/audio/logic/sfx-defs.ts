/** Sound effects of GDD 5.5 as data, interpreted by the audio engines. Pure data. */

export type Wave = 'square' | 'triangle' | 'sine' | 'sawtooth';

export type SfxPart =
  | {
      kind: 'tone';
      wave: Wave;
      from: number;
      /** Exponential glide target in Hz. */
      to?: number;
      /** Offset from the start of the effect, in seconds. */
      at: number;
      dur: number;
      gain: number;
      /** Exponential decay to silence over `dur` instead of a flat note. */
      decay?: boolean;
      vibrato?: { hz: number; cents: number };
    }
  | {
      kind: 'noise';
      filter: 'lowpass' | 'highpass' | 'bandpass';
      freq: number;
      freqTo?: number;
      at: number;
      dur: number;
      gain: number;
      /** Bitcrush: samples repeated in groups of this size. */
      crush?: number;
    }
  | { kind: 'bell'; freq: number; at: number; dur: number; gain: number };

const tone = (
  wave: Wave,
  from: number,
  at: number,
  dur: number,
  gain: number,
  extra: { to?: number; decay?: boolean; vibrato?: { hz: number; cents: number } } = {},
): SfxPart => ({ kind: 'tone', wave, from, at, dur, gain, ...extra });

const noise = (
  filter: 'lowpass' | 'highpass' | 'bandpass',
  freq: number,
  at: number,
  dur: number,
  gain: number,
  extra: { freqTo?: number; crush?: number } = {},
): SfxPart => ({ kind: 'noise', filter, freq, at, dur, gain, ...extra });

const bell = (freq: number, at: number, dur: number, gain = 0.2): SfxPart => ({
  kind: 'bell',
  freq,
  at,
  dur,
  gain,
});

export const SFX_DEFS = {
  'sfx.jump': [tone('square', 300, 0, 0.12, 0.15, { to: 600 })],
  'sfx.land': [noise('lowpass', 400, 0, 0.04, 0.25)],
  'sfx.coin': [tone('square', 988, 0, 0.06, 0.15), tone('square', 1319, 0.06, 0.25, 0.15, { decay: true })],
  'sfx.stomp': [tone('triangle', 200, 0, 0.1, 0.3, { to: 80 })],
  'sfx.hurt': [tone('sawtooth', 400, 0, 0.3, 0.12, { to: 100 })],
  'sfx.blip.pip': [tone('square', 880, 0, 0.018, 0.15)],
  'sfx.blip.bullone': [tone('square', 196, 0, 0.03, 0.15), tone('triangle', 98, 0, 0.03, 0.3)],
  'sfx.blip.sistema': [noise('highpass', 3000, 0, 0.008, 0.25)],
  'sfx.type': [noise('bandpass', 2500, 0, 0.012, 0.25)],
  'sfx.glitch': [noise('highpass', 200, 0, 0.08, 0.1, { crush: 8 })],
  // Arpeggio C4+E4+G4, 40 ms between the notes, 300 ms in total.
  'sfx.door': [
    tone('triangle', 261.63, 0, 0.26, 0.3),
    tone('triangle', 329.63, 0.04, 0.22, 0.3),
    tone('triangle', 392, 0.08, 0.22, 0.3),
  ],
  'sfx.locked': [tone('square', 110, 0, 0.06, 0.15), tone('square', 110, 0.12, 0.06, 0.15)],
  'sfx.key': [bell(1318.51, 0, 0.6), bell(1975.53, 0, 0.6)],
  'sfx.beep': [tone('sine', 1000, 0, 0.05, 0.2)],
  'sfx.beep.ok': [tone('sine', 1000, 0, 0.05, 0.2, { to: 1500 })],
  'sfx.beep.bad': [tone('sine', 200, 0, 0.2, 0.2)],
  'sfx.whoosh': [noise('bandpass', 300, 0, 0.4, 0.25, { freqTo: 3000 })],
  'sfx.crack': [0, 0.12, 0.24].flatMap((at) => [
    noise('lowpass', 4000, at, 0.03, 0.25),
    tone('square', 60, at, 0.05, 0.15),
  ]),
  'sfx.collapse': [noise('lowpass', 300, 0, 0.12, 0.25)],
  'sfx.plate': [tone('triangle', 440, 0, 0.06, 0.3)],
  'sfx.plate.release': [tone('triangle', 330, 0, 0.06, 0.3)],
  'sfx.toggle': [tone('square', 660, 0, 0.04, 0.15), tone('square', 990, 0.04, 0.06, 0.15)],
  'sfx.bolt': [tone('triangle', 600, 0, 0.15, 0.3, { to: 300 })],
  'sfx.reset_fail': [tone('square', 220, 0, 0.4, 0.15, { vibrato: { hz: 8, cents: 50 } })],
  'sfx.ghost': [tone('sine', 660, 0, 0.5, 0.06, { vibrato: { hz: 6, cents: 30 } })],
  'sfx.note': [bell(783.99, 0, 0.6)],
  'sfx.ui': [tone('square', 1200, 0, 0.015, 0.15)],
  'sfx.ui.confirm': [tone('square', 1600, 0, 0.03, 0.15)],
} as const satisfies Record<string, readonly SfxPart[]>;

export type SfxKey = keyof typeof SFX_DEFS;

export const SFX_KEYS = Object.keys(SFX_DEFS) as SfxKey[];

/** Pitch spread of the Pip blip, in cents (GDD 5.5). */
export const BLIP_PIP_CENTS = 50;
