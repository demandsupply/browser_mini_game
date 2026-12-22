/** Musical themes T1-T6, exactly as in GDD 5.4. Pure data. */

export type Instrument = 'square' | 'triangle' | 'pad' | 'bell' | 'piano' | 'kick' | 'hat' | 'snare';

export type ThemeId = 'T1' | 'T2' | 'T3' | 'T4' | 'T5' | 'T5M' | 'T6';

export interface Voice {
  name: string;
  inst: Instrument;
  /** Notation of GDD 5.3; bars separated by `|`. The voice loops on its own length. */
  notes: string;
  /** Extra gain multiplier (default 1). */
  gain?: number;
  /** Time stretch: 2 = half speed (T6 melody). */
  timeScale?: number;
  /** The lead receives the vibrato of the level (T2). */
  lead?: boolean;
}

export interface Theme {
  id: ThemeId;
  bpm: number;
  voices: Voice[];
}

const T1_MELODY =
  'C5e E5e G5e E5e C5e E5e G5e C6e | B5e G5e D5e G5e B5q A5q | A5e F5e C5e F5e A5e F5e C6e A5e | G5q E5q C5h | ' +
  'F5e A5e C6e A5e G5e E5e C5e E5e | D5e F5e A5e F5e G5q B4q | C5e E5e G5e C6e E6e C6e G5e E5e | C6h C5h';

const T1_BASS =
  'C3q G3q C3q G3q | G2q D3q G2q D3q | F2q C3q F2q C3q | C3q G3q C3q G3q | ' +
  'F2q C3q F2q C3q | D3q A3q D3q A3q | C3q G3q C3q G3q | C3q G3q C3h';

const repeat = (bar: string, n: number): string => Array.from({ length: n }, () => bar).join(' | ');

const T1: Theme = {
  id: 'T1',
  bpm: 140,
  voices: [
    { name: 'lead', inst: 'square', notes: T1_MELODY, lead: true },
    { name: 'bass', inst: 'triangle', notes: T1_BASS },
    { name: 'kick', inst: 'kick', notes: 'xq rq xq rq' },
    { name: 'snare', inst: 'snare', notes: 'rq xq rq xq' },
    { name: 'hat', inst: 'hat', notes: 'xe xe xe xe xe xe xe xe' },
  ],
};

const T2: Theme = {
  id: 'T2',
  bpm: 110,
  voices: [
    { name: 'lead', inst: 'square', notes: T1_MELODY, lead: true },
    { name: 'bass', inst: 'triangle', notes: T1_BASS },
    { name: 'hat', inst: 'hat', notes: 'xq xq xq xq' },
  ],
};

const T3: Theme = {
  id: 'T3',
  bpm: 80,
  voices: [
    {
      name: 'arpeggio',
      inst: 'triangle',
      notes: [
        'A3e C4e E4e A4e E4e C4e A3e C4e',
        'F3e A3e C4e F4e C4e A3e F3e A3e',
        'C4e E4e G4e C5e G4e E4e C4e E4e',
        'G3e B3e D4e G4e D4e B3e G3e B3e',
      ].join(' | '),
    },
    {
      name: 'lead',
      inst: 'bell',
      notes: 'rw | rw | E5q C5q A4h | G4q B4q E5h | rw | rw | rw | rw',
      lead: true,
    },
    { name: 'pad', inst: 'pad', notes: 'A2w | F2w | C3w | G2w' },
  ],
};

const T4: Theme = {
  id: 'T4',
  bpm: 72,
  voices: [
    { name: 'chords', inst: 'piano', notes: 'F3+A3+C4h G3+B3+D4h | E3+G3+B3h A3+C4+E4h' },
    {
      name: 'melody',
      inst: 'piano',
      notes: 'A4q C5q D5q C5q | B4q G4q E4h | F4q A4q C5q A4q | E5h. re C5e',
      lead: true,
    },
  ],
};

const T5_MARCH = 'D2e D2e A2e D2e D2e D2e A2e F2e';
const T5_ALT = 'Bb1e Bb1e F2e Bb1e C2e C2e G2e C2e';

const T5: Theme = {
  id: 'T5',
  bpm: 120,
  voices: [
    {
      name: 'bass',
      inst: 'square',
      notes: [T5_MARCH, T5_MARCH, T5_MARCH, T5_ALT].join(' | '),
      gain: 0.12 / 0.18,
    },
    {
      name: 'lead',
      inst: 'square',
      notes: 'D4q F4q A4q D5q | C5q. Bb4e A4h | G4q Bb4q D5q G5q | F5h E5h',
      lead: true,
    },
    { name: 'kick', inst: 'kick', notes: 'xq xq xq xq' },
    { name: 'roll', inst: 'snare', notes: 'rw | rh rq xt xt xt' },
  ],
};

/** D major of T5 (GDD 5.4): F becomes F#, Bb becomes B, C becomes C#; 90 BPM. */
const toMajor = (notes: string): string =>
  notes.replace(/\b(Bb|[A-G])(\d)/g, (_m, n: string, o: string) =>
    n === 'Bb' ? `B${o}` : n === 'F' || n === 'C' ? `${n}#${o}` : `${n}${o}`,
  );

const T5M: Theme = {
  id: 'T5M',
  bpm: 90,
  voices: T5.voices.map((v) => (v.inst === 'square' ? { ...v, notes: toMajor(v.notes) } : v)),
};

const T6: Theme = {
  id: 'T6',
  bpm: 60,
  voices: [
    {
      name: 'pad',
      inst: 'pad',
      notes: [
        repeat('C3+E3+G3w', 2),
        repeat('A2+C3+E3w', 2),
        repeat('F2+A2+C3w', 2),
        repeat('G2+B2+D3w', 2),
      ].join(' | '),
    },
    {
      name: 'melody',
      inst: 'bell',
      // Bars 1-4 of the T1 melody, at half speed.
      notes: T1_MELODY.split(' | ').slice(0, 4).join(' | '),
      timeScale: 2,
      lead: true,
    },
  ],
};

export const THEMES: Readonly<Record<ThemeId, Theme>> = { T1, T2, T3, T4, T5, T5M, T6 };

/** Theme of each level (GDD 5.4); `null` after the game. */
export function themeForLevel(level: number): ThemeId {
  if (level <= 1) return 'T1';
  if (level <= 4) return 'T2';
  if (level <= 7) return 'T3';
  if (level === 8) return 'T4';
  if (level === 9) return 'T5';
  return 'T6';
}

/** T2 lead vibrato depth in cents per level (LFO 5 Hz). */
export const VIBRATO_HZ = 5;
export function vibratoCentsForLevel(level: number): number {
  if (level === 2) return 8;
  if (level === 3) return 15;
  if (level === 4) return 25;
  return 0;
}

/** Music of the "post-game ticket": first two bars of T1, once, with the bell, at 70 BPM. */
export const TICKET_THEME: Theme = {
  id: 'T1',
  bpm: 70,
  voices: [{ name: 'lead', inst: 'bell', notes: T1_MELODY.split(' | ').slice(0, 2).join(' | '), lead: true }],
};
