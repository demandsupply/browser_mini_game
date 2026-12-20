#!/usr/bin/env node
// Live, human-readable view of what Claude Code is doing in the container.
// Follows the session transcripts (~/.claude/projects/-workspace/**/*.jsonl) of the
// orchestrator and of its subagents, printing text, tool calls and short tool results.
// Usage (inside the container): node scripts/guarda.mjs [--tutto]
//   --tutto  also replay transcripts written before the viewer started (last 30 minutes)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'projects');
const replay = process.argv.includes('--tutto');
const startedAt = Date.now() - (replay ? 30 * 60 * 1000 : 0);
const offsets = new Map(); // file -> bytes already read
const partial = new Map(); // file -> incomplete trailing line

const color = (code, s) => (process.stdout.isTTY ? `\x1b[${code}m${s}\x1b[0m` : s);
const short = (s, n) => {
  const one = String(s).replace(/\s+/g, ' ').trim();
  return one.length > n ? `${one.slice(0, n)}…` : one;
};

function listFiles(dir) {
  let out = [];
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out = out.concat(listFiles(p));
    else if (e.name.endsWith('.jsonl')) out.push(p);
  }
  return out;
}

function label(file) {
  const m = /agent-([0-9a-f]+)\.jsonl$/.exec(file);
  return m ? color('35', `[agente ${m[1].slice(0, 6)}]`) : color('36', '[orchestratore]');
}

function describeInput(name, input) {
  if (!input || typeof input !== 'object') return '';
  if (name === 'Bash') return input.command;
  if (name === 'Agent' || name === 'Task') return `${input.subagent_type || ''}: ${input.description || ''}`;
  if (input.file_path) return input.file_path;
  if (input.pattern) return input.pattern;
  return JSON.stringify(input);
}

function printEntry(tag, entry) {
  const msg = entry.message;
  if (!msg || !Array.isArray(msg.content)) return;
  for (const part of msg.content) {
    if (entry.type === 'assistant' && part.type === 'text' && part.text.trim()) {
      console.log(`${tag} ${part.text.trim()}`);
    } else if (entry.type === 'assistant' && part.type === 'tool_use') {
      console.log(
        `${tag} ${color('33', `▶ ${part.name}`)} ${short(describeInput(part.name, part.input), 220)}`,
      );
    } else if (entry.type === 'user' && part.type === 'tool_result') {
      const text = Array.isArray(part.content)
        ? part.content.map((c) => c.text || '').join(' ')
        : String(part.content ?? '');
      const mark = part.is_error ? color('31', '✗') : color('32', '✓');
      console.log(`${tag}   ${mark} ${color('2', short(text, 160))}`);
    }
  }
}

let firstPoll = true;

function poll() {
  for (const file of listFiles(ROOT)) {
    let stat;
    try {
      stat = fs.statSync(file);
    } catch {
      continue;
    }
    if (!offsets.has(file)) {
      // Files already there at start: follow from their end (or replay recent ones with --tutto).
      // Files created later (new step, new subagent): read from the beginning.
      const fromStart = firstPoll ? replay && stat.mtimeMs >= startedAt : true;
      offsets.set(file, fromStart ? 0 : stat.size);
      if (fromStart) console.log(color('2', `— segue ${path.relative(ROOT, file)}`));
    }
    const from = offsets.get(file);
    if (stat.size <= from) continue;
    const fd = fs.openSync(file, 'r');
    const buf = Buffer.alloc(stat.size - from);
    fs.readSync(fd, buf, 0, buf.length, from);
    fs.closeSync(fd);
    offsets.set(file, stat.size);
    const text = (partial.get(file) || '') + buf.toString('utf8');
    const lines = text.split('\n');
    partial.set(file, lines.pop() || '');
    const tag = label(file);
    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        printEntry(tag, JSON.parse(line));
      } catch {
        // ignore malformed lines
      }
    }
  }
  firstPoll = false;
}

console.log(color('2', `Seguo ${ROOT} (Ctrl+C per uscire: il lavoro continua)`));
poll();
setInterval(poll, 1000);
