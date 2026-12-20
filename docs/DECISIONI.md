# Registro delle decisioni

Ogni decisione presa in autonomia (non scritta in SINTESI, GDD o PIANO), ogni ripiego applicato, ogni quarantena e ogni fase saltata va annotata qui, **in fondo**, con il formato:

```
## D-NNN — Titolo breve
- Data: AAAA-MM-GG · Fase: FNN · Tipo: autonoma | ripiego | quarantena | salto | correzione-documenti
- Contesto: cosa ha reso necessaria la decisione.
- Decisione: cosa si è fatto.
- Motivazione: perché.
- Conseguenze: file toccati, test interessati, cosa controllare a fine lavori.
```
I numeri sono progressivi e non si riusano.

---

## Decisioni della pianificazione (2026-12-20)
Prese durante la stesura del piano sui punti lasciati aperti in `SINTESI.md` ("carta bianca").

## D-001 — Puzzle, layout e testi dei 10 livelli
- Data: 2026-12-20 · Fase: pianificazione · Tipo: autonoma
- Decisione: definiti per intero nel GDD §8 (mappe ASCII, coordinate, soluzioni, 423 testi IT/EN).
- Motivazione: gli agenti non devono fare scelte creative.

## D-002 — Suggerimenti
- Data: 2026-12-20 · Fase: pianificazione · Tipo: autonoma
- Decisione: 3 livelli di aiuto per passo, a 60 / 150 / 270 s di gioco attivo (più rapidi in alcuni passi indicati nel GDD), dimezzabili dalle impostazioni; il terzo è la soluzione esplicita e attiva il ripiego della meccanica quando esiste.
- Motivazione: il gioco deve essere finibile da chiunque (requisito "nessuna competenza tecnica"), senza togliere la soddisfazione a chi ci arriva da solo.

## D-003 — Finestra minima e browser minimi
- Data: 2026-12-20 · Fase: pianificazione · Tipo: autonoma
- Decisione: finestra minima 768 × 480 px CSS (480 di larghezza nei livelli 4 e 9-stanza 2). Browser: Chrome/Edge ≥ 120, Firefox ≥ 121, Safari ≥ 17. Build `es2022`.
- Motivazione: 768 × 480 consente lo stage a scala 0,75 ancora leggibile; le versioni minime garantiscono `BroadcastChannel`, `PerformanceNavigationTiming`, ES2022 e WebGL2 senza polyfill.

## D-004 — Stile musicale ed effetti sonori
- Data: 2026-12-20 · Fase: pianificazione · Tipo: autonoma
- Decisione: chiptune nei livelli 1-4 (stessa melodia che si "scorda"), arpeggi in minore e carillon nei livelli 5-7, pianoforte sintetico nel livello 8, marcia in re minore nel 9 che si risolve in maggiore, pad e carillon nel 10, silenzio nel post-partita (GDD §5).
- Motivazione: la musica segue l'arco ironico → malinconico → commovente.

## D-005 — Licenza e visibilità del repository
- Data: 2026-12-20 · Fase: pianificazione · Tipo: autonoma
- Decisione: repository pubblico, codice con licenza MIT, font con SIL OFL 1.1.
- Motivazione: progetto da portfolio; GitHub Pages gratuito con repository pubblico.

