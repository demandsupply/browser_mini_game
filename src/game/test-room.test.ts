import { describe, expect, it } from 'vitest';
import { Action, makeInput } from '../core/input';
import { createTestRoom } from './test-room';

describe('test room', () => {
  it('Pip lands, then runs about 105 px in 60 ticks', () => {
    const room = createTestRoom();
    const idle = makeInput(0);
    for (let i = 0; i < 10; i++) room.tick(idle);
    expect(room.pip().grounded).toBe(true);
    const x0 = room.pip().x;
    for (let i = 0; i < 60; i++) room.tick(makeInput(Action.Right, Action.Right));
    expect(room.pip().x - x0).toBeGreaterThan(103);
    expect(room.pip().x - x0).toBeLessThan(108);
  });
});
