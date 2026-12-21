// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import type { PageView } from '../game/room';
import { createI18n } from '../i18n/i18n';
import en from '../i18n/en.json';
import it_ from '../i18n/it.json';
import { mountSite } from './site';

const view = (over: Partial<PageView> = {}): PageView => ({
  where: 'page',
  cracks: 3,
  canvasT: 1,
  siteAlpha: 1,
  pip: null,
  counter: 3,
  link: { armed: false, pulsePx: 1, shakeX: 0 },
  arrow: null,
  arrowOn: false,
  ...over,
});

function setup() {
  document.body.innerHTML = '';
  const siteLayer = document.createElement('div');
  const canvasHost = document.createElement('div');
  document.body.append(siteLayer, canvasHost);
  const i18n = createI18n({ dictionaries: { it: it_, en }, lang: 'it' });
  const onLinkClick = vi.fn();
  const site = mountSite({ siteLayer, canvasHost, i18n, onLinkClick });
  site.setVisible(true);
  return { siteLayer, canvasHost, i18n, onLinkClick, site };
}

const box = (layer: HTMLElement, id: string): HTMLElement => {
  const e = layer.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  if (!e) throw new Error(id);
  return e;
};

describe('site (GDD 8.2)', () => {
  it('places the boxes at the fixed coordinates with the visitor counter at 000003', () => {
    const { siteLayer } = setup();
    const e2 = box(siteLayer, 'site-e2');
    expect([e2.style.left, e2.style.top, e2.style.width, e2.style.height]).toEqual([
      '600px',
      '560px',
      '160px',
      '32px',
    ]);
    expect(e2.textContent).toContain('000003');
  });

  it('shows 000004 after the counter is touched, resizes the canvas and fades the site', () => {
    const { siteLayer, canvasHost, site } = setup();
    site.render(view({ counter: 4 }));
    expect(box(siteLayer, 'site-e2').textContent).toContain('000004');
    expect([
      canvasHost.style.left,
      canvasHost.style.top,
      canvasHost.style.width,
      canvasHost.style.height,
    ]).toEqual(['24px', '328px', '512px', '288px']);
    site.render(view({ canvasT: 0.5, siteAlpha: 0.5 }));
    expect(canvasHost.style.width).toBe('768px');
    expect(siteLayer.style.opacity).toBe('0.5');
    site.setVisible(false);
    expect(canvasHost.style.width).toBe('');
  });

  it('calls back on a click of the link and pulses and trembles it', () => {
    const { siteLayer, onLinkClick, site } = setup();
    box(siteLayer, 'l2-link').click();
    expect(onLinkClick).toHaveBeenCalledTimes(1);
    site.render(view({ link: { armed: true, pulsePx: 3, shakeX: -2 } }));
    expect(box(siteLayer, 'l2-link').style.outline).toContain('3px');
    expect(box(siteLayer, 'site-e8').style.transform).toBe('translateX(-2px)');
  });

  it('rewrites the texts on a language change; the link bar is plain text', () => {
    const { siteLayer, i18n } = setup();
    const nav = box(siteLayer, 'site-e7');
    expect(nav.textContent).toBe('Home | Download | Contatti');
    expect(nav.querySelector('a')).toBeNull();
    i18n.setLang('en');
    expect(nav.textContent).toBe('Home | Download | Contact');
    expect(box(siteLayer, 'l2-link').textContent).toBe('LEVEL 2 ->');
  });

  it('shows the help arrow only in the visible half of the blink', () => {
    const { siteLayer, site } = setup();
    site.render(view({ arrow: 'E3', arrowOn: true }));
    expect(box(siteLayer, 'site-arrow').hidden).toBe(false);
    site.render(view({ arrow: 'E3', arrowOn: false }));
    expect(box(siteLayer, 'site-arrow').hidden).toBe(true);
  });
});
