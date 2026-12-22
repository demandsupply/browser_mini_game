import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const read = (p: string): string => readFileSync(resolve(root, p), 'utf8');
const URL_RE = /https:\/\/demandsupply\.github\.io\/browser_mini_game\//;

function pngSize(p: string): { w: number; h: number } {
  const b = readFileSync(resolve(root, p));
  expect(b.subarray(1, 4).toString('latin1')).toBe('PNG');
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}

describe('F31 documentation and materials', () => {
  it('README has the real URL and no placeholder', () => {
    const r = read('README.md');
    expect(r).not.toContain('{URL}');
    expect(r).toMatch(URL_RE);
  });

  it('both itch pages exist, point to the same URL and are bilingual-distinct', () => {
    const it = read('docs/itch/pagina-it.md');
    const en = read('docs/itch/page-en.md');
    for (const p of [it, en]) {
      expect(p).toMatch(URL_RE);
      expect(p).not.toContain('{URL}');
    }
    expect(en).toContain('Still Here');
    expect(it).not.toBe(en);
  });

  it('itch images are present and large enough; cover is 630x500', () => {
    const pngs = readdirSync(resolve(root, 'docs/itch')).filter((f) => f.endsWith('.png'));
    expect(pngs).toContain('cover.png');
    expect(pngs.length).toBeGreaterThanOrEqual(6);
    for (const f of pngs) {
      const { w, h } = pngSize(`docs/itch/${f}`);
      if (f === 'cover.png') expect({ w, h }).toEqual({ w: 630, h: 500 });
      else {
        expect(w).toBeGreaterThanOrEqual(640);
        expect(h).toBeGreaterThanOrEqual(360);
      }
    }
  });

  it('font licences exist and are the OFL', () => {
    for (const f of ['OFL-press-start-2p.txt', 'OFL-vt323.txt']) {
      const p = `public/licenses/${f}`;
      expect(existsSync(resolve(root, p))).toBe(true);
      expect(read(p)).toContain('SIL OPEN FONT LICENSE');
    }
  });
});
