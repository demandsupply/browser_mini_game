import './styles/ui.css';
import type { TestOptions } from './app';
import { createWebAudioEngine } from './audio/webaudio';
import { createBrowserServices } from './services';

const services = createBrowserServices();

async function boot(): Promise<void> {
  let test: TestOptions | null = null;
  let attach: ((app: import('./app').App) => void) | null = null;
  if (import.meta.env.VITE_TEST_API === '1') {
    const api = await import('./testing/test-api');
    if (api.install({ services }) === 'diag') return;
    test = api.readTestOptions(services);
    attach = api.attach;
  }
  const { startApp } = await import('./app');
  const app = startApp({ services, test, audio: createWebAudioEngine() });
  attach?.(app);
}

void boot();
