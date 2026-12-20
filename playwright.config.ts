import { defineConfig, devices } from '@playwright/test';

const external = process.env.BASE_URL;
const testUrl = external ?? 'http://localhost:4173';
const prodUrl = external ?? 'http://localhost:4174';

export default defineConfig({
  testDir: 'e2e',
  retries: 1,
  workers: 2,
  forbidOnly: true,
  reporter: [['list']],
  use: { baseURL: testUrl },
  projects: [
    { name: 'chromium', testIgnore: /prod-smoke/, use: { ...devices['Desktop Chrome'], baseURL: testUrl } },
    { name: 'firefox', testIgnore: /prod-smoke/, use: { ...devices['Desktop Firefox'], baseURL: testUrl } },
    { name: 'webkit', testIgnore: /prod-smoke/, use: { ...devices['Desktop Safari'], baseURL: testUrl } },
    {
      name: 'prod-smoke',
      testMatch: /prod-smoke\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], baseURL: prodUrl },
    },
  ],
  ...(external
    ? {}
    : {
        webServer: [
          {
            command: 'npx vite preview --outDir dist-test --port 4173 --strictPort --bypass-lock',
            url: 'http://localhost:4173',
            reuseExistingServer: false,
          },
          {
            command: 'npx vite preview --port 4174 --strictPort --bypass-lock',
            url: 'http://localhost:4174',
            reuseExistingServer: false,
          },
        ],
      }),
});
