import { describe, expect, it } from 'vitest';
import { Action, makeInput } from '../../../core/input';
import type { LevelEvent, WindowMetrics } from '../../room';
import { createLevel4, validateL4State, type Level4Options } from './logic';

const win = (w: number, h = 700, extra: Partial<WindowMetrics> = {}): WindowMetrics => ({
  w,
  h,
  availW: 1920,
  fullscreen: false,
  ...extra,
});

function setup(w = 1280, over: Partial<Level4Options> = {}, extra: Partial<WindowMetrics> = {}) {
  const level = createLevel4({
    checkpoint: null,
    levelState: { entered: true },
    bubbleTicks: () => 100,
    handleAlways: false,
    ...over,
  });
  level.setWindow(win(w, 700, extra));
  let prev = 0;
  const events: LevelEvent[] = [];
  const run = (n: number, mask = 0): LevelEvent[] => {
    const out: LevelEvent[] = [];
    for (let i = 0; i < n; i++) {
      out.push(...level.tick(makeInput(mask, prev)));
      prev = mask;
    }
    events.push(...out);
    return out;
  };
  const view = () => level.view()?.level4;
  const skipIntro = (): void => {
    run(90);
    level.dialogueDone();
  };
  return { level, run, view, events, skipIntro };
}

const says = (e: readonly LevelEvent[], key: string): number =>
  e.filter((x) => x.t === 'say' && x.key === key).length;

/** Walks right until `cond` or `max` ticks. */
function walk(t: ReturnType<typeof setup>, cond: () => boolean, max = 1500): void {
  for (let i = 0; i < max && !cond(); i++) t.run(1, Action.Right);
}

describe('start and intro', () => {
  it('places Pip, opens the dialogue at tick 90 and goes to play', () => {
    const t = setup();
    expect(t.level.pip().x).toBeCloseTo(0.06 * 585 - 5, 6);
    expect(t.level.view()?.hudVisible).toBe(false);
    expect(t.run(89)).toEqual([]);
    expect(t.run(1)).toEqual([{ t: 'dialogue', keys: ['l04.intro.01'] }]);
    t.level.dialogueDone();
    expect(t.level.phase()).toBe('play');
    expect(t.level.pip().grounded).toBe(true);
  });
});

describe('beam', () => {
  it('stays flat in a normal window and stops Pip at its wall', () => {
    const t = setup(1000);
    t.skipIntro();
    t.run(300, Action.Right);
    const b = t.view()?.beam;
    expect(b?.arch).toBe(0);
    expect(t.level.pip().x + 10).toBeLessThanOrEqual((b?.x0 ?? 0) + 1e-9);
    expect(t.level.pip().wall).toBe(1);
  });

  it('bends in exactly 24 ticks, once says beam.02 and lets Pip pass', () => {
    const t = setup(1000);
    t.skipIntro();
    t.level.setWindow(win(760));
    expect(t.view()?.W).toBe(347);
    t.run(23);
    expect(t.view()?.beam.arch).toBeLessThan(1);
    expect(t.level.entity('beam')?.arched).toBe(false);
    t.run(1);
    expect(t.level.entity('beam')?.arched).toBe(true);
    walk(t, () => t.level.pip().x > (t.view()?.beam.x1 ?? 0));
    expect(t.level.pip().x).toBeGreaterThan(t.view()?.beam.x1 ?? 0);
    expect(says(t.events, 'l04.beam.02')).toBe(1);
    expect(t.events).toContainEqual({ t: 'hint-step', id: 'rope' });
  });

  it('does not straighten with Pip underneath', () => {
    const t = setup(760);
    t.skipIntro();
    walk(t, () => t.level.pip().x > (t.view()?.beam.x0 ?? 0) + 2);
    t.run(1);
    t.level.setWindow(win(1280));
    t.run(120);
    expect(t.view()?.beam.arch).toBe(1);
    walk(t, () => t.level.pip().x > (t.view()?.beam.x1 ?? 0) + 1);
    t.run(24);
    expect(t.view()?.beam.arch).toBe(0);
  });
});

