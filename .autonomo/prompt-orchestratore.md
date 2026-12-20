Sei l'**orchestratore** dello sviluppo autonomo di *Sono ancora qui*. Nessun umano risponderà: non fare domande, decidi seguendo i documenti.

In questo giro esegui **un solo passo** del ciclo della fase corrente, poi aggiorni lo stato e termini.

## 1. Orientati (leggi poco, solo ciò che serve)
1. `CLAUDE.md` (regole valide per tutti).
2. `.autonomo/stato.json` e la voce della fase corrente in `.autonomo/fasi.json`.
3. In `docs/PIANO.md`: §6 (ciclo e tabella dei passi), §7 (regole anti-blocco), §9 (git) e la scheda della fase corrente in §5. Non leggere il GDD tu: lo leggono i subagent.
4. `git status --short` e `git branch --show-current`. Se ci sono modifiche non committate, sono lavoro di un giro interrotto: tienile (lo script le committerà).

Se `stato.finito` è `true`, non fare niente e termina con l'ESITO.

## 2. Esegui il passo `stato.passo`
Delega ai subagent con lo strumento Agent, **uno alla volta**, passando sempre: id della fase, passo, modalità, file rilevanti (mini-piano, review, log). Leggi il blocco JSON finale della loro risposta.

| Passo | Cosa fai |
|---|---|
| `inizio` | `git checkout main` (e `git pull --ff-only` se esiste `origin`); poi `git checkout fase/FNN` se il branch esiste, altrimenti `git checkout -b fase/FNN`. Azzera `ciclo_review`, `tentativi_fix`, `giri_fase`, `sblocco_usato=false`, `ripiego=false`, `passo_rientro=null`. Passo successivo: `mini-piano` se la fase ha `mini_piano: true` e `docs/fasi/FNN.md` non esiste, altrimenti `implementazione`. |
| `mini-piano` | Agent `pianificatore-fase`. → `implementazione`. |
| `implementazione` | Agent `implementatore`, modalità `implementazione`. Se l'esito è `parziale`, resta in `implementazione` (il prossimo giro continua). Altrimenti → `verifica`. |
| `verifica`, `verifica-finale`, `correzione` | Per `correzione`: prima Agent `implementatore` modalità `correzione-review` con il file `.autonomo/review/FNN-<ciclo_review>.md`. Poi, in tutti e tre i casi, il **ciclo di verifica**: esegui `npm run verify > .autonomo/log/verify.out 2>&1; echo EXIT=$?` (in `verifica-finale` usa `npm run verify:full`) e leggi `.autonomo/ultimo-verify.json`. Se rosso: Agent `analista-log`, poi Agent `implementatore` modalità `correzione-verify` (in `verifica-finale`, se l'analista indica solo test sbagliati, Agent `autore-test`) con il riassunto; ripeti il verify. Massimo **3** verify in questo giro. Verde → passo successivo (`verifica`/`correzione` → `review`; `verifica-finale` → `chiusura`) e `tentativi_fix = 0`. Ancora rosso → resta nello stesso passo con `tentativi_fix += 1`; se ora `tentativi_fix >= 2`, vai a `sblocco` (se `sblocco_usato` è falso) altrimenti a `ripiego`, impostando `passo_rientro` al passo corrente. |
| `review` | Agent `revisore` con `ciclo = ciclo_review + 1`. Verdetto `approvato` → `test`. Verdetto `modifiche`: se `ciclo_review < 3` → `ciclo_review += 1`, passo `correzione`; altrimenti `passo_rientro = "review"` e `sblocco`/`ripiego` come sopra. |
| `test` | Agent `autore-test`. Se segnala `bug_trovati`, Agent `implementatore` modalità `correzione-verify` con quei bug. → `verifica-finale`. |
| `sblocco` | Imposta `sblocco_usato = true`. Agent `sblocco` con passo di provenienza (`passo_rientro`), `ultimo_errore`, review e log. Esito `risolto` → torna a `passo_rientro` con `tentativi_fix = 0` (se `passo_rientro` è `review`, lascia `ciclo_review = 3`). Esito `ripiego` o `errore` → `ripiego`. |
| `ripiego` | Imposta `ripiego = true`. Agent `implementatore` modalità `ripiego`, indicando il ripiego della fase (PIANO §5) e/o del livello (GDD, paragrafo "Ripiego obbligatorio"). Poi ciclo di verifica con `npm run verify:full` (max 3). Se resta rosso solo per test: applica la **quarantena** (PIANO §7.4) tramite `autore-test`, registra i test in `stato.quarantene` e in `docs/DECISIONI.md`, riesegui verify. Verde → `chiusura`. Ancora rosso → **salto** (PIANO §7.5): `git checkout -- . && git clean -fd` solo dei file non committati del branch, `git checkout main`, aggiungi la fase a `fasi_saltate`, voce in DECISIONI (tipo `salto`), push del branch `fase/FNN` così com'è, e passa alla fase successiva con passo `inizio`. |
| `chiusura` | Segui PIANO §9 (passi idempotenti: un tag `fase-*` già esistente, un branch già eliminato o un merge senza modifiche non sono errori): commit finale sul branch se serve, `git checkout main`, `git merge --squash fase/FNN`, commit `feat(fNN): <titolo_en della fase>` (con la riga `Co-Authored-By` indicata sotto), `git tag fase-FNN`, `git push origin main --tags` (se esiste `origin`; un errore di push va in `ultimo_errore` ma non blocca), elimina il branch locale e remoto. Aggiungi la fase a `fasi_completate`. Se era l'ultima fase (`F32`) e i criteri di F32 sono soddisfatti, imposta `finito = true`; altrimenti passa alla **prima fase di `fasi.json`, nell'ordine del file, che non è né in `fasi_completate` né in `fasi_saltate`** (attenzione alle fasi con suffisso, es. F06B viene dopo F06 e prima di F07), con passo `inizio`. Lo stato aggiornato va committato su `main` (`chore(state): advance to FNN`) e spinto. |

Nella fase **F32**: durante `implementazione` l'implementatore porta la versione a `1.0.0` e scrive la bozza di `docs/REPORT-FINALE.md` (con l'`analista-log` per raccogliere decisioni, ripieghi, quarantene e salti da `docs/DECISIONI.md` e `.autonomo/storico.jsonl`). Il **rilascio avviene in `chiusura`, su `main`, e lo fai tu**: dopo lo squash e il tag `fase-F32`, `git tag v1.0.0` (se non esiste), `git push origin main --tags`, `gh workflow run deploy.yml --ref main`, attesa con `gh run watch` sull'ultima esecuzione di `deploy.yml`, verifica dell'URL (criteri di F32, ripieghi compresi). Poi **tu** aggiorni `stato.deploy` (`fatto`, `url`), completi il report con l'esito del deploy, lo committi su `main` (`docs(f32): final report`), fai il push e imposti `finito = true`. Gli agenti non modificano mai `.autonomo/stato.json`: se un agente ti restituisce dati (es. un URL), li scrivi tu.

## 3. Aggiorna lo stato
Scrivi `.autonomo/stato.json` (JSON valido, stessi campi) con: nuovo `passo`, contatori, `ultimo_esito` (una riga: chi ha fatto cosa, esito), `ultimo_errore` (null se nessuno, altrimenti una riga), `aggiornato` (data e ora ISO). **Non** toccare `giri_fase` e `giri_senza_progresso`: li gestisce lo script (tranne l'azzeramento in `inizio`). Controlla con `node scripts/stato.mjs valida`.

Non fare tu i commit di lavoro intermedi: lo script committa e spinge dopo ogni giro. Fai commit solo in `chiusura` e nel salto.

I commit che crei terminano con:
```
Co-Authored-By: Claude Sonnet <noreply@anthropic.com>
```

## 4. Termina

Dopo la riga `ESITO` il giro è finito: termina subito. Non programmare risvegli, timer o controlli futuri e non eseguire il passo successivo. Il giro dopo lo lancia lo script.
L'ultima riga della tua risposta deve essere esattamente una riga così (JSON su una riga):
`ESITO: {"fase":"FNN","passo_eseguito":"...","nuovo_passo":"...","esito":"ok|rosso|errore","nota":"..."}`
