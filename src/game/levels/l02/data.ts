/** Level 2 data (GDD 8.2): the canvas map and the elements of the 2006 site, copied from the GDD. */
import { LEVEL2 } from '../../../config';
import type { HintStep } from '../../../core/hints/scheduler';
import type { TextKey } from '../../../i18n/keys';

export const L02_MAP: readonly string[] = [
  '#...............................',
  '#...............................',
  '#...............................',
  '#...............................',
  '#...............................',
  '#...............................',
  '#...............................',
  '#...............................',
  '#...............................',
  '#...............................',
  '#...............................',
  '#...............................',
  '#...........---.....---.........',
  '#...............................',
  '#...P...........................',
  '################################',
  '################################',
  '################################',
];

export type ElementId = 'E0' | 'E1' | 'E2' | 'E3' | 'E4' | 'E5' | 'E6' | 'E7' | 'E8' | 'guestTitle';

export interface SiteElement {
  readonly id: ElementId;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  /** Text key of the content (`null` for the canvas frame, which holds the canvas). */
  readonly key: TextKey | null;
  /** Solid from above for Pip; false for the goal link and the decoration. */
  readonly platform: boolean;
}

export const L02_ELEMENTS: readonly SiteElement[] = [
  { id: 'E0', x: 0, y: 624, w: 1024, h: 16, key: 'sito.footer', platform: true },
  { id: 'E1', x: 24, y: 328, w: 512, h: 288, key: null, platform: true },
  { id: 'E2', x: 600, y: 560, w: 160, h: 32, key: 'sito.counter', platform: true },
  { id: 'E3', x: 800, y: 472, w: 200, h: 128, key: 'sito.news.title', platform: true },
  { id: 'E4', x: 600, y: 392, w: 180, h: 32, key: 'sito.guest.3', platform: true },
  { id: 'E5', x: 820, y: 312, w: 180, h: 32, key: 'sito.guest.2', platform: true },
  { id: 'E6', x: 600, y: 232, w: 180, h: 32, key: 'sito.guest.1', platform: true },
  { id: 'E7', x: 820, y: 152, w: 180, h: 24, key: 'sito.nav', platform: true },
  { id: 'E8', x: 880, y: 72, w: 120, h: 32, key: 'sito.level2', platform: false },
  { id: 'guestTitle', x: 600, y: 200, w: 180, h: 24, key: 'sito.guest.title', platform: false },
];

/** Climbing order of the page (GDD 8.2 solution, step 2-3). */
export const L02_CHAIN: readonly ElementId[] = ['E2', 'E3', 'E4', 'E5', 'E6', 'E7'];

/** Lines of the "Novità" box, after its title. */
export const L02_NEWS_KEYS: readonly TextKey[] = ['sito.news.1', 'sito.news.2', 'sito.news.3'];

export type L02HintId = 'crack' | 'climb' | 'click';

export const L02_HINTS: Readonly<Record<L02HintId, HintStep>> = {
  crack: { id: 'crack', keys: ['l02.hint.crack.s1', 'l02.hint.crack.s2', 'l02.hint.crack.s3'] },
  climb: { id: 'climb', keys: ['l02.hint.climb.s1', 'l02.hint.climb.s2', 'l02.hint.climb.s3'] },
  click: {
    id: 'click',
    keys: ['l02.hint.click.s1', 'l02.hint.click.s2', 'l02.hint.click.s3'],
    seconds: LEVEL2.clickHintSeconds,
  },
};
