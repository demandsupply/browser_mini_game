import { describe, expect, it } from 'vitest';
import itTexts from '../../../i18n/it.json';
import enTexts from '../../../i18n/en.json';
import { createRng } from '../../../core/rng';
import { createTitleScroller, formatCode, generateCode, titleWindow } from './title-scroll';

const build = (tpl: string, name: string, code: string): string =>
  tpl.replace('{name}', name).replace('{code}', formatCode(code));

const NAMES = ['A', 'Giocatore', 'Player', 'ABCDEFGHIJKLMNOP'];

describe('title window', () => {
  for (const [lang, texts] of [
    ['it', itTexts],
    ['en', enTexts],
  ] as const) {
    for (const name of NAMES) {
      it(`shows the whole code within 60 steps (${lang}, ${name})`, () => {
        const full = build(texts['titolo.l03.scroll'], name, '4719');
        const n = Array.from(full).length;
        for (let s = 0; s < n; s++) {
          let found = false;
          for (let k = s; k < s + 60; k++) {
            const w = titleWindow(full, k);
            expect(Array.from(w)).toHaveLength(28);
            if (w.includes('4 - 7 - 1 - 9')) found = true;
          }
          expect(found, `start ${String(s)}`).toBe(true);
        }
        expect(titleWindow(full, n)).toBe(titleWindow(full, 0));
      });
    }
  }

  it('never splits a surrogate pair', () => {
    const full = build(itTexts['titolo.l03.scroll'], '𝔄𝔅', '4719');
    const n = Array.from(full).length;
    for (let s = 0; s < n; s++) {
      const w = titleWindow(full, s);
      expect(/[\ud800-\udbff](?![\udc00-\udfff])/.test(w)).toBe(false);
      expect(/(?<![\ud800-\udbff])[\udc00-\udfff]/.test(w)).toBe(false);
    }
  });
});

describe('code and scroller', () => {
  it('generates a stable code of four digits 1-9', () => {
    const a = generateCode(createRng(1).fork('l03.code'));
    expect(a).toBe(generateCode(createRng(1).fork('l03.code')));
    expect(a).toMatch(/^[1-9]{4}$/);
    const codes = new Set(
      Array.from({ length: 50 }, (_, i) => generateCode(createRng(i + 1).fork('l03.code'))),
    );
    expect(codes.size).toBeGreaterThanOrEqual(10);
  });

  it('formats the code', () => {
    expect(formatCode('4719')).toBe('4 - 7 - 1 - 9');
  });

  it('advances every 15 ticks', () => {
    const s = createTitleScroller({ stepTicks: 15 });
    const at: number[] = [];
    for (let t = 1; t <= 60; t++) if (s.tick()) at.push(t);
    expect(at).toEqual([15, 30, 45, 60]);
    s.advance();
    expect(s.step()).toBe(5);
    s.reset();
    expect(s.step()).toBe(0);
  });
});
