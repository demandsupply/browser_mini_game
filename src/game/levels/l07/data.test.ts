import { describe, expect, it } from 'vitest';
import { expandRle } from '../../../core/input';
import { parseMap } from '../../../core/map/parseMap';
import { readGddMaps } from '../../../test-helpers/gdd';
import enTexts from '../../../i18n/en.json';
import itTexts from '../../../i18n/it.json';
import { GUIDED_A, GUIDED_B, L07_HINTS, L07_MAP, PLATE_A, PLATE_B } from './data';

describe('level 7 data against the GDD', () => {
  it('copies the map (32 x 18)', () => {
    const maps = readGddMaps();
    const gdd = maps.find((m) => m.rows.join('\n') === L07_MAP.join('\n'));
    expect(gdd).toBeDefined();
    expect(L07_MAP).toHaveLength(18);
    expect(L07_MAP.every((l) => l.length === 32)).toBe(true);
  });

  it('places the objects where the GDD says', () => {
    const map = parseMap(L07_MAP);
    expect(map.find('P')).toEqual([{ col: 2, row: 14 }]);
    expect(map.find('a')).toEqual([{ col: 2, row: 8 }]);
    expect(map.find('b')).toEqual([{ col: 26, row: 14 }]);
    expect(map.find('D')).toEqual([{ col: 23, row: 5 }]);
    expect(map.find('N')).toEqual([{ col: 28, row: 11 }]);
    expect(PLATE_A).toEqual({ x: 32, y: 140, w: 16, h: 4 });
    expect(PLATE_B).toEqual({ x: 416, y: 236, w: 16, h: 4 });
  });

  it('keeps the guided recordings inside a cycle', () => {
    expect(expandRle(GUIDED_A).length).toBeLessThanOrEqual(1500);
    expect(expandRle(GUIDED_B).length).toBeLessThanOrEqual(1500);
  });

  it('has the echo hint step with texts in both languages', () => {
    expect(L07_HINTS.echo.seconds).toEqual([60, 150, 270]);
    for (const key of L07_HINTS.echo.keys) {
      expect(Object.keys(itTexts), key).toContain(key);
      expect(Object.keys(enTexts), key).toContain(key);
    }
  });
});
