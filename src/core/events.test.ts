import { describe, expect, it } from 'vitest';
import { createEventBus } from './events';

describe('EventBus', () => {
  it('delivers in order, supports unsubscribe and clear', () => {
    const bus = createEventBus<string>();
    const seen: string[] = [];
    const off = bus.on((e) => seen.push(`a:${e}`));
    bus.on((e) => seen.push(`b:${e}`));
    bus.emit('x');
    off();
    bus.emit('y');
    expect(seen).toEqual(['a:x', 'b:x', 'b:y']);
    bus.clear();
    bus.emit('z');
    expect(seen).toHaveLength(3);
  });
});
