import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const run = (gdd: string, extra: string[] = []) =>
  spawnSync('node', ['scripts/estrai-testi.mjs', '--check', '--gdd', gdd, ...extra], {
    encoding: 'utf8',
  });

function fixture(body: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gdd-'));
  const file = path.join(dir, 'GDD.md');
  fs.writeFileSync(file, '# Fixture\n\n```testi\n' + body + '\n```\n');
  return file;
}

const GOOD = 'a.one [pip]\nit: Ciao {name}\nen: Hello {name}\n\na.two [ui]\nit: Due\nen: Two';

describe('estrai-testi', () => {
  it('accepts the real GDD with at least 420 keys', () => {
    const r = run('docs/GDD.md');
    expect(r.status).toBe(0);
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'i18n-count-'));
    execFileSync('node', ['scripts/estrai-testi.mjs', '--gdd', 'docs/GDD.md', '--out', out]);
    const keys = JSON.parse(fs.readFileSync(path.join(out, 'it.json'), 'utf8')) as Record<string, string>;
    expect(Object.keys(keys).length).toBeGreaterThanOrEqual(420);
  });

  it('accepts a valid fixture', () => {
    expect(run(fixture(GOOD)).status).toBe(0);
  });

  it('fails on a duplicate key', () => {
    const r = run(fixture(GOOD + '\n\na.one [pip]\nit: X\nen: Y'));
    expect(r.status).not.toBe(0);
    expect(r.stderr).toMatch(/duplicata/);
  });

  it('fails on different placeholders', () => {
    const r = run(fixture('a.one [pip]\nit: Ciao {name}\nen: Hello {code}'));
    expect(r.status).not.toBe(0);
    expect(r.stderr).toMatch(/segnaposto/);
  });

  it('fails on a missing en: line', () => {
    const r = run(fixture('a.one [pip]\nit: Ciao'));
    expect(r.status).not.toBe(0);
    expect(r.stderr).toMatch(/it: e una riga en:/);
  });

  it('fails on an invalid speaker', () => {
    const r = run(fixture('a.one [mago]\nit: Ciao\nen: Hello'));
    expect(r.status).not.toBe(0);
    expect(r.stderr).toMatch(/parlante/);
  });

  it('fails on a malformed key', () => {
    const r = run(fixture('A.One [pip]\nit: Ciao\nen: Hello'));
    expect(r.status).not.toBe(0);
    expect(r.stderr).toMatch(/chiave non valida/);
  });

  it('fails on an unknown placeholder used identically in both languages', () => {
    const r = run(fixture('a.one [pip]\nit: Ciao {foo}\nen: Hello {foo}'));
    expect(r.status).not.toBe(0);
    expect(r.stderr).toMatch(/non ammesso/);
  });

  it('fails on an empty text and on an unclosed block', () => {
    expect(run(fixture('a.one [pip]\nit:\nen: Hello')).status).not.toBe(0);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gdd-'));
    const file = path.join(dir, 'GDD.md');
    fs.writeFileSync(file, '```testi\na.one [pip]\nit: A\nen: B\n');
    expect(run(file).status).not.toBe(0);
  });

  it('generates dictionaries, speakers and types from a fixture, keeping \\n literal', () => {
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'i18n-fx-'));
    const gdd = fixture(
      'a.one [pip]\nit: Uno\\nDue {name}\nen: One\\nTwo {name}\n\na.two [ui]\nit: Tre\nen: Three',
    );
    execFileSync('node', ['scripts/estrai-testi.mjs', '--gdd', gdd, '--out', out]);
    expect(JSON.parse(fs.readFileSync(path.join(out, 'it.json'), 'utf8'))).toEqual({
      'a.one': 'Uno\\nDue {name}',
      'a.two': 'Tre',
    });
    expect(JSON.parse(fs.readFileSync(path.join(out, 'en.json'), 'utf8'))).toEqual({
      'a.one': 'One\\nTwo {name}',
      'a.two': 'Three',
    });
    const keys = fs.readFileSync(path.join(out, 'keys.ts'), 'utf8');
    expect(keys).toContain("'a.one': 'pip',");
    expect(keys).toContain("'a.two': 'ui',");
    expect(keys).toContain('export type TextKey');
  });

  it('does not write files in --check mode', () => {
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'i18n-chk-'));
    const r = run(fixture(GOOD), ['--out', out]);
    expect(r.status).toBe(0);
    expect(fs.readdirSync(out)).toEqual([]);
  });

  it('writes files that match the committed ones (idempotent)', () => {
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'i18n-'));
    execFileSync('node', ['scripts/estrai-testi.mjs', '--out', out]);
    for (const f of ['it.json', 'en.json', 'keys.ts']) {
      expect(fs.readFileSync(path.join(out, f), 'utf8')).toBe(fs.readFileSync(`src/i18n/${f}`, 'utf8'));
    }
  });
});
