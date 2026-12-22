import { describe, expect, it } from 'vitest';
import { createFakeNavigation } from '../services/navigation.fake';
import type { Services } from '../services/types';
import { readTestOptions } from './test-api';

const run = (query: string) => {
  const nav = createFakeNavigation({ params: query });
  const options = readTestOptions({ nav } as unknown as Services);
  return { options, rest: nav.params() };
};

describe('test URL parameters (PIANO 2.2)', () => {
  it('reads seed, manual, fast, level, checkpoint and lang', () => {
    const { options } = run('seed=42&manual=1&fast=1&level=3&checkpoint=c2&lang=en');
    expect(options).toEqual({
      seed: 42,
      manual: true,
      fast: true,
      level: 3,
      checkpoint: 'c2',
      lang: 'en',
      hintFactor: null,
      noFx: false,
    });
  });

  it('defaults when nothing is given', () => {
    expect(run('').options).toEqual({
      seed: null,
      manual: false,
      fast: false,
      level: null,
      checkpoint: null,
      lang: null,
      hintFactor: null,
      noFx: false,
    });
  });

  it('rejects invalid values', () => {
    const { options } = run('seed=-1&level=11&lang=fr&manual=0');
    expect(options.seed).toBeNull();
    expect(options.level).toBeNull();
    expect(options.lang).toBeNull();
    expect(options.manual).toBe(false);
    expect(run('level=abc').options.level).toBeNull();
    expect(run('level=0').options.level).toBe(0);
    expect(run('level=10').options.level).toBe(10);
  });

  it('removes level and checkpoint from the address but keeps the other parameters', () => {
    const { rest } = run('level=2&checkpoint=x&manual=1&seed=7&scheda=2');
    expect(rest.has('level')).toBe(false);
    expect(rest.has('checkpoint')).toBe(false);
    expect(rest.get('manual')).toBe('1');
    expect(rest.get('seed')).toBe('7');
    expect(rest.get('scheda')).toBe('2');
  });
});

describe('hintScale', () => {
  it('accepts 0.01-1 only', () => {
    expect(run('nofx=1').options.noFx).toBe(true);
    expect(run('hintScale=0.01').options.hintFactor).toBe(0.01);
    expect(run('hintScale=0').options.hintFactor).toBeNull();
    expect(run('hintScale=2').options.hintFactor).toBeNull();
    expect(run('hintScale=x').options.hintFactor).toBeNull();
  });
});
