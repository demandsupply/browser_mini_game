/** Web Audio implementation of the engine (GDD 5): everything is synthesised, no audio files. */
import { AUDIO_DEFAULTS } from '../config';
import { createRng } from '../core/rng';
import type { AudioEngine, AudioState, ScheduledNote, SfxOptions } from './engine';
import { SFX_DEFS, type SfxKey, type SfxPart, type Wave } from './logic/sfx-defs';
import type { Instrument } from './logic/themes';

/** GDD 5.1: limiter on the master. */
const LIMITER = { threshold: -10, ratio: 12 } as const;
/** GDD 5.2: the noise buffer is white noise of 1 s generated with a fixed seed. */
const NOISE_SEED = 1;
const NOISE_SECONDS = 1;
const CRUSH_GROUP = 8;

interface Env {
  a: number;
  d: number;
  s: number;
  r: number;
  gain: number;
}

const ENVELOPES: Readonly<Record<'square' | 'triangle' | 'pad' | 'bell' | 'piano', Env>> = {
  square: { a: 0.005, d: 0.08, s: 0.6, r: 0.06, gain: 0.18 },
  triangle: { a: 0.005, d: 0, s: 1, r: 0.04, gain: 0.3 },
  pad: { a: 0.4, d: 0, s: 1, r: 0.8, gain: 0.08 },
  bell: { a: 0.002, d: 0.6, s: 0, r: 0.05, gain: 0.2 },
  piano: { a: 0.003, d: 0.4, s: 0.25, r: 0.3, gain: 0.22 },
};

const DRUMS: Readonly<Record<'kick' | 'hat' | 'snare', { filter: BiquadFilterType; freq: number }>> = {
  kick: { filter: 'lowpass', freq: 200 },
  hat: { filter: 'highpass', freq: 1000 },
  snare: { filter: 'bandpass', freq: 1800 },
};
const DRUM_GAIN = 0.25;

function isDrum(i: Instrument): i is 'kick' | 'hat' | 'snare' {
  return i === 'kick' || i === 'hat' || i === 'snare';
}

