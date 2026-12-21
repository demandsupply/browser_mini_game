import type { Instrument } from './logic/themes';
import type { SfxKey } from './logic/sfx-defs';

export type AudioState = 'none' | 'suspended' | 'running' | 'closed';

/** One note scheduled on the music bus. Times are in seconds of the audio clock. */
export interface ScheduledNote {
  inst: Instrument;
  /** Frequency in Hz (ignored by drums). */
  freq: number;
  start: number;
  dur: number;
  gain: number;
  /** Detune in cents (the out-of-tune note of the title screen). */
  detune: number;
  /** Vibrato of the lead, if any. */
  vibrato: { hz: number; cents: number } | null;
}

export interface SfxOptions {
  /** Start time on the audio clock (default: now). */
  at?: number;
  /** Pitch shift in cents. */
  detune?: number;
}

/** Everything the game needs from the sound card (GDD 5). */
export interface AudioEngine {
  state(): AudioState;
  /** Audio clock in seconds (0 while there is no context). */
  currentTime(): number;
  /** Creates the context if needed and tries to resume it. Call from a user gesture. */
  unlock(): void;
  note(n: ScheduledNote): void;
  sfx(key: SfxKey, opts?: SfxOptions): void;
  setMusicVolume(v: number): void;
  setSfxVolume(v: number): void;
  /** Fades the master gain to `target` in `fadeSeconds`. */
  setMaster(target: number, fadeSeconds: number): void;
  close(): void;
}
