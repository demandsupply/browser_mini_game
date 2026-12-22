/** What the application and the scenes see of a playable room (the F06B test room or a real level). */
import type { SfxKey } from '../audio/logic/sfx-defs';
import type { InputState } from '../core/input';
import type { TileMap } from '../core/map/parseMap';
import type { CollisionWorld } from '../core/physics/collide';
import type { TextKey } from '../i18n/keys';
import type { GhostRecording } from '../core/save/schema';
import type { Level8Hooks } from '../console-api/pip';
import type { PipState } from './entities/pip';

/** Things a level asks the application to do (sound, saving, dialogues). */
export type LevelEvent =
  | { readonly t: 'sfx'; readonly key: SfxKey }
  | { readonly t: 'checkpoint'; readonly id: string; readonly coins: number }
  | { readonly t: 'death' }
  /** The flag was touched: the `flag` checkpoint is saved and the hints stop. */
  | { readonly t: 'flag'; readonly coins: number }
  | { readonly t: 'music-stop' }
  | { readonly t: 'dialogue'; readonly keys: readonly TextKey[] }
  | { readonly t: 'name-prompt' }
  | { readonly t: 'glitch'; readonly trigger: 'turn' | 'resize' | 'calm' }
  /** Level 9: the music goes to the major theme after the bow of Bolt King (GDD 5.4). */
  | { readonly t: 'music'; readonly theme: 'major' }
  /**
   * Prints a message of the browser console (GDD 9.2): once per page load, unless `repeat` is set
   * (level 4 thresholds, level 7 cycles).
   */
  | {
      readonly t: 'console';
      readonly key: TextKey;
      readonly params?: Readonly<Record<string, number>>;
      readonly repeat?: boolean;
    }
  /** A bubble with a fixed lifetime; in the top of the stage, or above Pip with `at: 'pip'`. */
  | { readonly t: 'bubble'; readonly key: TextKey; readonly ticks: number; readonly at?: 'pip' }
  /** Result of a code typed in the keypad (level 3). */
  | { readonly t: 'keypad'; readonly result: 'wrong' | 'right' }
  /** Opens a note of Marco (it is recorded as found). */
  | { readonly t: 'note'; readonly id: 'n1' | 'n2' | 'n3' | 'n4' | 'n5' | 'n6' }
  /** Level 5: the page must be reloaded (`real`) or the reload is simulated (`simulated`, GDD 8.5 fallback). */
  | { readonly t: 'reload'; readonly mode: 'real' | 'simulated' }
  /** Level 10: the ending is armed (GDD 8.10). */
  | { readonly t: 'arm' }
  | { readonly t: 'complete' }
  /** Saves progress: `checkpoint` may be `null` (level start) and `levelState` is level specific. */
  | {
      readonly t: 'save';
      readonly checkpoint: string | null;
      readonly levelState: Readonly<Record<string, unknown>>;
      /** Level 7: the recordings to keep (replaces the saved ones); absent = unchanged. */
      readonly ghosts?: readonly GhostRecording[];
    }
  /** A bubble above Pip (in the canvas or on the page) with the standard lifetime. */
  | { readonly t: 'say'; readonly key: TextKey }
  /** Starts a hint step of the level (`null` stops the hints). */
  | {
      readonly t: 'hint-step';
      readonly id:
        | 'crack'
        | 'climb'
        | 'click'
        | 'sneak'
        | 'title'
        | 'exit'
        | 'beam'
        | 'rope'
        | 'key'
        | 'stuck'
        | 'door'
        | 'open'
        | 'gate'
        | 'bridge'
        | 'echo'
        | 'gravity'
        | 'name'
        | 'loop'
        | 'dodge'
        | 'wall'
        | 'lever'
        | 'reset'
        | 'throne'
        | 'close'
        | null;
    };

export interface Blobbo {
  readonly x: number;
  readonly y: number;
  readonly dir: -1 | 1;
  /** Remaining ticks of the squashed pose, or `null` while walking. */
  readonly squashed: number | null;
}

