import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export interface GddMap {
  readonly line: number;
  readonly rows: string[];
}

/** Reads every ` ```mappa ` block of docs/GDD.md. */
export function readGddMaps(): GddMap[] {
  const lines = readFileSync(resolve(import.meta.dirname, '../../docs/GDD.md'), 'utf8').split('\n');
  const maps: GddMap[] = [];
  let cur: GddMap | null = null;
  lines.forEach((l, i) => {
    if (cur) {
      if (l.startsWith('```')) {
        maps.push(cur);
        cur = null;
      } else cur.rows.push(l);
    } else if (l.startsWith('```mappa')) cur = { line: i + 1, rows: [] };
  });
  return maps;
}
