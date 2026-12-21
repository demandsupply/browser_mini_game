/** What the application and the scenes see of a playable room (the F06B test room or a real level). */
import type { SfxKey } from '../audio/logic/sfx-defs';
import type { InputState } from '../core/input';
import type { TileMap } from '../core/map/parseMap';
import type { CollisionWorld } from '../core/physics/collide';
import type { TextKey } from '../i18n/keys';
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
  | { readonly t: 'glitch'; readonly trigger: 'turn' }
  | { readonly t: 'bubble'; readonly key: TextKey; readonly ticks: number }
  | { readonly t: 'complete' };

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
  readonly coins: number;
  readonly pose: 'normal' | 'look';
  /** Ticks since `l01.clear` appeared, or `null` while the cartel is not on screen. */
  readonly clearTicks: number | null;
  /** Pip is not drawn while dead (the respawn is pending). */
  readonly dead: boolean;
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
}
