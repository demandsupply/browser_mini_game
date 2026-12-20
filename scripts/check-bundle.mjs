// Bundle budget (PIANO 3 step 9). Sizes in bytes, gzip for JS/CSS.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const KB = 1024;
const limits = { jsTotal: 600 * KB, jsNoPhaser: 160 * KB, css: 20 * KB, fonts: 200 * KB, dist: 3 * KB * KB };

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}
const gz = (f) => zlib.gzipSync(fs.readFileSync(f)).length;

if (!fs.existsSync('dist')) {
  console.error('check-bundle: dist/ not found (run the build first)');
  process.exit(1);
}
const files = walk('dist');
const js = files.filter((f) => f.endsWith('.js'));
const sum = (list, size) => list.reduce((a, f) => a + size(f), 0);
const measured = {
  jsTotal: sum(js, gz),
  jsNoPhaser: sum(
    js.filter((f) => !path.basename(f).startsWith('phaser')),
    gz,
  ),
  css: sum(
    files.filter((f) => f.endsWith('.css')),
    gz,
  ),
  fonts: sum(
    files.filter((f) => /\.(woff2?|ttf|otf)$/.test(f)),
    (f) => fs.statSync(f).size,
  ),
  dist: sum(files, (f) => fs.statSync(f).size),
};

let failed = false;
for (const [k, limit] of Object.entries(limits)) {
  const v = measured[k];
  const bad = v > limit;
  failed ||= bad;
  console.log(`${bad ? 'FAIL' : 'ok  '} ${k}: ${(v / KB).toFixed(1)} KB (max ${(limit / KB).toFixed(0)} KB)`);
}
process.exit(failed ? 1 : 0);
