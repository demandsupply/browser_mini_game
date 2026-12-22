/** Menus, settings, onboarding and pause panels (GDD 6): DOM over the stage, keyboard and mouse. */
import { VOLUME_STEP } from '../../config';
import type { Lang, I18n } from '../../i18n/i18n';
import type { TextKey } from '../../i18n/keys';
import { button, el } from './dom';

export type PanelId = 'mobile' | 'lang' | 'photo' | 'menu' | 'settings' | 'credits' | 'confirm' | 'pause';

export interface UiSettings {
  reduceGlitch: boolean;
  music: number;
  sfx: number;
  muted: boolean;
  fastHints: boolean;
}

export interface UiHost {
  i18n: I18n;
  layer: HTMLElement;
  settings(): UiSettings;
  hasProgress(): boolean;
  /** In the post-game the settings panel only shows language, reduce glitches and mute (GDD 6.4). */
  isPostGame(): boolean;
  /** Language the first screen focuses (from the browser language). */
  suggestedLang(): Lang;
  actions: {
    mobileContinue(): void;
    chooseLang(lang: Lang): void;
    setLang(lang: Lang): void;
    acknowledgePhoto(reduce: boolean): void;
    /** Called after the warning when it was not opened from the settings. */
    afterPhoto(): void;
    newGame(): void;
    continueGame(): void;
    toTitle(): void;
    resume(): void;
    updateSettings(patch: Partial<UiSettings>): void;
  };
  /** Esc with no panel to close: the app decides (open pause, resume). */
  onEscape(current: PanelId | null): void;
  /** Called after every change of the open panels. */
  onChange(): void;
}

export interface Ui {
  /** Replaces the whole stack with a single panel. */
  show(id: PanelId): void;
  push(id: PanelId): void;
  back(): void;
  hide(): void;
  current(): PanelId | null;
  isOpen(): boolean;
  /** Rebuilds the current panel (e.g. after a language change), keeping the focus. */
  refresh(): void;
  destroy(): void;
}

interface Built {
  root: HTMLElement;
  focus: string | null;
}

const FOCUSABLE = 'button:not([disabled]), input:not([disabled])';

