import { describe, expect, it } from 'vitest';
import { parseMap } from '../../../core/map/parseMap';
import { readGddMaps } from '../../../test-helpers/gdd';
import { L10_HINTS, L10_MAP, MAIN_KEYS, EARLY_KEYS } from './data';

describe('level 10 data against the GDD', () => {
  it('copies the map of 8.10', () => {
    const maps = readGddMaps();
    const found = maps.some((m) => m.rows.join('\n') === L10_MAP.join('\n'));
    expect(found).toBe(true);
  });
  it('is 32 x 18 with P at (16,14) and a solid row 15', () => {
    const m = parseMap(L10_MAP);
    expect([m.cols, m.rows]).toEqual([32, 18]);
    expect(m.find('P')[0]).toMatchObject({ col: 16, row: 14 });
    expect(L10_MAP[15]).toBe('_'.repeat(32));
  });
  it('lists the dialogue keys', () => {
    expect(MAIN_KEYS).toHaveLength(12);
    expect(MAIN_KEYS[0]).toBe('l10.01');
    expect(MAIN_KEYS[11]).toBe('l10.12');
    expect(EARLY_KEYS).toHaveLength(11);
  });
  it('has the close hints', () => {
    expect(L10_HINTS.close.keys).toEqual(['l10.hint.s1', 'l10.hint.s2', 'l10.hint.s3']);
    expect(L10_HINTS.close.seconds).toBeUndefined();
  });
});
