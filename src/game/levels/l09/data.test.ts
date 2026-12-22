import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import enTexts from '../../../i18n/en.json';
import itTexts from '../../../i18n/it.json';
import { parseMap } from '../../../core/map/parseMap';
import {
  BRIDGE3,
  DOOR,
  DOOR3,
  GATE,
  KEYPAD,
  KING_CELL,
  L09_HINTS,
  L09_MAP,
  LEVER,
  PLACEHOLDER_MAP,
  ROOM3_MAP,
  TUBE_COL,
} from './data';

const gdd = readFileSync('docs/GDD.md', 'utf8');
const start = gdd.indexOf('### 8.9 Livello 9');
const section = gdd.slice(start, gdd.indexOf('### 8.10'));

describe('level 9 data against the GDD', () => {
  it('copies the map of room 1', () => {
    const m = /```mappa\n([\s\S]*?)```/.exec(section);
    expect(m?.[1]?.trim().split('\n')).toEqual([...L09_MAP]);
  });

  it('places the objects where the GDD says', () => {
    const map = parseMap(L09_MAP);
    expect(map.find('P')).toEqual([{ col: 6, row: 14 }]);
    expect(map.find('U').every((c) => c.col === TUBE_COL)).toBe(true);
    expect(map.find('K')).toEqual([KEYPAD]);
    expect(map.find('D')).toEqual([DOOR]);
    expect(map.find('R')).toEqual([KING_CELL]);
    expect(map.find('G').map((c) => [c.col, c.row])).toEqual([11, 12, 13, 14].map((r) => [GATE.col, r]));
    expect(map.rows).toBe(18);
    expect(map.cols).toBe(32);
  });

  it('copies the map of room 3 and places its objects', () => {
    const blocks = [...section.matchAll(/```mappa\n([\s\S]*?)```/g)].map((m) => m[1]?.trim().split('\n'));
    expect(blocks[1]).toEqual([...ROOM3_MAP]);
    const map = parseMap(ROOM3_MAP);
    expect(map.find('V')).toEqual([LEVER]);
    expect(map.find('D')).toEqual([DOOR3]);
    expect(map.find('P')).toEqual([{ col: 2, row: 14 }]);
    expect(map.find('b').map((c) => c.col)).toEqual([14, 15, 16, 17, 18, 19, 20, 21]);
    expect(map.find('b')[0]?.row).toBe(BRIDGE3.row);
  });

  it('has a valid placeholder map', () => {
    const map = parseMap(PLACEHOLDER_MAP);
    expect(map.find('P')).toEqual([{ col: 3, row: 14 }]);
    expect(map.rows).toBe(18);
  });

  it('has the hint steps with texts in both languages', () => {
    expect(Object.keys(L09_HINTS).sort()).toEqual([
      'dodge',
      'echo',
      'lever',
      'reset',
      'throne',
      'title',
      'wall',
    ]);
    for (const step of Object.values(L09_HINTS)) {
      for (const key of step.keys) {
        expect(Object.keys(itTexts), key).toContain(key);
        expect(Object.keys(enTexts), key).toContain(key);
      }
    }
  });
});
