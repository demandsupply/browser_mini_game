#!/usr/bin/env node
// Lists the screenshot names expected by the GDD ("Momenti chiave per gli screenshot")
// and checks that e2e/__screenshots__/<name>.png exists for each. Exit 0 when all exist.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const gdd = readFileSync(join(root, 'docs/GDD.md'), 'utf8');

export function expectedNames(text) {
  const names = [];
  for (const line of text.split('\n')) {
    if (!line.startsWith('**Momenti chiave per gli screenshot:**')) continue;
    // Each moment is written as `name` (description); other backticks are not names.
    for (const m of line.matchAll(/`([a-z0-9-]+)` \(/g)) names.push(m[1]);
  }
  return names;
}

const names = expectedNames(gdd);
if (process.argv.includes('--check')) {
  const missing = names.filter((n) => !existsSync(join(root, 'e2e/__screenshots__', `${n}.png`)));
  console.log(`${String(names.length)} expected screenshots, ${String(missing.length)} missing`);
  for (const n of missing) console.log(`missing: ${n}`);
  process.exit(missing.length === 0 ? 0 : 1);
} else {
  for (const n of names) console.log(n);
}
