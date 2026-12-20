import fs from 'node:fs';
import { describe, expect, it } from 'vitest';

const readJson = (p: string): Record<string, unknown> =>
  JSON.parse(fs.readFileSync(p, 'utf8')) as Record<string, unknown>;
const pkg = readJson('package.json') as {
  type: string;
  engines: { node: string };
  scripts: Record<string, string>;
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
};

describe('package.json (PIANO F01)', () => {
  it('is an ES module project with node >= 22.12', () => {
    expect(pkg.type).toBe('module');
    expect(pkg.engines.node).toBe('>=22.12');
  });

  it('pins the mandatory versions exactly', () => {
    expect(pkg.dependencies.phaser).toBe('4.3.0');
    expect(pkg.devDependencies['@playwright/test']).toBe('1.66.1');
    expect(pkg.devDependencies.vite).toBe('8.4.4');
    expect(pkg.devDependencies.vitest).toBe('5.1.2');
    expect(pkg.devDependencies['@vitest/coverage-v8']).toBe('5.1.2');
    expect(pkg.devDependencies.typescript).toBe('6.0.3');
    expect(pkg.devDependencies['typescript-eslint']).toBe('8.76.0');
    expect(pkg.devDependencies.eslint).toBe('10.17.0');
    expect(pkg.devDependencies.prettier).toBe('3.10.3');
  });

  it('uses no range specifiers in any dependency', () => {
    const all = { ...pkg.dependencies, ...pkg.devDependencies };
    for (const [name, version] of Object.entries(all)) {
      expect(version, name).toMatch(/^\d+\.\d+\.\d+$/);
    }
  });

  it('keeps the Playwright version in sync with the CI container image', () => {
    const ci = fs.readFileSync('.github/workflows/ci.yml', 'utf8');
    expect(ci).toContain(`playwright:v${pkg.devDependencies['@playwright/test']}-`);
  });

  it('defines the mandatory npm scripts', () => {
    expect(pkg.scripts.dev).toBe('vite');
    expect(pkg.scripts.preview).toBe('vite preview');
    expect(pkg.scripts.format).toBe('prettier --write .');
    expect(pkg.scripts['i18n:extract']).toBe('node scripts/estrai-testi.mjs');
    expect(pkg.scripts.verify).toBe('node scripts/verify.mjs');
    expect(pkg.scripts['verify:full']).toBe('node scripts/verify.mjs --full');
    for (const s of [
      'build',
      'typecheck',
      'lint',
      'format:check',
      'test:unit',
      'e2e',
      'check:i18n',
      'check:prod',
      'check:bundle',
    ]) {
      expect(pkg.scripts[s], s).toBeTruthy();
    }
  });

  it('lockfile resolves the pinned Playwright version', () => {
    const lock = readJson('package-lock.json') as { packages: Record<string, { version?: string }> };
    expect(lock.packages['node_modules/@playwright/test']?.version).toBe('1.66.1');
    expect(lock.packages['node_modules/phaser']?.version).toBe('4.3.0');
  });
});

describe('index.html', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  it('has a stage, CSP without unsafe-eval, and version meta 0.0.0', () => {
    expect(html).toContain('data-testid="stage"');
    expect(html).toContain('<meta name="still-here-version" content="0.0.0"');
    const csp = /http-equiv="Content-Security-Policy"\s+content="([^"]+)"/.exec(html)?.[1] ?? '';
    expect(csp).toContain("script-src 'self'");
    expect(csp).not.toContain('unsafe-eval');
    expect(csp).toContain("object-src 'none'");
  });
});

describe('build and test configuration', () => {
  it('vite config uses relative base, es2022 and no asset inlining', () => {
    const src = fs.readFileSync('vite.config.ts', 'utf8');
    expect(src).toContain("base: './'");
    expect(src).toContain("target: 'es2022'");
    expect(src).toContain('assetsInlineLimit: 0');
    expect(src).toContain('phaser');
  });

  it('test mode enables the test API, production mode does not', () => {
    expect(fs.readFileSync('.env.test', 'utf8').trim()).toBe('VITE_TEST_API=1');
    expect(fs.existsSync('.env.production')).toBe(false);
  });

  it('playwright config has the 3 browsers plus prod-smoke and the two servers', () => {
    const src = fs.readFileSync('playwright.config.ts', 'utf8');
    for (const n of ['chromium', 'firefox', 'webkit', 'prod-smoke']) expect(src).toContain(`name: '${n}'`);
    expect(src).toContain('--outDir dist-test --port 4173');
    expect(src).toContain('--port 4174');
    expect(src).toContain('BASE_URL');
  });

  it('LICENSE is MIT with the agreed holder', () => {
    const l = fs.readFileSync('LICENSE', 'utf8');
    expect(l).toContain('MIT License');
    expect(l).toContain('Gli autori di Sono ancora qui');
  });
});
