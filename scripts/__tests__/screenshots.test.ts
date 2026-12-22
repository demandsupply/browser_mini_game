import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const run = (...args: string[]) =>
  spawnSync(process.execPath, ['scripts/screenshots.mjs', ...args], { encoding: 'utf8' });

describe('scripts/screenshots.mjs', () => {
  it('lists names from the GDD key-moments lines, one per line, all unique', () => {
    const r = run();
    expect(r.status).toBe(0);
    const names = r.stdout.trim().split('\n');
    expect(names.length).toBeGreaterThanOrEqual(10);
    expect(new Set(names).size).toBe(names.length);
    for (const n of names) expect(n).toMatch(/^[a-z0-9-]+$/);
    const gdd = readFileSync('docs/GDD.md', 'utf8');
    const lines = gdd.split('\n').filter((l) => l.startsWith('**Momenti chiave per gli screenshot:**'));
    expect(lines.length).toBeGreaterThanOrEqual(10);
  });

  it('--check passes and every listed reference exists', () => {
    const names = run().stdout.trim().split('\n');
    for (const n of names) expect(existsSync(`e2e/__screenshots__/${n}.png`), n).toBe(true);
    const r = run('--check');
    expect(r.status).toBe(0);
    expect(r.stdout).toContain(`${String(names.length)} expected screenshots, 0 missing`);
  });
});
