import type { FaviconService } from './types';

/** Transparent 16 x 16 PNG. */
export const TRANSPARENT_FAVICON =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAEklEQVR4nGNgGAWjYBSMAggAAAQQAAFVN1rQAAAAAElFTkSuQmCC';

export const FAVICON_ID = 'still-here-favicon';

export function createFaviconService(deps: { document?: Document } = {}): FaviconService {
  const doc = deps.document ?? document;
  const link = (): HTMLLinkElement => {
    const existing = doc.getElementById(FAVICON_ID);
    if (existing instanceof HTMLLinkElement) return existing;
    const el = doc.createElement('link');
    el.id = FAVICON_ID;
    el.rel = 'icon';
    el.type = 'image/png';
    doc.head.appendChild(el);
    return el;
  };
  return {
    set(image) {
      let href = TRANSPARENT_FAVICON;
      if (image) {
        try {
          href = image.toDataURL('image/png');
        } catch {
          href = TRANSPARENT_FAVICON;
        }
      }
      link().href = href;
    },
  };
}
