// i18n checks (PIANO 3.1).
import fs from 'node:fs';
import path from 'node:path';
import { PLACEHOLDERS, extract, render } from './estrai-testi.mjs';

const errors = [];
const warnings = [];
const read = (p) => fs.readFileSync(p, 'utf8');

if (!fs.existsSync('src/i18n/it.json') || !fs.existsSync('src/i18n/en.json')) {
  console.log('i18n: nessun testo ancora');
  process.exit(0);
}

// 1. Generated files match a fresh extraction, byte for byte.
const { entries, errors: gddErrors } = extract(read('docs/GDD.md'));
errors.push(...gddErrors);
const fresh = render(entries);
for (const [name, content] of Object.entries(fresh)) {
  const file = path.join('src/i18n', name);
  if (!fs.existsSync(file) || read(file) !== content) {
    errors.push(`${file} non coincide con il GDD: eseguire npm run i18n:extract`);
  }
}

// 2. Same keys, no empty values, same placeholders, allowed placeholders only.
const it = JSON.parse(read('src/i18n/it.json'));
const en = JSON.parse(read('src/i18n/en.json'));
const ph = (s) => [...s.matchAll(/\{([^{}]*)\}/g)].map((m) => m[1]).sort();
for (const k of new Set([...Object.keys(it), ...Object.keys(en)])) {
  if (!(k in it) || !(k in en)) {
    errors.push(`${k}: presente solo in una lingua`);
    continue;
  }
  if (!it[k] || !en[k]) errors.push(`${k}: valore vuoto`);
  if (ph(it[k]).join() !== ph(en[k]).join()) errors.push(`${k}: segnaposto diversi`);
  for (const p of [...ph(it[k]), ...ph(en[k])]) {
    if (!PLACEHOLDERS.includes(p)) errors.push(`${k}: segnaposto non ammesso {${p}}`);
  }
}

// 3/4. Keys used in the code.
function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.ts$/.test(e.name) && !/\.test\.ts$/.test(e.name)) out.push(p);
  }
  return out;
}
const used = new Map();
const re = /(?<![\w.$])(?:t|k)\(\s*(['"])([^'"\n]+)\1/g;
for (const f of walk('src')) {
  if (f.startsWith(path.join('src', 'i18n') + path.sep)) continue;
  for (const m of read(f).matchAll(re)) {
    if (!used.has(m[2])) used.set(m[2], f);
  }
}
// Keys written as plain string literals (level data, event payloads) count as used too.
const literal = new Set();
const patterns = [];
for (const f of walk('src')) {
  if (
    f.startsWith(path.join('src', 'i18n') + path.sep) ||
    f.startsWith(path.join('src', 'testing') + path.sep)
  )
    continue;
  for (const m of read(f).matchAll(/(['"`])([a-z0-9_]+(?:\.[a-z0-9_]+)+)\1/g)) literal.add(m[2]);
  // Keys built from a template literal (`l01.twist.${n}`): the interpolation matches one key segment.
  for (const m of read(f).matchAll(/`([^`\n]*\$\{[^`\n]*)`/g)) {
    const shape = m[1].replace(/\$\{[^}]*\}/g, '\0');
    if (/^[a-z0-9_]+\.[a-z0-9_.\0]*$/.test(shape)) {
      patterns.push(new RegExp(`^${shape.replaceAll('.', '\\.').replaceAll('\0', '[a-z0-9_]+')}$`));
    }
  }
}
for (const [k, f] of used) {
  if (!(k in it)) errors.push(`${f}: chiave inesistente "${k}"`);
}

const allow = new Set(JSON.parse(read('scripts/i18n-allow-unused.json')));
const unused = Object.keys(it).filter(
  (k) => !used.has(k) && !literal.has(k) && !patterns.some((p) => p.test(k)) && !allow.has(k),
);

function strictActive() {
  try {
    const target = read('scripts/i18n-strict-from.txt').trim();
    const fasi = JSON.parse(read('.autonomo/fasi.json')).fasi.map((f) => f.id);
    const current = JSON.parse(read('.autonomo/stato.json')).fase;
    const a = fasi.indexOf(current);
    const b = fasi.indexOf(target);
    return a >= 0 && b >= 0 && a >= b;
  } catch {
    return false;
  }
}
if (unused.length) {
  const msg = `${unused.length} chiavi mai usate nel codice (prima: ${unused.slice(0, 3).join(', ')})`;
  if (strictActive()) errors.push(msg);
  else warnings.push(msg);
}

for (const w of warnings) console.warn(`i18n: avviso: ${w}`);
if (errors.length) {
  for (const e of errors) console.error(`i18n: ${e}`);
  process.exit(1);
}
console.log(`i18n: ok (${Object.keys(it).length} chiavi)`);