export interface LevelView {
  readonly map: TileMap;
  /** Cells (`col,row`) of the `?` blocks already hit. */
  readonly usedBlocks: ReadonlySet<string>;
  /** Cells (`col,row`) of the coins still to be collected. */
  readonly coinCells: readonly { readonly col: number; readonly row: number }[];
  readonly blobbi: readonly Blobbo[];
  readonly checkpoints: readonly { readonly col: number; readonly row: number; readonly active: boolean }[];
  readonly flag: { readonly col: number; readonly row: number } | null;
  readonly cameraX: number;
  /** Vertical scroll in px (level 8 only; 0 when absent). */
  readonly cameraY?: number;
  readonly coins: number;
  readonly pose: 'normal' | 'look' | 'wave';
  /** Ticks since `l01.clear` appeared, or `null` while the cartel is not on screen. */
  readonly clearTicks: number | null;
  /** Pip is not drawn while dead (the respawn is pending). */
  readonly dead: boolean;
  /** False while Pip is drawn somewhere else (level 2 page). */
  readonly pipInCanvas: boolean;
  /** HUD tremor offset in px (0 when none). */
  readonly hudJitter: number;
  /** False while the coin counter is hidden (level 3 after the coins line). */
  readonly hudVisible: boolean;
  /** Extra drawing data of level 3, `null` elsewhere. */
  readonly level3: Level3View | null;
  /** Extra drawing data of level 4, `null` elsewhere. */
  readonly level4: Level4View | null;
  /** Extra drawing data of level 5, `null` elsewhere. */
  readonly level5: Level5View | null;
  /** Extra drawing data of level 6, `null` elsewhere. */
  readonly level6: Level6View | null;
  /** Extra drawing data of level 7, `null` elsewhere. */
  readonly level7: Level7View | null;
  /** Extra drawing data of level 8, absent elsewhere. */
  readonly level8?: Level8View | null;
  /** Extra drawing data of level 9, absent elsewhere. */
  readonly level9?: Level9View | null;
  /** Extra drawing data of level 10, absent elsewhere. */
  readonly level10?: { readonly floorY: number } | null;
}

/** What the scene draws for level 9 (GDD 8.9). */
export interface Level9View {
  /** Room being played (1-6). */
  readonly room: number;
  /** Bolt King on the throne (room 1), or `null` when absent. Position of his feet; `animT` counts ticks of the animation. */
  readonly king: {
    readonly x: number;
    readonly y: number;
    readonly anim: 'idle' | 'talk' | 'throw' | 'angry' | 'tired';
    readonly animT: number;
    /** Room 6: bow angle in degrees about the feet (0 when absent). */
    readonly angle?: number;
  } | null;
  /** Bolts in flight or bouncing (centre of the 8 x 8 sprite). */
  readonly bolts: readonly {
    readonly x: number;
    readonly y: number;
    readonly age: number;
    readonly bounce: boolean;
  }[];
  /** Shock waves: left edge of the 8 x 8 wave on the floor. */
  readonly shocks: readonly { readonly x: number }[];
  /** 0 = gate closed, 1 = fully raised. */
  readonly gateLift: number;
  /** The "up" prompt shown on the tube. */
  readonly tubePrompt: boolean;
  /** Ticks left of the `hurt` pose of Pip. */
  readonly pipHurt: number;
  /** Room 3: tiles of the bridge that are out (0 to 8). */
  readonly bridgeTiles?: number;
  /** Room 3: the lever was pulled. */
  readonly leverUsed?: boolean;
  /** Room 3: darkness of the screen while the eyes are closed (0 to the configured alpha). */
  readonly darkness?: number;
  /** Room 4: the countdown (`n` = number shown, `button` = the reload button of the aid), or `null`. */
  readonly countdown?: { readonly n: number; readonly button: boolean } | null;
  /** Room 4: the door is open (otherwise it is barred). */
  readonly doorOpen?: boolean;
  /** Room 5: the ghosts that have arrived, in order of step (`echo` = saved echo, otherwise an ancestor). */
  readonly ghosts?: readonly { readonly col: number; readonly row: number; readonly echo: boolean }[];
  /** Room 5: alpha of the ancestors. */
  readonly ancestorAlpha?: number;
  /** Room 6: the floating line of code (platform rectangle and text), or `null` while it is not there. */
  readonly codeLine?: {
    readonly x: number;
    readonly y: number;
    readonly w: number;
    readonly h: number;
    readonly text: string;
    /** Start and length (in characters) of the value inside `text`. */
    readonly valueStart: number;
    readonly valueLen: number;
  } | null;
}

