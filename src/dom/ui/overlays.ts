/** Common overlays outside the panel stack (GDD 7.4, 7.5): duplicate tab, iframe, storage warning. */
import type { Leader, LeaderState } from '../../core/tabs/leader';
import type { I18n } from '../../i18n/i18n';
import type { Services } from '../../services/types';
import { button, el } from './dom';

export interface Overlays {
  /** Shows or hides the iframe overlay. */
  setFramed(on: boolean): void;
  /** Shows the storage warning once. */
  warnStorage(): void;
  destroy(): void;
}

export function mountOverlays(deps: { i18n: I18n; services: Services; leader: Leader }): Overlays {
  const { i18n, services, leader } = deps;
  const t = i18n.t.bind(i18n);

  const dup = el('div', { class: 'cover-overlay', testid: 'dup-overlay', role: 'alertdialog' });
  dup.hidden = true;
  const iframe = el('div', { class: 'cover-overlay', testid: 'iframe-overlay', role: 'alert' });
  iframe.hidden = true;
  const warning = el('div', { class: 'storage-warning', testid: 'storage-warning', role: 'status' });
  warning.hidden = true;
  document.body.append(dup, iframe, warning);

  let framed = false;
  let warned = false;

  const renderDup = (): void => {
    const s: LeaderState = leader.state();
    const show = s === 'duplicate' || s === 'moved';
    dup.hidden = !show;
    dup.textContent = '';
    if (!show) return;
    dup.append(
      el('h2', {}, t('ui.dup.title')),
      el('p', {}, t(s === 'moved' ? 'ui.dup.moved' : 'ui.dup.body')),
      button('dup-here', t('ui.dup.here'), () => {
        leader.claimHere();
      }),
    );
    dup.querySelector('button')?.focus();
  };

  const renderIframe = (): void => {
    iframe.hidden = !framed;
    iframe.textContent = '';
    if (!framed) return;
    const link = el(
      'a',
      { class: 'btn', testid: 'iframe-link', target: '_blank', rel: 'noopener' },
      t('sys.iframe.link'),
    );
    link.href = services.nav.href();
    iframe.append(el('p', {}, t('sys.iframe.01')), link);
  };

  const renderWarning = (): void => {
    warning.textContent = warned ? t('ui.storage.warning') : '';
    warning.hidden = !warned;
  };

  // A click on the duplicate overlay counts as the player looking at this tab (GDD 8.6).
  const onPointer = (): void => {
    services.bus.post({ type: 'looking', t: services.clock.now(), from: services.bus.tabId });
  };
  dup.addEventListener('pointerdown', onPointer);
  warning.addEventListener('pointerdown', () => {
    warned = true;
    warning.hidden = true;
  });

  const offLeader = leader.onChange(renderDup);
  const offLang = i18n.onLangChange(() => {
    renderDup();
    renderIframe();
    renderWarning();
  });
  renderDup();

  return {
    setFramed(on) {
      framed = on;
      renderIframe();
    },
    warnStorage() {
      if (warned) return;
      warned = true;
      renderWarning();
    },
    destroy() {
      offLeader();
      offLang();
      dup.remove();
      iframe.remove();
      warning.remove();
    },
  };
}
