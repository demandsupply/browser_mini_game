/** Level 1, "Super Jumpy Quest" (GDD 8.1): platformer, Blobbi, flag sequence and name prompt. Pure logic. */
import { LEVEL1, PHYSICS, TILE } from '../../../config';
import { Action, makeInput, type InputState } from '../../../core/input';
import { parseMap } from '../../../core/map/parseMap';
import { createWorld, moveX, moveY, type Rect } from '../../../core/physics/collide';
import type { TextKey } from '../../../i18n/keys';
import { createPip, hasFallenOut, stepPip, type PipState } from '../../entities/pip';
import type { Blobbo, LevelEvent, LevelView, Room } from '../../room';
import { L01_MAP } from './data';

export interface Level1Options {
  /** Saved checkpoint: `null` (start), `c1` or `flag`. */
  checkpoint: string | null;
  /** Coins already collected (`levelState.coins`). */
  coins: number;
  /** `still-here.meta.v1.completions`: with more than zero `l01.twist.07_again` is inserted. */
  completions: number;
}

type Phase = 'play' | 'slide' | 'clear' | 'silence' | 'walk' | 'dialogue1' | 'name' | 'dialogue2' | 'done';

interface Walker {
  x: number;
  y: number;
  vy: number;
  dir: -1 | 1;
  squash: number | null;
}

const lineKey = (n: number, suffix = ''): TextKey =>
  `l01.twist.${String(n).padStart(2, '0')}${suffix}` as TextKey;

/** The dialogue keys before the name window (GDD 8.1 steps 4-5). */
export function twistBeforeName(completions: number): TextKey[] {
  const keys: TextKey[] = [];
  for (let n = 1; n <= 9; n++) {
    keys.push(lineKey(n));
    if (n === 7 && completions > 0) keys.push(lineKey(7, '_again'));
  }
  return keys;
}

/** The dialogue keys after the name window (GDD 8.1 steps 6-7). */
export function twistAfterName(picked: boolean): TextKey[] {
  return [picked ? lineKey(10) : lineKey(10, '_skip'), lineKey(11), lineKey(12), lineKey(13)];
}

