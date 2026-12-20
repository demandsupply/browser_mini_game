import { AUDIO_DEFAULTS, SAVE } from '../../config';

export type LevelId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
export interface GhostRecording {
  cycle: number;
  ticks: number;
  rle: [mask: number, count: number][];
}
export interface SaveV1 {
  version: 1;
  seed: number;
  lang: 'it' | 'en';
  photosensitivityAck: boolean;
  name: string | null;
  level: LevelId;
  checkpoint: string | null;
  levelState: Record<string, unknown>;
  ghosts: GhostRecording[];
  notesFound: string[];
  ending: 'none' | 'armed' | 'done';
  settings: { reduceGlitch: boolean; music: number; sfx: number; muted: boolean; fastHints: boolean };
  stats: { startedAt: number; playMs: number; deaths: number; reloads: number };
}
export interface Meta {
  completions: number;
}

export function defaultSave(seed: number, startedAt: number): SaveV1 {
  return {
    version: 1,
    seed: seed >>> 0,
    lang: 'it',
    photosensitivityAck: false,
    name: null,
    level: 1,
    checkpoint: null,
    levelState: {},
    ghosts: [],
    notesFound: [],
    ending: 'none',
    settings: {
      reduceGlitch: false,
      music: AUDIO_DEFAULTS.music,
      sfx: AUDIO_DEFAULTS.sfx,
      muted: false,
      fastHints: false,
    },
    stats: { startedAt, playMs: 0, deaths: 0, reloads: 0 },
  };
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isUint = (v: unknown): v is number => isNum(v) && Number.isInteger(v) && v >= 0;
const isBool = (v: unknown): v is boolean => typeof v === 'boolean';
const isStr = (v: unknown): v is string => typeof v === 'string';
const isUnit = (v: unknown): v is number => isNum(v) && v >= 0 && v <= 1;

function isGhost(v: unknown): v is GhostRecording {
  if (!isObj(v) || !isUint(v.cycle) || !isUint(v.ticks) || !Array.isArray(v.rle)) return false;
  let sum = 0;
  for (const pair of v.rle as unknown[]) {
    if (!Array.isArray(pair) || pair.length !== 2) return false;
    const [m, c] = pair as unknown[];
    if (!isUint(m) || !isUint(c) || c === 0) return false;
    sum += c;
  }
  return sum === v.ticks;
}

/** Manual validation of a parsed value; returns the typed save or null when not conforming. */
export function validateSave(v: unknown): SaveV1 | null {
  if (!isObj(v) || v.version !== 1) return null;
  if (!isUint(v.seed) || v.seed > 0xffffffff) return null;
  if (v.lang !== 'it' && v.lang !== 'en') return null;
  if (!isBool(v.photosensitivityAck)) return null;
  if (v.name !== null && !isStr(v.name)) return null;
  if (!isUint(v.level) || v.level < 1 || v.level > SAVE.levels) return null;
  if (v.checkpoint !== null && !isStr(v.checkpoint)) return null;
  if (!isObj(v.levelState)) return null;
  if (!Array.isArray(v.ghosts) || v.ghosts.length > SAVE.maxGhosts || !v.ghosts.every(isGhost)) return null;
  if (!Array.isArray(v.notesFound) || !v.notesFound.every(isStr)) return null;
  if (v.ending !== 'none' && v.ending !== 'armed' && v.ending !== 'done') return null;
  const s = v.settings;
  if (!isObj(s) || !isBool(s.reduceGlitch) || !isUnit(s.music) || !isUnit(s.sfx)) return null;
  if (!isBool(s.muted) || !isBool(s.fastHints)) return null;
  const st = v.stats;
  if (!isObj(st) || !isNum(st.startedAt) || !isUint(st.playMs) || !isUint(st.deaths) || !isUint(st.reloads)) {
    return null;
  }
  return v as unknown as SaveV1;
}

export function validateMeta(v: unknown): Meta | null {
  if (!isObj(v) || !isUint(v.completions)) return null;
  return { completions: v.completions };
}
