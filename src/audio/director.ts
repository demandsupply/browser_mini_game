/** Decides what plays: theme of the screen, volumes, mute, fade when hidden, sound effects. */
import { AUDIO_DEFAULTS } from '../config';
import type { Rng } from '../core/rng';
import type { ClockService } from '../services/types';
import type { AudioEngine, AudioState } from './engine';
import { createSequencer, LOOKAHEAD_S, type Sequencer } from './logic/sequencer';
import { BLIP_PIP_CENTS, type SfxKey } from './logic/sfx-defs';
import { THEMES, TICKET_THEME, vibratoCentsForLevel, type Theme, type ThemeId } from './logic/themes';

/** Pump period of the scheduling loop (PIANO F08 fallback: 25 ms with 100 ms lookahead). */
export const PUMP_MS = 25;
/** Delay between "now" and the first beat of a theme, in seconds. */
const START_DELAY_S = 0.05;
/** Master fade when the tab is hidden or shown again (GDD 5.1). */
export const HIDDEN_FADE_S = 0.3;
/** Short fade for the mute toggle, to avoid clicks. */
const MUTE_FADE_S = 0.03;
/** Volume of T1 on the title screen (GDD 5.4). */
export const TITLE_VOLUME = 0.3;

export interface ThemeRequest {
  id: ThemeId | 'ticket';
  bpm?: number;
  volume?: number;
  /** Level (for the T2 vibrato). */
  level?: number;
  /** Title screen: one note out of tune every 16 bars. */
  title?: boolean;
  once?: boolean;
}

export interface AudioSettings {
  music: number;
  sfx: number;
  muted: boolean;
}

export interface Director {
  /** Call from a user gesture (click or key). */
  unlock(): void;
  play(req: ThemeRequest | null): void;
  stop(): void;
  /** Fades the music out in `seconds` (the sound effects stay), then silences it and restores the volume (GDD 5.4, 8.10). */
  fadeOut(seconds: number): void;
  /** Slows the music down to a stop in `seconds`, lowering the pitch by an octave (GDD 5.4, end of level 1). */
  slowStop(seconds: number): void;
  settings(s: AudioSettings): void;
  /** Level 6: the music keeps playing in a hidden tab (GDD 5.1). */
  keepWhenHidden(keep: boolean): void;
  setHidden(hidden: boolean): void;
  sfx(key: SfxKey): void;
  /** Id of the theme that should be playing (`null` = silence). */
  theme(): string | null;
  state(): AudioState;
  destroy(): void;
}

export function createDirector(deps: { engine: AudioEngine; clock: ClockService; rng: Rng }): Director {
  const { engine, clock } = deps;
  const blipRng = deps.rng.fork('blip');
  const titleRng = deps.rng.fork('title-music');
  let desired: ThemeRequest | null = null;
  let running: { req: ThemeRequest; seq: Sequencer } | null = null;
  let muted = false;
  let hidden = false;
  let keepHidden = false;
  let fade = MUTE_FADE_S;
  let musicVolume: number = AUDIO_DEFAULTS.music;
  let cancelFade: (() => void) | null = null;
  const endFade = (): void => {
    cancelFade?.();
    cancelFade = null;
    engine.setMusicVolume(musicVolume);
  };

  const applyMaster = (): void => {
    engine.setMaster(muted || (hidden && !keepHidden) ? 0 : 1, fade);
  };

  const themeOf = (req: ThemeRequest): Theme => (req.id === 'ticket' ? TICKET_THEME : THEMES[req.id]);

  const sync = (): void => {
    if (engine.state() !== 'running') return;
    if (running?.req === desired) {
      running.seq.pump(engine.currentTime());
      return;
    }
    running = null;
    if (!desired) return;
    const req = desired;
    const seq = createSequencer({
      engine,
      theme: themeOf(req),
      startTime: engine.currentTime() + START_DELAY_S,
      ...(req.bpm !== undefined ? { bpm: req.bpm } : {}),
      volume: req.volume ?? 1,
      vibratoCents: req.level !== undefined ? vibratoCentsForLevel(req.level) : 0,
      ...(req.once === true ? { once: true } : {}),
      ...(req.title === true ? { outOfTune: titleRng } : {}),
    });
    running = { req, seq };
    seq.pump(engine.currentTime());
  };

  const stopTimer = clock.every(PUMP_MS, sync);

  return {
    unlock() {
      engine.unlock();
      applyMaster();
      sync();
    },
    play(req) {
      if (JSON.stringify(req) === JSON.stringify(desired)) return;
      if (cancelFade) endFade();
      desired = req;
      sync();
    },
    fadeOut(seconds) {
      if (cancelFade) endFade();
      const steps = Math.max(1, Math.round((seconds * 1000) / PUMP_MS));
      let n = 0;
      const stop = clock.every(PUMP_MS, () => {
        n++;
        if (n >= steps) {
          desired = null;
          running = null;
          endFade();
          return;
        }
        engine.setMusicVolume(musicVolume * (1 - n / steps));
      });
      cancelFade = stop;
    },
    slowStop(seconds) {
      if (!running) {
        desired = null;
        return;
      }
      const at = engine.currentTime() + LOOKAHEAD_S;
      running.seq.slowStop(at, seconds);
      // The theme is released once the ramp is over; a new request replaces it before.
      const req = running.req;
      const stopSlow = clock.every(PUMP_MS, () => {
        if (engine.currentTime() < at + seconds && desired === req) return;
        stopSlow();
        if (desired === req) {
          desired = null;
          running = null;
        }
      });
    },
    keepWhenHidden(keep) {
      keepHidden = keep;
      applyMaster();
    },
    stop() {
      desired = null;
      running = null;
    },
    settings(s) {
      muted = s.muted;
      fade = MUTE_FADE_S;
      musicVolume = s.music;
      if (!cancelFade) engine.setMusicVolume(s.music);
      engine.setSfxVolume(s.sfx);
      applyMaster();
    },
    setHidden(h) {
      hidden = h;
      fade = HIDDEN_FADE_S;
      applyMaster();
    },
    sfx(key) {
      if (engine.state() !== 'running') return;
      if (key === 'sfx.blip.pip') {
        engine.sfx(key, { detune: (blipRng.next() * 2 - 1) * BLIP_PIP_CENTS });
      } else {
        engine.sfx(key);
      }
    },
    theme: () => desired?.id ?? null,
    state: () => engine.state(),
    destroy() {
      stopTimer();
      cancelFade?.();
      running = null;
      desired = null;
    },
  };
}

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = { ...AUDIO_DEFAULTS, muted: false };
