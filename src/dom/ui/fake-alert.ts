/** The fake system window of level 5 (GDD 8.5): a "2000" style box with a CSS "!" icon, OK and (optionally) Reload. */
import type { I18n } from '../../i18n/i18n';
import { button, el } from './dom';

export type AlertButton = 'ok' | 'reload';

export interface FakeAlert {
  /** Shows the window (`{reload}` says whether the second button is there) or removes it with `null`. */
  render(alert: { reload: boolean } | null): void;
  isOpen(): boolean;
  destroy(): void;
}

export interface FakeAlertDeps {
  layer: HTMLElement;
  i18n: I18n;
  onButton(b: AlertButton): void;
}

export function mountFakeAlert(deps: FakeAlertDeps): FakeAlert {
  const { i18n, layer } = deps;
  let state: { reload: boolean } | null = null;

  const title = el('div', { class: 'fake-alert-title' });
  const icon = el('div', { class: 'fake-alert-icon', 'aria-hidden': 'true' }, el('span', {}, '!'));
  const body = el('p', { class: 'fake-alert-body', testid: 'l5-alert-body' });
  const ok = button(
    'l5-alert-ok',
    '',
    () => {
      deps.onButton('ok');
    },
    'fake-alert-btn',
  );
  const reload = button(
    'l5-alert-reload',
    '',
    () => {
      deps.onButton('reload');
    },
    'fake-alert-btn',
  );
  const buttons = el('div', { class: 'fake-alert-buttons' }, ok, reload);
  const root = el(
    'section',
    { class: 'fake-alert', testid: 'l5-alert', role: 'alertdialog', 'aria-modal': 'true' },
    title,
    el('div', { class: 'fake-alert-main' }, icon, body),
    buttons,
  );
  root.hidden = true;
  layer.append(root);

  const texts = (): void => {
    title.textContent = i18n.t('l05.alert.title');
    body.textContent = i18n.t('l05.alert.body');
    ok.textContent = i18n.t('l05.alert.ok');
    reload.textContent = i18n.t('l05.alert.reload');
  };
  const offLang = i18n.onLangChange(texts);

  return {
    render(next) {
      const wasOpen = state !== null;
      state = next;
      root.hidden = next === null;
      reload.hidden = !next?.reload;
      if (next === null) return;
      texts();
      if (!wasOpen) ok.focus();
    },
    isOpen: () => state !== null,
    destroy() {
      offLang();
      root.remove();
    },
  };
}
