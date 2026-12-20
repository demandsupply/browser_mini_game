import type { ConsoleService } from './types';

export interface FakeConsole extends ConsoleService {
  readonly printed: { text: string; style: 'pip' | 'marco' }[];
  readonly globals: Map<string, object>;
}

export function createFakeConsole(): FakeConsole {
  const printed: FakeConsole['printed'] = [];
  const globals = new Map<string, object>();
  return {
    printed,
    globals,
    print: (msg) => {
      printed.push({ text: msg.text, style: msg.style });
    },
    installGlobal: (name, api) => {
      globals.set(name, api);
    },
  };
}