/** What the scene draws for level 8 (GDD 8.8). */
export interface Level8View {
  readonly lines: readonly {
    readonly n: number;
    readonly row: number;
    readonly col: number;
    /** Text shown now (name substituted, rewrite animation applied). */
    readonly text: string;
    readonly editable: boolean;
    /** Start and length (in cells) of the editable value inside `text`. */
    readonly valueStart: number;
    readonly valueLen: number;
  }[];
  readonly doorOpen: boolean;
  readonly cageOpen: boolean;
  readonly gravity: number;
  /** Marco's portrait is drawn next to the comment `l08.c14`. */
  readonly portrait: boolean;
}

/** What the scene draws for level 7 (GDD 8.7). */
export interface Level7View {
  /** Cycle being played (1-based). */
  readonly cycle: number;
  readonly ticksLeft: number;
  /** Ticks left of the cycle banner (0 when hidden). */
  readonly banner: number;
  readonly echoes: readonly {
    readonly x: number;
    readonly y: number;
    readonly vx: number;
    readonly facing: -1 | 1;
    readonly grounded: boolean;
  }[];
  readonly ancestors: readonly {
    readonly x: number;
    readonly y: number;
    readonly facing: -1 | 1;
    readonly anim: 'run' | 'jump' | 'idle';
  }[];
  readonly ancestorAlpha: number;
  readonly plates: { readonly a: boolean; readonly b: boolean };
  readonly door: { readonly open: boolean; readonly everOpened: boolean };
  readonly guided: boolean;
  /** Bolt King is shown on the door platform. */
  readonly king: boolean;
}

/** What the scene and the application draw for level 6 (GDD 8.6). */
export interface Level6View {
  readonly role: 'A' | 'B';
  readonly status: 'active' | 'moved' | 'doneOther' | 'done';
  /** Pip is drawn in this tab. */
  readonly pipHere: boolean;
  readonly peer: 'none' | 'alive' | 'lost';
  /** Gate (tab A): `lift` in tiles (0 to 4). */
  readonly gate: { readonly lift: number; readonly open: boolean };
  /** Bridge (tab B): tiles out (0 to 12). */
  readonly bridge: { readonly tiles: number; readonly full: boolean };
  readonly statues: readonly { readonly col: number; readonly flip: boolean }[];
  /** The DOM link to open the other half is shown. */
  readonly linkVisible: boolean;
  /** Tab A shows `l06.left_a` (Pip went to the other tab). */
  readonly leftShown: boolean;
  /** Tab B shows `l06.b.empty` (Pip is not here). */
  readonly empty: boolean;
  /** The single-tab fallback must be offered (two failed link clicks). */
  readonly singleOffered: boolean;
  readonly door: { readonly x: number };
  /** Single-tab fallback: the 64-column level with the eyes key. */
  readonly single: boolean;
  /** Darkness of the screen (0 to the configured alpha) while the eyes are closed (single-tab fallback). */
  readonly darkness: number;
  /** Column of the gate and first column of the bridge in the map shown. */
  readonly gateCol: number;
  readonly bridgeCol0: number;
}

/** What the scene and the application draw for level 5 (GDD 8.5). */
export interface Level5View {
  /** The 14 bricks of the bridge (columns 12 to 25): ticks since the fall, or `null` while in place. */
  readonly bricks: readonly (number | null)[];
  readonly key: { readonly state: 'ground' | 'carried'; readonly x: number; readonly y: number };
  readonly doorOpen: boolean;
  readonly cp: { readonly x: number; readonly active: boolean };
  /** The fake system window: `null` when closed. */
  readonly alert: { readonly reload: boolean } | null;
  readonly blackout: boolean;
  readonly mode: 'fresh' | 'early' | 'back' | 'quiet';
}

/** What the scene and the application draw for level 4 (GDD 8.4); x in logical px of the world. */
export interface Level4View {
  /** World width in logical px. */
  readonly W: number;
  readonly beam: { readonly x0: number; readonly x1: number; readonly arch: number };
  readonly rope: { readonly x0: number; readonly x1: number; readonly tight: boolean };
  readonly cp: { readonly x: number; readonly active: boolean };
  readonly note: { readonly x: number };
  readonly door: { readonly x: number };
  /** Bolt King (feet position), or `null` when absent. */
  readonly king: { readonly x: number; readonly alpha: number; readonly talking: boolean } | null;
  readonly handle: { readonly active: boolean; readonly v: number };
  /** The threshold shown in the texts (`{n}`). */
  readonly largeN: number;
}

