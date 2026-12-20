/** Service interfaces (PIANO 1.4). Browser APIs are only reachable through these. */
import type { BusMessage } from '../core/tabs/protocol';

export interface TitleService {
  get(): string;
  set(text: string): void;
}

/** `null` = transparent favicon. */
export interface FaviconService {
  set(image: HTMLCanvasElement | null): void;
}

export interface ConsoleService {
  print(msg: { text: string; style: 'pip' | 'marco' }): void;
  installGlobal(name: 'pip', api: object): void;
}

export interface KeyValueStore {
  readonly available: boolean;
  get(key: string): string | null;
  set(key: string, value: string): boolean;
  remove(key: string): void;
}

export interface TabBus {
  readonly tabId: string;
  readonly transport: 'broadcast' | 'storage' | 'none';
  post(msg: BusMessage): void;
  subscribe(h: (msg: BusMessage) => void): () => void;
  close(): void;
}

export interface VisibilityService {
  isHidden(): boolean;
  onChange(h: (hidden: boolean) => void): () => void;
}

export interface Size {
  w: number;
  h: number;
}

export interface ViewportService {
  size(): Size;
  screenAvail(): Size;
  isFullscreen(): boolean;
  /** True on touch-only devices: `(pointer: coarse)` without `(pointer: fine)` (GDD 6.1). */
  isTouchOnly(): boolean;
  onResize(h: (s: Size) => void): () => void;
}

export type NavType = 'navigate' | 'reload' | 'back_forward' | 'prerender';

export interface NavigationService {
  navType(): NavType | null;
  params(): URLSearchParams;
  replaceParams(p: URLSearchParams): void;
  reload(): void;
  isFramed(): boolean;
  href(): string;
  /** `navigator.language` (empty string when unknown). */
  language(): string;
}

export interface LifecycleService {
  onPageHide(h: () => void): () => void;
  /** Focus, becoming visible, pointerdown, keydown. */
  onUserLook(h: () => void): () => void;
}

export interface ClockService {
  /** Wall-clock ms (comparable across tabs). */
  now(): number;
  after(ms: number, h: () => void): () => void;
  every(ms: number, h: () => void): () => void;
}

export interface Services {
  title: TitleService;
  favicon: FaviconService;
  console: ConsoleService;
  local: KeyValueStore;
  session: KeyValueStore;
  bus: TabBus;
  visibility: VisibilityService;
  viewport: ViewportService;
  nav: NavigationService;
  lifecycle: LifecycleService;
  clock: ClockService;
}
