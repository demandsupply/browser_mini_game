import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import enTexts from '../../../i18n/en.json';
import itTexts from '../../../i18n/it.json';
import { parseMap } from '../../../core/map/parseMap';
import { L06_HINTS, L06_MAP_A, L06_MAP_B } from './data';

const gdd = readFileSync('docs/GDD.md', 'utf8');
const start = gdd.indexOf('### 8.6 Livello 6');
const section = gdd.slice(start, gdd.indexOf('### 8.7'));
const blocks = [...section.matchAll(/```mappa\n([\s\S]*?)```/g)].map((m) => m[1]?.trim().split('\n'));

const col = (n: number, rows: number[]) => rows.map((row) => ({ col: n, row }));

describe('level 6 data against the GDD', () => {
  it('copies the two maps', () => {
    expect(blocks[0]).toEqual([...L06_MAP_A]);
    expect(blocks[1]).toEqual([...L06_MAP_B]);
  });

  it('places the objects of tab A', () => {
    const m = parseMap(L06_MAP_A);
    expect(m.find('P')).toEqual([{ col: 2, row: 14 }]);
    expect(m.find('S')).toEqual([{ col: 20, row: 14 }]);
    expect(m.find('G')).toEqual(col(24, [11, 12, 13, 14]));
    expect(m.find('>')).toEqual(col(31, [11, 12, 13, 14]));
    expect(m.find('N')).toEqual([{ col: 12, row: 11 }]);
    expect(m.find('Z')).toEqual([
      { col: 7, row: 14 },
      { col: 16, row: 14 },
    ]);
  });

  it('places the objects of tab B', () => {
    const m = parseMap(L06_MAP_B);
    expect(m.find('<')).toEqual(col(0, [11, 12, 13, 14]));
    expect(m.find('S')).toEqual([{ col: 4, row: 14 }]);
    expect(m.find('Z')).toEqual([{ col: 24, row: 14 }]);
    expect(m.find('D')).toEqual([{ col: 28, row: 14 }]);
    const b = m.find('b');
    expect(b).toHaveLength(12);
    expect(b.every((c) => c.row === 15 && c.col >= 10 && c.col <= 21)).toBe(true);
  });

  it('has three hint steps with texts in both languages', () => {
    expect(Object.keys(L06_HINTS).sort()).toEqual(['bridge', 'gate', 'open']);
    expect(L06_HINTS.open.seconds).toEqual([60, 150, 270]);
    for (const step of Object.values(L06_HINTS)) {
      for (const key of step.keys) {
        expect(Object.keys(itTexts), key).toContain(key);
        expect(Object.keys(enTexts), key).toContain(key);
      }
    }
  });
});
