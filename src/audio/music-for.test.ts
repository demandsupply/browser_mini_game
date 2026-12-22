import { describe, expect, it } from 'vitest';
import { TITLE_VOLUME } from './director';
import { musicFor } from './music-for';

describe('musicFor (GDD 5.4, theme of each level)', () => {
  const expected = ['T1', 'T2', 'T2', 'T2', 'T3', 'T3', 'T3', 'T4', 'T5', 'T6'];
  it.each(expected.map((id, i) => [i + 1, id] as const))('level %i plays %s', (level, id) => {
    expect(musicFor('level', level)?.id).toBe(id);
  });

  it('level 2-4 carry the vibrato level', () => {
    expect(musicFor('level', 3)).toEqual({ id: 'T2', level: 3 });
  });

  it('the title plays T1 quietly with the out-of-tune note', () => {
    expect(musicFor('title', null)).toEqual({ id: 'T1', volume: TITLE_VOLUME, title: true });
  });

  it('silence after the game and in the iframe; level 10 armed is silent', () => {
    expect(musicFor('post', null)).toBeNull();
    expect(musicFor('iframe', null)).toBeNull();
    expect(musicFor('level', 10, true)).toBeNull();
    expect(musicFor('level', 10, false)?.id).toBe('T6');
  });
});
