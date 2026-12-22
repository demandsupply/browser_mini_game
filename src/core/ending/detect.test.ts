import { describe, expect, it } from 'vitest';
import { decideEnding, type DetectInput, type LoadVerdict } from './detect';

const base: DetectInput = {
  ending: 'armed',
  navType: 'reload',
  sessionPresent: true,
  mode: 'nav',
  lastHide: null,
  now: 10_000,
  reloadWindowMs: 3000,
};
const d = (p: Partial<DetectInput>): LoadVerdict => decideEnding({ ...base, ...p });

describe('decideEnding', () => {
  it('reload keeps the game', () => {
    expect(d({})).toBe('reloaded');
  });
  it('navigate, back_forward and prerender close, whatever the session', () => {
    for (const navType of ['navigate', 'back_forward', 'prerender'] as const) {
      expect(d({ navType, sessionPresent: true })).toBe('closed');
      expect(d({ navType, sessionPresent: false })).toBe('closed');
    }
  });
  it('unknown type falls back to the session key', () => {
    expect(d({ navType: null, sessionPresent: true })).toBe('reloaded');
    expect(d({ navType: null, sessionPresent: false })).toBe('closed');
  });
  it('none and done are untouched', () => {
    expect(d({ ending: 'none', navType: 'navigate' })).toBe('keep');
    expect(d({ ending: 'done' })).toBe('keep');
  });
  it('session mode ignores the navigation type', () => {
    expect(d({ mode: 'session', navType: 'navigate' })).toBe('reloaded');
    expect(d({ mode: 'session', navType: 'reload', sessionPresent: false })).toBe('closed');
  });
  it('lastHide mode uses the 3 s window', () => {
    const m = { mode: 'lastHide' as const };
    expect(d({ ...m, lastHide: 10_000 })).toBe('reloaded');
    expect(d({ ...m, lastHide: 7001 })).toBe('reloaded');
    expect(d({ ...m, lastHide: 7000 })).toBe('reloaded');
    expect(d({ ...m, lastHide: 6999 })).toBe('closed');
    expect(d({ ...m, lastHide: null })).toBe('closed');
    expect(d({ ...m, lastHide: 10_001 })).toBe('closed');
  });
});
