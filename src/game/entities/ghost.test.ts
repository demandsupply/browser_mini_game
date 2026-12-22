import { describe, expect, it } from 'vitest';
import { createRecorder, makeInput } from '../../core/input';
import { parseMap } from '../../core/map/parseMap';
import { createWorld } from '../../core/physics/collide';
import { createRng } from '../../core/rng';
import { validateSave } from '../../core/save/schema';
import { defaultSave } from '../../core/save/schema';
import { L07_MAP, SPAWN } from '../levels/l07/data';
import { createEcho, fromGhost, pushRecording, toGhost } from './ghost';
import { createPip, stepPip } from './pip';

const world = createWorld(parseMap(L07_MAP));

function masks(seed: number, n: number): number[] {
  const rng = createRng(seed);
  const out: number[] = [];
  let m = 0;
  for (let i = 0; i < n; i++) {
    if (rng.int(12) === 0) m = rng.int(16);
    out.push(m);
  }
  return out;
}

function record(ms: number[]) {
  const r = createRecorder();
  for (const m of ms) r.push(m);
  return r.result();
}

describe('echo', () => {
  it('replays a recording to the pixel over 1500 ticks', () => {
    const ms = masks(7, 1500);
    const rec = record(ms);
    const echo = createEcho(rec, SPAWN.col, SPAWN.row);
    let pip = createPip(SPAWN.col, SPAWN.row);
    let prev = 0;
    for (const m of ms) {
      pip = stepPip(pip, makeInput(m, prev), world).state;
      prev = m;
      const e = echo.tick(world);
      expect(e.x).toBe(pip.x);
      expect(e.y).toBe(pip.y);
      expect(e.vx).toBe(pip.vx);
      expect(e.vy).toBe(pip.vy);
      expect(e.grounded).toBe(pip.grounded);
    }
  });

  it('stands still after the recording is over', () => {
    const echo = createEcho(record(masks(3, 400)), SPAWN.col, SPAWN.row);
    for (let i = 0; i < 420; i++) echo.tick(world);
    const x = echo.state().x;
    expect(echo.done).toBe(true);
    for (let i = 420; i < 1500; i++) echo.tick(world);
    expect(echo.state().x).toBe(x);
  });

  it('stays in P with an empty recording', () => {
    const echo = createEcho(record([]), SPAWN.col, SPAWN.row);
    const start = createPip(SPAWN.col, SPAWN.row);
    for (let i = 0; i < 100; i++) echo.tick(world);
    expect(echo.state().x).toBe(start.x);
    expect(echo.state().y).toBe(start.y);
  });
});

describe('recordings', () => {
  it('keeps the last three, in order', () => {
    let list: number[] = [];
    for (const c of [1, 2, 3, 4]) list = pushRecording(list, c, 3);
    expect(list).toEqual([2, 3, 4]);
  });

  it('survives JSON and the save validation with an identical replay', () => {
    const ms = masks(11, 600);
    const rec = record(ms);
    const ghost = JSON.parse(JSON.stringify(toGhost(rec, 2))) as ReturnType<typeof toGhost>;
    const save = { ...defaultSave(1, 0), photosensitivityAck: true, ghosts: [ghost] };
    expect(validateSave(JSON.parse(JSON.stringify(save)))).not.toBeNull();
    const a = createEcho(rec, SPAWN.col, SPAWN.row);
    const b = createEcho(fromGhost(ghost), SPAWN.col, SPAWN.row);
    for (let i = 0; i < 700; i++) expect(b.tick(world)).toEqual(a.tick(world));
  });
});