describe('rope and death', () => {
  const toChasm = (t: ReturnType<typeof setup>): void => {
    const x0 = t.view()?.rope.x0 ?? 0;
    walk(t, () => t.level.pip().x + 5 >= x0 - 20);
  };

  it('is solid from above when the window is wide and Pip walks across', () => {
    const t = setup(1280, { checkpoint: 'c1', levelState: {} });
    t.run(1);
    expect(t.view()?.rope.tight).toBe(true);
    walk(t, () => t.level.pip().x > (t.view()?.rope.x1 ?? 0) + 5);
    expect(t.events.some((e) => e.t === 'death')).toBe(false);
    expect(says(t.events, 'l04.rope.02')).toBe(1);
  });

  it('says rope.02 once when the rope is tight in the rope step', () => {
    const t = setup(760);
    t.skipIntro();
    walk(t, () => t.level.pip().x > (t.view()?.beam.x1 ?? 0) + 1);
    t.level.setWindow(win(1280));
    t.run(3);
    t.level.setWindow(win(1000));
    t.level.setWindow(win(1280));
    t.run(3);
    expect(says(t.events, 'l04.rope.02')).toBe(1);
  });

  it('kills Pip on a slack rope and sends him back to the start, then to C1', () => {
    const t = setup(760);
    t.skipIntro();
    walk(t, () => t.events.some((e) => e.t === 'death'));
    expect(t.events.filter((e) => e.t === 'sfx' && e.key === 'sfx.hurt')).toHaveLength(1);
    expect(t.level.view()?.dead).toBe(true);
    expect(says(t.events, 'l04.rope.01')).toBe(1);
    t.run(30);
    expect(t.level.view()?.dead).toBe(false);
    expect(t.level.pip().x).toBeCloseTo((t.view()?.cp.active ? 0.4 : 0.06) * 347 - 5, 6);
    expect(t.events.filter((e) => e.t === 'save')).toEqual([
      { t: 'save', checkpoint: 'c1', levelState: { handle: false } },
    ]);
    expect(t.level.pip().x).toBeCloseTo(0.4 * 347 - 5, 6);
  });

  it('kills Pip when the rope slackens under him', () => {
    const t = setup(1280, { checkpoint: 'c1', levelState: {} });
    toChasm(t);
    walk(t, () => t.level.pip().x + 5 > (t.view()?.rope.x0 ?? 0) + 20);
    t.run(1);
    t.level.setWindow(win(1000));
    t.run(60);
    expect(t.events.some((e) => e.t === 'death')).toBe(true);
  });
});

describe('remap and glitch', () => {
  it('remaps Pip with a resize glitch, nothing when W does not change', () => {
    const t = setup(1280);
    t.skipIntro();
    t.run(5);
    const x = t.level.pip().x;
    expect(t.level.setWindow(win(760)).filter((e) => e.t !== 'console')).toEqual([
      { t: 'glitch', trigger: 'resize' },
    ]);
    expect(t.level.pip().x).toBeCloseTo((x * 347) / 585, 6);
    expect(t.level.setWindow(win(760, 701))).toEqual([]);
  });
});

