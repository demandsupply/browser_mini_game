/** The huge countdown of level 9, room 4 (GDD 8.9): a DOM number with, as an aid, the reload button below it. */
import type { I18n } from '../../i18n/i18n';
import { button, el } from './dom';

export interface Countdown {
  /** Shows the number (and the button, if asked) or removes everything with `null`. */
  render(c: { n: number; button: boolean } | null): void;
  destroy(): void;
}

export interface CountdownDeps {
  layer: HTMLElement;
  i18n: I18n;
  onReload(): void;
}

export function mountCountdown(deps: CountdownDeps): Countdown {
  const number = el('div', { class: 'l9-countdown-n', testid: 'l9-countdown' });
  const reload = button(
    'l9-reload',
    '',
    () => {
      deps.onReload();
    },
    'btn',
  );
  const root = el('div', { class: 'l9-countdown' }, number, reload);
  root.hidden = true;
  deps.layer.append(root);
  const texts = (): void => {
    reload.textContent = deps.i18n.t('l05.alert.reload');
  };
  texts();
  const offLang = deps.i18n.onLangChange(texts);
  return {
    render(c) {
      root.hidden = c === null;
      if (c === null) return;
      number.textContent = String(c.n);
      reload.hidden = !c.button;
    },
    destroy() {
      offLang();
      root.remove();
    },
  };
}
