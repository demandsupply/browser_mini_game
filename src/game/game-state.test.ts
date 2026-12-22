import { describe, expect, it } from 'vitest';
import { createSaveStore, type LoadStatus } from '../core/save/store';
import { defaultSave } from '../core/save/schema';
import { createFakeStorage } from '../services/storage.fake';
import type { NavType } from '../services/types';
import {
  applyClosedEnding,
  createGameState,
  initialScreen,
  saveHasProgress,
  type GameStateOptions,
} from './game-state';

function make(over: Partial<GameStateOptions> = {}, kv = createFakeStorage()) {
  const store = createSaveStore(kv);
  const loaded = store.load(7, 1000);
  const opts: GameStateOptions = {
    store,
    save: loaded.save,
    status: loaded.status,
    navType: 'navigate',
    touchOnly: false,
    framed: false,
    ...over,
  };
  return { gs: createGameState(opts), store, kv, opts };
}

describe('initial screen', () => {
  const base = (status: LoadStatus, navType: NavType | null = 'navigate') => ({
    store: createSaveStore(createFakeStorage()),
    save: defaultSave(1, 0),
    status,
    navType,
    touchOnly: false,
    framed: false,
  });

  it('first launch: language; corrupt save: language again', () => {
    expect(initialScreen(base('missing'))).toBe('lang');
    expect(initialScreen(base('corrupt'))).toBe('lang');
  });
  it('language known but warning not acknowledged: warning', () => {
    expect(initialScreen(base('ok'))).toBe('photo');
  });
  it('onboarding done: title; reload with progress: level; finished: post; touch: mobile', () => {
    const o = base('ok', 'reload');
    o.save = { ...o.save, photosensitivityAck: true };
    expect(initialScreen(o)).toBe('title');
    o.save = { ...o.save, level: 3 };
    expect(initialScreen(o)).toBe('level');
    expect(initialScreen({ ...o, navType: 'navigate' })).toBe('title');
    expect(initialScreen({ ...o, navType: null })).toBe('title');
    o.save = { ...o.save, ending: 'done' };
    expect(initialScreen(o)).toBe('post');
    expect(initialScreen({ ...o, touchOnly: true })).toBe('mobile');
  });
});

describe('progress', () => {
  it('detects a game in progress', () => {
    const s = defaultSave(1, 0);
    expect(saveHasProgress(s)).toBe(false);
    expect(saveHasProgress({ ...s, checkpoint: 'c1' })).toBe(true);
    expect(saveHasProgress({ ...s, name: 'A' })).toBe(true);
    expect(saveHasProgress({ ...s, notesFound: ['n1'] })).toBe(true);
    expect(saveHasProgress({ ...s, stats: { ...s.stats, playMs: 5 } })).toBe(true);
    expect(saveHasProgress({ ...s, level: 2 })).toBe(true);
    expect(saveHasProgress({ ...s, level: 2, ending: 'done' })).toBe(false);
  });
});

