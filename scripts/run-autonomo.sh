#!/usr/bin/env bash
# Autonomous development loop for "Sono ancora qui / Still Here".
# Runs the headless orchestrator one step ("giro") at a time until every phase is done,
# saving work after each step, waiting out Claude Pro usage limits, and enforcing the
# anti-blocking rules of docs/PIANO.md §7.
#
# Usage: scripts/run-autonomo.sh [--dry-run] [--giri N] [--simula-limite] [--resta-attivo] [--help]
#   --dry-run        do not call Claude, do not touch git: simulate the state machine on a copy of the state
#   --giri N         stop after N steps (default: unlimited; 80 in dry-run)
#   --simula-limite  in dry-run, pretend the 2nd step hits a usage limit (tests the backoff path)
#   --resta-attivo   on a terminal state (STOP, end, final failure) idle instead of exiting (for the container)
# Stop gracefully at any time by creating the file .autonomo/STOP.
set -Eeuo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."
ROOT="$(pwd)"

DRY_RUN=0
MAX_GIRI=0
SIMULA_LIMITE=0
RESTA_ATTIVO=0
while [[ $# -gt 0 ]]; do
  case "$1" in
    --dry-run) DRY_RUN=1 ;;
    --giri) MAX_GIRI="${2:?--giri richiede un numero}"; shift ;;
    --simula-limite) SIMULA_LIMITE=1 ;;
    --resta-attivo) RESTA_ATTIVO=1 ;;
    -h|--help) sed -n '2,14p' "$0"; exit 0 ;;
    *) echo "Argomento sconosciuto: $1" >&2; exit 2 ;;
  esac
  shift
done

AUTO_DIR=".autonomo"
LOG_DIR="$AUTO_DIR/log"
PROMPT_FILE="$AUTO_DIR/prompt-orchestratore.md"
GIRO_TIMEOUT="${GIRO_TIMEOUT:-10800}"   # 3 hours per step at most
BACKOFF=(900 1800 3600 7200 14400 28800 43200 86400)  # 15 min ... 24 h, then 24 h forever
MAX_GIRI_SENZA_PROGRESSO=3
MAX_GIRI_FASE_RIPIEGO=40
MAX_GIRI_FASE_SALTO=60
MAX_TENTATIVI_FINALI=3
INATTIVO_MIN="${INATTIVO_MIN:-15}"  # minutes with no transcript writes and no child process: the step is hung
TRANSCRIPT_DIR="${CLAUDE_CONFIG_DIR:-$HOME/.claude}/projects"
# One step per process: no self-scheduling, no questions, no plan mode.
STRUMENTI_VIETATI=(ScheduleWakeup CronCreate CronDelete CronList RemoteTrigger PushNotification AskUserQuestion EnterPlanMode ExitPlanMode)
GIRO_BREVE_S=60   # a successful step this short that changes nothing is suspicious (hidden limit)

mkdir -p "$LOG_DIR"
RUN_LOG="$LOG_DIR/run-autonomo.log"

if [[ "$DRY_RUN" -eq 1 ]]; then
  DRY_DIR="$AUTO_DIR/dry-run"
  rm -rf "$DRY_DIR"
  mkdir -p "$DRY_DIR"
  cp "$AUTO_DIR/stato.json" "$DRY_DIR/stato.json"
  cp docs/DECISIONI.md "$DRY_DIR/DECISIONI.md"
  export STATO_FILE="$DRY_DIR/stato.json"
  export DECISIONI_FILE="$DRY_DIR/DECISIONI.md"
  export STORICO_FILE="$DRY_DIR/storico.jsonl"
  RUN_LOG="$DRY_DIR/run-autonomo.log"
  LOG_DIR="$DRY_DIR"
  [[ "$MAX_GIRI" -eq 0 ]] && MAX_GIRI=80
fi

log() {
  printf '[%s] %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*" | tee -a "$RUN_LOG"
}

stato() {
  node scripts/stato.mjs "$@"
}

# Terminal states: exit, or idle forever when running as the container's main process
# (so that the restart policy does not start the loop again and again).
termina() {
  local code="$1"
  if [[ "$RESTA_ATTIVO" -eq 1 && "$DRY_RUN" -eq 0 ]]; then
    log "Esecuzione ferma (codice $code). Il container resta attivo senza lavorare. Per ripartire: scripts/avvia-container.sh riprendi"
    exec sleep infinity
  fi
  exit "$code"
}

