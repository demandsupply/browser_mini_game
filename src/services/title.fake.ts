import type { TitleService } from './types';

export interface FakeTitle extends TitleService {
  readonly history: string[];
}

export function createFakeTitle(initial = ''): FakeTitle {
  let value = initial;
  const history: string[] = [];
  return {
    history,
    get: () => value,
    set(text) {
      value = text;
      history.push(text);
    },
  };
}