describe('onboarding transitions', () => {
  it('language then warning then title, persisted', () => {
    const { gs, kv, store } = make();
    expect(gs.screen()).toBe('lang');
    const seen: string[] = [];
    gs.changes.on((c) => seen.push(c.screen));
    gs.chooseLang('en');
    expect(gs.screen()).toBe('photo');
    gs.acknowledgePhoto(true);
    gs.goto('title');
    expect(seen).toEqual(['photo', 'title']);
    expect(gs.save().settings.reduceGlitch).toBe(true);
    const again = store.load(1, 1);
    expect(again.status).toBe('ok');
    expect(again.save.lang).toBe('en');
    expect(again.save.photosensitivityAck).toBe(true);
    expect(kv.get('still-here.save.v1')).not.toBeNull();
  });

  it('"continue" does not turn reduce glitches off, and a later choice language keeps the next step', () => {
    const { gs } = make();
    gs.acknowledgePhoto(true);
    gs.acknowledgePhoto(false);
    expect(gs.save().settings.reduceGlitch).toBe(true);
    gs.chooseLang('it');
    expect(gs.screen()).toBe('title');
  });

  it('choosing the language after the game is finished goes to the post-game', () => {
    const { gs } = make();
    gs.jumpTo(1, null, 'it', 1, 1);
    gs.goto('lang');
    expect(gs.level()).toBeNull();
  });

  it('mobile gate: "try anyway" continues with the onboarding', () => {
    const { gs } = make({ touchOnly: true });
    expect(gs.screen()).toBe('mobile');
    gs.dismissMobile();
    expect(gs.screen()).toBe('lang');
    gs.dismissMobile();
    expect(gs.screen()).toBe('lang');
  });

  it('mobile gate with a complete save goes to the title', () => {
    const kv = createFakeStorage();
    const first = make({}, kv);
    first.gs.chooseLang('it');
    first.gs.acknowledgePhoto(false);
    const second = make({ touchOnly: true }, kv);
    second.gs.dismissMobile();
    expect(second.gs.screen()).toBe('title');
  });

  it('framed pages show the iframe screen', () => {
    expect(make({ framed: true }).gs.screen()).toBe('iframe');
  });
});

describe('settings and games', () => {
  it('settings and language are saved immediately', () => {
    const { gs, store } = make();
    gs.updateSettings({ music: 0.2, muted: true });
    gs.setLang('en');
    gs.setLang('en');
    const s = store.load(1, 1).save;
    expect(s.settings.music).toBe(0.2);
    expect(s.settings.muted).toBe(true);
    expect(s.lang).toBe('en');
  });

  it('new game keeps language, warning and settings and resets the rest', () => {
    const { gs } = make();
    gs.jumpTo(5, 'c2', 'en', 3, 10);
    gs.acknowledgePhoto(true);
    gs.newGame(99, 500);
    const s = gs.save();
    expect(s.level).toBe(1);
    expect(s.checkpoint).toBeNull();
    expect(s.name).toBeNull();
    expect(s.seed).toBe(99);
    expect(s.lang).toBe('en');
    expect(s.photosensitivityAck).toBe(true);
    expect(s.settings.reduceGlitch).toBe(true);
    expect(gs.screen()).toBe('level');
    expect(gs.level()).toBe(1);
    expect(gs.hasProgress()).toBe(true);
  });

  it('continue and back to title', () => {
    const { gs } = make();
    gs.jumpTo(4, 'c1', 'it', 1, 1);
    gs.toTitle();
    expect(gs.screen()).toBe('title');
    expect(gs.level()).toBeNull();
    gs.continueGame();
    expect(gs.level()).toBe(4);
    expect(gs.save().checkpoint).toBe('c1');
    expect(gs.save().name).toBe('Tester');
  });

  it('jump to level 0 (test room) saves level 1 and reports level 0', () => {
    const { gs } = make();
    gs.jumpTo(0, null, 'it', 1, 1);
    expect(gs.level()).toBe(0);
    expect(gs.save().level).toBe(1);
  });

  it('saves level 2 progress with a null checkpoint and persists it', () => {
    const { gs, store } = make();
    gs.jumpTo(2, 'page', 'it', 1, 1);
    gs.saveCheckpoint(null, { cracks: 1, counterTouched: false });
    expect(gs.save().checkpoint).toBeNull();
    expect(gs.save().levelState).toEqual({ cracks: 1, counterTouched: false });
    expect(store.load(1, 2).save.levelState).toEqual({ cracks: 1, counterTouched: false });
  });
});

describe('reload counter', () => {
  it('countReload raises stats.reloads and writes the store', () => {
    const { gs, store } = make();
    gs.jumpTo(5, null, 'it', 1, 1);
    expect(gs.save().stats.reloads).toBe(0);
    gs.countReload();
    expect(gs.save().stats.reloads).toBe(1);
    expect(store.load(1, 1).save.stats.reloads).toBe(1);
  });
});

