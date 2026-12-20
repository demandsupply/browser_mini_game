#!/usr/bin/env node
// State helper for the autonomous run. No dependencies (Node >= 20).
// Usage: node scripts/stato.mjs <command> [args] [--file path]
//   get [field]            print the state (or one field) as JSON
//   valida                 exit 0 if the state is valid, 1 otherwise (prints the reasons)
//   set <field> <json>     set a top-level field
//   incrementa <field>     add 1 to a numeric top-level field
//   firma                  print a progress signature (phase|step|counters)
//   forza-anti-blocco      move to "sblocco" (or "ripiego" if already used), remembering the current step
//   forza-ripiego          move to "ripiego"
//   salta <motivo>         skip the current phase, log it in docs/DECISIONI.md, move to the next phase
//   simula-giro            dry-run: advance the state machine by one step without doing any work
import fs from 'node:fs';
import path from 'node:path';

const STEPS = [
  'inizio',
  'mini-piano',
  'implementazione',
  'verifica',
  'review',
  'correzione',
  'test',
  'verifica-finale',
  'chiusura',
  'sblocco',
  'ripiego',
];

const args = process.argv.slice(2);
let file = process.env.STATO_FILE || '.autonomo/stato.json';
const fileIdx = args.indexOf('--file');
if (fileIdx !== -1) {
  file = args[fileIdx + 1];
  args.splice(fileIdx, 2);
}
const phasesFile = process.env.FASI_FILE || '.autonomo/fasi.json';
const decisionsFile = process.env.DECISIONI_FILE || 'docs/DECISIONI.md';
const [cmd, ...rest] = args;

const read = () => JSON.parse(fs.readFileSync(file, 'utf8'));
const write = (s) => {
  s.aggiornato = new Date().toISOString();
  fs.writeFileSync(file, JSON.stringify(s, null, 2) + '\n');
};
const phases = () => JSON.parse(fs.readFileSync(phasesFile, 'utf8')).fasi;

function validate(s) {
  const errors = [];
  const ids = phases().map((f) => f.id);
  const isInt = (v) => Number.isInteger(v) && v >= 0;
  if (s.versione !== 1) errors.push('versione != 1');
  if (!ids.includes(s.fase)) errors.push(`fase sconosciuta: ${s.fase}`);
  if (!STEPS.includes(s.passo)) errors.push(`passo non valido: ${s.passo}`);
  if (s.passo_rientro !== null && !STEPS.includes(s.passo_rientro)) errors.push('passo_rientro non valido');
  for (const k of ['ciclo_review', 'tentativi_fix', 'giri_fase', 'giri_senza_progresso'])
    if (!isInt(s[k])) errors.push(`${k} non è un intero >= 0`);
  for (const k of ['sblocco_usato', 'ripiego', 'finito'])
    if (typeof s[k] !== 'boolean') errors.push(`${k} non è booleano`);
  for (const k of ['fasi_completate', 'fasi_saltate', 'quarantene'])
    if (!Array.isArray(s[k])) errors.push(`${k} non è un array`);
  if (typeof s.deploy !== 'object' || s.deploy === null || typeof s.deploy.fatto !== 'boolean')
    errors.push('deploy non valido');
  return errors;
}

function nextPhase(id) {
  const list = phases();
  const i = list.findIndex((f) => f.id === id);
  return i >= 0 && i + 1 < list.length ? list[i + 1].id : null;
}

function resetCounters(s) {
  Object.assign(s, {
    passo: 'inizio',
    passo_rientro: null,
    ciclo_review: 0,
    tentativi_fix: 0,
    sblocco_usato: false,
    ripiego: false,
    giri_fase: 0,
    giri_senza_progresso: 0,
  });
}

