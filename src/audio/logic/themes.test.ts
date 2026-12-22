import { describe, expect, it } from 'vitest';
import { barBeats, parseVoice } from './notation';
import { SFX_DEFS, SFX_KEYS } from './sfx-defs';
import { THEMES, TICKET_THEME, themeForLevel, vibratoCentsForLevel } from './themes';

describe('themes', () => {
  for (const theme of [...Object.values(THEMES), TICKET_THEME]) {
    it(`${theme.id} (${String(theme.bpm)} BPM): every bar of every voice is a full 4/4 bar`, () => {
      for (const v of theme.voices) {
        for (const beats of barBeats(v.notes)) expect(beats, `${theme.id}/${v.name}`).toBeCloseTo(4, 9);
      }
    });
  }

  it('T1 has 8 bars of melody and 8 of bass', () => {
    const t1 = THEMES.T1;
    expect(barBeats(t1.voices[0]?.notes ?? '')).toHaveLength(8);
    expect(barBeats(t1.voices[1]?.notes ?? '')).toHaveLength(8);
    expect(t1.bpm).toBe(140);
  });

  it('tempos follow GDD 5.4', () => {
    expect(Object.values(THEMES).map((t) => t.bpm)).toEqual([140, 110, 80, 72, 120, 90, 60]);
  });

  it('T3 lead only plays in bars 3 and 4 of 8', () => {
    const lead = THEMES.T3.voices.find((v) => v.name === 'lead');
    const bars = (lead?.notes ?? '').split('|');
    expect(bars).toHaveLength(8);
    bars.forEach((b, i) => {
      expect(parseVoice(b).events.some((e) => !e.rest)).toBe(i === 2 || i === 3);
    });
  });

  it('T5 snare roll is three triplet hits on the 4th beat every 2 bars', () => {
    const roll = parseVoice(THEMES.T5.voices.find((v) => v.name === 'roll')?.notes ?? '');
    const hits = roll.events.filter((e) => e.hit);
    expect(hits).toHaveLength(3);
    expect(hits[0]?.start).toBeCloseTo(7, 5);
    expect(roll.beats).toBeCloseTo(8, 9);
  });

  it('T6 melody is bars 1-4 of T1 at half speed', () => {
    const m = THEMES.T6.voices.find((v) => v.name === 'melody');
    expect(m?.timeScale).toBe(2);
    expect(barBeats(m?.notes ?? '')).toHaveLength(4);
  });

  it('T5M is T5 in D major at 90 BPM (F -> F#, Bb -> B, C -> C#)', () => {
    const bass = THEMES.T5M.voices.find((v) => v.name === 'bass');
    const lead = THEMES.T5M.voices.find((v) => v.name === 'lead');
    expect(THEMES.T5M.bpm).toBe(90);
    expect(bass?.notes.split(' | ')[3]).toBe('B1e B1e F#2e B1e C#2e C#2e G2e C#2e');
    expect(lead?.notes).toBe('D4q F#4q A4q D5q | C#5q. B4e A4h | G4q B4q D5q G5q | F#5h E5h');
    expect(THEMES.T5M.voices.find((v) => v.name === 'kick')).toEqual(
      THEMES.T5.voices.find((v) => v.name === 'kick'),
    );
  });

  it('maps levels to themes and vibrato depths', () => {
    expect([1, 2, 4, 5, 7, 8, 9, 10].map(themeForLevel)).toEqual([
      'T1',
      'T2',
      'T2',
      'T3',
      'T3',
      'T4',
      'T5',
      'T6',
    ]);
    expect([1, 2, 3, 4].map(vibratoCentsForLevel)).toEqual([0, 8, 15, 25]);
  });
});

describe('sfx definitions', () => {
  it('has every effect of GDD 5.5', () => {
    for (const k of [
      'jump',
      'land',
      'coin',
      'stomp',
      'hurt',
      'blip.pip',
      'blip.bullone',
      'blip.sistema',
      'type',
      'glitch',
      'door',
      'locked',
      'key',
      'beep',
      'whoosh',
      'crack',
      'collapse',
      'plate',
      'toggle',
      'bolt',
      'reset_fail',
      'ghost',
      'note',
      'ui',
    ]) {
      expect(SFX_KEYS).toContain(`sfx.${k}`);
    }
  });
  it('every part has positive duration and gain', () => {
    for (const key of SFX_KEYS) {
      for (const p of SFX_DEFS[key]) {
        expect(p.dur).toBeGreaterThan(0);
        expect(p.gain).toBeGreaterThan(0);
      }
    }
  });
});
