import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import itTexts from '../../../i18n/it.json';
import enTexts from '../../../i18n/en.json';
import { L02_ELEMENTS, L02_HINTS, L02_MAP } from './data';

const gdd = readFileSync('docs/GDD.md', 'utf8');
const start = gdd.indexOf('### 8.2 Livello 2');
const section = gdd.slice(start, gdd.indexOf('### 8.3 Livello 3'));

/** Text key behind a GDD cell such as `` `sito.counter` con `{n}` = 3 `` or `` `sito.news.title`, ... ``. */
const firstKey = (cell: string): string | null => /`(sito\.[a-z0-9_.]+)`/.exec(cell)?.[1] ?? null;

describe('level 2 data against the GDD', () => {
  it('matches the element table', () => {
    const rows = section.split('\n').filter((l) => /^\| (E\d|—) /.test(l));
    expect(rows.length).toBe(L02_ELEMENTS.length);
    for (const row of rows) {
      const c = row.split('|').map((s) => s.trim());
      const id = c[1] === '—' ? 'guestTitle' : c[1];
      const el = L02_ELEMENTS.find((e) => e.id === id);
      expect(el, String(id)).toBeDefined();
      expect([el?.x, el?.y, el?.w, el?.h]).toEqual([c[3], c[4], c[5], c[6]].map(Number));
      expect(el?.key ?? null).toBe(firstKey(c[7] ?? ''));
    }
  });

  it('makes E0-E7 platforms and nothing else', () => {
    for (const e of L02_ELEMENTS) {
      expect(e.platform, e.id).toBe(/^E[0-7]$/.test(e.id));
    }
  });

  it('copies the canvas map', () => {
    const m = /```mappa\n([\s\S]*?)```/.exec(section);
    expect(m?.[1]?.trim().split('\n')).toEqual([...L02_MAP]);
  });

  it('has three hint steps with texts in both languages and the click times of the GDD', () => {
    expect(Object.keys(L02_HINTS).sort()).toEqual(['click', 'climb', 'crack']);
    for (const step of Object.values(L02_HINTS)) {
      expect(step.keys).toHaveLength(3);
      for (const key of step.keys) {
        expect(Object.keys(itTexts), key).toContain(key);
        expect(Object.keys(enTexts), key).toContain(key);
      }
    }
    expect(L02_HINTS.click.seconds).toEqual([20, 45, 90]);
    expect(L02_HINTS.crack.seconds).toBeUndefined();
  });
});