describe('note, checkpoint, battute', () => {
  it('opens N2 once, then only with E', () => {
    const t = setup(760);
    t.skipIntro();
    walk(t, () => t.events.some((e) => e.t === 'note'));
    expect(t.events.filter((e) => e.t === 'note')).toEqual([{ t: 'note', id: 'n2' }]);
    t.run(1);
    expect(t.events.filter((e) => e.t === 'note')).toHaveLength(1);
    t.run(1, Action.Interact);
    expect(t.events.filter((e) => e.t === 'note')).toHaveLength(2);
  });

  it('beam.01 on approach, once', () => {
    const t = setup(1000);
    t.skipIntro();
    t.run(300, Action.Right);
    expect(says(t.events, 'l04.beam.01')).toBe(1);
  });

  it('resumes from c1 in play at the checkpoint without a dialogue', () => {
    const t = setup(1280, { checkpoint: 'c1', levelState: { handle: false } });
    expect(t.level.phase()).toBe('play');
    expect(t.level.pip().x).toBeCloseTo(0.4 * 585 - 5, 6);
    expect(t.run(200).some((e) => e.t === 'dialogue')).toBe(false);
  });
});

describe('door and ending', () => {
  it('ends with the king, then completes once', () => {
    const t = setup(1280, { checkpoint: 'c1', levelState: {} });
    t.level.setWindow(win(1280));
    walk(t, () => Math.abs(t.level.pip().x + 5 - (t.view()?.door.x ?? 0)) <= 8, 3000);
    t.run(1);
    const out = t.run(1, Action.Interact);
    expect(out).toContainEqual({ t: 'hint-step', id: null });
    expect(out).toContainEqual({ t: 'dialogue', keys: ['l04.end.01', 'l04.end.02', 'l04.end.03'] });
    expect(t.level.entity('king')?.visible).toBe(true);
    expect(t.level.entity('king')?.x).toBeCloseTo(0.85 * 585, 6);
    t.level.dialogueLine('l04.end.01');
    expect(t.level.entity('king')).toMatchObject({ visible: true });
    expect(t.level.view()?.level4?.king?.talking).toBe(true);
    t.level.dialogueDone();
    const after = t.run(40);
    expect(after.filter((e) => e.t === 'complete')).toHaveLength(1);
    expect(t.run(40).filter((e) => e.t === 'complete')).toHaveLength(0);
  });
});

describe('handle (fallback)', () => {
  it('opens with the S3 aid, saves and ignores the real window afterwards', () => {
    const t = setup(1280);
    t.skipIntro();
    t.level.setAid(true);
    expect(t.view()?.handle).toEqual({ active: true, v: 1280 });
    expect(t.run(1)).toContainEqual({ t: 'save', checkpoint: null, levelState: { handle: true } });
    t.level.setWindow(win(760));
    expect(t.view()?.W).toBe(585);
    t.level.setVirtualWidth(480);
    expect(t.level.entity('world')).toMatchObject({ mode: 'narrow', w: Math.round(480 / (2 * (700 / 640))) });
    t.level.setVirtualWidth(5000);
    expect(t.view()?.handle.v).toBe(1400);
    expect(t.level.entity('world')?.mode).toBe('wide');
  });

  it('is there at once in fullscreen or on a small screen, with the s3 text of the step', () => {
    const full = setup(1280, {}, { fullscreen: true });
    expect(full.view()?.handle.active).toBe(true);
    const small = createLevel4({
      checkpoint: 'c1',
      levelState: {},
      bubbleTicks: () => 1,
      handleAlways: false,
    });
    const out = small.setWindow(win(1000, 700, { availW: 900 }));
    expect(out).toContainEqual({ t: 'say', key: 'l04.hint.rope.s3' });
    const first = createLevel4({
      checkpoint: null,
      levelState: {},
      bubbleTicks: () => 1,
      handleAlways: false,
    });
    expect(first.setWindow(win(1000, 700, { fullscreen: true }))).toContainEqual({
      t: 'say',
      key: 'l04.hint.beam.s3',
    });
  });

  it('comes back from the saved state and from the fallback flag, without a bubble', () => {
    const saved = createLevel4({
      checkpoint: null,
      levelState: { handle: true },
      bubbleTicks: () => 1,
      handleAlways: false,
    });
    expect(saved.setWindow(win(1280)).some((e) => e.t === 'say')).toBe(false);
    expect(saved.view()?.level4?.handle.active).toBe(true);
    const always = createLevel4({
      checkpoint: null,
      levelState: null,
      bubbleTicks: () => 1,
      handleAlways: true,
    });
    expect(always.setWindow(win(1280)).some((e) => e.t === 'say')).toBe(false);
    expect(always.view()?.level4?.handle.active).toBe(true);
  });

  it('validates the saved state', () => {
    expect(validateL4State(null).handle).toBe(false);
    expect(validateL4State({ entered: true }).handle).toBe(false);
    expect(validateL4State({ handle: 'x' }).handle).toBe(false);
    expect(validateL4State({ handle: true }).handle).toBe(true);
  });
});

