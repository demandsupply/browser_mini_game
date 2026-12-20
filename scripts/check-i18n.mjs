// i18n checks (PIANO 3.1). Skeleton until F03 generates src/i18n/*.json.
import fs from 'node:fs';

if (!fs.existsSync('src/i18n/it.json') || !fs.existsSync('src/i18n/en.json')) {
  console.log('i18n: nessun testo ancora');
  process.exit(0);
}
// TODO(F03): full checks (PIANO 3.1).
console.log('i18n: controlli completi non ancora implementati');
