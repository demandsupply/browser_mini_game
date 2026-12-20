import { describe, expect, it } from 'vitest';
import { decodeStorageEnvelope, encodeStorageEnvelope, parseBusMessage, type BusMessage } from './protocol';

const hb: BusMessage = {
  type: 'heartbeat',
  role: 'main',
  active: true,
  epoch: 0,
  since: 10,
  hasPip: false,
  from: 'abc',
};

describe('parseBusMessage', () => {
  it('accepts a valid heartbeat unchanged', () => {
    expect(parseBusMessage({ ...hb })).toEqual(hb);
  });
  it('accepts every message type', () => {
    const all: BusMessage[] = [
      { type: 'hello', role: 'A', from: 'x' },
      { type: 'claim', epoch: 2, from: 'x' },
      { type: 'hidden', from: 'x' },
      { type: 'visible', from: 'x' },
      { type: 'bye', from: 'x' },
      { type: 'looking', t: 5, from: 'x' },
      { type: 'pip-transfer', to: 'B', y: 1, vy: -2, facing: -1, from: 'x' },
      { type: 'pip-ack', from: 'x' },
      { type: 'state', gateOpen: 1, bridgeOut: 0, from: 'x' },
      { type: 'level-complete', from: 'x' },
      { type: 'ping', nonce: 'n', from: 'x' },
    ];
    for (const m of all) expect(parseBusMessage({ ...m, extra: 1 })).toEqual(m);
  });
  it('rejects invalid input', () => {
    const bad: unknown[] = [
      { ...hb, type: 'nope' },
      { ...hb, from: '' },
      { ...hb, from: 'x'.repeat(65) },
      { ...hb, from: 3 },
      { ...hb, epoch: NaN },
      { ...hb, role: 'Z' },
      { type: 'pip-transfer', to: 'A', y: 0, vy: 0, facing: 0, from: 'x' },
      { type: 'pip-transfer', to: 'main', y: 0, vy: 0, facing: 1, from: 'x' },
      { type: 'ping', nonce: 'n'.repeat(65), from: 'x' },
      { type: 'claim', epoch: 'a', from: 'x' },
      { type: 'looking', t: Infinity, from: 'x' },
      { type: 'state', gateOpen: 1, from: 'x' },
      { type: 'hello', role: 1, from: 'x' },
      null,
      'str',
      [],
      42,
    ];
    for (const b of bad) expect(parseBusMessage(b)).toBeNull();
  });
});

describe('storage envelope', () => {
  it('round-trips', () => {
    const env = { id: 'a:1', t: 5, msg: hb };
    expect(decodeStorageEnvelope(encodeStorageEnvelope(env))).toEqual(env);
  });
  it('rejects malformed content', () => {
    expect(decodeStorageEnvelope(null)).toBeNull();
    expect(decodeStorageEnvelope('{oops')).toBeNull();
    expect(decodeStorageEnvelope('3')).toBeNull();
    expect(decodeStorageEnvelope('{"id":"","t":1,"msg":{}}')).toBeNull();
    expect(decodeStorageEnvelope('{"id":"a","t":1,"msg":{"type":"x"}}')).toBeNull();
  });
});