# Fingerprint of the real work: HEAD plus every change outside .autonomo/ (state and logs excluded).
impronta_lavoro() {
  {
    git rev-parse HEAD 2>/dev/null || echo none
    git diff HEAD -- . ':(exclude).autonomo' 2>/dev/null || true
    git ls-files --others --exclude-standard -- . ':(exclude).autonomo' 2>/dev/null || true
  } | sha1sum | cut -c1-40
}

# Leftovers of an interrupted step: stale git lock, preview servers still holding the e2e ports.
pulizia_giro() {
  [[ "$DRY_RUN" -eq 1 ]] && return 0
  if [[ -f .git/index.lock ]] && ! pgrep -x git >/dev/null 2>&1; then
    log "Rimuovo .git/index.lock rimasto da un giro interrotto"
    rm -f .git/index.lock
  fi
  pkill -f 'vite preview' >/dev/null 2>&1 || true
}

attendi() {
  local secs="$1" motivo="$2"
  if [[ "$DRY_RUN" -eq 1 ]]; then
    log "(dry-run) attesa di ${secs}s per '${motivo}' saltata"
    return 0
  fi
  log "Attesa di ${secs}s ($(( secs / 60 )) min) per: ${motivo}"
  local restanti="$secs"
  while [[ "$restanti" -gt 0 ]]; do
    if [[ -f "$AUTO_DIR/STOP" ]]; then
      log "Trovato $AUTO_DIR/STOP durante l'attesa: esco."
      termina 0
    fi
    local passo=300
    [[ "$restanti" -lt "$passo" ]] && passo="$restanti"
    sleep "$passo"
    restanti=$(( restanti - passo ))
    if (( restanti > 0 && restanti % 3600 < 300 )); then
      log "... ancora $(( restanti / 60 )) min di attesa"
    fi
  done
}

# Classify the output of a step: limite | auth | rete | ok
classifica() {
  local file="$1"
  if grep -qiE 'usage limit|limit reached|rate.?limit|too many requests|weekly limit|5-hour limit|out of extra usage|resets? (at )?[0-9]' "$file"; then
    echo limite
  elif grep -qiE 'invalid api key|please run /login|not logged in|authentication_error|unauthorized|oauth token (has )?expired|credit balance' "$file"; then
    echo auth
  elif grep -qiE 'overloaded|api error: 5[0-9][0-9]|internal server error|bad gateway|service unavailable|ECONNRESET|ETIMEDOUT|ENOTFOUND|fetch failed|socket hang up|network error' "$file"; then
    echo rete
  else
    echo ok
  fi
}

