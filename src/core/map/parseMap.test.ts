import { describe, expect, it } from 'vitest';
import { readGddMaps } from '../../test-helpers/gdd';
import { MapError, parseMap } from './parseMap';

describe('parseMap', () => {
  it('parses rows, at() and find()', () => {
    const m = parseMap(['#P.', '###']);
    expect(m.cols).toBe(3);
    expect(m.rows).toBe(2);
    expect(m.at(1, 0)).toBe('P');
    expect(m.at(9, 9)).toBe('.');
    expect(m.at(-1, 0)).toBe('.');
    expect(m.find('#')).toEqual([
      { col: 0, row: 0 },
      { col: 0, row: 1 },
      { col: 1, row: 1 },
      { col: 2, row: 1 },
    ]);
  });

  it('rejects empty maps, ragged rows and unknown characters', () => {
    expect(() => parseMap([])).toThrow(MapError);
    expect(() => parseMap([''])).toThrow(MapError);
    expect(() => parseMap(['##', '#'])).toThrow(/width/);
    expect(() => parseMap(['#?', '#!'])).toThrow(/invalid character/);
  });

  it('accepts every map in the GDD', () => {
    const maps = readGddMaps();
    expect(maps.length).toBeGreaterThanOrEqual(10);
    for (const g of maps) {
      expect(() => parseMap(g.rows), `GDD line ${g.line}`).not.toThrow();
      expect(g.rows.length, `GDD line ${g.line}`).toBe(18);
    }
  });
});
