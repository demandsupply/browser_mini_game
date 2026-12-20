# ADR 0007 — Orchestrazione autonoma a giri

- **Stato:** accettata (2026-12-20, pianificazione)
- **Contesto:** sviluppo interamente autonomo con Claude Code su abbonamento Pro (limite di 5 ore e limite settimanale), in un container, per giorni.
- **Decisione:** uno script (`scripts/run-autonomo.sh`) avvia in modalità headless un orchestratore (Sonnet, `--fallback-model haiku`) che a ogni **giro** esegue un solo passo del ciclo della fase corrente, delegando ai subagent definiti in `.claude/agents/` (modelli secondo `SINTESI.md`), e aggiorna `.autonomo/stato.json`. Lo script, senza usare modelli, salva il lavoro su un branch di fase dopo ogni giro, riconosce i limiti d'uso e aspetta con backoff crescente (fino a 24 h per attesa, ripetuto finché serve), applica limiti di giri e la condizione di fine. Le operazioni deterministiche sullo stato sono in `scripts/stato.mjs` (Node), così lo script non dipende da `jq`.
- **Conseguenze:** ogni giro riparte con un contesto pulito (CLAUDE.md, stato, mini-piano), quindi contesti piccoli e ripresa banale; costo fisso di qualche lettura per giro. Gli agenti lavorano uno alla volta.
