// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { mountFrameCrack } from './frame-crack';

describe('frame-crack', () => {
  it('is hidden when intact and shows more cracks when broken', () => {
    const host = document.createElement('div');
    const c = mountFrameCrack(host);
    expect(c.element.hidden).toBe(true);
    c.set('cracked');
    expect(c.element.hidden).toBe(false);
    expect(c.element.dataset.state).toBe('cracked');
    c.set('broken');
    expect(c.element.querySelectorAll('path').length).toBe(3);
    expect([...c.element.querySelectorAll('path')].every((p) => p.style.display === '')).toBe(true);
  });
});

describe('frame-crack lines', () => {
  it('draws the requested number of lines and exposes it', () => {
    const c = mountFrameCrack(document.createElement('div'));
    c.set('cracked', 1);
    expect(c.element.dataset.cracks).toBe('1');
    expect([...c.element.querySelectorAll('path')].filter((p) => p.style.display === '').length).toBe(1);
    c.set('broken');
    expect(c.element.dataset.cracks).toBe('3');
    c.set('cracked');
    expect(c.element.dataset.cracks).toBe('2');
  });
});
