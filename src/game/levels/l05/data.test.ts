import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import enTexts from '../../../i18n/en.json';
import itTexts from '../../../i18n/it.json';
import { parseMap } from '../../../core/map/parseMap';
import { BRIDGE, BRIDGE_LEN, L05_HINTS, L05_MAP } from './data';

const gdd = readFileSync('docs/GDD.md', 'utf8');
const start = gdd.indexOf('### 8.5 Livello 5');
const section = gdd.slice(start, gdd.indexOf('### 8.6'));

describe('level 5 data against the GDD', () => {
  it('copies the map', () => {
    const m = /```mappa\n([\s\S]*?)```/.exec(section);
    expect(m?.[1]?.trim().split('\n')).toEqual([...L05_MAP]);
  });

  it('places the objects where the GDD says', () => {
    const map = parseMap(L05_MAP);
    expect(map.find('L')).toEqual([{ col: 3, row: 14 }]);
    expect(map.find('P')).toEqual([{ col: 8, row: 14 }]);
    expect(map.find('S')).toEqual([{ col: 10, row: 14 }]);
    expect(map.find('C')).toEqual([{ col: 27, row: 14 }]);
    expect(map.find('k')).toEqual([{ col: 29, row: 14 }]);
    expect(map.find('N')).toEqual([{ col: 17, row: 10 }]);
    const bridge = map.find('x');
    expect(bridge).toHaveLength(14);
    expect(BRIDGE_LEN).toBe(14);
    expect(bridge.every((c) => c.row === BRIDGE.row && c.col >= 12 && c.col <= 25)).toBe(true);
  });

  it('has three hint steps with texts in both languages', () => {
    expect(Object.keys(L05_HINTS).sort()).toEqual(['door', 'key', 'stuck']);
    expect(L05_HINTS.stuck.seconds).toEqual([30, 75, 140]);
    for (const step of Object.values(L05_HINTS)) {
      for (const key of step.keys) {
        expect(Object.keys(itTexts), key).toContain(key);
        expect(Object.keys(enTexts), key).toContain(key);
      }
    }
  });
});
