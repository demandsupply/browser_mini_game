// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import en from '../../i18n/en.json';
import it_ from '../../i18n/it.json';
import { createI18n } from '../../i18n/i18n';
import { mountFakeAlert, type AlertButton } from './fake-alert';

function setup() {
  const layer = document.createElement('div');
  document.body.append(layer);
  const i18n = createI18n({ dictionaries: { it: it_, en }, lang: 'it', strict: true });
  const pressed: AlertButton[] = [];
  const alert = mountFakeAlert({ layer, i18n, onButton: (b) => pressed.push(b) });
  const q = (id: string): HTMLElement | null => layer.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  return { layer, i18n, alert, pressed, q };
}

describe('fake alert', () => {
  it('opens with the Italian texts, only OK and the focus on OK', () => {
    const { alert, q } = setup();
    alert.render({ reload: false });
    expect(alert.isOpen()).toBe(true);
    expect(q('l5-alert')?.hidden).toBe(false);
    expect(q('l5-alert')?.textContent).toContain('Attenzione');
    expect(q('l5-alert-body')?.textContent).toBe(
      'Ricaricare la pagina cancellerà tutti i tuoi progressi. NON ricaricare la pagina.',
    );
    expect(q('l5-alert-ok')?.textContent).toBe('OK');
    expect(q('l5-alert-reload')?.hidden).toBe(true);
    expect(document.activeElement).toBe(q('l5-alert-ok'));
  });

  it('OK and Reload report their button', () => {
    const { alert, q, pressed } = setup();
    alert.render({ reload: true });
    q('l5-alert-ok')?.click();
    expect(q('l5-alert-reload')?.hidden).toBe(false);
    q('l5-alert-reload')?.click();
    expect(pressed).toEqual(['ok', 'reload']);
  });

  it('render(null) hides the window; a language change rewrites the texts', () => {
    const { alert, q, i18n } = setup();
    alert.render({ reload: true });
    i18n.setLang('en');
    expect(q('l5-alert-ok')?.textContent).toBe('OK');
    expect(q('l5-alert-reload')?.textContent).toBe('Reload');
    expect(q('l5-alert')?.textContent).toContain('Warning');
    alert.render(null);
    expect(alert.isOpen()).toBe(false);
    expect(q('l5-alert')?.hidden).toBe(true);
  });
});
