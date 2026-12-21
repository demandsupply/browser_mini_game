import { describe, expect, it } from 'vitest';
import { otherHalfHref } from './level6-panel';

describe('otherHalfHref', () => {
  it('keeps only the test parameters of the list and adds scheda=2', () => {
    const p = new URLSearchParams('seed=3&manual=1&level=6&checkpoint=gate&lang=it&foo=1&hintScale=0.5');
    const href = otherHalfHref(p);
    const q = new URLSearchParams(href.slice(1));
    expect(q.get('scheda')).toBe('2');
    expect(q.get('seed')).toBe('3');
    expect(q.get('manual')).toBe('1');
    expect(q.get('lang')).toBe('it');
    expect(q.get('hintScale')).toBe('0.5');
    expect(q.has('level')).toBe(false);
    expect(q.has('checkpoint')).toBe(false);
    expect(q.has('foo')).toBe(false);
  });
});