export function createLevel1(opts: Level1Options): Room {
  const map = parseMap(L01_MAP);
  const world = createWorld(map);
  const L = LEVEL1;
  const spawn = map.find('P')[0] ?? { col: 2, row: 14 };
  const cpCell = map.find('C')[0];
  const flagCell = map.find('F')[0] ?? null;
  const fromC1 = opts.checkpoint === L.checkpointId && cpCell !== undefined;
  const fromFlag = opts.checkpoint === L.flagCheckpointId && flagCell !== null;
  const cpActive = fromC1 || fromFlag;

  // What was collected or defeated before the checkpoint stays so.
  const behind = (col: number): boolean => cpActive && cpCell !== undefined && col < cpCell.col;
  const used = new Set<string>(
    map
      .find('?')
      .filter((c) => behind(c.col) || fromFlag)
      .map((c) => `${String(c.col)},${String(c.row)}`),
  );
  let coinCells = map.find('o').filter((c) => !behind(c.col) && !fromFlag);
  const walkers: Walker[] = map
    .find('B')
    .filter((c) => !behind(c.col) && !fromFlag)
    .map((c) => ({
      x: c.col * TILE + (TILE - L.blobbo.w) / 2,
      y: (c.row + 1) * TILE - L.blobbo.h,
      vy: 0,
      dir: -1,
      squash: null,
    }));
  let checkpointOn = cpActive;
  let coins = opts.coins;
  let ticks = 0;
  let phase: Phase = 'play';
  let phaseT = 0;
  let dead = 0;
  let look = false;
  let aid = false;
  let letters = false;
  let clearT = 0;
  let walkFrom = 0;

  const respawnCell = (): { col: number; row: number } => (checkpointOn && cpCell ? cpCell : spawn);
  const startPip = (): PipState => {
    const c = respawnCell();
    return createPip(c.col, c.row);
  };
  const poleX = (flagCell?.col ?? 0) * TILE;
  const groundY = flagCell ? (flagCell.row + 1) * TILE - PHYSICS.hitboxH : 0;
  const poleRect: Rect | null = flagCell
    ? { x: poleX, y: (flagCell.row + 1) * TILE - L.pole.h, w: L.pole.w, h: L.pole.h }
    : null;

  let pip = startPip();
  if (fromFlag) {
    pip = { ...createPip(flagCell.col, flagCell.row), x: poleX + 2 - PHYSICS.hitboxW / 2 };
    phase = 'clear';
    letters = true;
  }
  let center = pip.x + PHYSICS.hitboxW / 2;
  let cameraX = 0;
  const updateCamera = (): void => {
    const cx = pip.x + PHYSICS.hitboxW / 2;
    const half = L.cameraDeadZone / 2;
    if (cx > center + half) center = cx - half;
    else if (cx < center - half) center = cx + half;
    cameraX = Math.max(0, Math.min(world.width - 512, center - 256));
  };
  updateCamera();

  const overlap = (a: Rect, b: Rect): boolean =>
    a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const pipRect = (): Rect => ({ x: pip.x, y: pip.y, w: PHYSICS.hitboxW, h: PHYSICS.hitboxH });

  function stepWalker(w: Walker): void {
    const bw = L.blobbo.w;
    const bh = L.blobbo.h;
    // Turns at the edge of a platform: nothing solid under the leading foot.
    const probeX = w.dir > 0 ? w.x + bw + 1 : w.x - 2;
    const below = { x: probeX, y: w.y + bh + 1, w: 1, h: 1 };
    const grounded = world.solids({ x: w.x, y: w.y + bh, w: bw, h: 1 }).length > 0;
    if (grounded && world.solids(below).length === 0 && world.oneWays(below).length === 0)
      w.dir = -w.dir as -1 | 1;
    const mx = moveX({ x: w.x, y: w.y, w: bw, h: bh }, (w.dir * L.blobbo.speed) / 60, world);
    w.x = mx.x;
    if (mx.hitX !== 0) w.dir = -w.dir as -1 | 1;
    w.vy = Math.min(PHYSICS.maxFallSpeed, w.vy + PHYSICS.gravity * PHYSICS.dt);
    const my = moveY({ x: w.x, y: w.y, w: bw, h: bh }, w.vy * PHYSICS.dt, world);
    w.y = my.y;
    if (my.landed) w.vy = 0;
  }

  function die(out: LevelEvent[]): void {
    dead = L.deathTicks;
    out.push({ t: 'sfx', key: 'sfx.hurt' }, { t: 'death' });
  }

  function playTick(input: InputState, out: LevelEvent[]): void {
    const prevBottom = pip.y + PHYSICS.hitboxH;
    const step = stepPip(pip, input, world);
    pip = step.state;
    if (step.events.jumped) out.push({ t: 'sfx', key: 'sfx.jump' });
    const hit = step.events.bumped;
    if (hit && map.at(hit.x / TILE, hit.y / TILE) === '?') {
      const id = `${String(hit.x / TILE)},${String(hit.y / TILE)}`;
      if (!used.has(id)) {
        used.add(id);
        coins++;
        out.push({ t: 'sfx', key: 'sfx.coin' });
      }
    }
    if (hasFallenOut(pip, world)) {
      die(out);
      return;
    }
    const body = pipRect();
    const half = (TILE - L.coin.size) / 2;
    const left = coinCells.filter(
      (c) =>
        !overlap(body, { x: c.col * TILE + half, y: c.row * TILE + half, w: L.coin.size, h: L.coin.size }),
    );
    if (left.length !== coinCells.length) {
      coins += coinCells.length - left.length;
      coinCells = left;
      out.push({ t: 'sfx', key: 'sfx.coin' });
    }
    if (
      cpCell &&
      !checkpointOn &&
      overlap(body, { x: cpCell.col * TILE, y: cpCell.row * TILE, w: TILE, h: TILE })
    ) {
      checkpointOn = true;
      out.push({ t: 'checkpoint', id: L.checkpointId, coins });
    }
    for (const w of walkers) {
      if (w.squash !== null) {
        w.squash--;
        continue;
      }
      stepWalker(w);
      const rect = { x: w.x, y: w.y, w: L.blobbo.w, h: L.blobbo.h };
      if (!overlap(pipRect(), rect)) continue;
      if (pip.vy > 0 && prevBottom <= w.y + L.blobbo.stompTolerance) {
        pip = { ...pip, vy: L.blobbo.stompBounce, grounded: false, jumping: false, coyote: 0 };
        w.squash = L.blobbo.squashTicks;
        out.push({ t: 'sfx', key: 'sfx.stomp' });
      } else if (aid) {
        const away = pip.x + PHYSICS.hitboxW / 2 < w.x + L.blobbo.w / 2 ? -1 : 1;
        pip = {
          ...pip,
          vx: away * L.blobbo.aidPush,
          vy: L.blobbo.aidBounce,
          grounded: false,
          jumping: false,
          coyote: 0,
        };
        w.dir = -away as -1 | 1;
      } else {
        die(out);
        return;
      }
    }
    for (let i = walkers.length - 1; i >= 0; i--) {
      const w = walkers[i];
      if (w && ((w.squash !== null && w.squash <= 0) || w.y >= world.height)) walkers.splice(i, 1);
    }
    if (poleRect && overlap(pipRect(), poleRect)) {
      phase = 'slide';
      phaseT = 0;
      pip = { ...pip, x: poleX + 2 - PHYSICS.hitboxW / 2, vx: 0, vy: 0, facing: 1 };
      out.push({ t: 'flag', coins }, { t: 'sfx', key: 'sfx.coin' });
    }
  }

  function scriptTick(out: LevelEvent[]): void {
    phaseT++;
    if (letters) clearT++;
    if (phase === 'slide') {
      const from = pip.y;
      pip = { ...pip, y: from + (groundY - from) / Math.max(1, L.slideTicks - phaseT + 1), grounded: true };
      if (phaseT >= L.slideTicks) {
        pip = { ...pip, y: groundY };
        phase = 'clear';
        phaseT = 0;
        letters = true;
        clearT = 0;
      }
    } else if (phase === 'clear') {
      if (phaseT === L.clearHoldTicks) out.push({ t: 'music-stop' });
      if (phaseT >= L.clearHoldTicks + L.letterFallTicks * L.clearMaxLetters) {
        phase = 'silence';
        phaseT = 0;
      }
    } else if (phase === 'silence') {
      if (phaseT >= L.silenceTicks) {
        phase = 'walk';
        phaseT = 0;
        letters = false;
        walkFrom = pip.x;
      }
    } else if (phase === 'walk') {
      const target = walkFrom + L.walkPx;
      pip = stepPip(pip, makeInput(Action.Right, Action.Right), world).state;
      if (pip.x >= target) {
        pip = { ...pip, x: target, vx: 0 };
        phase = 'dialogue1';
        phaseT = 0;
        out.push({ t: 'dialogue', keys: twistBeforeName(opts.completions) });
      }
    }
  }

  return {
    world,
    pip: () => pip,
    tick(input) {
      const out: LevelEvent[] = [];
      ticks++;
      if (phase === 'play') {
        if (dead > 0) {
          dead--;
          if (dead === 0) pip = startPip();
        } else {
          if (ticks === L.bannerTicks && opts.checkpoint === null) {
            out.push({ t: 'bubble', key: 'l01.start.01', ticks: L.startBubbleTicks });
          }
          playTick(input, out);
        }
      } else {
        scriptTick(out);
      }
      updateCamera();
      return out;
    },
    view(): LevelView {
      const blobbi: Blobbo[] = walkers.map((w) => ({ x: w.x, y: w.y, dir: w.dir, squashed: w.squash }));
      return {
        map,
        usedBlocks: used,
        coinCells,
        blobbi,
        checkpoints: map.find('C').map((c) => ({ ...c, active: checkpointOn })),
        flag: flagCell,
        cameraX,
        coins,
        pose: look ? 'look' : 'normal',
        clearTicks: letters ? clearT : null,
        dead: dead > 0,
        pipInCanvas: true,
        hudJitter: 0,
        hudVisible: true,
        level3: null,
        level4: null,
        level5: null,
        level6: null,
        level7: null,
      };
    },
    dialogueLine(key) {
      if (phase === 'dialogue1' && key === L.lookLine && !look) {
        look = true;
        return [{ t: 'glitch', trigger: 'turn' }];
      }
      if (phase === 'dialogue1' && key === L.consoleLine) return [{ t: 'console', key: 'console.l01' }];
      return [];
    },
    dialogueDone() {
      if (phase === 'dialogue1') {
        phase = 'name';
        return [{ t: 'name-prompt' }];
      }
      if (phase === 'dialogue2') {
        phase = 'done';
        return [{ t: 'complete' }];
      }
      return [];
    },
    nameChosen(picked) {
      if (phase !== 'name') return [];
      phase = 'dialogue2';
      return [{ t: 'dialogue', keys: twistAfterName(picked) }];
    },
    setAid(on) {
      aid = on;
    },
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
