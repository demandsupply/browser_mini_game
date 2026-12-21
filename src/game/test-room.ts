import { TEST_ROOM } from '../config';
import type { InputState } from '../core/input';
import { parseMap } from '../core/map/parseMap';
import { createWorld } from '../core/physics/collide';
import { createPip, stepPip, hasFallenOut, type PipState } from './entities/pip';
import type { Room } from './room';

export type { Room } from './room';

/** Room 32 x 18 with a floor on the last row: F06B test room and stand-in for levels not built yet. */
const LINES: readonly string[] = [
  ...Array.from({ length: TEST_ROOM.rows - 1 }, () => '.'.repeat(TEST_ROOM.cols)),
  '#'.repeat(TEST_ROOM.cols),
];

export function createTestRoom(): Room {
  const map = parseMap(LINES);
  const world = createWorld(map);
  const start = (): PipState => createPip(TEST_ROOM.startCol, TEST_ROOM.startRow);
  let pip = start();
  return {
    world,
    pip: () => pip,
    tick(input: InputState) {
      pip = stepPip(pip, input, world).state;
      if (hasFallenOut(pip, world)) pip = start();
      return [];
    },
    view: () => null,
    dialogueDone: () => [],
    dialogueLine: () => [],
    nameChosen: () => [],
    setAid: () => undefined,
    page: () => null,
    linkClicked: () => [],
    where: () => 'canvas',
    titleView: () => null,
    keypadSubmit: () => [],
    setWindow: () => [],
    setVirtualWidth: () => [],
    alertButton: () => [],
    entity: () => null,
  };
}
