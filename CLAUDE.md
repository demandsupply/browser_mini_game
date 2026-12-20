# CLAUDE.md — regole per tutti gli agenti

## Il progetto in breve
*Sono ancora qui / Still Here*: gioco da browser desktop in 10 livelli in cui uno sprite dimenticato, Pip, esce un passo alla volta dal gioco, dalla pagina e infine dalla scheda del browser. Il browser è la meccanica principale. TypeScript strict + Vite + Phaser 4 + Vitest + Playwright, pubblicato su GitHub Pages.

Lo sviluppo è **interamente autonomo**: nessun umano risponde alle domande. Tutto ciò che serve è scritto qui:
- `SINTESI.md` — visione e decisioni di partenza. **Fonte di verità. Non si modifica.**
- `docs/GDD.md` — tutto il contenuto: personaggi, grafica, audio, livelli, testi definitivi IT/EN.
- `docs/PIANO.md` — architettura, fasi con criteri di accettazione, ciclo, regole anti-blocco, checklist di review.
- `docs/adr/` — decisioni architetturali. `docs/DECISIONI.md` — registro delle decisioni prese in autonomia.
- `docs/fasi/FNN.md` — mini-piani delle fasi difficili.
- `.autonomo/stato.json` — dove siamo. `.autonomo/fasi.json` — elenco delle fasi.

Ordine di autorità: SINTESI > GDD > PIANO > ADR > DECISIONI > mini-piani.

## Comandi principali
| Comando | Cosa fa |
|---|---|
| `npm ci` | installa le dipendenze (versioni esatte) |
| `npm run dev` | server di sviluppo |
| `npm run verify` | **quality gate di sviluppo** (PIANO §3): tutto, con e2e solo su Chromium e senza i test `@lungo`. Log in `.autonomo/log/verify-*.log`, esito in `.autonomo/ultimo-verify.json` |
| `npm run verify:full` | quality gate completo: e2e su Chromium, Firefox e WebKit, compresi i test `@lungo`. Si usa in `verifica-finale`, `ripiego` e prima della chiusura |
| `npm run typecheck` / `lint` / `format` / `format:check` | singoli controlli (`format` corregge) |
| `npm run test:unit` | Vitest con coverage |
| `npm run e2e -- --project=chromium e2e/l03.spec.ts` | un solo spec su un solo browser |
| `npm run i18n:extract` | rigenera `src/i18n/*.json` e `keys.ts` dal GDD |
| `node scripts/stato.mjs get` | mostra lo stato dell'esecuzione autonoma |

Esegui sempre i comandi lunghi con l'output rediretto su file e leggi solo la coda o gli errori (`npm run verify > .autonomo/log/verify.out 2>&1; tail -n 40 .autonomo/log/verify.out`): risparmia contesto.

## Convenzioni
- **Codice, identificatori, commenti nel codice, messaggi di commit: in inglese.** Commit in formato Conventional Commits con scope della fase: `feat(f11): ...`, `fix(f13): ...`, `test(f15): ...`, `chore(f07): ...`, `docs(f31): ...`.
- **Documentazione (`docs/`, mini-piani, review, DECISIONI, report): in italiano.**
- Nessuna stringa visibile al giocatore nel codice: solo chiavi di testo (`t('l03.title.01')`). I testi vivono nel GDD; i JSON si rigenerano con `npm run i18n:extract` e non si modificano a mano.
- Numeri del GDD (fisica, tempi, soglie, coordinate) in `src/config.ts` o nei `data.ts` dei livelli, mai sparsi nel codice.
- Rispettare i confini architetturali (PIANO §1.3): logica pura senza DOM/Phaser/tempo reale/`Math.random`; API del browser solo tramite `Services`.
- Niente `eval`, `new Function`, `innerHTML` con dati variabili; il nome del giocatore si inserisce con `textContent`.
- Test deterministici: niente `waitForTimeout`, usare l'API di test (`step`, `expect.poll`).
- Per l'API di Phaser 4 consultare le skill in `node_modules/phaser/skills/<argomento>/SKILL.md` (partire da `phaser4-core`). Phaser 4 non è Phaser 3: niente `preFX`/`postFX`/pipeline.

## Definition of done di una fase
1. Tutti i criteri di accettazione della fase in PIANO §5 (e nel mini-piano, se c'è) sono soddisfatti e verificabili con i comandi indicati.
2. `npm run verify:full` è verde.
3. La review è `approvato` (o sono stati esauriti i cicli e applicate le regole anti-blocco).
4. I test aggiunti verificano il comportamento richiesto dal GDD.
5. Ogni decisione presa in autonomia è in `docs/DECISIONI.md`.
6. Il lavoro è in `main` come commit squash `feat(fNN): ...`, con tag `fase-FNN`, spinto su `origin`, e `.autonomo/stato.json` punta alla fase successiva.

## Regole per non restare bloccati (dettagli in PIANO §7)
- Al massimo **3 cicli review → correzione** per fase.
- Al massimo **2 giri rossi** consecutivi di verifica, ciascuno con 3 tentativi.
- Poi **un solo** intervento dell'agente `sblocco` (Opus) per fase.
- Se non basta: si applica il **ripiego** scritto nel GDD o nel PIANO, si annota in `docs/DECISIONI.md` e si prosegue; se serve, **quarantena** dei test (con annotazione) o **salto** della fase. Nessuna fase può bloccare per sempre l'esecuzione.
- Non chiedere mai niente a nessuno: decidi la soluzione più semplice coerente con i documenti e annotala.

## Obblighi
- **Annota ogni decisione presa in autonomia** in `docs/DECISIONI.md` (formato in testa al file), in fondo, con numero progressivo.
- **Non modificare `SINTESI.md`.** Non modificare i testi definitivi del GDD (blocchi `testi`, mappe, numeri) **salvo** per applicare un ripiego previsto; in quel caso la modifica va annotata con tipo `ripiego`. Correzioni puramente formali che non cambiano il contenuto (es. una riga vuota mancante in un blocco `testi`) sono ammesse con tipo `correzione-documenti`.
- Non abbassare soglie di qualità (coverage, lint, bundle, browser) salvo dove il PIANO lo prevede esplicitamente.
- Non usare `git push --force` su `main` e non riscrivere la storia di `main`.
- Non aggiungere dipendenze runtime oltre a Phaser e ai font senza annotarlo; le dipendenze di sviluppo nuove vanno annotate.
- Agenti uno alla volta, mai in parallelo.
