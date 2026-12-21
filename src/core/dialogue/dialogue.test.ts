import { describe, expect, it } from 'vitest';
import type { Speaker, TextKey } from '../../i18n/keys';
import { createDialogueRunner, speedOf } from './runner';

const k = (s: string): TextKey => s as TextKey;

function make(lines: Record<string, { text: string; speaker: Speaker }>, instant = false) {
  const lang = { text: (key: string): string => lines[key]?.text ?? key };
  const runner = createDialogueRunner({
    render: (key) => lang.text(key),
    speakerOf: (key) => lines[key]?.speaker ?? 'ui',
    instant,
  });
  return { runner, lang };
}

const LINES = {
  a: { text: 'Ciao Ada', speaker: 'pip' as const },
  b: { text: 'Seconda', speaker: 'bullone' as const },
};

describe('dialogue runner', () => {
  it('shows lines in order and closes after the last', () => {
    const { runner } = make(LINES, true);
    runner.open([k('a'), k('b')]);
    expect(runner.view()?.key).toBe('a');
    expect(runner.advance()).toBe('next');
    expect(runner.view()?.key).toBe('b');
    expect(runner.advance()).toBe('closed');
    expect(runner.isOpen()).toBe(false);
    expect(runner.advance()).toBe('none');
  });

  it('resolves placeholders through render', () => {
    const { runner } = make({ a: { text: 'Ciao Ada', speaker: 'pip' } }, true);
    runner.open([k('a')]);
    expect(runner.view()?.text).toBe('Ciao Ada');
  });

  it('two-step advance: first completes, second goes on', () => {
    const { runner } = make(LINES);
    runner.open([k('a'), k('b')]);
    expect(runner.view()?.shown).toBe('');
    expect(runner.advance()).toBe('completed');
    expect(runner.view()?.shown).toBe('Ciao Ada');
    expect(runner.view()?.complete).toBe(true);
    expect(runner.advance()).toBe('next');
    expect(runner.view()?.key).toBe('b');
  });

  it('types at the speaker speed (Pip 40 cps = 2/3 char per tick) with a blip every 2 chars', () => {
    const { runner } = make(LINES);
    runner.open([k('a')]);
    let blips = 0;
    for (let i = 0; i < 6; i++) blips += runner.tick();
    expect(runner.view()?.shown).toBe('Ciao');
    expect(blips).toBe(2);
    for (let i = 0; i < 30; i++) runner.tick();
    expect(runner.view()?.complete).toBe(true);
  });

  it('Re Bullone is slower than Pip', () => {
    const { runner } = make(LINES);
    runner.open([k('b')]);
    for (let i = 0; i < 6; i++) runner.tick();
    expect(runner.view()?.shown.length).toBe(2);
  });

  it('rewrites the current line complete when the language changes', () => {
    const { runner, lang } = make(LINES);
    runner.open([k('a')]);
    runner.tick();
    lang.text = () => 'Hello Ada, how are you';
    runner.relocalize();
    expect(runner.view()?.shown).toBe('Hello Ada, how are you');
    expect(runner.view()?.complete).toBe(true);
  });

  it('appends lines to an open dialogue', () => {
    const { runner } = make(LINES, true);
    runner.open([k('a')]);
    runner.open([k('b')]);
    expect(runner.advance()).toBe('next');
    expect(runner.view()?.key).toBe('b');
  });
});

describe('dialogue runner (extra)', () => {
  it('substitutes {name} in the rendered text at open time and on relocalize', () => {
    let name = 'Ada';
    const runner = createDialogueRunner({
      render: (key) => `${key}: ${'{name}'.replace('{name}', name)}!`,
      speakerOf: () => 'pip',
      instant: true,
    });
    runner.open([k('a')]);
    name = 'Zoë';
    expect(runner.view()?.text).toBe('a: Ada!');
    runner.relocalize();
    expect(runner.view()?.text).toBe('a: Zoë!');
  });

  it('tick and advance do nothing when closed; tick stops when complete', () => {
    const { runner } = make(LINES);
    expect(runner.tick()).toBe(0);
    expect(runner.view()).toBeNull();
    runner.open([k('a')]);
    runner.advance();
    expect(runner.tick()).toBe(0);
    expect(runner.view()?.shown).toBe('Ciao Ada');
  });

  it('counts characters by code point', () => {
    const { runner } = make({ a: { text: '😀😀', speaker: 'pip' } });
    runner.open([k('a')]);
    for (let i = 0; i < 2; i++) runner.tick();
    expect(runner.view()?.shown).toBe('😀');
  });

  it('opening an empty list does not start a dialogue', () => {
    const { runner } = make(LINES);
    runner.open([]);
    expect(runner.isOpen()).toBe(false);
  });

  it('speedOf: GDD 6.2 table and fallback for other speakers', () => {
    expect(speedOf('pip')).toEqual({ cps: 40, blipEvery: 2 });
    expect(speedOf('sistema')).toEqual({ cps: 40, blipEvery: 3 });
    expect(speedOf('bullone')).toEqual({ cps: 28, blipEvery: 2 });
    expect(speedOf('marco')).toEqual({ cps: 55, blipEvery: 1 });
    expect(speedOf('ui')).toEqual({ cps: 40, blipEvery: 3 });
  });
});
