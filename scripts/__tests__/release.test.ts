import fs from 'node:fs';
import { describe, expect, it } from 'vitest';

interface Pkg {
  version: string;
  packages?: Record<string, { version?: string }>;
}
const readJson = (p: string): Pkg => JSON.parse(fs.readFileSync(p, 'utf8')) as Pkg;

describe('release 1.0.0 (PIANO F32)', () => {
  const pkg = readJson('package.json');
  it('keeps package.json, lockfile and the HTML meta on the same version', () => {
    const lock = readJson('package-lock.json');
    const html = fs.readFileSync('index.html', 'utf8');
    const meta = /name="still-here-version"\s+content="([^"]+)"/.exec(html)?.[1];
    expect(pkg.version).toBe('1.0.0');
    expect(lock.version).toBe(pkg.version);
    expect(lock.packages?.['']?.version).toBe(pkg.version);
    expect(meta).toBe(pkg.version);
  });

  it('prod-smoke expects the released version', () => {
    const spec = fs.readFileSync('e2e/prod-smoke.spec.ts', 'utf8');
    expect(spec).toContain(`'${pkg.version}'`);
  });

  it('final report has all the required sections', () => {
    const report = fs.readFileSync('docs/REPORT-FINALE.md', 'utf8');
    for (const h of [
      'Cosa è stato fatto',
      'Fasi',
      'Decisioni',
      'Ripieghi',
      'Quarantena',
      'Limiti noti',
      'Come giocare',
      'itch',
    ]) {
      expect(report, h).toMatch(new RegExp(`^#+ .*${h}`, 'mi'));
    }
  });
});
