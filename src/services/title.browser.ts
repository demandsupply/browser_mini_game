import type { TitleService } from './types';

export function createTitleService(deps: { document?: Pick<Document, 'title'> } = {}): TitleService {
  const doc = deps.document ?? document;
  return {
    get: () => doc.title,
    set(text) {
      doc.title = text;
    },
  };
}
