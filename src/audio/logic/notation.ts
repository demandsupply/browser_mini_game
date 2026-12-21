/** Parser of the theme notation (GDD 5.3). Pure: no browser APIs. */

/** One event of a voice: notes (or a drum hit, or a rest) with start and duration in beats. */
export interface NoteEvent {
  /** Start in beats from the beginning of the voice. */
  start: number;
  /** Duration in beats. */
  dur: number;
  /** Frequencies in Hz (several for a chord). Empty for rests and drum hits. */
  freqs: number[];
  rest: boolean;
  /** `x` token: a drum hit (the instrument decides the sound). */
  hit: boolean;
}

const DURATIONS: Readonly<Record<string, number>> = {
  s: 0.25,
  e: 0.5,
  q: 1,
  h: 2,
  w: 4,
  t: 1 / 3,
};

const SEMITONES: Readonly<Record<string, number>> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** Beats per bar: every theme is in 4/4. */
export const BEATS_PER_BAR = 4;

/** Frequency of a scientific-notation pitch such as `C5`, `F#4`, `Bb1` (A4 = 440 Hz). */
export function pitchToHz(pitch: string): number {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(pitch);
  if (!m) throw new Error(`invalid pitch: ${pitch}`);
  const letter = m[1] ?? 'C';
  const acc = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  const octave = Number(m[3]);
  const midi = 12 * (octave + 1) + (SEMITONES[letter] ?? 0) + acc;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** Duration suffix: one of `sehqwt`, optionally followed by `.` (dotted, x1.5). */
export function parseDuration(text: string): number {
  const m = /^([sehqwt])(\.?)$/.exec(text);
  if (!m) throw new Error(`invalid duration: ${text}`);
  return (DURATIONS[m[1] ?? ''] ?? 0) * (m[2] === '.' ? 1.5 : 1);
}

/** Splits `C5e` into pitch and duration text: the duration is the trailing letter plus optional dot. */
function splitToken(token: string): { body: string; dur: string } {
  const m = /^(.*?)([sehqwt]\.?)$/.exec(token);
  if (!m?.[1] || !m[2]) {
    // A bare rest/hit like `r` has no body: the duration letter is the only thing after it.
    throw new Error(`invalid token: ${token}`);
  }
  return { body: m[1], dur: m[2] };
}

export function parseToken(token: string): Omit<NoteEvent, 'start'> {
  const { body, dur } = splitToken(token);
  const beats = parseDuration(dur);
  if (body === 'r') return { dur: beats, freqs: [], rest: true, hit: false };
  if (body === 'x') return { dur: beats, freqs: [], rest: false, hit: true };
  return { dur: beats, freqs: body.split('+').map(pitchToHz), rest: false, hit: false };
}

/** Parses a voice (bars separated by `|`, tokens by spaces) into events with absolute start in beats. */
export function parseVoice(text: string): { events: NoteEvent[]; beats: number } {
  const events: NoteEvent[] = [];
  let at = 0;
  for (const token of text.split(/[\s|]+/).filter((t) => t.length > 0)) {
    const e = parseToken(token);
    events.push({ ...e, start: at });
    at += e.dur;
  }
  return { events, beats: at };
}

/** Beats of each bar of a voice written with `|` (to check that bars are complete). */
export function barBeats(text: string): number[] {
  return text.split('|').map((bar) => parseVoice(bar).beats);
}