describe('saveCheckpoint with ghosts', () => {
  const g1 = { cycle: 1, ticks: 3, rle: [[2, 3]] as [number, number][] };
  const g2 = { cycle: 2, ticks: 2, rle: [[0, 2]] as [number, number][] };

  it('replaces the ghosts when given, keeps them when omitted', () => {
    const { gs, store } = make();
    gs.jumpTo(7, null, 'it', 1, 1);
    gs.saveCheckpoint('cycle', { cycle: 1, guided: false }, [g1]);
    expect(gs.save().ghosts).toEqual([g1]);
    gs.saveCheckpoint('cycle', { cycle: 1, guided: false });
    expect(gs.save().ghosts).toEqual([g1]);
    gs.saveCheckpoint('cycle', { cycle: 2, guided: false }, [g1, g2]);
    expect(gs.save().ghosts).toEqual([g1, g2]);
    gs.saveCheckpoint('cycle', { cycle: 3, guided: true }, []);
    expect(gs.save().ghosts).toEqual([]);
    expect(store.load(1, 1).save.checkpoint).toBe('cycle');
  });

  it('stores a deep copy, so later mutation of the input does not leak in', () => {
    const { gs } = make();
    gs.jumpTo(7, null, 'it', 1, 1);
    const src = [{ cycle: 1, ticks: 3, rle: [[2, 3]] as [number, number][] }];
    gs.saveCheckpoint('cycle', { cycle: 1, guided: false }, src);
    src[0]?.rle.push([0, 9]);
    expect(gs.save().ghosts[0]?.rle).toEqual([[2, 3]]);
  });
});

describe('ending (level 10)', () => {
  const armed = (s = defaultSave(1, 0)) => ({
    ...s,
    photosensitivityAck: true,
    level: 10 as const,
    ending: 'armed' as const,
  });

  it('applyClosedEnding writes done and counts the completion once', () => {
    const kv = createFakeStorage();
    const store = createSaveStore(kv);
    const done = applyClosedEnding(store, armed());
    expect(done.ending).toBe('done');
    expect(store.load(1, 0).save.ending).toBe('done');
    expect(store.loadMeta()).toEqual({ completions: 1 });
    applyClosedEnding(store, armed());
    expect(store.loadMeta()).toEqual({ completions: 2 });
  });
  it('an armed save resumes the level, a done save goes to the post-game', () => {
    const o = { ...make().opts, status: 'ok' as const, navType: 'reload' as const, save: armed() };
    expect(initialScreen(o)).toBe('level');
    expect(initialScreen({ ...o, save: { ...o.save, ending: 'done' } })).toBe('post');
  });
  it('progress: armed has Continue, done does not', () => {
    expect(saveHasProgress(armed())).toBe(true);
    expect(saveHasProgress({ ...armed(), ending: 'done' })).toBe(false);
  });
  it('armEnding is a single write with checkpoint, talk and ending', () => {
    const { gs, kv } = make();
    gs.jumpTo(10, null, 'it', 1, 0);
    let writes = 0;
    const set = kv.set.bind(kv);
    kv.set = (k, v) => {
      writes++;
      return set(k, v);
    };
    gs.armEnding();
    expect(writes).toBe(1);
    expect(gs.save()).toMatchObject({ checkpoint: 'armed', ending: 'armed', levelState: { talk: true } });
  });
  it('jumpTo sets the ending coherently', () => {
    const { gs } = make();
    gs.jumpTo(10, 'armed', 'it', 1, 0);
    expect(gs.save().ending).toBe('armed');
    gs.jumpTo(10, null, 'it', 1, 0);
    expect(gs.save().ending).toBe('none');
  });
  it('done always wins over armed, but none overwrites done', () => {
    const { gs, store } = make();
    gs.jumpTo(10, 'armed', 'it', 1, 0);
    store.write({ ...gs.save(), ending: 'done' });
    gs.armEnding();
    expect(store.load(1, 0).save.ending).toBe('done');
    gs.jumpTo(10, null, 'it', 1, 0);
    expect(store.load(1, 0).save.ending).toBe('none');
  });
});
