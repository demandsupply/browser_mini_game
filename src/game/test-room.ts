import { TEST_ROOM } from '../config';
import type { InputState } from '../core/input';
import { parseMap } from '../core/map/parseMap';
import { createWorld, type CollisionWorld } from '../core/physics/collide';
import { createPip, stepPip, hasFallenOut, type PipState } from './entities/pip';

/** Room 32 x 18 with a floor on the last row: F06B test room and stand-in for levels not built yet. */
const LINES: readonly string[] = [
  ...Array.from({ length: TEST_ROOM.rows - 1 }, () => '.'.repeat(TEST_ROOM.cols)),
  '#'.repeat(TEST_ROOM.cols),
];

export interface Room {
  readonly world: CollisionWorld;
  pip(): PipState;
  tick(input: InputState): void;
}

export function createTestRoom(): Room {
  const map = parseMap(LINES);
  const world = createWorld(map);
  const start = (): PipState => createPip(TEST_ROOM.startCol, TEST_ROOM.startRow);
  let pip = start();
  return {
    world,
    pip: () => pip,
    tick(input) {
      pip = stepPip(pip, input, world).state;
      if (hasFallenOut(pip, world)) pip = start();
    },
  };
}
