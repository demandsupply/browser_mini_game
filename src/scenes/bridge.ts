import type { GlitchFrame } from '../core/glitch/director';
import type { Room } from '../game/room';
import type { TitleFrame } from '../game/title-schedule';
import type { I18n } from '../i18n/i18n';

/** What the Phaser scenes read from the application (they decide nothing). */
export interface SceneBridge {
  readonly i18n: I18n;
  /** Ticks run so far (drives purely cosmetic animation). */
  ticks(): number;
  titleFrame(): TitleFrame;
  room(): Room;
  /** Level on screen (1-10), 0 for the test room. */
  levelNumber(): number;
  /** Ticks since the level started (banner timing). */
  levelTicks(): number;
  /** "Reduce glitches" setting (the HUD tremor is off with it). */
  reduceGlitch(): boolean;
  /** Effects of the GlitchDirector for the current tick (GDD 4.3). */
  glitch(): GlitchFrame;
  /** Called by every scene once its objects exist. */
  sceneReady(key: string): void;
  /** Called on each rendered frame with the elapsed real time (ms): drives the fixed stepper. */
  frame(deltaMs: number): void;
}
