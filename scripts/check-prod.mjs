// Production build checks (PIANO 2.2): no test hooks, no eval, CSP and version meta present.
import fs from 'node:fs';
import path from 'node:path';

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}

const errors = [];
if (!fs.existsSync('dist/index.html')) {
  console.error('check-prod: dist/ not found (run the build first)');
  process.exit(1);
}
const forbidden = ['__STILL_HERE_TEST__', 'test-api', 'VITE_TEST_API', 'hintScale', 'eval(', 'new Function('];
for (const file of walk('dist').filter((f) => /\.(js|html|css|mjs)$/.test(f))) {
  const text = fs.readFileSync(file, 'utf8');
  for (const s of forbidden) {
    if (text.includes(s)) errors.push(`${file}: contains "${s}"`);
  }
}
const html = fs.readFileSync('dist/index.html', 'utf8');
if (!html.includes('http-equiv="Content-Security-Policy"')) errors.push('dist/index.html: missing CSP meta');
if (!html.includes('<meta name="still-here-version"')) errors.push('dist/index.html: missing version meta');

if (errors.length > 0) {
  for (const e of errors) console.error(`check-prod: ${e}`);
  process.exit(1);
}
console.log('check-prod: OK');
