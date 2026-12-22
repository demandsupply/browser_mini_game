/** Dialogue box (GDD 6.2): speaker label, typewriter text, blinking "▼", advance keys and click. */
import { DIALOGUE_BOX } from '../../config';
import { createDialogueRunner, type DialogueRunner } from '../../core/dialogue/runner';
import type { SfxKey } from '../../audio/logic/sfx-defs';
import type { I18n, TextParams } from '../../i18n/i18n';
import { SPEAKER, type Speaker, type TextKey } from '../../i18n/keys';
import { el } from './dom';

export interface DialogueUi {
  /** Starts a dialogue (or appends lines to the open one). */
  open(keys: readonly TextKey[]): void;
  isOpen(): boolean;
  /** Key of the line on screen, or `null`. */
  current(): TextKey | null;
  /** One fixed tick: typewriter and blips. */
  tick(): void;
  /** Equivalent to an advance key press. */
  advance(): void;
  /** Positions and colours the box for a level (level 2: top left; 8-10: dark). */
  setLevel(level: number | null): void;
  destroy(): void;
}

export interface DialogueDeps {
  i18n: I18n;
  layer: HTMLElement;
  /** Placeholders (`{name}`, `{code}`...) for the texts. */
  params(): TextParams;
  sfx(key: SfxKey): void;
  /** True while something else (a panel, the name window) owns the keyboard. */
  blocked(): boolean;
  /** `fast=1` in the test build: no typewriter. */
  instant?: boolean;
  /** Head of Pip in layer px, or `null`: the box moves to the top when it would cover him. */
  pipAnchor?(): { x: number; y: number } | null;
  /** The open state or the current line changed. */
  onChange(open: boolean, key: TextKey | null): void;
}

const ADVANCE_CODES = new Set(['Space', 'Enter', 'NumpadEnter', 'KeyE']);

const BLIP_SFX: Partial<Record<Speaker, SfxKey>> = {
  pip: 'sfx.blip.pip',
  bullone: 'sfx.blip.bullone',
  sistema: 'sfx.blip.sistema',
  marco: 'sfx.type',
};

const SPEAKER_LABEL: Partial<Record<Speaker, TextKey>> = {
  pip: 'ui.speaker.pip',
  bullone: 'ui.speaker.bullone',
  marco: 'ui.speaker.marco',
  sistema: 'ui.speaker.sistema',
};

export function createDialogueUi(deps: DialogueDeps): DialogueUi {
  const { i18n, layer } = deps;
  const runner: DialogueRunner = createDialogueRunner({
    render: (key) => i18n.t(key, deps.params()),
    speakerOf: (key) => SPEAKER[key],
    instant: deps.instant ?? false,
  });

  const speaker = el('div', { class: 'dialogue-speaker', testid: 'dialog-speaker' });
  const text = el('div', { class: 'dialogue-text', testid: 'dialog-text', 'aria-live': 'polite' });
  const arrow = el('span', { class: 'dialogue-arrow', 'aria-hidden': 'true' }, '▼');
  const box = el('div', { class: 'dialogue', testid: 'dialog', role: 'dialog' }, speaker, text, arrow);
  box.hidden = true;
  layer.append(box);

  let lastKey: TextKey | null = null;
  let level: number | null = null;

  const layout = (): void => {
    let r: { x: number; y: number; w: number; h: number } =
      level === DIALOGUE_BOX.topLeftLevel ? DIALOGUE_BOX.topLeft : DIALOGUE_BOX.bottom;
    if (level !== DIALOGUE_BOX.topLeftLevel) {
      const a = deps.pipAnchor?.() ?? null;
      // The layer starts below the 56 px header.
      if (a !== null && a.y >= r.y - 56 - DIALOGUE_BOX.avoidMargin && a.y <= r.y - 56 + r.h) {
        r = { ...r, y: DIALOGUE_BOX.topY };
      }
    }
    box.style.left = `${String(r.x)}px`;
    box.style.top = `${String(r.y - 56)}px`;
    box.style.width = `${String(r.w)}px`;
    box.style.height = `${String(r.h)}px`;
    box.classList.toggle('dialogue-dark', level !== null && level >= DIALOGUE_BOX.darkFromLevel);
  };

  const render = (): void => {
    const v = runner.view();
    box.hidden = v === null;
    if (v === null) return;
    layout();
    const label = SPEAKER_LABEL[v.speaker];
    speaker.textContent = label === undefined ? '' : i18n.t(label);
    speaker.hidden = label === undefined;
    // `textContent`: the player name never goes through HTML.
    text.textContent = v.shown;
    arrow.style.visibility = v.complete ? 'visible' : 'hidden';
  };

  const notify = (): void => {
    const k = runner.view()?.key ?? null;
    if (k !== lastKey || (k === null) !== (lastKey === null)) {
      lastKey = k;
      deps.onChange(k !== null, k);
    }
  };

  const advance = (): void => {
    if (!runner.isOpen()) return;
    runner.advance();
    render();
    notify();
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    if (!runner.isOpen() || deps.blocked() || e.repeat) return;
    if (!ADVANCE_CODES.has(e.code) || e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target instanceof HTMLElement ? e.target : null;
    if (target && /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(target.tagName)) return;
    e.preventDefault();
    advance();
  };
  window.addEventListener('keydown', onKeyDown);
  box.addEventListener('click', advance);

  const offLang = i18n.onLangChange(() => {
    runner.relocalize();
    render();
  });

  return {
    open(keys) {
      runner.open(keys);
      render();
      notify();
    },
    isOpen: () => runner.isOpen(),
    current: () => runner.view()?.key ?? null,
    tick() {
      if (!runner.isOpen()) return;
      const v = runner.view();
      const blips = runner.tick();
      if (blips > 0 && v) {
        const key = BLIP_SFX[v.speaker];
        if (key) deps.sfx(key);
      }
      render();
    },
    advance,
    setLevel(l) {
      level = l;
      layout();
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      offLang();
      box.remove();
    },
  };
}
