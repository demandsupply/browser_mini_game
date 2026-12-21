// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { createI18n } from '../i18n/i18n';
import en from '../i18n/en.json';
import it_ from '../i18n/it.json';
import { createFakeViewport } from '../services/viewport.fake';
import { computeScale, freeWidthLayout, isWindowTooSmall, mountStage } from './stage';

describe('stage scale (GDD 4.6)', () => {
  it('1280 x 800 -> 1.25; 768 x 480 -> 0.75; clamps to [0.75, 2]', () => {
    expect(computeScale(1280, 800)).toBe(1.25);
    expect(computeScale(768, 480)).toBe(0.75);
    expect(computeScale(400, 300)).toBe(0.75);
    expect(computeScale(4000, 3000)).toBe(2);
  });

  it('too small below 768 x 480 (480 wide in free-width levels)', () => {
    expect(isWindowTooSmall(700, 480)).toBe(true);
    expect(isWindowTooSmall(768, 480)).toBe(false);
    expect(isWindowTooSmall(900, 479)).toBe(true);
    expect(isWindowTooSmall(500, 480, true)).toBe(false);
    expect(isWindowTooSmall(470, 480, true)).toBe(true);
  });

  it('free width: W = 575 for 1150 x 640', () => {
    const l = freeWidthLayout(1150, 640);
    expect(l.worldWidth).toBe(575);
    expect(l.scale).toBe(1);
    expect(l.stageWidth).toBe(1150);
    expect(freeWidthLayout(1150, 2000).scale).toBe(1.25);
    expect(freeWidthLayout(1150, 100).scale).toBe(0.75);
  });
});

describe('mountStage', () => {
  const setup = (size = { w: 1280, h: 800 }) => {
    document.body.innerHTML = '<div id="stage"></div>';
    const root = document.querySelector<HTMLElement>('#stage');
    if (!root) throw new Error('no root');
    const viewport = createFakeViewport(size);
    const i18n = createI18n({ dictionaries: { it: it_, en }, lang: 'it' });
    return { root, viewport, i18n, stage: mountStage(root, viewport, i18n) };
  };

  it('scales and shows the header texts, following language changes', () => {
    const { root, i18n, stage } = setup();
    expect(stage.scale()).toBe(1.25);
    expect(root.style.transform).toContain('scale(1.25)');
    expect(root.textContent).toContain(it_['sito.header']);
    i18n.setLang('en');
    expect(root.textContent).toContain(en['sito.header']);
  });

  it('shows the overlay and notifies when the window shrinks, and hides it again', () => {
    const { viewport, stage } = setup();
    const seen: boolean[] = [];
    const off = stage.onTooSmall((s) => seen.push(s));
    const overlay = document.querySelector<HTMLElement>('[data-testid="small-overlay"]');
    expect(overlay?.hidden).toBe(true);
    viewport.resize(700, 480);
    expect(overlay?.hidden).toBe(false);
    expect(stage.isTooSmall()).toBe(true);
    expect(overlay?.textContent).toContain('768');
    stage.setFreeWidth(true);
    expect(overlay?.hidden).toBe(true);
    viewport.resize(470, 480);
    expect(overlay?.hidden).toBe(false);
    viewport.resize(1000, 600);
    expect(overlay?.hidden).toBe(true);
    expect(seen).toEqual([true, false, true, false]);
    off();
    viewport.resize(100, 100);
    expect(seen).toEqual([true, false, true, false]);
    stage.destroy();
    expect(document.querySelector('[data-testid="small-overlay"]')).toBeNull();
  });
});

describe('free width mode', () => {
  it('is as wide as the window and goes back to normal', () => {
    document.body.innerHTML = '<div id="stage"></div>';
    const root = document.querySelector<HTMLElement>('#stage');
    if (!root) throw new Error('no root');
    const viewport = createFakeViewport({ w: 760, h: 700 });
    const i18n = createI18n({ dictionaries: { it: it_, en }, lang: 'it' });
    const stage = mountStage(root, viewport, i18n);
    stage.setFreeWidth(true);
    expect(root.classList.contains('free')).toBe(true);
    expect(Number.parseFloat(root.style.width)).toBeCloseTo(694.857, 2);
    expect(stage.freeLayout()?.worldWidth).toBe(347);
    stage.setCanvasBox(694, 288);
    expect(stage.canvasFit()).toBe(0.5);
    stage.setFreeWidth(false);
    expect(root.classList.contains('free')).toBe(false);
    expect(root.style.width).toBe('');
    stage.setCanvasBox(1024, 576);
    expect(stage.canvasFit()).toBe(1);
  });
});
