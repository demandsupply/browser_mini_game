import { spawnSync } from 'node:child_process';
import { describe, expect, it, vi } from 'vitest';

function lint(code: string, file: string): { status: number | null; out: string } {
  const r = spawnSync('npx', ['eslint', '--stdin', '--stdin-filename', file], {
    input: code,
    encoding: 'utf8',
  });
  return { status: r.status, out: r.stdout + r.stderr };
}

vi.setConfig({ testTimeout: 60_000 });

describe('lint boundaries (PIANO 1.3)', () => {
  it('forbids Math.random in src/core', () => {
    const r = lint('export const x = Math.random();\n', 'src/core/__lint_fixture__.ts');
    expect(r.status).not.toBe(0);
    expect(r.out).toContain('no-restricted-properties');
    expect(r.out).toContain('Math.random is forbidden');
  });

  it('forbids Date.now in src/core', () => {
    const r = lint('export const x = Date.now();\n', 'src/core/__lint_fixture__.ts');
    expect(r.status).not.toBe(0);
    expect(r.out).toContain('Date.now is forbidden');
  });

  it('forbids browser globals in src/core', () => {
    const r = lint('export const x = window.innerWidth;\n', 'src/core/__lint_fixture__.ts');
    expect(r.status).not.toBe(0);
    expect(r.out).toContain('no-restricted-globals');
  });

  it('allows Math.random outside the pure folders', () => {
    const r = lint('export const x = Math.random();\n', 'src/scenes/__lint_fixture__.ts');
    expect(r.out).not.toContain('Math.random is forbidden');
  });
});
