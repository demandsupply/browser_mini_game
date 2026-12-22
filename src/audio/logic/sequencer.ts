/** Schedules the voices of a theme ahead of the audio clock (GDD 5.3). Pure: time is passed in. */
import type { Rng } from '../../core/rng';
import type { AudioEngine } from '../engine';
import { BEATS_PER_BAR, parseVoice, type NoteEvent } from './notation';
import { VIBRATO_HZ, type Theme, type Voice } from './themes';

/** The sequencer plans notes at least this far ahead of the audio clock (GDD 5.3), in seconds. */
export const LOOKAHEAD_S = 0.1;
/** Pitch of the out-of-tune note of the title screen (GDD 5.4), in cents. */
export const OUT_OF_TUNE_CENTS = 100;
/** One note of the title lead is out of tune every this many bars. */
export const OUT_OF_TUNE_BARS = 16;

export interface SequencerOptions {
  engine: Pick<AudioEngine, 'note'>;
  theme: Theme;
  /** Audio-clock time of the first beat. */
  startTime: number;
  /** Overrides the tempo of the theme. */
  bpm?: number;
  /** Multiplier for every note (the title screen plays T1 at 0.3). */
  volume?: number;
  /** Vibrato depth of the lead voices, in cents (T2). */
  vibratoCents?: number;
  /** Plays the theme once instead of looping (post-game ticket). */
  once?: boolean;
  /** Out-of-tune note of the title screen: needs the seeded RNG. */
  outOfTune?: Rng;
}

export interface Sequencer {
  /** Schedules everything that starts before `now + LOOKAHEAD_S`. */
  pump(now: number): void;
  /** True when a non-looping theme has played everything. */
  finished(): boolean;
  /**
   * Slows the tempo linearly to 0 BPM in `seconds` from audio time `at`, lowering the pitch to -12 semitones (GDD 5.4, T1).
   * Notes that would start after the music has stopped are dropped.
   */
  slowStop(at: number, seconds: number): void;
}

/** Base gain of each instrument is applied by the engine; the sequencer only scales. */
interface VoiceState {
  voice: Voice;
  events: NoteEvent[];
  loopBeats: number;
  /** Index of the next event in the current loop. */
  index: number;
  loop: number;
  /** Notes played so far (across loops), for the out-of-tune choice. */
  played: number;
  done: boolean;
}

function prepare(voice: Voice): VoiceState {
  const { events, beats } = parseVoice(voice.notes);
  const bars = beats / BEATS_PER_BAR;
  if (beats <= 0 || Math.abs(bars - Math.round(bars)) > 1e-9) {
    throw new Error(`voice ${voice.name} is not made of complete 4/4 bars`);
  }
  return { voice, events, loopBeats: beats, index: 0, loop: 0, played: 0, done: false };
}

export function createSequencer(o: SequencerOptions): Sequencer {
  const bpm = o.bpm ?? o.theme.bpm;
  const secPerBeat = 60 / bpm;
  const states = o.theme.voices.map(prepare);
  const volume = o.volume ?? 1;
  const vibrato = o.vibratoCents && o.vibratoCents > 0 ? { hz: VIBRATO_HZ, cents: o.vibratoCents } : null;

  // Out-of-tune note: one per window of 16 bars, chosen with the seeded RNG, on the first lead voice.
  const leadState = o.outOfTune ? states.find((s) => s.voice.lead === true) : undefined;
  const targets = new Map<number, number>();
  const notesPerWindow = (s: VoiceState): number => {
    const pitched = s.events.filter((e) => !e.rest).length;
    const scale = s.voice.timeScale ?? 1;
    const loopsPerWindow = (OUT_OF_TUNE_BARS * BEATS_PER_BAR) / (s.loopBeats * scale);
    return Math.max(1, Math.round(pitched * loopsPerWindow));
  };
  const isOutOfTune = (s: VoiceState): boolean => {
    if (s !== leadState || !o.outOfTune) return false;
    const per = notesPerWindow(s);
    const window = Math.floor(s.played / per);
    let target = targets.get(window);
    if (target === undefined) {
      target = window * per + o.outOfTune.int(per);
      targets.set(window, target);
    }
    return s.played === target;
  };

  /** Linear tempo ramp to zero: `at` = start (audio clock), `seconds` = duration. */
  let slow: { at: number; seconds: number } | null = null;
  /** Real time of a constant-tempo time `t`, with the ramp applied (null = it never happens). */
  const warp = (t: number): number | null => {
    if (!slow || t <= slow.at) return t;
    const d = slow.seconds;
    const tau = t - slow.at;
    if (2 * tau > d) return null;
    return slow.at + d * (1 - Math.sqrt(1 - (2 * tau) / d));
  };

  const pump = (now: number): void => {
    const horizon = now + LOOKAHEAD_S;
    for (const s of states) {
      const scale = s.voice.timeScale ?? 1;
      while (!s.done) {
        const ev = s.events[s.index];
        if (!ev) {
          s.index = 0;
          s.loop++;
          if (o.once) s.done = true;
          continue;
        }
        const beat = (s.loop * s.loopBeats + ev.start) * scale;
        const plain = o.startTime + beat * secPerBeat;
        const start = warp(plain);
        if (start === null) {
          s.done = true;
          break;
        }
        if (start >= horizon) break;
        s.index++;
        if (ev.rest) continue;
        const gain = (s.voice.gain ?? 1) * volume;
        const end = warp(plain + ev.dur * scale * secPerBeat) ?? (slow ? slow.at + slow.seconds : 0);
        const dur = slow ? Math.max(end - start, 0.01) : ev.dur * scale * secPerBeat;
        const glide = slow && start > slow.at ? (-1200 * (start - slow.at)) / slow.seconds : 0;
        const detune = (isOutOfTune(s) ? OUT_OF_TUNE_CENTS : 0) + glide;
        const vib = s.voice.lead === true ? vibrato : null;
        if (ev.hit) {
          o.engine.note({ inst: s.voice.inst, freq: 0, start, dur, gain, detune: 0, vibrato: null });
        } else {
          for (const freq of ev.freqs) {
            o.engine.note({ inst: s.voice.inst, freq, start, dur, gain, detune, vibrato: vib });
          }
        }
        s.played++;
      }
    }
  };

  return {
    pump,
    finished: () => states.every((s) => s.done),
    slowStop(at, seconds) {
      slow = { at, seconds };
    },
  };
}