function appendDecision(title, body) {
  if (!fs.existsSync(decisionsFile)) return 'D-???';
  const text = fs.readFileSync(decisionsFile, 'utf8');
  const nums = [...text.matchAll(/^## D-(\d{3})/gm)].map((m) => Number(m[1]));
  const n = String((nums.length ? Math.max(...nums) : 0) + 1).padStart(3, '0');
  fs.appendFileSync(decisionsFile, `\n## D-${n} — ${title}\n${body}\n`);
  return `D-${n}`;
}

function antiBlock(s, forceRipiego) {
  if (!forceRipiego && !s.sblocco_usato) {
    s.passo_rientro = s.passo === 'sblocco' || s.passo === 'ripiego' ? s.passo_rientro : s.passo;
    s.passo = 'sblocco';
  } else {
    s.passo_rientro = s.passo === 'sblocco' || s.passo === 'ripiego' ? s.passo_rientro : s.passo;
    s.passo = 'ripiego';
  }
  s.giri_senza_progresso = 0;
}

function simulate(s) {
  const phase = phases().find((f) => f.id === s.fase);
  const order = {
    inizio: phase?.mini_piano ? 'mini-piano' : 'implementazione',
    'mini-piano': 'implementazione',
    implementazione: 'verifica',
    verifica: 'review',
    correzione: 'review',
    review: 'test',
    test: 'verifica-finale',
    'verifica-finale': 'chiusura',
    sblocco: s.passo_rientro || 'verifica',
    ripiego: 'chiusura',
  };
  if (s.passo === 'chiusura') {
    s.fasi_completate.push(s.fase);
    const next = nextPhase(s.fase);
    if (next) {
      s.fase = next;
      resetCounters(s);
    } else s.finito = true;
  } else {
    s.passo = order[s.passo];
  }
  s.ultimo_esito = `dry-run: simulato passo -> ${s.fase}/${s.passo}`;
}

const s = read();
switch (cmd) {
  case 'get': {
    const v = rest[0] ? s[rest[0]] : s;
    console.log(typeof v === 'string' ? v : JSON.stringify(v));
    break;
  }
  case 'valida': {
    const errors = validate(s);
    if (errors.length) {
      console.error(errors.join('\n'));
      process.exit(1);
    }
    break;
  }
  case 'set':
    s[rest[0]] = JSON.parse(rest[1]);
    write(s);
    break;
  case 'incrementa':
    s[rest[0]] = (Number(s[rest[0]]) || 0) + 1;
    write(s);
    console.log(s[rest[0]]);
    break;
  case 'firma':
    console.log(
      [s.fase, s.passo, s.ciclo_review, s.tentativi_fix, s.sblocco_usato, s.ripiego, s.finito].join('|'),
    );
    break;
  case 'forza-anti-blocco':
    antiBlock(s, false);
    write(s);
    console.log(s.passo);
    break;
  case 'forza-ripiego':
    antiBlock(s, true);
    write(s);
    console.log(s.passo);
    break;
  case 'salta': {
    const reason = rest.join(' ') || 'limite di giri superato';
    const today = new Date().toISOString().slice(0, 10);
    const id = appendDecision(
      `Fase ${s.fase} saltata dallo script`,
      `- Data: ${today} · Fase: ${s.fase} · Tipo: salto\n- Contesto: ${reason}.\n- Decisione: la fase non è stata unita a main; il lavoro resta sul branch fase/${s.fase} su origin.\n- Motivazione: regola PIANO §7.6 (nessuna fase può bloccare per sempre).\n- Conseguenze: le fasi successive realizzano il minimo indispensabile di questa fase; vedi report finale.`,
    );
    s.fasi_saltate.push(s.fase);
    s.ultimo_errore = `fase ${s.fase} saltata (${id}): ${reason}`;
    const next = nextPhase(s.fase);
    if (next) {
      s.fase = next;
      resetCounters(s);
    } else s.finito = true;
    write(s);
    console.log(s.fase);
    break;
  }
  case 'esito': {
    // Print the ESITO line of an orchestrator run (output file of `claude -p --output-format json`), or nothing.
    let text = fs.existsSync(rest[0]) ? fs.readFileSync(rest[0], 'utf8') : '';
    try {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed.result === 'string') text = parsed.result;
    } catch {
      // not JSON: search the raw text
    }
    const lines = text.split('\n').filter((l) => l.startsWith('ESITO:'));
    console.log(lines.length ? lines[lines.length - 1].slice(6).trim() : '');
    break;
  }
  case 'registra': {
    // registra <giro> <classe> <exit> <attesa_s> <passo_prima> <esito_json_or_empty>
    const [giro, classe, exit, attesa, prima, esito] = rest;
    // Guard: a new phase must be the first one of fasi.json not yet completed or skipped.
    if (s.passo === 'inizio' && !s.finito) {
      const done = new Set([...s.fasi_completate, ...s.fasi_saltate]);
      const pending = phases().find((f) => !done.has(f.id));
      if (pending && pending.id !== s.fase) {
        console.error(`fase corretta: ${s.fase} -> ${pending.id} (prima fase non completata in fasi.json)`);
        s.fase = pending.id;
        s.ultimo_errore = `fase successiva corretta dallo script: ${pending.id}`;
        write(s);
      }
    }
    const line = {
      giro: Number(giro),
      ora: new Date().toISOString(),
      classe,
      exit: Number(exit),
      attesa_s: Number(attesa),
      prima,
      dopo: `${s.fase}/${s.passo}`,
      esito: esito || null,
    };
    fs.appendFileSync(process.env.STORICO_FILE || '.autonomo/storico.jsonl', JSON.stringify(line) + '\n');
    break;
  }
  case 'simula-giro':
    simulate(s);
    write(s);
    console.log(`${s.fase} ${s.passo}${s.finito ? ' FINITO' : ''}`);
    break;
  default:
    console.error(`comando sconosciuto: ${cmd ?? '(nessuno)'}`);
    console.error(
      fs
        .readFileSync(path.resolve(import.meta.dirname ?? '.', 'stato.mjs'), 'utf8')
        .split('\n')
        .slice(1, 13)
        .join('\n'),
    );
    process.exit(2);
}
