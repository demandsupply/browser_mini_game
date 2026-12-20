/** Service interfaces (PIANO 1.4). Only the ones needed so far; the rest arrive in F05. */

export interface KeyValueStore {
  readonly available: boolean;
  get(key: string): string | null;
  set(key: string, value: string): boolean;
  remove(key: string): void;
}

export interface ClockService {
  now(): number;
}
