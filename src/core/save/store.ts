import { SAVE } from '../../config';
import type { KeyValueStore } from '../../services/types';
import { defaultSave, validateMeta, validateSave, type Meta, type SaveV1 } from './schema';

/** "done always wins" (GDD 8.10): an armed save never replaces a stored finished one. */
export function mergeEnding(stored: SaveV1 | null, next: SaveV1): SaveV1 {
  return stored?.ending === 'done' && next.ending === 'armed' ? { ...next, ending: 'done' } : next;
}

export type LoadStatus = 'ok' | 'missing' | 'corrupt';

export interface SaveStore {
  /** False when the underlying storage is unusable (data lives in RAM only). */
  readonly available: boolean;
  /** Loads the save; on missing/corrupt returns a fresh default built from `seed`/`startedAt`. */
  load(seed: number, startedAt: number): { save: SaveV1; status: LoadStatus };
  write(save: SaveV1): void;
  /** Removes the save (and only the save): meta survives. */
  reset(): void;
  loadMeta(): Meta;
  incrementCompletions(): Meta;
}

/** Save store over a KeyValueStore, with RAM fallback when storage fails. */
export function createSaveStore(kv: KeyValueStore): SaveStore {
  const ram = new Map<string, string>();
  let available = kv.available;

  const read = (key: string): string | null => {
    if (available) {
      try {
        return kv.get(key);
      } catch {
        available = false;
      }
    }
    return ram.get(key) ?? null;
  };
  const write = (key: string, value: string): void => {
    if (available) {
      try {
        if (kv.set(key, value)) return;
      } catch {
        // fall through to RAM
      }
      available = false;
    }
    ram.set(key, value);
  };
  const remove = (key: string): void => {
    ram.delete(key);
    if (available) {
      try {
        kv.remove(key);
      } catch {
        available = false;
      }
    }
  };

  const parse = (raw: string): unknown => {
    try {
      return JSON.parse(raw) as unknown;
    } catch {
      return undefined;
    }
  };

  return {
    get available() {
      return available;
    },
    load(seed, startedAt) {
      const raw = read(SAVE.saveKey);
      if (raw === null) return { save: defaultSave(seed, startedAt), status: 'missing' };
      const save = validateSave(parse(raw));
      if (save) return { save, status: 'ok' };
      write(SAVE.corruptKey, raw);
      remove(SAVE.saveKey);
      return { save: defaultSave(seed, startedAt), status: 'corrupt' };
    },
    write(save) {
      const raw = save.ending === 'armed' ? read(SAVE.saveKey) : null;
      const stored = raw === null ? null : validateSave(parse(raw));
      write(SAVE.saveKey, JSON.stringify(mergeEnding(stored, save)));
    },
    reset() {
      remove(SAVE.saveKey);
      remove(SAVE.corruptKey);
    },
    loadMeta() {
      const raw = read(SAVE.metaKey);
      return (raw === null ? null : validateMeta(parse(raw))) ?? { completions: 0 };
    },
    incrementCompletions() {
      const meta = { completions: this.loadMeta().completions + 1 };
      write(SAVE.metaKey, JSON.stringify(meta));
      return meta;
    },
  };
}
