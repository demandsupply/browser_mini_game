import { describe, expect, it } from 'vitest';
import { SAVE } from '../../config';
import { createFakeStorage } from '../../services/storage.fake';
import { defaultSave, validateSave } from './schema';
import { createSaveStore } from './store';

describe('save', () => {
  it('round-trips', () => {
    const kv = createFakeStorage();
    const store = createSaveStore(kv);
    const s = defaultSave(42, 1000);
    s.name = 'Ada';
    s.ghosts = [{ cycle: 1, ticks: 5, rle: [[1, 5]] }];
    store.write(s);
    const r = createSaveStore(kv).load(7, 0);
    expect(r.status).toBe('ok');
    expect(r.save).toEqual(s);
  });

  it('missing save gives defaults', () => {
    const r = createSaveStore(createFakeStorage()).load(9, 5);
    expect(r.status).toBe('missing');
    expect(r.save).toEqual(defaultSave(9, 5));
  });

  it('invalid JSON is copied to the corrupt key and defaults are returned', () => {
    const kv = createFakeStorage();
    kv.set(SAVE.saveKey, '{not json');
    const r = createSaveStore(kv).load(1, 0);
    expect(r.status).toBe('corrupt');
    expect(kv.get(SAVE.corruptKey)).toBe('{not json');
    expect(r.save).toEqual(defaultSave(1, 0));
  });

  it('wrong field type gives defaults and keeps the original', () => {
    const kv = createFakeStorage();
    const bad = JSON.stringify({ ...defaultSave(1, 0), level: '3' });
    kv.set(SAVE.saveKey, bad);
    const r = createSaveStore(kv).load(2, 0);
    expect(r.status).toBe('corrupt');
    expect(r.save.level).toBe(1);
    expect(kv.get(SAVE.corruptKey)).toBe(bad);
  });

  it('unavailable storage falls back to RAM with available=false', () => {
    const store = createSaveStore(createFakeStorage({ available: false }));
    expect(store.available).toBe(false);
    const s = defaultSave(3, 0);
    s.level = 4;
    store.write(s);
    expect(store.load(0, 0).save.level).toBe(4);
    expect(store.incrementCompletions().completions).toBe(1);
  });

  it('falls back to RAM when a write throws', () => {
    const kv = createFakeStorage();
    kv.set = () => {
      throw new Error('quota');
    };
    const store = createSaveStore(kv);
    store.write(defaultSave(3, 0));
    expect(store.available).toBe(false);
    expect(store.load(0, 0).status).toBe('ok');
  });

  it('meta survives reset', () => {
    const kv = createFakeStorage();
    const store = createSaveStore(kv);
    store.write(defaultSave(1, 0));
    store.incrementCompletions();
    store.incrementCompletions();
    store.reset();
    expect(store.load(1, 0).status).toBe('missing');
    expect(store.loadMeta().completions).toBe(2);
  });

  it('reset also removes the corrupt backup copy', () => {
    const kv = createFakeStorage();
    kv.set(SAVE.saveKey, '{not json');
    const store = createSaveStore(kv);
    expect(store.load(0, 0).status).toBe('corrupt');
    expect(kv.get(SAVE.corruptKey)).toBe('{not json');
    store.reset();
    expect(kv.get(SAVE.corruptKey)).toBeNull();
    expect(kv.get(SAVE.saveKey)).toBeNull();
  });

  it('corrupt meta reads as zero', () => {
    const kv = createFakeStorage();
    kv.set(SAVE.metaKey, '{"completions":-1}');
    expect(createSaveStore(kv).loadMeta().completions).toBe(0);
  });

  it('validation rejects out-of-range and malformed data', () => {
    const ok = defaultSave(1, 0);
    expect(validateSave(ok)).not.toBeNull();
    expect(validateSave({ ...ok, level: 11 })).toBeNull();
    expect(validateSave({ ...ok, seed: -1 })).toBeNull();
    expect(validateSave({ ...ok, lang: 'fr' })).toBeNull();
    expect(validateSave({ ...ok, ending: 'x' })).toBeNull();
    expect(validateSave({ ...ok, levelState: [] })).toBeNull();
    expect(validateSave({ ...ok, settings: { ...ok.settings, music: 2 } })).toBeNull();
    expect(validateSave({ ...ok, stats: { ...ok.stats, deaths: 1.5 } })).toBeNull();
    const g = { cycle: 1, ticks: 3, rle: [[1, 2]] };
    expect(validateSave({ ...ok, ghosts: [g] })).toBeNull();
    const g4 = { cycle: 1, ticks: 1, rle: [[1, 1]] };
    expect(validateSave({ ...ok, ghosts: [g4, g4, g4, g4] })).toBeNull();
    expect(validateSave(null)).toBeNull();
    expect(validateSave({ ...ok, notesFound: [1] })).toBeNull();
  });
});
