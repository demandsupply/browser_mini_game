import { createBrowserServices } from './services';

const services = createBrowserServices();
const stage = document.querySelector<HTMLElement>('#stage');

async function boot(): Promise<void> {
  if (import.meta.env.VITE_TEST_API === '1') {
    const { install } = await import('./testing/test-api');
    if (install({ services }) === 'diag') return;
  }
  if (stage) {
    stage.textContent = 'Caricamento...';
  }
}

void boot();
