/** Test-only hooks. Imported by main.ts only in the test build. */
import { Action } from '../core/input';
import type { App, TestOptions } from '../app';
import type { NoteId } from '../dom/ui/note';
import type { TextKey } from '../i18n/keys';
import type { Services } from '../services/types';
import { mountServicesDiag } from './diag-services';

type TestAction = 'left' | 'right' | 'jump' | 'interact' | 'up' | 'down' | 'restart' | 'eyes';

const ACTION_MASK: Readonly<Record<TestAction, number>> = {
  left: Action.Left,
  right: Action.Right,
  jump: Action.Jump,
  interact: Action.Interact,
  up: Action.Jump,
  down: Action.Interact,
  restart: Action.Restart,
  eyes: Action.Eyes,
};

const maskOf = (actions: readonly TestAction[]): number => actions.reduce((m, a) => m | ACTION_MASK[a], 0);

export function install(ctx: { services: Services }): 'diag' | 'game' {
  const diag = ctx.services.nav.params().get('diag');
  if (diag === 'services') {
    mountServicesDiag(ctx.services);
    return 'diag';
  }
  if (diag === 'sprites') {
    void import('./diag-sprites').then((m) => {
      m.mountSpritesDiag();
    });
    return 'diag';
  }
  return 'game';
}

/** Reads the test URL parameters (PIANO 2.2) and removes `level` and `checkpoint` from the address. */
export function readTestOptions(services: Services): TestOptions {
  const params = services.nav.params();
  const uint = (name: string): number | null => {
    const raw = params.get(name);
    if (raw === null || !/^\d+$/.test(raw)) return null;
    return Number(raw);
  };
  const lang = params.get('lang');
  const rawFactor = Number(params.get('hintScale'));
  const factor = rawFactor >= 0.01 && rawFactor <= 1 ? rawFactor : null;
  const level = uint('level');
  const options: TestOptions = {
    seed: uint('seed'),
    manual: params.get('manual') === '1',
    fast: params.get('fast') === '1',
    level: level !== null && level <= 10 ? level : null,
    checkpoint: params.get('checkpoint'),
    lang: lang === 'it' || lang === 'en' ? lang : null,
    hintFactor: factor,
    noFx: params.get('nofx') === '1',
  };
  if (params.has('level') || params.has('checkpoint')) {
    params.delete('level');
    params.delete('checkpoint');
    services.nav.replaceParams(params);
  }
  return options;
}

declare global {
  interface Window {
    __STILL_HERE_TEST__?: unknown;
  }
}

export function attach(app: App): void {
  const gs = app.gameState;
  const log: string[] = [];
  app.services.bus.subscribe((m) => {
    log.push(`bus:${m.type}`);
  });
  window.__STILL_HERE_TEST__ = {
    ready: () => app.ready(),
    state() {
      const save = gs.save();
      return {
        screen: gs.screen(),
        level: gs.level(),
        checkpoint: save.checkpoint,
        step: null,
        ending: save.ending,
        name: save.name,
        lang: save.lang,
        levelState: save.levelState,
        notesFound: [...save.notesFound],
        ghosts: save.ghosts.length,
        settings: save.settings,
        tick: app.ticks(),
        glitch: app.glitch(),
        tab: app.tabState(),
        audio: { ...app.audio(), muted: save.settings.muted },
        perf: { tickMsP95: 0, activeObjects: 0 },
      };
    },
    player() {
      if (gs.screen() !== 'level') return null;
      const p = app.room().pip();
      const where = app.room().where();
      return { x: p.x, y: p.y, vx: p.vx, vy: p.vy, onGround: p.grounded, where };
    },
    level8Texts: () => app.level8Texts(),
    entity(name: string) {
      if (gs.screen() !== 'level') return null;
      const own = app.room().entity(name);
      if (own) return own;
      const page = app.room().page();
      if (!page) return null;
      if (name === 'frame') return { cracks: page.cracks };
      if (name === 'counter') return { n: page.counter };
      if (name === 'link') return { ...page.link };
      return null;
    },
    step(ticks: number) {
      app.step(ticks);
    },
    hold(actions: TestAction[]) {
      app.setSimulatedMask(app.simulatedMask() | maskOf(actions));
    },
    release(actions?: TestAction[]) {
      app.setSimulatedMask(actions ? app.simulatedMask() & ~maskOf(actions) : 0);
    },
    dialogue: () => ({ key: app.dialogueKey(), open: app.dialogueKey() !== null }),
    advanceDialogue() {
      app.advanceDialogue();
    },
    /** Test-only: sets the player's name (the `?level` jump creates `Tester`). */
    setName(name: string) {
      gs.setName(name);
    },
    skipDialogues() {
      for (let i = 0; i < 200 && app.dialogueKey() !== null; i++) app.advanceDialogue();
    },
    /** Test-only dialogue: two lines of the level 1 twist, then the name window (F09). */
    openTestDialogue(withName: boolean) {
      app.openDialogue(['l01.twist.01', 'l01.twist.02']);
      if (withName)
        app.whenDialogueEnds(() => {
          app.askName();
        });
    },
    /** Test-only: bubble above Pip. */
    showBubble(key: string) {
      app.showBubble(key as TextKey);
    },
    /** Test-only: forces the glitch table of a level (or `menu`/`post`). */
    setGlitchLevel(ctx: number | 'menu' | 'post') {
      app.setGlitchContext(ctx);
    },
    triggerGlitch(t: 'turn' | 'resize' | 'arrive' | 'calm' | 'flash') {
      app.triggerGlitch(t);
    },
    hints: () => app.hints(),
    /** Test-only: starts the three level 1 hints as a step (real levels define their own). */
    startTestHints() {
      app.setHintStep({ id: 'flag', keys: ['l01.hint.s1', 'l01.hint.s2', 'l01.hint.s3'] });
    },
    pressHint() {
      app.showLastHint();
    },
    /** Test-only: opens a note of Marco. */
    openNote(id: string) {
      app.openNote(id as NoteId);
    },
    events: () => [...log, ...app.events()],
  };
}