# Seconds to wait after a usage limit: use the reset time if the message contains one, else exponential backoff.
attesa_limite() {
  local file="$1" n_limiti="$2" now epoch testo
  now="$(date +%s)"
  epoch="$(grep -oE '\|[0-9]{10}' "$file" | tail -n 1 | tr -d '|' || true)"
  if [[ -n "$epoch" && "$epoch" -gt "$now" ]]; then
    echo $(( epoch - now + 120 ))
    return 0
  fi
  testo="$(grep -oiE 'resets? (at |on )?[A-Za-z0-9 ,:]{1,30}(am|pm)?' "$file" | tail -n 1 | sed -E 's/^[Rr]esets? (at |on )?//' || true)"
  if [[ -n "$testo" ]]; then
    local target
    if target="$(date -d "$testo" +%s 2>/dev/null)"; then
      if [[ "$target" -le "$now" ]]; then target=$(( target + 86400 )); fi
      local diff=$(( target - now + 300 ))
      if [[ "$diff" -gt 0 && "$diff" -lt $(( 8 * 86400 )) ]]; then
        echo "$diff"
        return 0
      fi
    fi
  fi
  local i=$(( n_limiti - 1 ))
  [[ "$i" -ge "${#BACKOFF[@]}" ]] && i=$(( ${#BACKOFF[@]} - 1 ))
  [[ "$i" -lt 0 ]] && i=0
  echo "${BACKOFF[$i]}"
}

esegui_giro() {
  local n="$1" out="$2"
  if [[ "$DRY_RUN" -eq 1 ]]; then
    if [[ "$SIMULA_LIMITE" -eq 1 && "$n" -eq 2 ]]; then
      printf '{"is_error":true,"result":"Claude AI usage limit reached|%s"}\n' "$(( $(date +%s) + 3600 ))" > "$out"
      return 1
    fi
    local riga
    riga="$(stato simula-giro)"
    printf '{"is_error":false,"result":"simulato\\nESITO: {\\"nota\\":\\"%s\\"}"}\n' "$riga" > "$out"
    return 0
  fi
  local prompt
  prompt="$(cat "$PROMPT_FILE")"
  timeout --kill-after=60 "$GIRO_TIMEOUT" \
    claude -p "$prompt" \
      --model sonnet \
      --fallback-model haiku \
      --dangerously-skip-permissions \
      --disallowedTools "${STRUMENTI_VIETATI[@]}" \
      --output-format json \
      > "$out" 2>&1 &
  local tpid=$! rc=0
  sorveglia_giro "$tpid"
  wait "$tpid" || rc=$?
  if [[ -f "$LOG_DIR/.giro-inattivo" ]]; then
    rm -f "$LOG_DIR/.giro-inattivo"
    return 125
  fi
  return "$rc"
}

# Watchdog: claude -p sometimes stays alive after its final answer (seen with background subagents).
# If no transcript has been written for INATTIVO_MIN minutes and claude has no child process
# (so no long command such as verify:full is running), stop the step.
sorveglia_giro() {
  local tpid="$1" cpid
  while kill -0 "$tpid" 2>/dev/null; do
    sleep 60
    kill -0 "$tpid" 2>/dev/null || break
    cpid="$(pgrep -P "$tpid" | head -n 1 || true)"
    [[ -n "$cpid" ]] || continue
    if pgrep -P "$cpid" >/dev/null 2>&1; then
      continue
    fi
    if [[ -n "$(find "$TRANSCRIPT_DIR" -name '*.jsonl' -mmin "-$INATTIVO_MIN" -print -quit 2>/dev/null)" ]]; then
      continue
    fi
    log "Giro inattivo da $INATTIVO_MIN min (claude non scrive e non ha processi figli): lo interrompo"
    touch "$LOG_DIR/.giro-inattivo"
    kill "$cpid" 2>/dev/null || true
    break
  done
}

ha_origin() {
  git remote get-url origin >/dev/null 2>&1
}

salva_lavoro() {
  local n="$1"
  if [[ "$DRY_RUN" -eq 1 ]]; then
    log "(dry-run) salvataggio git saltato"
    return 0
  fi
  local branch fase passo
  branch="$(git branch --show-current || true)"
  fase="$(stato get fase | tr '[:upper:]' '[:lower:]')"
  passo="$(stato get passo)"
  if [[ -n "$(git status --porcelain)" ]]; then
    git add -A
    if [[ "$branch" == fase/* ]]; then
      git commit -q -m "chore(${fase}): wip ${passo} giro ${n}" -m "Co-Authored-By: Claude Sonnet <noreply@anthropic.com>" || log "Commit di lavoro non riuscito"
    else
      git commit -q -m "chore(state): giro ${n} (${fase} ${passo})" -m "Co-Authored-By: Claude Sonnet <noreply@anthropic.com>" || log "Commit dello stato non riuscito"
    fi
  fi
  if ha_origin && [[ -n "$branch" ]]; then
    git push -q -u origin "$branch" 2>>"$RUN_LOG" || log "Push di '$branch' non riuscito (riprovo al prossimo giro)"
  fi
}

prepara_ambiente() {
  for cmd in node git; do
    command -v "$cmd" >/dev/null || { echo "Manca il comando: $cmd" >&2; exit 1; }
  done
  if [[ "$DRY_RUN" -eq 0 ]]; then
    for cmd in claude npm timeout; do
      command -v "$cmd" >/dev/null || { echo "Manca il comando: $cmd" >&2; exit 1; }
    done
    git config --global --add safe.directory "$ROOT" 2>/dev/null || true
    if command -v gh >/dev/null && gh auth status >/dev/null 2>&1; then
      gh auth setup-git >/dev/null 2>&1 || true
    else
      log "ATTENZIONE: gh non autenticato: push e deploy non funzioneranno (vedi docs/SETUP.md)"
    fi
    if [[ -f package-lock.json && ! -d node_modules/.bin ]]; then
      log "node_modules assente: npm ci"
      npm ci >> "$RUN_LOG" 2>&1 || log "npm ci non riuscito (ci penserà l'agente)"
    fi
  fi
  stato valida || { echo "Stato non valido: correggi $AUTO_DIR/stato.json" >&2; exit 1; }
}

controllo_finale() {
  log "Stato: finito. Controllo finale."
  if [[ "$DRY_RUN" -eq 1 ]]; then
    log "(dry-run) controllo finale simulato: OK"
    return 0
  fi
  local ok=1
  if ! npm run verify:full > "$LOG_DIR/verify-finale.out" 2>&1; then
    ok=0
    log "npm run verify:full è ROSSO nel controllo finale"
  fi
  local deploy_fatto url
  deploy_fatto="$(node -e 'const s=require("./.autonomo/stato.json");console.log(s.deploy.fatto?1:0)')"
  url="$(node -e 'const s=require("./.autonomo/stato.json");console.log(s.deploy.url||"")')"
  if [[ "$deploy_fatto" -eq 1 && -n "$url" ]]; then
    if grep -q 'still-here-version' <<< "$(curl -fsSL "$url" || true)"; then
      log "Sito online: $url"
    else
      log "Il sito $url non risponde come previsto"
      ok=0
    fi
  else
    log "Deploy non riuscito o non registrato: il report finale lo deve indicare."
  fi
  [[ -f docs/REPORT-FINALE.md ]] || { log "Manca docs/REPORT-FINALE.md"; ok=0; }
  if [[ "$ok" -eq 1 ]]; then
    return 0
  fi
  local tentativi=0
  [[ -f "$AUTO_DIR/tentativi-finali" ]] && tentativi="$(cat "$AUTO_DIR/tentativi-finali")"
  tentativi=$(( tentativi + 1 ))
  echo "$tentativi" > "$AUTO_DIR/tentativi-finali"
  if [[ "$tentativi" -gt "$MAX_TENTATIVI_FINALI" || "$deploy_fatto" -eq 0 ]]; then
    log "Controllo finale non superato dopo $tentativi tentativi (o deploy non riuscito): mi fermo. Vedi docs/REPORT-FINALE.md e $RUN_LOG."
    termina 3
  fi
  log "Riporto F32 al passo inizio su un nuovo branch (tentativo finale $tentativi/$MAX_TENTATIVI_FINALI)"
  stato set finito false
  stato set fase '"F32"'
  stato set passo '"inizio"'
  return 1
}

main() {
  prepara_ambiente
  if command -v flock >/dev/null && [[ "$DRY_RUN" -eq 0 ]]; then
    exec 9>"$AUTO_DIR/.lock"
    flock -n 9 || { echo "Un'altra istanza è già in esecuzione" >&2; exit 1; }
  fi
  log "=== Avvio run-autonomo (dry-run=$DRY_RUN) — fase $(stato get fase), passo $(stato get passo) ==="

  local giro=0 n_limiti=0 n_crash=0 n_anomali=0
  if [[ "$DRY_RUN" -eq 0 && -f "$AUTO_DIR/storico.jsonl" ]]; then
    giro="$(wc -l < "$AUTO_DIR/storico.jsonl" | tr -d ' ')"
  fi

  while true; do
    if [[ -f "$AUTO_DIR/STOP" ]]; then
      log "Trovato $AUTO_DIR/STOP: esco senza errori (cancellalo per riprendere)."
      termina 0
    fi
    if [[ "$(stato get finito)" == "true" ]]; then
      if controllo_finale; then
        log "=== FINE: tutte le fasi completate. Report: docs/REPORT-FINALE.md ==="
        termina 0
      fi
    fi
    if [[ "$MAX_GIRI" -gt 0 && "$giro" -ge "$MAX_GIRI" ]]; then
      log "Raggiunto il limite di $MAX_GIRI giri: esco."
      exit 0
    fi

    giro=$(( giro + 1 ))
    local prima_firma prima_impronta prima_passo out rc classe attesa=0 fase_prima inizio_giro durata progresso=1
    pulizia_giro
    stato valida
    cp "${STATO_FILE:-$AUTO_DIR/stato.json}" "$LOG_DIR/stato.backup.json"
    prima_firma="$(stato firma)"
    prima_impronta="$(impronta_lavoro)"
    fase_prima="$(stato get fase)"
    prima_passo="${fase_prima}/$(stato get passo)"
    out="$LOG_DIR/giro-$(printf '%05d' "$giro").json"
    log "--- Giro $giro: $prima_passo ---"

    rc=0
    inizio_giro="$(date +%s)"
    esegui_giro "$giro" "$out" || rc=$?
    durata=$(( $(date +%s) - inizio_giro ))
    classe="$(classifica "$out")"
    # A successful step that produced its ESITO line is "ok" even if its text mentions a limit;
    # without ESITO, a limit message wins (limits can come back with is_error=false).
    if [[ "$rc" -eq 0 ]] && grep -q '"is_error": *false' "$out" && { grep -q 'ESITO:' "$out" || [[ "$classe" != "limite" ]]; }; then
      classe="ok"
    fi
    if [[ "$rc" -eq 124 || "$rc" -eq 137 ]]; then classe="timeout"; fi
    if [[ "$rc" -eq 125 ]]; then classe="inattivo"; fi
    if [[ "$classe" == "ok" && "$rc" -ne 0 ]]; then classe="crash"; fi

    # The orchestrator may have corrupted the state: restore the backup.
    if ! stato valida 2>>"$RUN_LOG"; then
      log "Stato non valido dopo il giro: ripristino la copia di sicurezza"
      cp "$LOG_DIR/stato.backup.json" "${STATO_FILE:-$AUTO_DIR/stato.json}"
    fi
    if [[ "$(stato firma)" == "$prima_firma" && "$(impronta_lavoro)" == "$prima_impronta" ]]; then
      progresso=0
    fi
    if [[ "$classe" == "ok" && "$progresso" -eq 0 && "$durata" -lt "$GIRO_BREVE_S" && "$DRY_RUN" -eq 0 ]]; then
      classe="anomalo"
    fi

    case "$classe" in
      limite)
        n_limiti=$(( n_limiti + 1 ))
        attesa="$(attesa_limite "$out" "$n_limiti")"
        ;;
      auth)
        attesa=3600
        log "ERRORE DI AUTENTICAZIONE: rifare il login di Claude Code nel container (docs/SETUP.md). Riprovo tra 1 h."
        ;;
      rete)
        attesa=300
        ;;
      timeout|crash)
        n_crash=$(( n_crash + 1 ))
        attesa=120
        [[ "$n_crash" -ge 5 ]] && attesa=1800
        log "Giro terminato in modo anomalo ($classe, codice $rc)"
        ;;
      anomalo)
        n_anomali=$(( n_anomali + 1 ))
        attesa=$(( 600 * n_anomali ))
        [[ "$attesa" -gt 3600 ]] && attesa=3600
        log "Giro di ${durata}s senza alcun effetto: probabile limite non segnalato. Attendo."
        ;;
      ok)
        n_limiti=0
        n_crash=0
        n_anomali=0
        ;;
    esac

    # Anti-blocking bookkeeping (only when the step really ran).
    if [[ "$classe" == "ok" || "$classe" == "crash" || "$classe" == "timeout" || "$classe" == "inattivo" ]]; then
      if [[ "$(stato get fase)" == "$fase_prima" ]]; then
        local giri_fase
        giri_fase="$(stato incrementa giri_fase)"
        if [[ "$progresso" -eq 0 ]]; then
          local senza
          senza="$(stato incrementa giri_senza_progresso)"
          if [[ "$senza" -ge "$MAX_GIRI_SENZA_PROGRESSO" ]]; then
            log "Nessun progresso da $senza giri: passo forzato a $(stato forza-anti-blocco)"
          fi
        else
          stato set giri_senza_progresso 0
        fi
        if [[ "$giri_fase" -ge "$MAX_GIRI_FASE_SALTO" ]]; then
          log "Fase $fase_prima: $giri_fase giri. Salto forzato."
          if [[ "$DRY_RUN" -eq 0 ]]; then
            salva_lavoro "$giro"
            git checkout -q main 2>>"$RUN_LOG" || true
          fi
          stato salta "superati $MAX_GIRI_FASE_SALTO giri" >/dev/null
        elif [[ "$giri_fase" -ge "$MAX_GIRI_FASE_RIPIEGO" && "$(stato get ripiego)" != "true" && "$(stato get passo)" != "ripiego" ]]; then
          log "Fase $fase_prima: $giri_fase giri. Ripiego forzato: $(stato forza-ripiego)"
        fi
      fi
    fi

    salva_lavoro "$giro"
    stato registra "$giro" "$classe" "$rc" "$attesa" "$prima_passo" "$(stato esito "$out")"
    log "Giro $giro: $classe → $(stato get fase)/$(stato get passo)"

    if [[ "$attesa" -gt 0 ]]; then
      attendi "$attesa" "$classe"
    fi
  done
}

main
