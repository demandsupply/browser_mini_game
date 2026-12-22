// Quality gate (PIANO section 3). `node scripts/verify.mjs [--full]`.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';

const full = process.argv.includes('--full');
const logDir = '.autonomo/log';
fs.mkdirSync(logDir, { recursive: true });

const e2eArgs = full
  ? ['playwright', 'test']
  : ['playwright', 'test', '--project=chromium', '--project=prod-smoke', '--grep-invert', '@lungo'];

const steps = [
  { name: 'typecheck', cmd: 'npm', args: ['run', 'typecheck'] },
  { name: 'lint', cmd: 'npm', args: ['run', 'lint'] },
  { name: 'format', cmd: 'npm', args: ['run', 'format:check'] },
  { name: 'shell', cmd: 'npm', args: ['run', 'check:sh'] },
  { name: 'unit', cmd: 'npm', args: ['run', 'test:unit'] },
  { name: 'i18n', cmd: 'npm', args: ['run', 'check:i18n'] },
  { name: 'screenshots', cmd: 'node', args: ['scripts/screenshots.mjs', '--check'] },
  { name: 'build', cmd: 'npm', args: ['run', 'build'] },
  { name: 'check-prod', cmd: 'npm', args: ['run', 'check:prod'] },
  { name: 'check-bundle', cmd: 'npm', args: ['run', 'check:bundle'] },
  { name: 'build-test', cmd: 'npm', args: ['run', 'build:test'] },
  { name: 'e2e', cmd: 'npx', args: e2eArgs, preKill: true },
];

function killPreviewServers() {
  // Leftover `vite preview` servers would hold ports 4173/4174.
  spawnSync('pkill', ['-f', 'vite preview'], { stdio: 'ignore' });
}

function run(step) {
  return new Promise((resolve) => {
    const out = fs.openSync(`${logDir}/verify-${step.name}.log`, 'w');
    const child = spawn(step.cmd, step.args, { stdio: ['ignore', out, out], env: process.env });
    child.on('error', () => resolve(false));
    child.on('close', (code) => {
      fs.closeSync(out);
      resolve(code === 0);
    });
  });
}

const results = [];
let failedStep = null;
killPreviewServers();
for (const step of steps) {
  if (step.preKill) killPreviewServers();
  const t0 = Date.now();
  const ok = await run(step);
  const ms = Date.now() - t0;
  results.push({ name: step.name, ok, ms });
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${step.name} (${(ms / 1000).toFixed(1)}s)`);
  if (!ok) {
    failedStep = step.name;
    break;
  }
}
killPreviewServers();

const ok = failedStep === null;
fs.writeFileSync(
  '.autonomo/ultimo-verify.json',
  `${JSON.stringify({ ok, failedStep, steps: results }, null, 2)}\n`,
);
if (!ok) console.log(`verify FAILED at "${failedStep}": see ${logDir}/verify-${failedStep}.log`);
else console.log(`verify${full ? ':full' : ''} OK`);
process.exit(ok ? 0 : 1);