/** Window measures that enter the logic of level 4 as data (CSS px). */
export interface WindowMetrics {
  readonly w: number;
  readonly h: number;
  readonly availW: number;
  readonly fullscreen: boolean;
}

/** What the scene draws for level 3 (GDD 8.3). */
export interface Level3View {
  readonly light: { readonly x: number; readonly halfWidth: number; readonly on: boolean };
  /** King Bolt on the balcony (feet position, opacity, speaking pose); `null` when absent. */
  readonly king: {
    readonly x: number;
    readonly y: number;
    readonly alpha: number;
    readonly talking: boolean;
  } | null;
  /** 0 = gate closed, 1 = fully raised. */
  readonly gateLift: number;
  /** The "up" prompt shown on the tube. */
  readonly tubePrompt: boolean;
}

/** What the application shows in the tab while Pip is in the title (level 3). */
export interface TitleView {
  /** The title scrolls the message. */
  readonly scroll: boolean;
  /** The code of the gate (4 digits). */
  readonly code: string;
  /** The keypad is open. */
  readonly keypad: boolean;
  /** The S3 aid: the title is copied in the page. */
  readonly mirror: boolean;
  /** The favicon is Pip's face. */
  readonly face: boolean;
  /** Text key of the scrolling title (level 3 or level 9). */
  readonly scrollKey: 'titolo.l03.scroll' | 'titolo.l09.scroll';
}

/** Where Pip is: in the canvas, on the HTML page, or nowhere (level 2 transitions). */
export type PipPlace = 'canvas' | 'page' | 'title' | 'none';

/** What the DOM site shows (level 2); coordinates in stage px. */
export interface PageView {
  readonly where: PipPlace;
  /** Cracks drawn on the frame, 0..3. */
  readonly cracks: number;
  /** Canvas geometry: 0 = full size, 1 = small box in the page. */
  readonly canvasT: number;
  readonly siteAlpha: number;
  /** Pip of the page (stage px, hitbox), or `null` while he is not there. */
  readonly pip: PipState | null;
  readonly counter: 3 | 4;
  readonly link: { readonly armed: boolean; readonly pulsePx: number; readonly shakeX: number };
  /** Element the S3 help arrow points to, or `null`. */
  readonly arrow: string | null;
  /** True while the arrow is in the visible half of its blink. */
  readonly arrowOn: boolean;
}

export interface Room {
  readonly world: CollisionWorld;
  pip(): PipState;
  tick(input: InputState): LevelEvent[];
  /** `null` in the test room. */
  view(): LevelView | null;
  /** Level progress calls (no-ops in the test room). */
  dialogueDone(): LevelEvent[];
  dialogueLine(key: TextKey): LevelEvent[];
  nameChosen(picked: boolean): LevelEvent[];
  /** S3 aid of the hints. */
  setAid(on: boolean): void;
  /** The 2006 site and Pip of the page (level 2 only; `null` elsewhere). */
  page(): PageView | null;
  /** The player clicked the goal link of the site. */
  linkClicked(): LevelEvent[];
  /** Where Pip is (`canvas` outside levels 2 and 3). */
  where(): PipPlace;
  /** Tab title, favicon and keypad state (level 3); `null` elsewhere. */
  titleView(): TitleView | null;
  /** A code typed in the keypad. */
  keypadSubmit(digits: string): LevelEvent[];
  /** Level 4: the window changed (applied at once). No-op elsewhere. */
  setWindow(m: WindowMetrics): LevelEvent[];
  /** Level 4: virtual width of the handle. No-op elsewhere. */
  setVirtualWidth(v: number): LevelEvent[];
  /** Level 5: a button of the fake system window. No-op elsewhere. */
  alertButton(b: 'ok' | 'reload'): LevelEvent[];
  /** Level 6: accounts the real time of an unwatched tab that gets no animation frames (not in manual mode). */
  poll?(): LevelEvent[];
  /** Room cleanup (timers and bus subscriptions); optional. */
  dispose?(): void;
  /** Console hooks of level 8 (GDD 7.6); absent elsewhere. */
  level8Hooks?(): Level8Hooks | null;
  /** State of a named entity for the test API, or `null`. */
  entity(name: string): Record<string, unknown> | null;
}