export function createUi(host: UiHost): Ui {
  const stack: PanelId[] = [];
  /** Focused control of each panel below the top one, restored when coming back. */
  const returnFocus: (string | null)[] = [];
  const t = (k: TextKey, p?: Record<string, string | number>): string => host.i18n.t(k, p);

  const panel = (id: PanelId, titleKey: TextKey, body: (Node | string)[], variant = ''): HTMLElement =>
    el(
      'section',
      {
        class: `panel ${variant}`.trim(),
        testid: `panel-${id}`,
        role: 'dialog',
        'aria-modal': 'true',
        'aria-labelledby': `panel-title-${id}`,
      },
      el('h2', { class: 'panel-title', id: `panel-title-${id}` }, t(titleKey)),
      el('div', { class: 'panel-body' }, ...body),
    );

  const buildMobile = (): Built => ({
    root: panel('mobile', 'ui.mobile.title', [
      el('p', {}, t('ui.mobile.body')),
      button('mobile-continue', t('ui.mobile.continue'), () => {
        host.actions.mobileContinue();
      }),
    ]),
    focus: 'mobile-continue',
  });

  const buildLang = (): Built => {
    const pick = (lang: Lang): HTMLButtonElement =>
      button(
        `lang-${lang}`,
        t(lang === 'it' ? 'ui.lang.it' : 'ui.lang.en'),
        () => {
          host.actions.chooseLang(lang);
        },
        'btn btn-big',
      );
    return {
      root: panel('lang', 'ui.lang.title', [el('div', { class: 'row' }, pick('it'), pick('en'))]),
      focus: `lang-${host.suggestedLang()}`,
    };
  };

  const buildPhoto = (): Built => {
    const done = (reduce: boolean): void => {
      host.actions.acknowledgePhoto(reduce);
      if (stack.length > 1) api.back();
      else host.actions.afterPhoto();
    };
    return {
      root: panel('photo', 'ui.photo.title', [
        el('p', {}, t('ui.photo.body')),
        el(
          'div',
          { class: 'row' },
          button('photo-continue', t('ui.photo.continue'), () => {
            done(false);
          }),
          button('photo-reduced', t('ui.photo.reduced'), () => {
            done(true);
          }),
        ),
      ]),
      focus: 'photo-continue',
    };
  };

  const buildMenu = (): Built => {
    const items: HTMLElement[] = [
      button('menu-new', t('ui.menu.new'), () => {
        if (host.hasProgress()) api.push('confirm');
        else host.actions.newGame();
      }),
    ];
    if (host.hasProgress()) {
      items.push(
        button('menu-continue', t('ui.menu.continue'), () => {
          host.actions.continueGame();
        }),
      );
    }
    items.push(
      button('menu-settings', t('ui.menu.settings'), () => {
        api.push('settings');
      }),
      button('menu-credits', t('ui.menu.credits'), () => {
        api.push('credits');
      }),
    );
    return {
      root: el(
        'section',
        { class: 'panel panel-menu', testid: 'panel-menu' },
        el('p', { class: 'press', testid: 'title-press' }, t('ui.title.press')),
        el('div', { class: 'col' }, ...items),
      ),
      focus: host.hasProgress() ? 'menu-continue' : 'menu-new',
    };
  };

  const buildConfirm = (): Built => ({
    root: panel('confirm', 'ui.menu.new', [
      el('p', {}, t('ui.confirm.newgame')),
      el(
        'div',
        { class: 'row' },
        button('confirm-yes', t('ui.confirm.yes'), () => {
          host.actions.newGame();
        }),
        button('confirm-no', t('ui.confirm.no'), () => {
          api.back();
        }),
      ),
    ]),
    focus: 'confirm-no',
  });

  const buildCredits = (): Built => ({
    root: panel('credits', 'ui.menu.credits', [
      el('p', { class: 'credits', testid: 'credits-body' }, t('ui.credits.body')),
      button('credits-back', t('ui.menu.back'), () => {
        api.back();
      }),
    ]),
    focus: 'credits-back',
  });

  const buildPause = (): Built => ({
    root: el(
      'section',
      {
        class: 'panel',
        testid: 'panel-pause',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-labelledby': 'panel-title-pause',
      },
      el('h2', { class: 'panel-title', id: 'panel-title-pause' }, t('ui.menu.resume')),
      el(
        'div',
        { class: 'panel-body col' },
        button('pause-resume', t('ui.menu.resume'), () => {
          host.actions.resume();
        }),
        button('pause-settings', t('ui.menu.settings'), () => {
          api.push('settings');
        }),
        button('pause-title', t('ui.menu.totitle'), () => {
          host.actions.toTitle();
        }),
      ),
    ),
    focus: 'pause-resume',
  });

  const buildSettings = (): Built => {
    const s = host.settings();
    const post = host.isPostGame();
    const onOff = (v: boolean): string => t(v ? 'ui.settings.on' : 'ui.settings.off');
    const toggle = (
      testid: string,
      label: TextKey,
      value: boolean,
      set: (v: boolean) => void,
    ): HTMLElement => {
      const b = button(testid, onOff(value), () => {
        set(!value);
      });
      b.setAttribute('role', 'switch');
      b.setAttribute('aria-checked', String(value));
      return el('div', { class: 'setting' }, el('span', { class: 'setting-label' }, t(label)), b);
    };
    const volume = (testid: string, label: TextKey, value: number, set: (v: number) => void): HTMLElement => {
      const input = el('input', {
        type: 'range',
        min: '0',
        max: '100',
        step: String(VOLUME_STEP),
        value: String(Math.round(value * 100)),
        testid,
        'aria-label': t(label),
      });
      input.addEventListener('input', () => {
        set(Number(input.value) / 100);
      });
      return el('div', { class: 'setting' }, el('span', { class: 'setting-label' }, t(label)), input);
    };
    const lang = host.i18n.getLang();
    const langRow = el(
      'div',
      { class: 'setting' },
      el('span', { class: 'setting-label' }, t('ui.settings.language')),
      ...(['it', 'en'] as const).map((l) => {
        const b = button(`setting-lang-${l}`, l.toUpperCase(), () => {
          host.actions.setLang(l);
        });
        b.setAttribute('aria-pressed', String(lang === l));
        return b;
      }),
    );
    const rows: HTMLElement[] = [
      langRow,
      toggle('setting-reduce', 'ui.settings.reduce', s.reduceGlitch, (v) => {
        host.actions.updateSettings({ reduceGlitch: v });
        api.refresh();
      }),
    ];
    if (!post) {
      rows.push(
        volume('setting-music', 'ui.settings.music', s.music, (v) => {
          host.actions.updateSettings({ music: v });
        }),
        volume('setting-sfx', 'ui.settings.sfx', s.sfx, (v) => {
          host.actions.updateSettings({ sfx: v });
        }),
      );
    }
    rows.push(
      toggle('setting-mute', 'ui.settings.mute', s.muted, (v) => {
        host.actions.updateSettings({ muted: v });
        api.refresh();
      }),
    );
    if (!post) {
      rows.push(
        toggle('setting-fasthints', 'ui.settings.fasthints', s.fastHints, (v) => {
          host.actions.updateSettings({ fastHints: v });
          api.refresh();
        }),
        el(
          'div',
          { class: 'setting' },
          button('setting-photo', t('ui.settings.photo'), () => {
            api.push('photo');
          }),
        ),
      );
    }
    rows.push(
      button('settings-back', t('ui.menu.back'), () => {
        // Opened alone (reduced menu of the post-game): closes the panel.
        if (stack.length > 1) api.back();
        else {
          api.hide();
          host.onChange();
        }
      }),
    );
    return { root: panel('settings', 'ui.settings.title', rows), focus: 'setting-lang-it' };
  };

  const builders: Record<PanelId, () => Built> = {
    mobile: buildMobile,
    lang: buildLang,
    photo: buildPhoto,
    menu: buildMenu,
    settings: buildSettings,
    credits: buildCredits,
    confirm: buildConfirm,
    pause: buildPause,
  };

  const focusables = (root: HTMLElement): HTMLElement[] => [...root.querySelectorAll<HTMLElement>(FOCUSABLE)];
  const focusedId = (): string | null => {
    const a = document.activeElement;
    return a instanceof HTMLElement && host.layer.contains(a) ? (a.dataset.testid ?? null) : null;
  };

  const render = (keepFocus: boolean): void => {
    const id = stack[stack.length - 1];
    const previous = keepFocus ? focusedId() : null;
    host.layer.textContent = '';
    if (!id) {
      host.onChange();
      return;
    }
    const built = builders[id]();
    host.layer.append(built.root);
    const target =
      (previous ? host.layer.querySelector<HTMLElement>(`[data-testid="${previous}"]`) : null) ??
      (built.focus ? host.layer.querySelector<HTMLElement>(`[data-testid="${built.focus}"]`) : null) ??
      focusables(built.root)[0];
    target?.focus();
    host.onChange();
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      const top = stack[stack.length - 1] ?? null;
      if (stack.length > 1) api.back();
      else host.onEscape(top);
      return;
    }
    if (stack.length === 0) return;
    const root = host.layer.firstElementChild;
    if (!(root instanceof HTMLElement)) return;
    const items = focusables(root);
    const i = items.indexOf(document.activeElement as HTMLElement);
    const onRange = document.activeElement instanceof HTMLInputElement;
    let next: number;
    if (e.key === 'ArrowDown' || (!onRange && e.key === 'ArrowRight')) next = i + 1;
    else if (e.key === 'ArrowUp' || (!onRange && e.key === 'ArrowLeft')) next = i - 1;
    else return;
    e.preventDefault();
    items[(next + items.length) % items.length]?.focus();
  };
  window.addEventListener('keydown', onKeyDown, true);
  const offLang = host.i18n.onLangChange(() => {
    if (stack.length > 0) render(true);
  });

  const api: Ui = {
    show(id) {
      stack.length = 0;
      returnFocus.length = 0;
      stack.push(id);
      render(false);
    },
    push(id) {
      returnFocus.push(focusedId());
      stack.push(id);
      render(false);
    },
    back() {
      let restore: string | null = null;
      if (stack.length > 1) {
        stack.pop();
        restore = returnFocus.pop() ?? null;
      }
      render(false);
      if (restore) host.layer.querySelector<HTMLElement>(`[data-testid="${restore}"]`)?.focus();
    },
    hide() {
      stack.length = 0;
      render(false);
    },
    current: () => stack[stack.length - 1] ?? null,
    isOpen: () => stack.length > 0,
    refresh() {
      if (stack.length > 0) render(true);
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown, true);
      offLang();
    },
  };
  return api;
}