export function createWebAudioEngine(factory: () => AudioContext = () => new AudioContext()): AudioEngine {
  let ctx: AudioContext | null = null;
  let master: GainNode;
  let music: GainNode;
  let sfxBus: GainNode;
  let noise: AudioBuffer;
  let crushed: AudioBuffer;
  let musicVol: number = AUDIO_DEFAULTS.music;
  let sfxVol: number = AUDIO_DEFAULTS.sfx;
  let masterTarget = 1;

  const build = (c: AudioContext): void => {
    const limiter = c.createDynamicsCompressor();
    limiter.threshold.value = LIMITER.threshold;
    limiter.ratio.value = LIMITER.ratio;
    master = c.createGain();
    music = c.createGain();
    sfxBus = c.createGain();
    music.gain.value = musicVol;
    sfxBus.gain.value = sfxVol;
    master.gain.value = masterTarget;
    music.connect(master);
    sfxBus.connect(master);
    master.connect(limiter);
    limiter.connect(c.destination);
    const len = Math.floor(c.sampleRate * NOISE_SECONDS);
    noise = c.createBuffer(1, len, c.sampleRate);
    crushed = c.createBuffer(1, len, c.sampleRate);
    const rng = createRng(NOISE_SEED);
    const data = noise.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = rng.next() * 2 - 1;
    const crushedData = crushed.getChannelData(0);
    for (let i = 0; i < len; i++) crushedData[i] = data[i - (i % CRUSH_GROUP)] ?? 0;
  };

  const envelope = (c: AudioContext, env: Env, start: number, dur: number, gain: number): GainNode => {
    const g = c.createGain();
    const peak = env.gain * gain;
    const sustain = peak * env.s;
    const end = start + Math.max(dur, env.a + env.d);
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(peak, start + env.a);
    if (env.d > 0) g.gain.linearRampToValueAtTime(sustain, start + env.a + env.d);
    g.gain.setValueAtTime(sustain, end);
    g.gain.linearRampToValueAtTime(0, end + env.r);
    return g;
  };

  const osc = (
    c: AudioContext,
    wave: OscillatorType,
    freq: number,
    detune: number,
    start: number,
    stop: number,
    vibrato: { hz: number; cents: number } | null,
  ): OscillatorNode => {
    const o = c.createOscillator();
    o.type = wave;
    o.frequency.value = freq;
    o.detune.value = detune;
    if (vibrato) {
      const lfo = c.createOscillator();
      const depth = c.createGain();
      lfo.frequency.value = vibrato.hz;
      depth.gain.value = vibrato.cents;
      lfo.connect(depth);
      depth.connect(o.detune);
      lfo.start(start);
      lfo.stop(stop);
    }
    o.start(start);
    o.stop(stop);
    return o;
  };

  const noiseHit = (
    c: AudioContext,
    out: AudioNode,
    buf: AudioBuffer,
    filter: BiquadFilterType,
    freq: number,
    freqTo: number | undefined,
    start: number,
    dur: number,
    gain: number,
  ): void => {
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = filter;
    f.frequency.setValueAtTime(freq, start);
    if (freqTo !== undefined) f.frequency.exponentialRampToValueAtTime(freqTo, start + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(gain, start + 0.001);
    g.gain.linearRampToValueAtTime(0, start + Math.max(dur, 0.002));
    src.connect(f);
    f.connect(g);
    g.connect(out);
    src.start(start);
    src.stop(start + Math.max(dur, 0.002) + 0.01);
  };

  const playNote = (c: AudioContext, n: ScheduledNote): void => {
    const start = Math.max(n.start, c.currentTime);
    if (isDrum(n.inst)) {
      const d = DRUMS[n.inst];
      noiseHit(c, music, noise, d.filter, d.freq, undefined, start, 0.051, DRUM_GAIN * n.gain);
      return;
    }
    const env = ENVELOPES[n.inst];
    const g = envelope(c, env, start, n.dur, n.gain);
    const stop = start + Math.max(n.dur, env.a + env.d) + env.r + 0.02;
    g.connect(music);
    const add = (wave: OscillatorType, freq: number, detune: number, level: number): void => {
      const o = osc(c, wave, freq, n.detune + detune, start, stop, n.vibrato);
      if (level === 1) {
        o.connect(g);
      } else {
        const lg = c.createGain();
        lg.gain.value = level;
        o.connect(lg);
        lg.connect(g);
      }
    };
    switch (n.inst) {
      case 'square':
        add('square', n.freq, 0, 1);
        break;
      case 'triangle':
        add('triangle', n.freq, 0, 1);
        break;
      case 'bell':
        add('sine', n.freq, 0, 1);
        add('sine', n.freq * 2, 0, 0.3);
        break;
      case 'piano':
        add('triangle', n.freq, 0, 1);
        add('sine', n.freq * 2, 0, 0.2);
        break;
      case 'pad': {
        // Two detuned sawtooth through a 900 Hz low-pass.
        const lp = c.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 900;
        g.disconnect();
        g.connect(lp);
        lp.connect(music);
        add('sawtooth', n.freq, 7, 1);
        add('sawtooth', n.freq, -7, 1);
        break;
      }
    }
  };

  const playPart = (c: AudioContext, p: SfxPart, t0: number, detune: number): void => {
    const start = t0 + p.at;
    if (p.kind === 'noise') {
      noiseHit(c, sfxBus, p.crush ? crushed : noise, p.filter, p.freq, p.freqTo, start, p.dur, p.gain);
      return;
    }
    if (p.kind === 'bell') {
      const env = { ...ENVELOPES.bell, d: p.dur, gain: p.gain };
      const g = envelope(c, env, start, 0, 1);
      g.connect(sfxBus);
      for (const [mult, level] of [
        [1, 1],
        [2, 0.3],
      ] as const) {
        const o = osc(c, 'sine', p.freq * mult, detune, start, start + p.dur + 0.1, null);
        const lg = c.createGain();
        lg.gain.value = level;
        o.connect(lg);
        lg.connect(g);
      }
      return;
    }
    const wave: Wave = p.wave;
    const o = osc(c, wave, p.from, detune, start, start + p.dur + 0.02, p.vibrato ?? null);
    if (p.to !== undefined) o.frequency.exponentialRampToValueAtTime(p.to, start + p.dur);
    const g = c.createGain();
    g.gain.setValueAtTime(p.gain, start);
    if (p.decay === true) g.gain.exponentialRampToValueAtTime(0.0001, start + p.dur);
    else g.gain.setValueAtTime(p.gain, start + p.dur - 0.005);
    g.gain.linearRampToValueAtTime(0, start + p.dur);
    o.connect(g);
    g.connect(sfxBus);
  };

  return {
    state(): AudioState {
      return ctx ? (ctx.state === 'interrupted' ? 'suspended' : ctx.state) : 'none';
    },
    currentTime: () => ctx?.currentTime ?? 0,
    unlock() {
      if (!ctx) {
        ctx = factory();
        build(ctx);
      }
      if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
    },
    note(n) {
      if (ctx) playNote(ctx, n);
    },
    sfx(key: SfxKey, opts?: SfxOptions) {
      if (!ctx) return;
      const t0 = Math.max(opts?.at ?? 0, ctx.currentTime);
      for (const p of SFX_DEFS[key]) playPart(ctx, p, t0, opts?.detune ?? 0);
    },
    setMusicVolume(v) {
      musicVol = v;
      if (ctx) music.gain.setTargetAtTime(v, ctx.currentTime, 0.01);
    },
    setSfxVolume(v) {
      sfxVol = v;
      if (ctx) sfxBus.gain.setTargetAtTime(v, ctx.currentTime, 0.01);
    },
    setMaster(target, fadeSeconds) {
      masterTarget = target;
      if (!ctx) return;
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(master.gain.value, now);
      master.gain.linearRampToValueAtTime(target, now + fadeSeconds);
    },
    close() {
      if (ctx) void ctx.close().catch(() => undefined);
    },
  };
}
