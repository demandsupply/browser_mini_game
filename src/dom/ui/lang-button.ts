import type { I18n, Lang } from '../../i18n/i18n';
import { el } from './dom';

/** "IT | EN" with the active language in bold (GDD 6.5); a click switches language everywhere. */
export function mountLangButton(host: HTMLElement, i18n: I18n): () => void {
  const render = (): void => {
    const current = i18n.getLang();
    const span = (lang: Lang): HTMLElement =>
      el('span', { class: lang === current ? 'lang-active' : 'lang-idle' }, lang.toUpperCase());
    const b = el(
      'button',
      {
        type: 'button',
        class: 'lang-toggle',
        testid: 'lang-toggle',
        'aria-label': i18n.t('ui.lang.toggle_label'),
        title: i18n.t('ui.lang.toggle_label'),
      },
      span('it'),
      ' | ',
      span('en'),
    );
    b.addEventListener('click', () => {
      i18n.setLang(i18n.getLang() === 'it' ? 'en' : 'it');
    });
    const hadFocus = host.contains(document.activeElement);
    host.textContent = '';
    host.append(b);
    if (hadFocus) b.focus();
  };
  render();
  return i18n.onLangChange(render);
}