describe('checkpoint, approach lines and door guard', () => {
  it('saves C1 once, with handle false, when Pip passes the checkpoint', () => {
    const t = setup(760);
    t.skipIntro();
    walk(t, () => t.level.pip().x + 5 > (t.view()?.cp.x ?? 0) + 4);
    t.run(30);
    const saves = t.events.filter((e) => e.t === 'save');
    expect(saves).toEqual([{ t: 'save', checkpoint: 'c1', levelState: { handle: false } }]);
    expect(t.view()?.cp.active).toBe(true);
  });

  it('switches the hint step to rope only once Pip is past the beam', () => {
    const t = setup(760);
    t.skipIntro();
    const beam = t.view()?.beam;
    t.run(10, Action.Right);
    expect(t.events.some((e) => e.t === 'hint-step' && e.id === 'rope')).toBe(false);
    walk(t, () => t.level.pip().x > (beam?.x1 ?? 0) + 1);
    t.run(2);
    expect(t.events.filter((e) => e.t === 'hint-step' && e.id === 'rope')).toHaveLength(1);
  });

  it('says rope.01 once when approaching a slack rope, and then Pip falls', () => {
    const t = setup(1000, { checkpoint: 'c1', levelState: { handle: false } });
    expect(t.view()?.rope.tight).toBe(false);
    t.run(400, Action.Right);
    expect(says(t.events, 'l04.rope.01')).toBe(1);
    expect(says(t.events, 'l04.rope.02')).toBe(0);
    expect(t.events.some((e) => e.t === 'sfx' && e.key === 'sfx.hurt')).toBe(true);
  });

  it('ignores E away from the door', () => {
    const t = setup(1280, { checkpoint: 'c1', levelState: {} });
    t.run(5);
    const out = t.run(3, Action.Interact);
    expect(out.some((e) => e.t === 'dialogue' || e.t === 'complete' || e.t === 'hint-step')).toBe(false);
    expect(t.level.phase()).toBe('play');
    expect(t.level.entity('king')?.visible).toBe(false);
  });

  it('clamps the virtual width of the handle to 480..1400', () => {
    const t = setup(1280);
    t.skipIntro();
    t.level.setAid(true);
    t.level.setVirtualWidth(100);
    expect(t.view()?.handle.v).toBe(480);
    expect(t.level.entity('world')?.mode).toBe('narrow');
    t.level.setVirtualWidth(1000);
    expect(t.view()?.handle.v).toBe(1000);
    expect(t.level.entity('world')?.mode).toBe('normal');
  });
});

describe('console message on the width thresholds (GDD 9.2)', () => {
  const consoles = (e: readonly LevelEvent[]) => e.filter((x) => x.t === 'console');

  it('prints window.innerWidth when the mode changes, at most once every 2 s', () => {
    const t = setup(1280);
    t.skipIntro();
    t.run(10);
    const narrow = t.level.setWindow(win(700));
    expect(consoles(narrow)).toEqual([
      { t: 'console', key: 'console.l04', params: { n: 700 }, repeat: true },
    ]);
    t.run(5);
    expect(consoles(t.level.setWindow(win(1280)))).toEqual([]);
    t.run(130);
    expect(consoles(t.level.setWindow(win(700))).length).toBe(1);
  });
});
