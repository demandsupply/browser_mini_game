/** Fake audio engine: records what would be played, with a controllable clock. */
import type { AudioEngine, AudioState, ScheduledNote, SfxOptions } from './engine';
import type { SfxKey } from './logic/sfx-defs';

export interface FakeAudioEngine extends AudioEngine {
  readonly notes: ScheduledNote[];
  readonly sfxPlayed: { key: SfxKey; opts: SfxOptions | undefined }[];
  readonly volumes: { music: number; sfx: number };
  readonly master: { target: number; fade: number };
  unlockCalls(): number;
  setTime(t: number): void;
  setState(s: AudioState): void;
}

export function createFakeAudio(): FakeAudioEngine {
  let time = 0;
  let state: AudioState = 'none';
  let unlocks = 0;
  const notes: ScheduledNote[] = [];
  const sfxPlayed: { key: SfxKey; opts: SfxOptions | undefined }[] = [];
  const volumes = { music: 1, sfx: 1 };
  const master = { target: 1, fade: 0 };
  return {
    notes,
    sfxPlayed,
    volumes,
    master,
    state: () => state,
    currentTime: () => time,
    unlock() {
      unlocks++;
      state = 'running';
    },
    unlockCalls: () => unlocks,
    note(n) {
      notes.push(n);
    },
    sfx(key, opts) {
      sfxPlayed.push({ key, opts });
    },
    setMusicVolume(v) {
      volumes.music = v;
    },
    setSfxVolume(v) {
      volumes.sfx = v;
    },
    setMaster(target, fade) {
      master.target = target;
      master.fade = fade;
    },
    close() {
      state = 'closed';
    },
    setTime(t) {
      time = t;
    },
    setState(s) {
      state = s;
    },
  };
}
