import { describe, expect, it } from 'vitest';
import { SAVE, TICK_MS } from '../config';
import { createFakeStorage } from '../services/storage.fake';
import { createRecorder, createReplayer, expandRle } from './input';
import { defaultSave } from './save/schema';
import { createSaveStore } from './save/store';
import { createStepper } from './stepper';

describe('stepper edge cases', () => {
  it('irregular frames summing to 1 s give exactly 60 ticks', () => {
    let n = 0;
    const s = createStepper(() => n++);
    const frames = [7, 25, 16.5, 40, 3, 80.5, 8, 50, 17, 33, 20, 30, 50, 80, 80, 80, 80, 80, 80, 80, 60];
    const total = frames.reduce((a, b) => a + b, 0);
    expect(total).toBeCloseTo(1000, 6);
    for (const f of frames) s.advance(f);
    expect(n).toBe(60);
  });

  it('ignores zero, negative and NaN frame times', () => {
    let n = 0;
    const s = createStepper(() => n++);
    expect(s.advance(0)).toBe(0);
    expect(s.advance(-50)).toBe(0);
    expect(s.advance(Number.NaN)).toBe(0);
    expect(n).toBe(0);
    expect(s.advance(TICK_MS)).toBe(1);
  });

  it('leaving manual mode resumes real-time advance', () => {
    let n = 0;
    const s = createStepper(() => n++, { manual: true });
    s.advance(500);
    s.manual = false;
    expect(s.advance(TICK_MS * 2)).toBe(2);
    expect(s.ticks).toBe(2);
  });
});

describe('replayer edge cases', () => {
  it('reports position/done and yields 0 after the end', () => {
    const rec = createRecorder();
    for (const m of [1, 1, 5, 0]) rec.push(m);
    const rp = createReplayer(rec.result());
    expect(rp.done).toBe(false);
    expect([rp.next(), rp.next(), rp.next()]).toEqual([1, 1, 5]);
    expect(rp.position).toBe(3);
    expect(rp.done).toBe(false);
    expect(rp.next()).toBe(0);
    expect(rp.done).toBe(true);
    expect(rp.next()).toBe(0);
    expect(rp.position).toBe(4);
  });

  it('result() is a snapshot unaffected by later pushes', () => {
    const rec = createRecorder();
    rec.push(2);
    const snap = rec.result();
    rec.push(2);
    rec.push(3);
    expect(snap).toEqual({ ticks: 1, rle: [[2, 1]] });
    expect(expandRle(rec.result().rle)).toEqual([2, 2, 3]);
  });

  it('an empty recording is done immediately', () => {
    const rp = createReplayer(createRecorder().result());
    expect(rp.done).toBe(true);
    expect(rp.next()).toBe(0);
  });
});

describe('save store edge cases', () => {
  it('keeps the exact corrupt payload and removes the broken save', () => {
    const kv = createFakeStorage();
    kv.set(SAVE.saveKey, '{"version":2}');
    const st = createSaveStore(kv);
    expect(st.load(1, 0).status).toBe('corrupt');
    expect(kv.data.get(SAVE.corruptKey)).toBe('{"version":2}');
    expect(kv.data.has(SAVE.saveKey)).toBe(false);
    expect(st.load(1, 0).status).toBe('missing');
  });

  it('JSON that is not an object is corrupt', () => {
    for (const raw of ['null', '42', '[]', '"x"']) {
      const kv = createFakeStorage();
      kv.set(SAVE.saveKey, raw);
      expect(createSaveStore(kv).load(1, 0).status).toBe('corrupt');
    }
  });

  it('unavailable storage still round-trips through RAM', () => {
    const st = createSaveStore(createFakeStorage({ available: false }));
    expect(st.available).toBe(false);
    const s = defaultSave(3, 0);
    s.level = 4;
    st.write(s);
    expect(st.load(9, 9).save.level).toBe(4);
    st.incrementCompletions();
    expect(st.loadMeta().completions).toBe(1);
  });

  it('completions accumulate across store instances and survive reset', () => {
    const kv = createFakeStorage();
    createSaveStore(kv).incrementCompletions();
    const st = createSaveStore(kv);
    expect(st.incrementCompletions().completions).toBe(2);
    st.write(defaultSave(1, 0));
    st.reset();
    expect(st.load(1, 0).status).toBe('missing');
    expect(createSaveStore(kv).loadMeta().completions).toBe(2);
  });

  it('defaultSave normalises the seed to uint32', () => {
    expect(defaultSave(-1, 0).seed).toBe(0xffffffff);
  });
});
