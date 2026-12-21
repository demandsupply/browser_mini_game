import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import enTexts from '../../../i18n/en.json';
import itTexts from '../../../i18n/it.json';
import { parseMap } from '../../../core/map/parseMap';
import { DOOR, GATE, KEYPAD, L03_HINTS, L03_MAP, NOOK_COLS, NOTE, TUBE_COL } from './data';

const gdd = readFileSync('docs/GDD.md', 'utf8');
const start = gdd.indexOf('### 8.3 Livello 3');
const section = gdd.slice(start, gdd.indexOf('### 8.4'));

describe('level 3 data against the GDD', () => {
  it('copies the map', () => {
    const m = /```mappa\n([\s\S]*?)```/.exec(section);
    expect(m?.[1]?.trim().split('\n')).toEqual([...L03_MAP]);
  });

  it('places the objects where the GDD says', () => {
    const map = parseMap(L03_MAP);
    expect(map.find('A')).toEqual([
      { col: 8, row: 13 },
      { col: 19, row: 13 },
      { col: 8, row: 14 },
      { col: 19, row: 14 },
    ]);
    expect(NOOK_COLS).toEqual([8, 19]);
    const tube = map.find('U');
    expect(tube.every((c) => c.col === TUBE_COL)).toBe(true);
    expect(tube.map((c) => c.row)).toEqual(Array.from({ length: 15 }, (_, i) => i));
    expect(map.find('K')).toEqual([KEYPAD]);
    expect(map.find('D')).toEqual([DOOR]);
    expect(map.find('N')).toEqual([NOTE]);
    expect(map.find('G').map((c) => [c.col, c.row])).toEqual([11, 12, 13, 14].map((r) => [GATE.col, r]));
  });

  it('has three hint steps with texts in both languages', () => {
    expect(Object.keys(L03_HINTS).sort()).toEqual(['exit', 'sneak', 'title']);
    for (const step of Object.values(L03_HINTS)) {
      for (const key of step.keys) {
        expect(Object.keys(itTexts), key).toContain(key);
        expect(Object.keys(enTexts), key).toContain(key);
      }
    }
  });
});
