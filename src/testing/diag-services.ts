/** `?diag=services`: lets the e2e tests exercise the real browser services. */
import { SESSION } from '../config';
import type { Services } from '../services/types';

function add<K extends keyof HTMLElementTagNameMap>(
  parent: HTMLElement,
  tag: K,
  testId: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  el.dataset.testid = testId;
  if (text !== undefined) el.textContent = text;
  parent.appendChild(el);
  return el;
}

export function mountServicesDiag(s: Services): void {
  const stage = document.querySelector<HTMLElement>('#stage');
  if (!stage) return;
  stage.textContent = '';
  const before = s.session.get(SESSION.key);
  add(stage, 'div', 'diag-tab-id', s.bus.tabId);
  add(stage, 'div', 'diag-transport', s.bus.transport);
  add(stage, 'div', 'diag-nav-type', s.nav.navType() ?? 'null');
  add(stage, 'div', 'diag-session-before', before ?? 'null');
  const input = add(stage, 'input', 'diag-input');
  const send = add(stage, 'button', 'diag-send', 'send');
  const titleSet = add(stage, 'button', 'diag-title-set', 'title');
  const log = add(stage, 'div', 'diag-log');
  send.addEventListener('click', () => {
    s.bus.post({ type: 'ping', nonce: input.value.slice(0, 64), from: s.bus.tabId });
  });
  titleSet.addEventListener('click', () => {
    s.title.set(input.value);
  });
  s.bus.subscribe((msg) => {
    if (msg.type !== 'ping') return;
    const line = document.createElement('div');
    line.textContent = `ping:${msg.nonce}`;
    log.appendChild(line);
  });
  s.session.set(SESSION.key, '1');
}
