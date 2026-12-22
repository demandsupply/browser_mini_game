/** Name window (GDD 8.1): focused text field, Confirm disabled while invalid, "I'd rather not say". */
import { NAME_RULE } from '../../config';
import { validateName } from '../../core/dialogue/name';
import type { I18n } from '../../i18n/i18n';
import { button, el } from './dom';

export interface NameWindow {
  /** Opens the window; `done(name)` receives the trimmed name, or `null` for "I'd rather not say". */
  open(done: (name: string | null) => void): void;
  isOpen(): boolean;
  destroy(): void;
}

export function createNameWindow(deps: { i18n: I18n; layer: HTMLElement }): NameWindow {
  const { i18n, layer } = deps;
  let root: HTMLElement | null = null;
  let value = '';
  let done: ((name: string | null) => void) | null = null;

  const close = (name: string | null): void => {
    const cb = done;
    done = null;
    root?.remove();
    root = null;
    cb?.(name);
  };

  const build = (): void => {
    const hadFocus = root?.contains(document.activeElement) ?? true;
    const input = el('input', {
      type: 'text',
      class: 'name-input',
      testid: 'name-input',
      maxlength: String(NAME_RULE.maxLength + 8),
      placeholder: i18n.t('ui.name.placeholder'),
      autocomplete: 'off',
      spellcheck: 'false',
    });
    input.value = value;
    const confirm = button('name-confirm', i18n.t('ui.name.confirm'), () => {
      const name = validateName(input.value);
      if (name !== null) close(name);
    });
    const sync = (): void => {
      value = input.value;
      confirm.disabled = validateName(input.value) === null;
    };
    input.addEventListener('input', sync);
    input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        e.preventDefault();
        confirm.click();
      }
    });
    sync();
    const next = el(
      'section',
      {
        class: 'panel name-dialog',
        testid: 'name-dialog',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-labelledby': 'name-dialog-title',
      },
      el('h2', { class: 'panel-title', id: 'name-dialog-title' }, i18n.t('ui.name.title')),
      el(
        'div',
        { class: 'panel-body' },
        input,
        el(
          'div',
          { class: 'row' },
          confirm,
          button('name-skip', i18n.t('ui.name.skip'), () => {
            close(null);
          }),
        ),
      ),
    );
    root?.replaceWith(next);
    if (!root) layer.append(next);
    root = next;
    if (hadFocus) input.focus();
  };

  const offLang = i18n.onLangChange(() => {
    if (root) build();
  });

  return {
    open(cb) {
      if (root) return;
      done = cb;
      value = '';
      build();
    },
    isOpen: () => root !== null,
    destroy() {
      offLang();
      root?.remove();
      root = null;
    },
  };
}
