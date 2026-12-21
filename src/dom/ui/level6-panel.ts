/** DOM of level 6 (GDD 8.6): the link to the other half, the single-tab button and the status text. */
import type { I18n } from '../../i18n/i18n';
import type { TextKey } from '../../i18n/keys';
import { button, el } from './dom';

export interface Level6PanelState {
  /** The link `l06.link` is shown. */
  link: boolean;
  /** The button `l06.single` is shown. */
  single: boolean;
  /** Centred text of the canvas, or `null`. */
  text: TextKey | null;
}

export interface Level6Panel {
  render(state: Level6PanelState): void;
  destroy(): void;
}

/** Parameters of the test build that the other half keeps (never `level` or `checkpoint`); the hint scale is matched by pattern so that the production bundle does not name it. */
const KEPT_PARAM = /^(seed|manual|fast|lang|nofx|hint[A-Z][A-Za-z]*)$/;

/** Address of the other half: the kept parameters plus `scheda=2`. */
export function otherHalfHref(params: URLSearchParams): string {
  const q = new URLSearchParams();
  for (const [k, v] of params) if (KEPT_PARAM.test(k)) q.set(k, v);
  q.set('scheda', '2');
  return `?${q.toString()}`;
}

export function mountLevel6Panel(deps: {
  layer: HTMLElement;
  i18n: I18n;
  params(): URLSearchParams;
  onLinkClick(): void;
  onSingle(): void;
}): Level6Panel {
  const { layer, i18n } = deps;
  const link = el('a', {
    class: 'l6-link',
    testid: 'l6-link',
    target: '_blank',
    rel: 'opener',
    href: otherHalfHref(deps.params()),
  });
  link.addEventListener('click', () => {
    deps.onLinkClick();
  });
  const single = button(
    'l6-single',
    '',
    () => {
      deps.onSingle();
    },
    'l6-single',
  );
  const text = el('div', { class: 'l6-text', testid: 'l6-text', role: 'status' });
  link.hidden = true;
  single.hidden = true;
  text.hidden = true;
  layer.append(text, link, single);

  let current: Level6PanelState = { link: false, single: false, text: null };
  const paint = (): void => {
    link.textContent = i18n.t('l06.link');
    single.textContent = i18n.t('l06.single');
    text.textContent = current.text === null ? '' : i18n.t(current.text);
  };
  const offLang = i18n.onLangChange(paint);
  paint();

  return {
    render(next) {
      const textChanged = next.text !== current.text;
      current = next;
      link.hidden = !next.link;
      single.hidden = !next.single;
      text.hidden = next.text === null;
      if (next.link) link.href = otherHalfHref(deps.params());
      if (textChanged) paint();
    },
    destroy() {
      offLang();
      link.remove();
      single.remove();
      text.remove();
    },
  };
}
