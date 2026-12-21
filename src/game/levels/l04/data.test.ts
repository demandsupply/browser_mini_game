import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import enTexts from '../../../i18n/en.json';
import itTexts from '../../../i18n/it.json';
import { L04_HINTS, L04_X, L04_Y } from './data';

const gdd = readFileSync('docs/GDD.md', 'utf8');
const start = gdd.indexOf('### 8.4 Livello 4');
const section = gdd.slice(start, gdd.indexOf('### 8.5'));
const layoutTable = section.slice(section.indexOf('**Layout**'), section.indexOf('Disegno:'));

describe('level 4 data against the GDD', () => {
  it('reports the fractions of W of the layout table', () => {
    const fractions = [
      ['0,06', L04_X.start],
      ['0,22', L04_X.beamX0],
      ['0,32', L04_X.beamX1],
      ['0,40', L04_X.cp],
      ['0,36', L04_X.note],
      ['0,48', L04_X.chasmX0],
      ['0,32', L04_X.chasmFraction],
      ['0,92', L04_X.door],
    ] as const;
    for (const [text, value] of fractions) {
      expect(layoutTable, text).toContain(`${text}·W`);
      expect(value).toBe(Number(text.replace(',', '.')));
    }
    expect(layoutTable).toContain('max(0,32·W, 96)');
    expect(L04_X.chasmMinPx).toBe(96);
    expect(L04_X.king).toBe(0.85);
    expect(section).toContain('x = 0,85·W');
  });

  it('reports the y of the layout table', () => {
    expect(layoutTable).toContain('y 16-168');
    expect(layoutTable).toContain('y 168-232');
    expect(layoutTable).toContain('y 168-200');
    expect(layoutTable).toContain('y = 240');
    expect([L04_Y.ceiling, L04_Y.beamTop, L04_Y.beamBottom, L04_Y.beamBottomBent, L04_Y.floor]).toEqual([
      16, 168, 232, 200, 240,
    ]);
  });

  it('has the hint steps with texts in both languages', () => {
    expect(Object.keys(L04_HINTS).sort()).toEqual(['beam', 'rope']);
    for (const step of Object.values(L04_HINTS)) {
      for (const key of step.keys) {
        expect(Object.keys(itTexts), key).toContain(key);
        expect(Object.keys(enTexts), key).toContain(key);
      }
    }
  });
});