## D-006 — Pagina itch.io
- Data: 2026-12-20 · Fase: pianificazione · Tipo: autonoma
- Decisione: testi IT/EN in GDD §11; immagini generate dagli screenshot automatici; la creazione della pagina su itch.io resta un passo manuale (richiede l'account).

## D-007 — Fisica propria invece di Arcade
- Data: 2026-12-20 · Fase: pianificazione · Tipo: autonoma
- Decisione: vedi ADR 0005.

## D-008 — Interfaccia in DOM e testi generati dal GDD
- Data: 2026-12-20 · Fase: pianificazione · Tipo: autonoma
- Decisione: vedi ADR 0006.

## D-009 — Rilevamento della chiusura della scheda
- Data: 2026-12-20 · Fase: pianificazione · Tipo: autonoma
- Decisione: il finale viene "armato" nel livello 10 e confermato al caricamento successivo in base al tipo di navigazione (`reload` = ricaricamento) e a `sessionStorage` (GDD §8.10). Nessun uso di `beforeunload`.
- Motivazione: `beforeunload`/`pagehide` non sono affidabili alla chiusura e non sono testabili in modo deterministico; il caricamento successivo sì.

## D-010 — Seconda scheda con un link, non con `window.open`
- Data: 2026-12-20 · Fase: pianificazione · Tipo: autonoma
- Decisione: link `<a target="_blank">` cliccato dall'utente (GDD §8.6).
- Motivazione: non è un popup, quindi non viene bloccato.

## D-011 — Livello 9: prove riprese
- Data: 2026-12-20 · Fase: pianificazione · Tipo: autonoma
- Decisione: il livello 9 riprende platform, titolo, larghezza, visibilità, ricaricamento, eco e codice; non riprende la seconda scheda né l'uscita sulla pagina (GDD §8.9).
- Motivazione: affidabilità del finale; la visibilità rappresenta comunque il livello 6.

## D-012 — Italiano neutro rispetto al genere, con un'eccezione
- Data: 2026-12-20 · Fase: pianificazione · Tipo: autonoma
- Decisione: tutti i testi rivolti al giocatore sono neutri (GDD §1.4), tranne "Sei tornato, {name}." che `SINTESI.md` fissa alla lettera.

## D-013 — Struttura del sito del 2006 sempre presente
- Data: 2026-12-20 · Fase: pianificazione · Tipo: autonoma
- Decisione: il canvas è incastonato fin dall'inizio nel vecchio sito di Marco, che diventa giocabile nel livello 2; il link "LIVELLO 2" va cliccato dal giocatore (primo uso del mouse come meccanica).

## D-014 — Deploy solo al rilascio
- Data: 2026-12-20 · Fase: pianificazione · Tipo: autonoma
- Decisione: Pages si aggiorna solo al tag `v*`; il backup avviene con il push di `main` e dei branch di fase.
- Motivazione: non pubblicare versioni a metà durante lo sviluppo.

## D-015 — Integratore della fisica fissato
- Data: 2026-12-20 · Fase: pianificazione · Tipo: correzione-documenti
- Decisione: Eulero semi-implicito a 60 Hz (GDD §1.2). Salto massimo ≈ 59,5 px, 60 tick di corsa ≈ 105 px, buco insuperabile da 6 tile; burrone del livello 4 largo almeno 96 px.
- Motivazione: senza un integratore fissato i test di F04 e F06B erano tra loro incompatibili e il burrone del livello 4 era saltabile con il coyote time.

## D-016 — Tempo "non guardato" misurato col tempo reale
- Data: 2026-12-20 · Fase: pianificazione · Tipo: correzione-documenti
- Decisione: nei livelli 6 e 9 (stanza 3) il tempo non guardato si misura con `ClockService` al ritorno o mentre la scheda è visibile, non contando i tick di una scheda nascosta; una scheda è considerata chiusa dopo `bye` o 90 s senza heartbeat.
- Motivazione: i browser sospendono le schede nascoste: contando i tick il cancello non si aprirebbe mai fuori dai test manuali.

## D-017 — Parametri di test `level`/`checkpoint` tolti dopo l'uso
- Data: 2026-12-20 · Fase: pianificazione · Tipo: correzione-documenti
- Decisione: dopo aver creato il salvataggio di test, `level` e `checkpoint` vengono rimossi dall'indirizzo con `history.replaceState`; aggiunto `nofx=1` per i campioni di colore.
- Motivazione: altrimenti ogni ricaricamento nei test dei livelli 3, 5, 7, 9 e 10 ricreerebbe il salvataggio, annullando la meccanica.

## D-018 — Due livelli di verifica
- Data: 2026-12-20 · Fase: pianificazione · Tipo: correzione-documenti
- Decisione: `npm run verify` (e2e solo Chromium, senza test `@lungo`) durante lo sviluppo; `npm run verify:full` (tre browser) in verifica-finale, ripiego, controllo finale e CI. Timeout del tool Bash alzati nel container.
- Motivazione: la suite completa su tre browser supera i tempi di una singola chiamata e rallenterebbe ogni ciclo di correzione.

## D-019 — Fasi grandi divise
- Data: 2026-12-20 · Fase: pianificazione · Tipo: correzione-documenti
- Decisione: F06, F07, F09, F24, F26 e F27 divise in due (F06B, F07B, F09B, F24B, F26B, F27B): 38 fasi in tutto.
- Motivazione: diff più piccoli per l'implementatore e per la review in una sola sessione.

## D-020 — Deploy manuale da `main` in F32
- Data: 2026-12-20 · Fase: pianificazione · Tipo: correzione-documenti
- Decisione: `deploy.yml` parte solo con `workflow_dispatch`, lanciato dall'orchestratore in chiusura di F32 su `main` dopo il tag `v1.0.0`. Sostituisce in parte D-014.
- Motivazione: l'ambiente `github-pages` per default rifiuta i deploy avviati da un tag.

---

## Decisioni degli agenti
(da qui in poi, in ordine)
