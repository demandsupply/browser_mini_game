import { describe, expect, it } from 'vitest';
import { Action, createRecorder, createReplayer, expandRle, makeInput } from './input';
import { createRng } from './rng';

describe('input', () => {
  it('records, RLE-encodes and replays 1500 random ticks identically', () => {
    const rng = createRng(1234);
    const masks: number[] = [];
    let cur = 0;
    for (let i = 0; i < 1500; i++) {
      if (rng.next() < 0.2) cur = rng.int(128);
      masks.push(cur);
    }
    const rec = createRecorder();
    masks.forEach((m) => {
      rec.push(m);
    });
    const result = rec.result();
    expect(result.ticks).toBe(1500);
    expect(expandRle(result.rle)).toEqual(masks);
    const rep = createReplayer(result);
    const out: number[] = [];
    for (let i = 0; i < 1500; i++) out.push(rep.next());
    expect(out).toEqual(masks);
    expect(rep.done).toBe(true);
    expect(rep.next()).toBe(0);
  });

  it('1500 identical ticks make a single pair', () => {
    const rec = createRecorder();
    for (let i = 0; i < 1500; i++) rec.push(Action.Right);
    expect(rec.result().rle).toEqual([[Action.Right, 1500]]);
  });

  it('InputState exposes down/pressed/released', () => {
    const i = makeInput(Action.Jump, Action.Left);
    expect(i.down(Action.Jump)).toBe(true);
    expect(i.pressed(Action.Jump)).toBe(true);
    expect(i.released(Action.Left)).toBe(true);
    expect(i.pressed(Action.Left)).toBe(false);
  });
});
