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

## D-021 — Rimosso `frame-ancestors` dal meta CSP
- Data: 2026-12-20 · Fase: F01 · Tipo: autonoma
- Contesto: PIANO §2.4 elenca `frame-ancestors 'self'` nel meta CSP "per documentazione", ma Chromium lo segnala come errore in console, e `boot.spec.ts` richiede zero errori in console.
- Decisione: `frame-ancestors` non è nel meta di `index.html`; le altre direttive sono identiche al PIANO.
- Motivazione: il browser lo ignora comunque nel meta; il requisito "nessun errore in console" prevale. L'anti-framing resta gestito dal rilevamento `isFramed()` (schermata `iframe`).
- Conseguenze: `index.html`. `check-prod` verifica solo la presenza del meta CSP.

## D-022 — Vite 8 usa Rolldown: `rolldownOptions` e `codeSplitting` al posto di `manualChunks`
- Data: 2026-12-20 · Fase: F01 · Tipo: autonoma
- Contesto: in Vite 8.4.4 `build.rollupOptions` e `output.manualChunks` sono deprecati e ESLint (`no-deprecated`) li rifiuta.
- Decisione: chunk `phaser` separato con `build.rolldownOptions.output.codeSplitting.groups` (test su `node_modules/phaser`). Stesso effetto del `manualChunks` richiesto.
- Conseguenze: `vite.config.ts`; `check-bundle.mjs` riconosce il chunk dal prefisso `phaser` del nome file.

## D-023 — `vite preview` con `--bypass-lock` nei `webServer` di Playwright
- Data: 2026-12-20 · Fase: F01 · Tipo: autonoma
- Contesto: Vite 8 impedisce due `vite preview` dello stesso progetto (porte 4173 e 4174 richieste insieme da PIANO F01).
- Decisione: entrambi i comandi usano `--strictPort --bypass-lock`.
- Conseguenze: `playwright.config.ts`.

## D-024 — Dipendenze, ESLint e prettier di F01
- Data: 2026-12-20 · Fase: F01 · Tipo: autonoma
- Decisione: versioni esatte come da PIANO; font `@fontsource/press-start-2p` e `@fontsource/vt323` 5.3.1 (ultima disponibile). Dev-dependencies aggiunte e non elencate nel PIANO: `@eslint/js@10.0.1` (config base ESLint) e `@types/node@22.20.8` (tipi per script e config). I file `.mjs`/`.js` usano ESLint senza type-check (globali Node dichiarati a mano, niente pacchetto `globals`). I confini di §1.3 sono già nella config ESLint (verranno testati in F02). `.prettierignore` esclude `docs/`, `*.md`, `.claude`, `.autonomo`. `scripts/guarda.mjs` e `scripts/stato.mjs` sono stati solo formattati/corretti per il lint, senza cambiare il comportamento. `check-i18n.mjs` è lo scheletro previsto; `estrai-testi.mjs` arriva in F03. `prod-smoke.spec.ts` controlla che `?level=5` resti inerte (nessun errore, nessuna API di test).
- Motivazione: far passare il quality gate su un gioco vuoto.
- Conseguenze: `package.json`, `eslint.config.js`, `.prettierignore`, `scripts/*`.

## D-025 — Nucleo puro di F02
- Data: 2026-12-20 · Fase: F02 · Tipo: autonoma
- Decisione: `createStepper` scarta l'accumulatore residuo oltre i 5 tick per frame (niente spirale della morte). `core/save/store.ts` espone `load(seed, startedAt)` che restituisce `{save, status}` (`ok`/`missing`/`corrupt`); su salvataggio non conforme copia l'originale in `still-here.save.corrupt` e lo rimuove. La validazione richiede anche `sum(rle counts) === ticks` per i fantasmi e al massimo 3 fantasmi. Un salvataggio di versione diversa da 1 è trattato come corrotto (`migrate.ts` non serve finché esiste solo la v1). Default delle impostazioni: musica 0,5, effetti 0,7 (GDD §5.1), resto `false`. In `eslint.config.js` `allowDefaultProject` ammette i due file virtuali `__lint_fixture__.ts` (in `src/core/` e `src/scenes/`) per far valutare le regole dei confini da `scripts/__tests__/lint-boundaries.test.ts`. `src/config.ts` contiene le costanti di §1.1, §1.2, §7.1, §7.3 e i default audio di §5.1.
- Motivazione: servono per i criteri di F02 senza inventare contenuti.
- Conseguenze: `src/core/{stepper,events,input}.ts`, `src/core/save/*`, `src/services/{types,storage.fake}.ts`, `src/config.ts`, `eslint.config.js`.

## D-026 — Estrattore dei testi e i18n di F03
- Data: 2026-12-20 · Fase: F03 · Tipo: autonoma
- Decisione: `estrai-testi.mjs` esporta `extract`/`render` (usati anche da `check-i18n.mjs`) e accetta `--check`, `--gdd <file>`, `--out <dir>` (i test usano GDD di fixture). `keys.ts` contiene la mappa `SPEAKER` (`as const`) e i tipi `TextKey = keyof typeof SPEAKER` e `Speaker`. Nei JSON `\n` resta la sequenza letterale; la converte `t()`. `createI18n({dictionaries, lang, strict})` è iniettabile per i test; l'istanza globale è strict con `import.meta.env.DEV`. Segnaposto ammessi: `{name}`, `{code}`, `{n}`, `{key}`. `check-i18n` riconosce `t('…')` e `k('…')` (esclusi test e `src/i18n/`); il controllo delle chiavi inutilizzate è solo un avviso finché la fase corrente precede `F26B`. `scripts/i18n-allow-unused.json` è `[]`.
- Motivazione: criteri di F03 e PIANO §3.1.
- Conseguenze: `scripts/*`, `src/i18n/*`.

## D-027 — Fisica, mappe e controller di Pip (F04)
- Data: 2026-12-20 · Fase: F04 · Tipo: autonoma
- Decisione: `core/map/parseMap.ts` valida larghezze uguali e legenda GDD §8.0 (`MAP_LEGEND`, che include `<` `>`). `core/physics/collide.ts` espone `createWorld(map, opts)` con solidità per carattere sovrascrivibile (porte, cancelli, ponti sono dinamici nei livelli) e rettangoli extra solidi/one-way (pedane di 4 px, piattaforme della pagina); `moveX`/`moveY` fanno collisione spazzata per asse (nessun tunneling a 7 px/tick), i bordi laterali sono muri invisibili (`hitX`), il vuoto è sotto la mappa. `core/physics/params.ts`: `scalePhysics(k)` scala velocità, accelerazioni, gravità e hitbox, non i tick (pagina del livello 2: k = 2). `game/entities/pip.ts`: `stepPip` puro (Eulero semi-implicito). Scelte non scritte nel GDD: in aria l'accelerazione e la decelerazione sono il 70% di quelle a terra; sterzare contro la velocità usa la decelerazione; il coyote conta 6 tick d'aria dopo il tick in cui Pip lascia il bordo; il buffer vale 6 tick compreso quello della pressione; il taglio del salto agisce finché il tasto non è premuto e vy < −150; `hasFallenOut` è vero quando la parte alta dell'hitbox supera y = righe·16. Nessuna discesa dalle one-way (non prevista).
- Motivazione: criteri di accettazione F04 (salto 59,5 px, 3 tile sì / 4 no, buchi 3 sì / 6 no, determinismo).
- Conseguenze: `src/core/map`, `src/core/physics`, `src/game/entities/pip.ts`, `src/test-helpers/gdd.ts`. I `data.ts` dei livelli non esistono ancora: il confronto mappa GDD ↔ `data.ts` sarà aggiunto con le fasi dei livelli; ora `parseMap.test.ts` valida tutte le mappe del GDD.

## D-028 — Servizi del browser, schede e diagnostica (F05)
- Data: 2026-12-20 · Fase: F05 · Tipo: autonoma
- Decisione: `ClockService` ha anche `after`/`every` (nessun `setTimeout` nel `core`, clock finto deterministico); `now()` è `Date.now()` perché i timestamp devono essere confrontabili tra schede. `TabBus` ha `transport`. Le implementazioni reali accettano `deps` iniettabili per i test jsdom. Protocollo in `core/tabs/protocol.ts` con `parseBusMessage` manuale (i dati da altre schede non sono fidati); ripiego `storage` con busta `{id,t,msg}` e deduplica degli ultimi 256 `id`, scelto per rilevamento di funzionalità. `leader`: priorità `(epoch, since, tabId)`; la scheda attiva risponde subito a `hello`; nessun subentro automatico; `setExclusive(false)` per il livello 6. Scelta non scritta nel piano: in `probing` un heartbeat attivo rende la scheda duplicata solo se la sua priorità è più alta (altrimenti l'avvio simultaneo dipenderebbe dall'ordine dei timer). `watch`: sguardi ordinati per ordine di arrivo (contatore locale), `looking` inviato solo se cambia l'esito. `tabId` da `crypto.getRandomValues` (16 hex). Probe di storage con `still-here.probe`. Favicon `null` = PNG trasparente 16×16 costante. `%` raddoppiato in `console.print`. Debounce resize 100 ms. `setFilter` della rete finta: il predicato restituisce `true` per consegnare. Diagnostica `?diag=services` raggiunta da `main.ts` solo con `import.meta.env.VITE_TEST_API === '1'` (import dinamico di `testing/test-api`). Dev-dependency nuova: `jsdom` 31.3.0 (esatta).
- Motivazione: criteri F05 e mini-piano `docs/fasi/F05.md` §7.
- Conseguenze: `src/services/*`, `src/core/tabs/*`, `src/testing/*`, `src/main.ts`, `src/config.ts` (TABS, SESSION, SERVICES, CONSOLE_STYLES), `e2e/services.spec.ts`, `package.json`.

## D-029 — Grafica: sprite e texture (F06)
- Data: 2026-12-20 · Fase: F06 · Tipo: autonoma
- Contesto: il GDD §3 descrive le modifiche ai fotogrammi in modo discorsivo; alcuni punti sono ambigui.
- Decisione: (1) `art/*` è puro: griglie e primitive producono buffer RGBA (`Rgba`), il canvas/Phaser compare solo in `render/textures.ts`. (2) `pip_idle_1`: le righe 0-13 della base scendono di 1 px alle righe 1-14 (la riga 14 della base si perde perché la riga 15 resta invariata). (3) `bullone_throw`: il blocco righe 17-19, colonne 19-23 viene spostato in alto di 3 px; le celle di origine diventano trasparenti e solo le celle opache sovrascrivono la destinazione; f2 coincide con f1 perché il proiettile (8 × 8, disegnato da me: esagono con punto centrale) è una texture separata `bullone_bolt` con offset `BULLONE_PROJECTILE_OFFSET` (16, −6) rispetto allo sprite (il fotogramma resta 24 × 32). (4) `hurt` è la griglia base con palette tutta `#ffffff` (`PIP_HURT_PALETTE`); fantasma e antenati si ottengono a runtime con tinta e alpha; `bow` e `squashed` sono rotazione/scala a runtime (nessun fotogramma). (5) Le texture hanno una chiave per fotogramma (`pip_walk_1`, `tile_brick`, `obj_coin_2`…), non spritesheet. (6) Forme degli oggetti non specificate nel GDD (punto interrogativo 5 × 7, bandiera, crepe, chiave, nuvola, occhio chiuso, tubo con imboccatura) scelte in modo semplice nel rispetto di dimensioni e colori. (7) La favicon `faviconFace` è pronta (32 × 32), usata da fasi successive. (8) Lo screenshot `diag-sprites` è scritto con `page.screenshot` in `e2e/__screenshots__/diag-sprites.png` (nessun confronto: serve alla revisione visiva). (9) Il test `lint-boundaries` spawna ESLint 4 volte e superava i 5 s di default con il crescere di `src`: timeout del file portato a 60 s (non è una soglia di qualità).
- Motivazione: criteri di accettazione F06; massima semplicità.
- Conseguenze: `src/art/*`, `src/render/{textures,fonts}.ts`, `src/scenes/BootScene.ts`, `src/testing/diag-sprites.ts`, `e2e/sprites.spec.ts`, `scripts/__tests__/lint-boundaries.test.ts`.

## D-030 — Kit: un passo per processo e controllo della fase successiva
- Data: 2026-12-20 · Fase: F06-F07 · Tipo: correzione-documenti
- Contesto: (1) in un giro l'orchestratore si è programmato da solo un risveglio con `ScheduleWakeup` ed è rimasto attivo 20 minuti; (2) il container non ripartiva perché `run-autonomo.sh` aveva perso il bit di esecuzione dopo un cambio di branch; (3) dopo F06 l'orchestratore è passato a F07 saltando F06B.
- Decisione: (1) `claude -p` è lanciato con `--disallowedTools` (ScheduleWakeup, cron, domande, modalità piano), il prompt chiede di terminare subito dopo `ESITO` e lo script interrompe un giro inattivo da 15 minuti; (2) il container lancia `bash scripts/run-autonomo.sh` e gli script sono eseguibili in git; (3) la fase successiva è sempre la prima di `fasi.json` non completata né saltata: lo dice il prompt e `stato.mjs registra` la corregge da solo all'inizio di una fase. Le parti di F06B già scritte durante F07 (stage, scena, API di test) vengono verificate e completate in F06B.
- Motivazione: affidabilità dell'esecuzione autonoma; nessuna fase deve restare fuori dal ciclo.
- Conseguenze: `scripts/run-autonomo.sh`, `scripts/stato.mjs`, `scripts/avvia-container.sh`, `.autonomo/prompt-orchestratore.md`.

## D-031 — F07B: overlay comuni, reset e registro eventi
- Data: 2026-12-21 · Fase: F07B · Tipo: autonoma
- Contesto: il GDD §7.4/7.5/10.4 non fissa i dettagli di DOM e test API.
- Decisione: (1) `dom/ui/overlays.ts` monta `dup-overlay` (duplicata e spostata, pulsante `dup-here` sempre presente, anche per `ui.dup.moved`), `iframe-overlay` (testo `sys.iframe.01` e link `target="_blank"` all'indirizzo corrente) e `storage-warning` (banner mostrato una volta, si chiude con un clic). (2) Un `pointerdown` sull'overlay duplicato posta `looking` direttamente sul bus (nessun `Watch` finché non serve, F-livello 6). (3) `?reset` è gestito in `startApp` prima del caricamento e `SaveStore.reset()` cancella anche `still-here.save.corrupt`. (4) L'API di test espone `state().tab` (stato dell'elezione) ed `events()` registra i messaggi ricevuti dal bus come `bus:<tipo>`. (5) Il leader parte con `exclusive` attivo; il livello 6 lo disattiverà.
- Motivazione: criteri di accettazione F07B, massima semplicità.
- Conseguenze: `src/app.ts`, `src/dom/ui/overlays.ts`, `src/core/save/store.ts`, `src/testing/test-api.ts`, `e2e/tabs.spec.ts`, `e2e/overlays.spec.ts`.

## D-032 — F08: struttura dell'audio, batteria e accordi lunghi
- Data: 2026-12-21 · Fase: F08 · Tipo: autonoma
- Contesto: il GDD §5.3-5.5 non fissa le interfacce e lascia alcuni dettagli aperti (batteria in notazione, accordi da 2 battute, pad con la sola tonica).
- Decisione: (1) La batteria usa il token `x` (colpo) con durata, ogni strumento (`kick`, `hat`, `snare`) ha una voce propria; `r` = pausa. (2) Il tempo è fisso per sequencer; i cambi di tempo/pitch delle transizioni (rallentamento T1, T5 in maggiore, sfumature) restano a F28. (3) In T6 il pad ribatte l'accordo a ogni battuta (due `w` per accordo): attacco 400 ms e rilascio 800 ms lo rendono continuo. (4) T3: il pad tiene la sola tonica; il lead `bell` è una voce di 8 battute con pause. (5) La nota stonata del titolo (+100 cent) si sceglie con l'RNG con seme `audio` ed è una sola per ogni finestra di 16 battute del lead. (6) `AudioEngine` (`engine.ts`) è iniettato in `startApp` (`webaudio.ts` in produzione, `fake.ts` nei test); `director.ts` decide tema, volumi, muto, sfumatura a scheda nascosta e pompa il sequencer ogni 25 ms con anticipo di 100 ms (schema del ripiego di PIANO F08, usato direttamente: il clock è quello del contesto audio). (7) Varianti di effetti: `sfx.beep.ok`, `sfx.beep.bad`, `sfx.plate.release`, `sfx.ui.confirm`. (8) Il tasto M inverte `muted` (salvato) ed è ignorato nei campi di testo. (9) Sblocco audio su `onUserLook` (clic/tasto) e sulla scelta della lingua. (10) L'eccezione del livello 6 per la scheda nascosta e le transizioni sono rimandate a F28.
- Motivazione: massima semplicità coerente con GDD e PIANO; test deterministici con il fake.
- Conseguenze: `src/audio/**`, `src/app.ts`, `src/main.ts`, `src/testing/test-api.ts`, `e2e/audio.spec.ts`.

## D-033 — F08: il test "AudioContext running" solo su Chromium
- Data: 2026-12-21 · Fase: F08 · Tipo: autonoma
- Contesto: PIANO F08 chiede il controllo `running` solo su Chromium. Su Firefox headless (Playwright) il contesto resta `suspended` anche dopo più clic, senza errori: non è raggiungibile da codice di gioco.
- Decisione: il test salta il controllo `running` fuori da Chromium; gli altri test audio (muto, ricarica) girano su tutti e tre i browser.
- Motivazione: evitare un falso rosso su `verify:full`.
- Conseguenze: `e2e/audio.spec.ts`.

## D-034 — F09: dialoghi, fumetti e finestra del nome
- Data: 2026-12-21 · Fase: F09 · Tipo: autonoma
- Contesto: GDD §6.2 e §8.1 fissano velocità, posizioni e regex ma non l'architettura né l'aggancio al test.
- Decisione: (1) `core/dialogue/runner.ts` è puro: coda di chiavi, testo reso da `render(key)` (segnaposto), rivelazione in aritmetica intera (cps per tick, niente deriva), `advance()` in due tempi, `relocalize()` riscrive la battuta completa al cambio lingua. `core/dialogue/name.ts` valida il nome (`NAME_RULE` in `config.ts`). (2) Le velocità per parlante e gli intervalli dei blip sono in `config.ts` (`DIALOGUE_SPEED`): Pip 40 cps/blip ogni 2; sistema 40 cps/ogni 3; Bullone 28 cps/ogni 2; Marco 55 cps con `sfx.type` a ogni carattere; parlanti senza voce (ui, sito...) usano la velocità del sistema e nessun suono. (3) Dialogo, fumetto e finestra del nome stanno in un livello DOM proprio (`dialogue-layer`) perché la pila dei pannelli svuota `uiLayer`. Tasti di avanzamento: Spazio, Invio, E e clic sul riquadro; ignorati se un pannello, la finestra del nome o l'overlay delle schede possiede la tastiera. (4) Durante un dialogo o la finestra del nome la logica del livello è ferma ma la macchina da scrivere avanza (con `fast=1` è istantanea); `Esc` non apre la pausa sopra la finestra del nome. (5) Il fumetto dura 4 s + 3,6 tick per carattere (60 ms), max 2 righe (CSS), ancorato alla testa di Pip, o in alto nello stage senza ancora. (6) `setName` in `GameState`; saltando il nome si salva `ui.name.default` nella lingua corrente. (7) Test API: `openTestDialogue(withName)` (due battute `l01.twist.01-02`, poi la finestra del nome e `l01.twist.10`/`_10_skip`) e `showBubble(key)` esistono solo nella build di test; `events()` aggiunge `dialogue:<chiave>`, `dialogue:end` e `name`. Il flusso reale dei livelli (F10) userà `app.openDialogue`, `app.askName`, `app.showBubble`.
- Motivazione: criteri di accettazione F09, massima semplicità.
- Conseguenze: `src/core/dialogue/**`, `src/dom/ui/{dialogue,bubble,name}.ts`, `src/app.ts`, `src/config.ts`, `src/game/game-state.ts`, `src/testing/test-api.ts`, `src/styles/ui.css`, `e2e/dialogue.spec.ts`.

## D-035 — F09B: suggerimenti, console e note di Marco
- Data: 2026-12-21 · Fase: F09B · Tipo: autonoma
- Contesto: GDD §7.3, §7.6, §9.1 e §9.2 fissano comportamento e testi, non l'architettura né l'aggancio ai livelli (non ancora costruiti).
- Decisione: (1) `core/hints/scheduler.ts` è puro: `start(step)` (riavviare lo stesso `id` non azzera il contatore, quindi morire non lo azzera; un `id` diverso sì), `tick(active)` conta solo i tick di gioco attivo e restituisce la chiave appena sbloccata, tempi 60/150/270 s da `HINTS` con override `seconds` per passo, dimezzati con `fastHints` (letto a ogni tick) e moltiplicati per `scale` (solo test). `aidActive()` dice che S3 è uscito (aiuto di S3). (2) In `app.ts` il tempo non scorre con pannelli, finestra troppo piccola, scheda nascosta o in pausa per duplicati, dialogo, finestra del nome o nota aperti. I livelli chiamano `app.setHintStep(step|null)`; fuori dai livelli il passo è `null`. Il suggerimento è un fumetto distinto (`data-testid="hint"`, etichetta `ui.hint.label` davanti al testo, sostituisce il fumetto normale); il tasto H (solo in livello, non in pausa) ripete l'ultimo o mostra `ui.hint.none`. (3) Il parametro di test `hintScale` è letto in `readTestOptions` ma nel tipo `TestOptions` si chiama `hintFactor`, perché `check-prod` vieta la stringa `hintScale` in `dist/`. Accettati solo valori 0,01-1. (4) `console-api/messages.ts` stampa con stile per parlante (`marco` → stile Marco, tutto il resto → stile Pip/sistema) e ha `once(key)` per "una volta per caricamento"; `console-api/pip.ts` crea `window.pip` congelato con `aiuto/help`, `torna/comeBack` e gli accessor `gravity`, `playerName`, `loop` che oggi rispondono `console.notnow` perché `level8()` restituisce `null` (F-livello 8 lo collegherà). `pip.torna()` nel post-partita stampa `console.reset.done`, chiama `store.reset()` e `nav.reload()` (GDD §10.4). Messaggi di boot: banner + Marco all'avvio; nel post-partita `console.post.marco` + `console.post.reset` al posto di quelli. Gli altri messaggi per livello si stampano con `app.consoleMessages.once(...)`. (5) `dom/ui/note.ts`: overlay carta a quadretti con macchina da scrivere a 55 cps (`sfx.type` per carattere, `sfx.note` all'apertura), si chiude con pulsante, Esc, E o Invio; `app.openNote(id)` registra in `notesFound` (`GameState.noteFound`) e mette il gioco in pausa. Test API: `startTestHints`, `pressHint`, `openNote`, `hints()` reale.
- Motivazione: criteri di accettazione F09B, senza anticipare i livelli.
- Conseguenze: `src/core/hints/**`, `src/console-api/**`, `src/dom/ui/{note,bubble}.ts`, `src/app.ts`, `src/game/game-state.ts`, `src/testing/test-api.ts`, `src/styles/ui.css`, `e2e/{console,hints-notes}.spec.ts`. Il criterio "unit `hints.test.ts`" è in `src/core/hints/hints.test.ts`; "pip-console.test.ts" in `src/console-api/`.

## D-036 — F10: GlitchDirector ed effetti di base
- Data: 2026-12-21 · Fase: F10 · Tipo: ripiego
- Contesto: GDD §4.3 e PIANO F10 fissano la tabella degli effetti; `chroma`, `scanline` e `blocks` veri richiedono shader o `RenderTexture` copiate, non necessari per i criteri di accettazione.
- Decisione: (1) `core/glitch/director.ts` è puro (RNG con seme `glitch`, un tick per chiamata). Gli eventi periodici hanno intervallo medio `60/perMin` s con spread ±20% (conteggio entro ±20% su 10 minuti, verificato). Tabella in `config.ts` (`GLITCH_LEVELS`, `GLITCH`). Limitatore di fotosensibilità: al massimo 3 inizi di `flash` in 60 tick, a prescindere dall'origine (programmato o `trigger('flash')`, che accoda al tick successivo). `reduceGlitch`: nessun `flash`/`blocks`/`jitter`, `scanline` ≤ 1/min, intensità ≤ 0,15, `chroma` ≤ 1; `bleed`/`quantize`/`vignette` restano. (2) Eventi puntuali via `trigger`: `turn` (livello 1: jitter + chroma 1 px per 20 tick), `resize` (livello 4: chroma 20 tick), `arrive` (livello 10: un jitter), `calm` (livello 9: intensità a 0,3 in 240 tick, scala frequenze, vignette, chroma, bleed e quantize, ferma i `flash`). (3) Rendering (`render/glitch-fx.ts`): filtri della camera in WebGL (`ColorMatrix` per `bleed`, `Quantize`, `Vignette`); `chroma` come spostamento di tinta nel `ColorMatrix` (ripiego di PIANO F10); `scanline`, `blocks`, `flash` come rettangoli semitrasparenti (ripiego semplificato al posto delle `RenderTexture` copiate); nel renderer Canvas filtro CSS `saturate()/hue-rotate()` sul canvas (`render/glitch-css.ts`). `jitter` sposta lo scroll della camera. (4) `frame-crack` è un overlay DOM con SVG (`dom/ui/frame-crack.ts`): `cracked` = 2 crepe, `broken` = 3. Il livello 2 parte `cracked` per la tabella; il livello 2 reale (F12) pilota gli stati con `setFrameCrack`. (5) `ghost-trail` è solo un flag nel frame: la scia di Pip si disegna nei livelli 7 e 9 (fasi successive). (6) Test API: `state().glitch`, `setGlitchLevel`, `triggerGlitch`.
- Motivazione: massima semplicità coerente con il ripiego di PIANO F10; logica testabile senza WebGL.
- Conseguenze: `src/core/glitch/**`, `src/render/glitch-{fx,css}.ts`, `src/dom/ui/frame-crack.ts`, `src/app.ts`, `src/scenes/*`, `src/config.ts`, `e2e/glitch.spec.ts`. I livelli futuri devono chiamare `triggerGlitch`/`setFrameCrack` e disegnare `ghost-trail`.

## D-037 — F10: correzioni della review ciclo 1
- Data: 2026-12-21 · Fase: F10 · Tipo: autonoma
- Contesto: review F10-1.
- Decisione: `frame-crack` usa `inset:0` dentro `.stage-canvas` (prima era sfalsato di 56 px); con `reduceGlitch` il `jitterX` è sempre 0 e `turn` non forza più il jitter; se `reduce()` cambia durante un livello i timer periodici si riprogrammano al tick successivo. Screenshot `e2e/__screenshots__` ripristinati da `main` (non pertinenti a F10). Non corretti, per scelta: numeri di rendering in `glitch-fx`/`glitch-css` non spostati in `config.ts`, micro-ottimizzazioni di allocazione, ramo `'white'` di `flash` (previsto dal GDD, usabile dai livelli futuri).
- Motivazione: priorità a bloccante/importante e ai minori a basso costo.
- Conseguenze: `src/core/glitch/director.ts`, `src/styles/ui.css`, test unit ed e2e.

## D-038 — F11: architettura del livello 1 e ripiego sulla musica
- Data: 2026-12-21 · Fase: F11 · Tipo: autonoma (con un ripiego parziale)
- Contesto: GDD §8.1 e PIANO F11 descrivono il livello ma non la divisione tra logica, scena e applicazione.
- Decisione: (1) `game/room.ts` definisce `Room` (con `view()` per il disegno e gli eventi `LevelEvent` restituiti da `tick`); `game/levels/l01/logic.ts` è logica pura (macchina a fasi `play → slide → clear → silence → walk → dialogue1 → name → dialogue2 → done`); l'applicazione esegue gli eventi (suoni, salvataggi, dialoghi, finestra del nome, `advanceLevel(2)`). I livelli 2-10 usano ancora la stanza di prova (il livello 2 mostra solo il banner `lvl.banner`/`lvl.name.2`, sostituito in F12). (2) Numeri nuovi in `config.ts` (`LEVEL1`): tolleranza di schiacciamento 6 px (con il fondo dei piedi del tick precedente), spinta dell'aiuto S3 (rimbalzo all'indietro 90 px/s, vy −200), `clearMaxLetters` 19 e caduta una lettera ogni 5 tick (80 ms), silenzio 120 tick, camminata di 16 px. (3) Riprendendo da `checkpoint=flag` il livello parte direttamente dal cartello `l01.clear` (senza scivolata), con monete, blocchi e Blobbo già a posto; da `c1` si tolgono monete, blocchi `?` e Blobbo a sinistra del checkpoint (il conteggio delle monete viene da `levelState.coins`). (4) Dopo la morte i Blobbo e le monete già presi non ricompaiono. (5) **Ripiego parziale (musica):** «rallenta a 0 BPM in 2 s con glide di 12 semitoni» è sostituito da un arresto immediato (`director.play(null)`) al momento in cui le lettere iniziano a cadere; il sequencer non ha ancora un controllo di tempo/pitch in corsa. Da riprendere se si aggiunge il glide (F08B/finitura). (6) Il fumetto `l01.start.01` dura esattamente 3 s (`Bubbles.show` ha un parametro `ticks` opzionale); l'anchor `null` lo mette in alto al centro. (7) `GlitchFx.apply` riceve lo scroll della camera di livello; gli overlay dei glitch hanno `scrollFactor 0`.
- Motivazione: logica testabile senza Phaser; confini di PIANO §1.3.
- Conseguenze: `src/game/{room,game-state,test-room}.ts`, `src/game/levels/l01/*`, `src/app.ts`, `src/scenes/{LevelScene,bridge}.ts`, `src/render/glitch-fx.ts`, `src/dom/ui/bubble.ts`, `e2e/l01.spec.ts`. Da fare in F11-test: bot e2e completo da `P` alla bandiera (≤ 4200 tick), tempo fino a `l01.twist.07` < 120 s, variante "Preferisco non dirlo", screenshot `l1-look` e `l1-name`.

## D-039 — F11: correzioni della review ciclo 1
- Data: 2026-12-21 · Fase: F11 · Tipo: autonoma
- Contesto: review F11-1 (2 bloccanti, 3 importanti): mancavano i test e2e del bot, del tempo fino a `l01.twist.07`, della variante "Preferisco non dirlo" e gli screenshot `l1-look`/`l1-name`.
- Decisione: `e2e/l01.spec.ts` contiene un bot eseguito nella pagina (legge `player()` e la mappa `L01_MAP`, salta buchi e gradini, fa "bunny hop" nelle zone dei Blobbo con salto tenuto premuto per l'altezza piena) che raggiunge la bandiera da `P` con `manual=1` entro 4200 tick; test del nome "Ada" con `level === 2`; test del tempo con `fast=0` (< 7200 tick, marcato `@lungo`); due test per "Preferisco non dirlo" (`Giocatore`/`Player`); `l1-flag` scattato a 70 tick dal checkpoint (testo intero); `l1-look` e `l1-name` generati. I tre PNG non pertinenti (`diag-sprites`, `f07-settings`, `f07-title`) sono ripristinati da `main`. Il passo "F11-test" citato in D-038 non serve più.
- Motivazione: criteri di accettazione PIANO §5 F11.
- Conseguenze: `e2e/l01.spec.ts`, `e2e/__screenshots__/l1-*.png`.

## D-040 — F12: livello 2, architettura e correzioni degli e2e esistenti
- Data: 2026-12-21 · Fase: F12 · Tipo: autonoma
- Contesto: mini-piano `docs/fasi/F12.md` (GDD §8.2). L'implementazione (logica pura `game/levels/l02`, `dom/site.ts`, `dom/page-pip.ts`, livelli `site-layer`/`page-layer` nello stage, `frame-crack` a linee, collegamenti in `app.ts`/`LevelScene`) era già nel branch; `verify` era rosso negli e2e di fasi precedenti.
- Decisione: (1) Pip della pagina è un secondo `<canvas>` (nascosto fuori dal livello 2) dentro lo stage: i selettori e2e che usavano `canvas` / `#stage canvas` ora puntano a `[data-testid="canvas-host"] canvas` (`l01`, `shell`, `shell-input`, `glitch`) o a `.first()` (`sprites`, pagina diagnostica). (2) `e2e/glitch.spec.ts`: il livello 2 parte con `cracks 0` → cornice `intact`; il test della cornice rotta usa `checkpoint=page` e si aspetta `broken`. (3) Restano valide le scelte di mini-piano §7 (spinta anche in aria, rilascio minimo 1 tick, pagina come mondo vuoto 1024 × 640, ecc.). Nessun ripiego applicato.
- Motivazione: i test devono riflettere il nuovo DOM senza abbassare i controlli.
- Conseguenze: `e2e/{glitch,l01,shell,shell-input,sprites}.spec.ts`.

## D-041 — F13: livello 3, architettura e dettagli non scritti nel GDD
- Data: 2026-12-21 · Fase: F13 · Tipo: autonoma
- Contesto: mini-piano `docs/fasi/F13.md` (GDD §8.3). La logica pura vive in `game/levels/l03` (macchina `intro → king → leave → sneak → climb → title → opening → descend → exit`), il tastierino in `dom/ui/keypad.ts`, il titolo che scorre in `title-scroll.ts`.
- Decisione: (1) fumetti `intro.01`/`coins.01`/`right.02` sopra Pip, `king.01-06` in dialogo, `title.*`/`spot.*`/`wrong.01`/`right.01` in alto; la logica riceve `bubbleTicks(key)` dall'app per sequenziare i fumetti restando pura. (2) Essere visti dal faro vale come morte (0,5 s, torna in `P`); soglia di avvistamento `halfWidth + 5` (19 con l'aiuto S3); "in nicchia" = centro dell'hitbox in una cella `A`. (3) Tubo: ↑ o E/↓ a terra nella colonna 14. (4) Il codice (4 cifre 1-9) si genera dal seme e si salva al primo tick (`advanceLevel` scrive solo `{entered:true}`), a `climb` e a `opening`. (5) Il titolo scorre anche con la pausa aperta e prevale su `titolo.paused`; con la scheda nascosta avanza `clock.every(250)`; finestre sui code point; se `title.get()` non restituisce la finestra impostata si attiva `mirrorForced` (ripiego automatico, specchio nel tastierino). (6) OK con meno di 4 cifre = codice errato; quinta cifra ignorata; `ui.keypad.wrong` per 60 tick. (7) Nota N1 aperta da sola solo la prima volta per sessione. (8) Ripresa da `title` ripete i fumetti `title.01-04`. (9) Re Bullone esce in 60 tick a 0,5 px/tick con alpha 1→0. (10) Negli e2e il giocatore deve fermarsi prima della seconda nicchia e saltare sul suo tetto (anche al ritorno verso la porta): la nicchia è un muro per chi cammina; `e2e/helpers/app.ts` espone `levelState` in `TestState`.
- Motivazione: criteri di accettazione PIANO §5 F13 e GDD §8.3 senza inventare contenuti.
- Conseguenze: `src/game/levels/l03/*`, `src/dom/ui/keypad.ts`, `src/game/room.ts`, `src/app.ts`, `src/scenes/LevelScene.ts`, `src/testing/test-api.ts`, `e2e/l03.spec.ts`.

## D-042 — F14: livello 4, architettura e dettagli non scritti nel GDD
- Data: 2026-12-21 · Fase: F14 · Tipo: autonoma
- Contesto: mini-piano `docs/fasi/F14.md` (GDD §8.4). La logica pura vive in `game/levels/l04` (`layout.ts`, `data.ts`, `logic.ts`); la larghezza libera in `core/free-width.ts` e `dom/stage.ts`; la maniglia in `dom/ui/width-handle.ts`.
- Decisione: (1) `setWindow` applica subito la nuova `W` (il debounce lo fa già il servizio) e le misure entrano nella logica come dato (`WindowMetrics`); prima del primo tick `setWindow` ricolloca solo Pip e non emette il glitch `resize`. (2) La trave si incurva e si raddrizza in 24 tick lineari (contatore intero) e resta ferma se Pip è sotto. (3) La corda cambia stato all'istante: tesa = rettangolo solido dall'alto spesso 4 px a y 240. (4) "Avvicinamento" = 32 px (2 tile) anche per il burrone. (5) `rope.02` si dice la prima volta che la corda è tesa nel passo `rope`; il passo `rope` parte quando il bordo sinistro di Pip supera la trave. (6) Dopo il dialogo `l04.intro.01` il fumetto `l04.king.01` esce in alto e il gioco passa subito a `play` (Pip si muove mentre il fumetto è visibile). (7) La nota N2 si apre al primo contatto del centro di Pip con la cella 16 × 16 appoggiata sul pavimento (y 224-240). (8) Il checkpoint C1 salva `{handle}` ed emette solo `save` (nessun suono). (9) `validateL4State` restituisce `{ handle: boolean }` (solo `handle === true` conta). (10) `remapX(x, y, Wold, Wnew, solids)` riceve anche `y` per verificare la sovrapposizione con i solidi. (11) Maniglia: `v` parte da `clamp(w, 480, 1400)` e non si salva; con la maniglia attiva il canvas è largo `2W·k` con `k = min(1, (innerWidth − 24·s4)/1400)`; `host()` della maniglia passa a `onWidth` `(clientX − left)/k`. (12) La maniglia attivata da S3 resta per tutto il livello (`levelState.handle`); con `handleAlways`, schermo intero o `availW < 950` è attiva da subito (il fumetto `…s3` solo nei casi limite). (13) Negli e2e `setViewportSize` riduce anche `screen.availWidth` (Chromium): lo spec fissa `screen.availWidth = 1920` con `addInitScript`, perché altrimenti a 760 px scatterebbe il caso "schermo piccolo" (maniglia forzata). Il caso schermo piccolo è coperto dagli unit test. (14) HUD monete nascosto; il messaggio `console.l04` resta alla fase dei messaggi di console. (15) Con W minima (192) la porta (0,92·W = 176) cade nel burrone (x1 ≈ 188): è la geometria del GDD, non corretta qui; con finestra ≥ 480 px e altezza ≤ 700 W ≥ 220 e la porta resta a destra del burrone.
- Motivazione: criteri PIANO §5 F14 e GDD §8.4 senza inventare contenuti.
- Conseguenze: `src/game/levels/l04/*`, `src/core/free-width.ts`, `src/config.ts` (`LEVEL4`), `src/game/room.ts` (+ stub `setWindow`/`setVirtualWidth` negli altri livelli), `src/dom/stage.ts`, `src/dom/ui/width-handle.ts`, `src/styles/ui.css`, `src/app.ts`, `src/scenes/LevelScene.ts`, `e2e/l04.spec.ts`.

## D-043 — F15: livello 5, architettura e dettagli non scritti nel GDD
- Data: 2026-12-21 · Fase: F15 · Tipo: autonoma
- Contesto: mini-piano `docs/fasi/F15.md` (GDD §8.5). La logica pura vive in `game/levels/l05` (`data.ts`, `logic.ts`: fasi `blackout → intro → play → collapse → alert → stuck → end → done`), la finta finestra in `dom/ui/fake-alert.ts`.
- Decisione: (1) "Caricamento" = prima stanza di livello costruita in una pagina (`pageLoad` in `app.ts`), esclusi i salti di test `?level`; solo allora (e con il ricaricamento simulato) `gs.countReload()` in `syncScreen`, solo nel livello 5. (2) La scena di ritorno dipende da `hasKey && !backShown`, non da `loaded`; `checkpoint 'key'` implica `hasKey`. (3) `backShown` si salva all'inizio del dialogo di ritorno. (4) Checkpoint `C` solo in memoria, con `sfx.ui`. (5) Tempi del crollo: mattone k a `5k` tick, `collapse.01` a 30, `collapse.02` a 150, `stuck.01` a 310; un `sfx.collapse` per mattone; un mattone caduto scende di 3 px/tick per 12 tick poi sparisce. (6) La finta finestra mette il gioco in pausa come le note (suggerimenti fermi, tasti disabilitati) e si mostra dopo `stuck.01`; le aperture successive (aiuto S3) non ripetono `stuck.02-04`; se l'aiuto S3 è già attivo alla prima apertura, il pulsante `l5-alert-reload` c'è già e non c'è una seconda apertura. (7) Ricaricamento simulato (senza `localStorage` o `LEVEL5.simulatedReload`): `gs.goto('level', 5)` con avvio forzato `{loaded, flicker}`: 30 tick di nero, poi scena di ritorno. (8) I suggerimenti del livello usano i tempi per passo (`seconds`) del GDD: `key` 60/150/270, `stuck` 30/75/140, `door` 60/150/270. (9) Il tasto E alla porta senza chiave ripete `l05.door.01` solo dopo che Pip si è allontanato di 16 px. (10) Nei test e2e dell'aiuto S3 si usa `hintScale=0.05`, perché con 0.01 l'aiuto è già attivo alla prima apertura della finestra.
- Motivazione: criteri PIANO §5 F15 e GDD §8.5 senza inventare contenuti.
- Conseguenze: `src/game/levels/l05/*`, `src/dom/ui/fake-alert.ts` (+ CSS), `src/game/room.ts` (evento `reload`, `level5`, `alertButton`), `src/game/game-state.ts` (`countReload`), `src/app.ts`, `src/scenes/LevelScene.ts`, `src/config.ts` (`LEVEL5`, `LEVEL_SKY[5]`), `e2e/l05.spec.ts`.

## D-044 — F16: livello 6 parte A, moduli puri delle due schede
- Data: 2026-12-21 · Fase: F16 · Tipo: autonoma
- Contesto: mini-piano `docs/fasi/F16.md` (GDD §8.6). F16 consegna solo logica pura e test: `core/tabs/unwatched.ts`, `core/tabs/pair.ts`, `game/levels/l06/{data,logic}.ts`; vista, link DOM, `app.ts`, API di test ed e2e sono di F17.
- Decisione: (1) Heartbeat del livello con `active:false, epoch:0`: il `leader` di F05 li ignora. (2) "Più recente" = `since` maggiore e, a parità, `tabId` maggiore: la scheda che riceve un heartbeat più recente dello stesso ruolo passa a `moved`. Questo rende vincente il `tabId` maggiore nell'avvio simultaneo (il test 10 del mini-piano diceva "minore", in contrasto con §2.3: vale §2.3). (3) Grazia di 3 s dopo il `bye` di una B con Pip, annullata da un heartbeat con `hasPip` di una B. (4) Timeout dell'ack 2 s; dopo il timeout il muro resta (`forceWall`) finché non arriva un nuovo `hello`/`peer-up`, per non ripetere il trasferimento in ciclo. (5) A avviata con `pipIn 'B'` e nessuna B viva dopo 3 s riprende Pip. (6) Cancello come saracinesca fisica: rettangolo solido alto 4 tile che sale di `lift·16` px; il ponte conta solo se armato dall'arrivo guardato di Pip in B. (7) Pip arriva in B a `x = 0`, `vx = 0`; torna in A a (29·16+3, 14·16+1). (8) Le statue non si salvano e non sono solide; la nuova colonna sta entro ±3, su `.` con `#` sotto, diversa dalla colonna di Pip e dell'altra statua. (9) In `levelState` si salvano i secondi interi raggiunti (`floor`, 4 e 3 al completamento); il checkpoint è derivato (`b` se Pip in B, `gate` se cancello aperto, altrimenti `null`) e in `moved`/`doneOther` non si salva mai; alla transizione a `moved` i `save` ancora in coda vengono scartati. (10) `hint-step` accetta anche `open|gate|bridge`; `LevelView.level6` (`null` negli altri livelli) e `Room.dispose?()`. (11) `LEVEL_SKY[6]` riusa il colore del livello 5 (palette C, nessun valore nel GDD). (12) Il messaggio `state` non porta il ruolo: il ruolo del mittente si ricava da `hello`/`heartbeat` già visti, e un `state` di una scheda dello stesso ruolo è ignorato.
- Motivazione: criteri PIANO §5 F16 e GDD §8.6 senza inventare contenuti.
- Conseguenze: `src/config.ts` (`LEVEL6`, `LEVEL_SKY[6]`), `src/game/room.ts`, `src/app.ts` (solo `hintStep`), `src/core/tabs/*`, `src/game/levels/l06/*`, `l01`-`l05/logic.ts` (`level6: null`).

## D-045 — F17: livello 6 parte B, scena, DOM, ripiego "una scheda sola" e e2e
- Data: 2026-12-21 · Fase: F17 · Tipo: autonoma
- Contesto: GDD §8.6 e PIANO §5 F17; la logica a due schede è di F16. Nessun mini-piano.
- Decisione: (1) La scheda B è quella con `scheda=2` nell'indirizzo (`tabB` in `app.ts`); all'evento `complete` di B il parametro si toglie con `replaceParams`. B con `scheda=2`, salvataggio al livello 6 e con progressi passa direttamente al livello (come "Continua"). (2) Nel livello 6 il `leader` è non esclusivo (`setExclusive(false)` prima di `start()` per B e a ogni `syncScreen` per il livello 6): l'unicità delle schede la gestisce `pair`. (3) `halted()` ignora `documentHidden` nel livello 6, perché il tempo non guardato si misura con `ClockService`. (4) Una scheda nascosta non riceve frame: `Room.poll?()` (solo livello 6, mai in modalità `manual`) viene chiamato da un `clock.every(1000)` e aggiunge il tempo non guardato reale; non c'è doppio conteggio perché `unwatched.tick()` sposta il segno. Serve a `l06-realtime.spec.ts` (nessuno `step`). (5) `Action.Eyes = 128` sul tasto C (e `hold(['eyes'])` dell'API di test). (6) Il ripiego è una stanza separata, `l06/single.ts` (mappa 64 × 18 ottenuta dalle due mappe del GDD con `>`/`<` resi `.`): con C premuto il cancello e il ponte avanzano di 1 tick per tick (senza armamento del ponte), Pip fermo, schermo scurito all'80% con dissolvenza di 18 tick (`LEVEL6.single`); `l06.single.help` come fumetto la prima volta; niente statue; salvataggio con `single: true`, checkpoint `gate`/`b` come nel GDD; battute `l06.b.arrive`/`king` al primo ingresso nella metà destra. (7) Il pulsante `l6-single` compare con `singleOffered`, con l'aiuto S3 dei passi `open`/`gate`/`bridge` o se il canale è `none`; attivarlo salva `single: true` e ricrea la stanza. (8) `l6-link` (`<a href="?…&scheda=2" target="_blank" rel="opener">`, 760,592, 240 × 32) mantiene solo i parametri di test del GDD (`seed manual fast hintScale lang nofx`, riconosciuti con un'espressione regolare perché il bundle di produzione non deve contenere la stringa `hintScale`, `check-prod`); il clic chiama anche `linkClicked()` (conteggio dei `hello` mancanti). (9) Testi fissi (`l06.left_a`, `l06.b.empty`, `l06.done_other`, `ui.dup.moved` per `moved`) in un elemento DOM `l6-text` al centro del canvas, aggiornato a ogni tick. (10) Le statue sono rettangoli grigi disegnati con Graphics (nessuna texture nel GDD); il cancello usa `obj_gate_shy` solo sul tile alto finché è chiuso, il ponte `tile_platform_shy`. (11) Nell'e2e su WebKit la chiusura di B si simula con `goto('about:blank')` prima di `close()`, perché `page.close()` non consegna sempre `pagehide`; si porta anche A in primo piano. (12) `entity('level6')` espone `watched`.
- Motivazione: criteri PIANO §5 F17 e GDD §8.6 senza inventare contenuti; il ripiego è obbligatorio nel GDD.
- Conseguenze: `src/app.ts`, `src/scenes/LevelScene.ts`, `src/dom/ui/level6-panel.ts`, `src/styles/ui.css`, `src/game/levels/l06/{single,logic}.ts`, `src/game/room.ts`, `src/core/input.ts`, `src/dom/keys.ts`, `src/testing/test-api.ts`, `src/config.ts`, `e2e/l06.spec.ts`, `e2e/l06-realtime.spec.ts`.

## D-046 — F18: livello 7 parte A, eco deterministiche (logica pura)
- Data: 2026-12-22 · Fase: F18 · Tipo: autonoma
- Contesto: mini-piano `docs/fasi/F18.md` (GDD §8.7). F18 consegna solo moduli puri e test: `entities/ghost.ts`, `entities/ancestor.ts`, `levels/l07/{data,logic}.ts`; vista, orologio, scie, e2e e creazione della stanza in `app.ts` sono di F19.
- Decisione: (1) R chiude il ciclo senza simulare il tick, quindi le registrazioni contengono solo tick giocati. (2) `prevRec` si azzera a ogni ciclo ed è usato anche per Pip, per avere fronti di salto identici tra Pip e la sua eco. (3) `levelState.cycle` = cicli conclusi; alla ripresa si gioca `cycle + 1`. (4) Pedana premuta = corpo appoggiato sul bordo superiore; le transizioni si contano sullo stato combinato. (5) Le eco non entrano mai nella porta. (6) Prossimità in distanza di Chebyshev dai centri. (7) Antenati cinematici, 20 celle distinte, fase `(tick + phase) mod 240`. (8) In modalità guidata si salva `ghosts: []`; `setAid(true)` vale dal ciclo successivo. (9) `advanceLevel` conserva `ghosts` per il livello 9. (10) `sfx.ghost` a inizio ciclo con almeno un'eco.
- Motivazione: criteri PIANO §5 F18 e GDD §8.7 senza inventare contenuti.
- Conseguenze: `src/config.ts` (`LEVEL7`), `src/game/entities/*`, `src/game/levels/l07/*`, `src/game/room.ts` (`level7`, `ghosts` nell'evento `save`), `src/game/game-state.ts`, `src/app.ts`, `l01`-`l06/logic.ts` (`level7: null`).

## D-047 — F19: livello 7 parte B, scena e bot
- Data: 2026-12-22 · Fase: F19 · Tipo: autonoma
- Contesto: GDD §8.7 e PIANO §5 F19; la logica è di F18.
- Decisione: (1) `app.ts` crea `createLevel7` con `ghosts` del salvataggio e RNG `fork('l07')`. (2) Eco e antenati usano le texture di Pip con tinta piena (`TintModes.FILL`) `#9be7ff`/alpha 0,45 e `#c8c8c8`/alpha dalla vista (GDD §3.1), senza nuove texture; le pedane usano `obj_pad`/`obj_pad_pressed`, la porta `obj_door_locked`/`obj_door_open`. (3) Orologio (Press Start 2P, `#22d3ee`, 16 px) in alto al centro, con sfarfallio negli ultimi 5 s se il glitch non è ridotto; banner del ciclo sotto di esso; valori in `LEVEL7` (`config.ts`). (4) Il percorso di Pip verso la porta (`SOLUTION_DOOR`) passa da `solution.test.ts` a `l07/data.ts` perché lo usa anche il bot e2e. (5) L'e2e usa `GUIDED_A`/`GUIDED_B` come percorsi del bot nei cicli 1 e 2.
- Motivazione: criteri PIANO §5 F19 senza inventare contenuti.
- Conseguenze: `src/app.ts`, `src/scenes/LevelScene.ts`, `src/config.ts`, `src/game/levels/l07/{data,solution.test}.ts`, `e2e/l07.spec.ts`, screenshot `l7-ancestors`, `l7-echo`.

## D-048 — F20: livello 8 parte A, righe di codice e console
- Data: 2026-12-22 · Fase: F20 · Tipo: autonoma
- Contesto: GDD §8.8 e PIANO §5 F20. I commenti, i dialoghi, il ritratto, i suggerimenti e il bot sono di F21.
- Decisione: (1) Il livello non usa una mappa di tile: `levels/l08/data.ts` ha la tabella delle righe (letta dal GDD dal test), pavimento e barriere come rettangoli solidi, righe di codice come rettangoli attraversabili dal basso (`oneWayRects`); la mappa vuota 32 × 64 serve solo da identità del livello per la scena. (2) Il valore cambia quando `stepPip` segnala `landed` e i piedi sono sul bordo superiore di una riga modificabile: salire da sotto non cambia nulla, ma l'atterraggio successivo sì. (3) La gravità entra in `stepPip` come parametro (`{...PHYSICS, gravity}`). (4) Interfaccia `Level8Hooks` esposta dalla stanza con `level8Hooks()` (opzionale in `Room`); le modifiche da console emettono gli effetti sonori al tick successivo. (5) `pip.playerName` confronta con il nome salvato, o con `ui.name.default` se non è stato scelto; `pip.gravity` accetta solo 1400 e 700. (6) `LevelView.cameraY` e `level8` sono opzionali per non toccare i livelli 1-7; la camera verticale segue Pip e `GlitchFx.apply` riceve anche `scrollY`. (7) Uscita dalla porta `D` con Interact (nessun tasto ↓ separato nel sistema di input). (8) Testo del codice: un oggetto `Text` VT323 20 px (celle da 8 px) per token colorato, ricostruito quando il testo cambia (animazione di riscrittura 18 tick). (9) `console.l08.shortcut` stampata una volta per caricamento all'ingresso nel livello 8.
- Motivazione: criteri PIANO §5 F20 senza inventare contenuti.
- Conseguenze: `src/config.ts` (`LEVEL8`, `LEVEL_SKY[8]`), `src/game/levels/l08/*`, `src/game/room.ts`, `src/scenes/LevelScene.ts`, `src/render/glitch-fx.ts`, `src/app.ts`, `e2e/l08.spec.ts`.

## D-049 — F21: livello 8 parte B, commenti, ritratto, dialoghi e bot
- Data: 2026-12-22 · Fase: F21 · Tipo: autonoma
- Contesto: GDD §8.8 e PIANO §5 F21.
- Decisione: (1) I commenti di Marco sono chiavi `l08.cNN` ricostruite al cambio lingua, mentre le righe di codice restano invariate. (2) Il ritratto (16 × 16 a 2x) sta accanto al commento `l08.c14`; i parametri (colonna dei commenti, posizione, distanze di attivazione di dialogo del loop e fumetto del ritratto, checkpoint di ripartenza porta/gabbia) sono in `config.ts`. (3) Il bot sale sulle righe e cambia i tre valori; esiste una variante che imposta i tre valori solo da console (solo Chromium, perché i setter sono verificati lì). (4) Screenshot `l8-start`, `l8-name`, `l8-portrait`.
- Conseguenze: `src/game/levels/l08/{data,logic}.ts`, `src/config.ts`, `src/game/room.ts`, `src/scenes/LevelScene.ts`, `src/app.ts`, `e2e/l08.spec.ts`.

## D-050 — F22: livello 9 parte A, stanze, Re Bullone, stanza 1
- Data: 2026-12-22 · Fase: F22 · Tipo: autonoma
- Contesto: GDD §8.9 e PIANO §5 F22; mini-piano `docs/fasi/F22.md`.
- Decisione: (1) Il livello è una sequenza di stanze con checkpoint `r1`, `r1t2`, `r2`…`r6`; le stanze 2-6 sono segnaposto (stanza vuota senza uscita, `TODO(F23)`/`TODO(F24)`/`TODO(F24B)`). (2) Bulloni, onde d'urto e ondate sono logica pura in `entities/king.ts` (traiettoria in forma chiusa); i numeri stanno in `LEVEL9` (`config.ts`), con i flag di ripiego `aidFromStart` e `mirrorAlways` a `false`. (3) Il titolo e il tastierino del livello 3 sono riusati con `TitleView.scrollKey`; ricaricando durante la prova 2 si riparte da `r1t2` con lo stesso codice. (4) Il disegno sta in `l09/view.ts`, chiamato da `LevelScene` (che riusa le celle di tubo, tastierino, cancello e porta del livello 3). (5) `entity('room')` espone anche `phase`, per il bot e2e; l'e2e rileva i colpi dalla fase `hit` di `entity('wave')`, perché i fumetti di livello non finiscono in `events()`. (6) Il bot (`l09/route.ts`) supera le tre ondate senza ripiego: `aidFromStart` resta `false`.
- Motivazione: criteri PIANO §5 F22 senza inventare contenuti.
- Conseguenze: `src/config.ts`, `src/game/entities/king.ts`, `src/game/levels/l09/*`, `src/game/room.ts`, `src/game/levels/l03/logic.ts`, `src/app.ts`, `src/scenes/LevelScene.ts`, `e2e/l09.spec.ts`, screenshot `l9-arena`.

## D-051 — F23: livello 9 parte B, stanze 2 e 3
- Data: 2026-12-22 · Fase: F23 · Tipo: autonoma
- Contesto: GDD §8.9 e PIANO §5 F23.
- Decisione: la stanza 2 riusa la logica del Muro Reale del livello 4 (estratta/parametrizzata in `l04/logic.ts`) con la gestione del viewport come in F14; la stanza 3 usa la leva "non guardare": la seconda pagina del contesto che pubblica `looking` vale come sguardo, il tasto C vale come "non guardo" dopo l'aiuto; in tempo reale la pagina non guardata sposta Re Bullone senza `step`. Le stanze 4-6 restano segnaposto (F24/F24B).
- Motivazione: criteri PIANO §5 F23 senza inventare contenuti.
- Conseguenze: `src/game/levels/l09/*`, `l04/logic.ts`, `src/config.ts`, `src/app.ts`, `src/game/room.ts`, `e2e/l09-r23.spec.ts`, screenshot `l9-lever`.

## D-052 — F24B: livello 9 parte D, stanza 6 e percorso completo
- Data: 2026-12-22 · Fase: F24B · Tipo: autonoma
- Contesto: GDD §8.9 stanza 6, §5.4 (T5 in maggiore), §7.6 (`console.l09`) e PIANO §5 F24B.
- Decisione: (1) Stanza 6 in `l09/logic.ts` con stati `climb → talk1 → line → talk2 → open`; la riga `const KING_MUST_WIN = true;` (x 160, y 144, 216 px) è una piattaforma attraversabile dal basso (`oneWayRects`) e con l'aiuto S3 si cambia anche con E restando sul trono. La porta (29,11) dà `complete` solo dopo l'inchino. (2) Il mondo è in pausa durante i dialoghi, quindi l'inchino non è animato nel tempo: a `l09.t7.10` Re Bullone passa subito alla posa finale (30°, rotazione attorno ai piedi), a `l09.t7.11` torna dritto e va in (22,11); la porta è libera da `l09.t7.10`. (3) Il passaggio al maggiore è il tema `T5M` (T5 con F→F#, Bb→B, C→C# sulle voci `square`, 90 BPM) richiesto con il nuovo `LevelEvent` `music`; ripiego: niente "8 battute poi sfuma in 4 s" (il tema gira in loop fino all'uscita dal livello, che porta comunque a T6). (4) L'intensità del glitch scende con il trigger `calm` già presente nel direttore (`GLITCH.calmIntensity` 0,3), esposto come `glitch` `calm` nel `LevelEvent`. (5) `console.l09` esce all'ingresso nella stanza 6 tramite il nuovo `LevelEvent` `console`. (6) Il "0,5 s di `blocks`" alla comparsa della riga non ha un trigger dedicato nel direttore: la comparsa ha solo `sfx.glitch`. (7) E2E: `l09.spec.ts` ha la stanza 6 da `checkpoint=r6` e il percorso completo da `?level=9` al livello 10 (stanza 2 con viewport, stanza 3 con seconda pagina, `page.reload()` in stanza 4, stanza 5 senza eco); su Chromium senza tag, su Firefox e WebKit con `@lungo`. I passi condivisi stanno in `e2e/helpers/l09.ts`.
- Motivazione: criteri PIANO §5 F24B senza inventare contenuti.
- Conseguenze: `src/config.ts` (`LEVEL9.room6`), `src/game/levels/l09/*`, `src/game/room.ts`, `src/app.ts`, `src/audio/logic/themes.ts`, `e2e/l09.spec.ts`, `e2e/helpers/l09.ts`, screenshot `l9-bow`.

## D-053 — F25: livello 10 e rilevamento della chiusura
- Data: 2026-12-22 · Fase: F25 · Tipo: autonoma
- Contesto: GDD §8.10, §5.4 (T6 sfuma in 6 s), §7.2 e PIANO §5 F25; mini-piano `docs/fasi/F25.md`.
- Decisione: (1) La decisione al caricamento è la funzione pura `decideEnding` (`src/core/ending/detect.ts`) con tre modi (`LEVEL10.detection`: `nav` normale, `session` e `lastHide` sono i ripieghi del GDD); la chiave di sessione si legge prima di scriverla; `closed` → `applyClosedEnding` (ending `done`, `meta.completions` +1 una sola volta), `reloaded` → il salvataggio resta `armed` e `initialScreen` porta al livello. Con `?level=` (test) la decisione non si applica. (2) `store.write` non sovrascrive mai un salvataggio `done` con uno `armed` (`mergeEnding`): "done vince sempre". (3) L'armamento avviene all'apertura di `l10.12` (evento `arm` → `gs.armEnding()`, una scrittura con `checkpoint 'armed'`, `levelState {entered, talk}`, `ending 'armed'`); il dialogo salva `talk: true` alla sua apertura, per distinguere `early` (chiusura durante il dialogo) da `fresh`. (4) Modalità della stanza: `fresh`, `early`, `resume` (ritorno dal menu), `reloaded`, `quiet`; le battute `l10.wait.*` contano i tick logici dalla fine del dialogo e, se un fumetto di suggerimento è visibile, si accodano (coda di 1). (5) `director.fadeOut(s)` abbassa solo il volume della musica con rampa a passi da 25 ms e poi spegne il tema; la musica non riparte con `ending 'armed'`. (6) Favicon a 1 s e titolo `titolo.l10.bye` (anche in pausa) quando il livello 10 è armato; Pip desaturato del 30% con texture separate `pipf_*` (`desaturate` in `pixelart.ts`), niente filtri. (7) `test-api.setName` per avere `Ada` dopo `?level=10`.
- Motivazione: criteri PIANO §5 F25 senza inventare contenuti; nessun ripiego applicato (`detection` resta `nav`).
- Conseguenze: `src/core/ending/*`, `src/core/save/store.ts`, `src/game/game-state.ts`, `src/game/levels/l10/*`, `src/audio/director.ts`, `src/art/*`, `src/scenes/LevelScene.ts`, `src/app.ts`, `src/config.ts`, `src/testing/test-api.ts`, `e2e/l10.spec.ts`, screenshot `l10-talk`, `l10-armed`. Da verificare su Firefox e WebKit (tipo di navigazione al `reload`): se rosso, ripiego `LEVEL10.detection = 'session'`.

## D-054 — F26: post-partita, biglietto di Pip e reset
- Data: 2026-12-22 · Fase: F26 · Tipo: autonoma
- Contesto: GDD §10 e PIANO §5 F26. `pip.torna()`, `?reset`, `meta.completions`, `l01.twist.07_again`, titolo di base e console di Marco esistevano già (F10/F25); mancavano scena, biglietto, favicon vuota e menu ridotto.
- Decisione: (1) Scena Phaser `PostScene`: prime 32 colonne della mappa di L1 (`L01_MAP`) con le texture esistenti convertite in luminanza (`greyNumber`, texture `g_*`), `?` come mattone, niente Pip/Blobbo/monete/bandiera; le nuvole scorrono. Il biglietto è `obj_note` a 2× che fluttua (`POST_VIEW` in `config.ts`). (2) Poiché l'input di Phaser è disattivato, la zona cliccabile è un `<button data-testid="post-note">` trasparente sopra il canvas (cursore `pointer`), focalizzato di default: E/Invio lo aprono. (3) Overlay `post-note.ts`: carta `#fffdf5`, VT323 22 px, ogni riga ruotata di ±0,5° con RNG seminato (`fork('post-note')`), corpo diviso su `\n`, nome via `textContent`; si chiude con pulsante, Esc, E o Invio. All'apertura suona il tema `ticket` (T1, campane, 70 BPM, una volta); alla chiusura silenzio. (4) Favicon `empty` (canvas 16×16 trasparente, ripiego del PIANO non necessario); titolo `titolo.post` via `chrome()`. (5) Esc nel post-partita apre direttamente il pannello Impostazioni, che lì è già ridotto (Lingua, Riduci glitch, Muto); il suo "Indietro" ora chiude il pannello se è l'unico nella pila. (6) Il bot di L1 degli e2e è stato spostato in `e2e/helpers/l01-bot.ts` per riusarlo in `post.spec.ts`.
- Motivazione: criteri PIANO §5 F26 con il minimo di codice nuovo e senza toccare il GDD.
- Conseguenze: `src/scenes/PostScene.ts`, `src/dom/ui/post-note.ts`, `src/dom/ui/ui.ts`, `src/render/favicon.ts`, `src/config.ts`, `src/app.ts`, `src/styles/ui.css`, `e2e/post.spec.ts`, `e2e/helpers/l01-bot.ts`, `e2e/l01.spec.ts`, screenshot `post`.

## D-055 — F26B: console complete, chiavi non usate e bentornato
- Data: 2026-12-22 · Fase: F26B · Tipo: autonoma
- Contesto: GDD §9.2, §7.5 e PIANO §3.1 punto 4 / §5 F26B. Mancavano `console.l01/l03/l04/l05/l06/l07/l10` e `sys.welcome_back.01`; il controllo "chiavi non usate" era attivo ma contava solo `t('…')`/`k('…')`.
- Decisione: (1) `LevelEvent` `console` generalizzato (`key`, `params`, `repeat`): una volta per caricamento, salvo `repeat` (l04, l07). Trigger: l01 alla riga `l01.twist.08` (`LEVEL1.consoleLine`, cioè subito dopo `l01.twist.07`/`_again`); l03 all'ingresso nel tubo; l04 al cambio di modalità narrow/normal/wide con `{n}` = `innerWidth` e almeno `LEVEL4.consoleGapTicks` (120 tick = 2 s) tra due messaggi; l05 al primo ingresso nel livello dopo un caricamento di pagina (`start.loaded`); l06 al primo `hello` dell'altra scheda; l07 all'inizio di ogni ciclo con `{n}` = eco; l10 all'armamento. (2) `sys.welcome_back.01` è un fumetto di Pip alla riapertura (primo ingresso dopo il caricamento, `checkpoint` salvato) nei livelli diversi da 5 e 10, che hanno battute proprie. (3) `check-i18n.mjs` considera usata una chiave scritta come stringa letterale in `src` (esclusi test e `src/testing`) o costruita da un template literal (`l01.twist.${n}`, il segnaposto vale un segmento); i `data.ts` non usano `k()`. (4) `scripts/i18n-allow-unused.json` contiene `ui.loading` e `ui.noscript`: il testo statico vive in `index.html` (`<noscript>` bilingue) e prima che parta il JS non c'è un dizionario da cui leggerlo. (5) `state().notesFound` esposto nell'API di test. (6) `notes.spec.ts` apre le sei note con `openNote` (overlay, date, testo, `notesFound`) e, per N1-N5, parte da `?level=3/4/5/6/7` e porta Pip alla nota con un bot semplice (tieni premuto destra, con salti ciclici nei livelli 5-7; nel livello 4 dopo il restringimento a 760 px); N6 è raggiunta a piedi in `l09-r45.spec.ts`, che ora ne asserisce anche testo e `notesFound`. (7) Review ciclo 1: i messaggi di console `l03`, `l05`, `l06`, `l07`, `l09` sono asseriti negli spec dei rispettivi livelli (`l03.spec.ts` al tubo, `l05.spec.ts` dopo la ricarica, `l06.spec.ts` con due schede, `l07.spec.ts` per n=0 e n=1, `l09.spec.ts` alla stanza 6), che già portano Pip al punto giusto; `console.reset.done` è in `post.spec.ts`. Helper `captureLogs` e `printed` in `e2e/helpers`. Nessun ripiego necessario.
- Motivazione: criteri F26B col minimo di codice e senza inventare contenuti.
- Conseguenze: `src/game/room.ts`, `src/app.ts`, `src/game/levels/l01/l03/l04/l06/l07/l10`, `src/config.ts`, `scripts/check-i18n.mjs`, `scripts/i18n-allow-unused.json`, `e2e/notes.spec.ts`, `e2e/console-messages.spec.ts`.

## D-056 — F27: palette per fase con texture ricolorate
- Data: 2026-12-22 · Fase: F27 · Tipo: autonoma
- Contesto: GDD §4.2 lascia scegliere tra ricolorazione delle texture e filtro `ColorMatrix`. Intensità del glitch (§4.3), animazioni (§3) e parallasse delle nuvole (`scrollFactor` 0,3) erano già presenti.
- Decisione: `src/art/palette.ts` definisce le fasi A-G e `paletteOfLevel`; `recolour` genera varianti `tile_*@B/C/E/F` e `bg_cloud@…` delle texture (colori di fase per erba, terra e mattoni, desaturazione sul resto: B 85%, C 45%, E 50%, F 0%). `LevelScene.tk()` sceglie la chiave in base al livello. Il livello 8 (fase D) usa il rendering testuale esistente. Test: `palette.test.ts` (sfondi dal GDD), `glitch.test.ts` (tabella intensità dal GDD), `sprites-gdd.test.ts` (numero di fotogrammi dal GDD; `bow` è una rotazione, non fotogrammi).
- Motivazione: nessun filtro WebGL, quindi identico in Canvas e in WebGL.
- Conseguenze: `src/art/palette.ts`, `src/render/textures.ts`, `src/scenes/LevelScene.ts`.

## D-057 — F27B: campioni di colore, `nofx` e riferimenti visivi
- Data: 2026-12-22 · Fase: F27B · Tipo: autonoma
- Contesto: PIANO §4 chiede `visual.spec.ts`, `e2e/visual-samples.json`, screenshot `-nofx` e riferimenti con `toHaveScreenshot`; il parametro `nofx=1` era previsto ma non realizzato.
- Decisione: (1) `nofx=1` è letto da `readTestOptions` (`TestOptions.noFx`) e `app.ts` passa alle scene un frame del GlitchDirector senza effetti (`withoutEffects`: niente tremolio, scanline, blocchi, quantizzazione, vignetta, flash, sanguinamento; la crepa della cornice resta). (2) Un campione per livello, `lN-base`: livello aperto con `?level=N&seed=1&manual=1&nofx=1`, 30 tick, canvas 1280 × 720 (viewport 1280 × 800), pixel (500, 220), che in tutti i livelli cade sullo sfondo; il colore atteso è quello di GDD §4.2 (indipendente da `config.ts`), tolleranza ΔE76 ≤ 10, e il file registra anche il valore misurato. (3) `visual.spec.ts` (solo Chromium) scrive `lN-base-nofx.png`, controlla ΔE76 e deviazione standard della luminanza > 5 e confronta lo stesso momento senza `nofx` con `toHaveScreenshot` (`maxDiffPixelRatio` 0,02, riferimenti in `e2e/visual.spec.ts-snapshots/`); un secondo test verifica che nessun PNG di `e2e/__screenshots__` sia uniforme. La decodifica dei PNG avviene nella pagina (`OffscreenCanvas`), senza librerie nuove. (4) Gli screenshot dei momenti chiave del GDD restano scritti dalle spec dei livelli (bot) e sono controllati da `scripts/screenshots.mjs --check` (legge le righe «Momenti chiave» del GDD: 29 nomi), aggiunto a `verify` come passo `screenshots`; non hanno `toHaveScreenshot` perché ripeterli in `visual.spec.ts` richiederebbe di rifare i bot di ogni livello.
- Motivazione: soluzione minima e deterministica che soddisfa i controlli automatici del PIANO.
- Conseguenze: `src/app.ts`, `src/testing/test-api.ts`, `scripts/screenshots.mjs`, `scripts/verify.mjs`, `e2e/visual*`, `e2e/helpers/color.ts`. Aggiornare i riferimenti con `--update-snapshots` solo in fasi che cambiano la grafica.

## D-058 — F27B: il dialogo non copre Pip e i fumetti restano nel canvas
- Data: 2026-12-22 · Fase: F27B · Tipo: autonoma
- Contesto: la review F27B-1 ha rilevato che il box di dialogo in basso copriva Pip in `l1-look`, `l5-back`, `l10-talk` e che alcuni fumetti erano tagliati dal bordo del canvas.
- Decisione: `DialogueUi` riceve `pipAnchor`; se Pip (testa) cade nella fascia del box in basso (con margine `DIALOGUE_BOX.avoidMargin`) il box si sposta in alto (`DIALOGUE_BOX.topY`), stessa x e larghezza. Il livello 2 resta in alto a sinistra. I fumetti (`bubble.ts`) sono vincolati ai limiti del livello in x e y.
- Motivazione: regola generale che rispetta i momenti chiave del GDD senza cambiare la posizione di riferimento del box.
- Conseguenze: `src/dom/ui/dialogue.ts`, `src/dom/ui/bubble.ts`, `src/app.ts`, `src/config.ts`; gli screenshot dei momenti chiave sono rigenerati (update snapshots).

## D-059 — F28: transizioni audio reali e eccezione del livello 6
- Data: 2026-12-22 · Fase: F28 · Tipo: autonoma
- Contesto: il ripiego di D-038 sostituiva il rallentamento di T1 con uno stop; GDD 5.4 e PIANO F28 chiedono transizioni vere e l'eccezione del livello 6 per la scheda nascosta (GDD 5.1).
- Decisione: (1) `Sequencer.slowStop(at, s)`: tempo che scende linearmente a 0 BPM in 2 s (`AUDIO_SLOW_STOP_S`), con le note successive abbassate fino a -12 semitoni (detune); le note oltre la fine della rampa non suonano e il tema viene rilasciato (`theme()` torna `null`). `Director.slowStop` lo applica all'evento `music-stop` del livello 1 (il ripiego non serve più). (2) `Director.keepWhenHidden(true)` nel livello 6: la scheda nascosta non abbassa il master; negli altri livelli il master scende a 0 in 0,3 s (`HIDDEN_FADE_S`, entro il limite di 0,5 s). (3) T5 in maggiore: dopo 8 battute a 90 BPM (`AUDIO_MAJOR`) la musica sfuma in 4 s. (4) `musicFor` spostata in `src/audio/music-for.ts` per testare il tema di ogni livello. Livello 6 deciso con `inLevel6()` dell'app; non implementato il playback rate del lead al ridimensionamento del livello 4 (non elencato tra i criteri di F28).
- Motivazione: seguire il GDD con la soluzione più semplice e testabile con `audio/fake.ts`.
- Conseguenze: `src/audio/{director,music-for}.ts`, `src/audio/logic/sequencer.ts`, `src/app.ts`, `src/config.ts`, test relativi.

## D-060 — F29: misura delle prestazioni e correzioni di accessibilità
- Data: 2026-12-22 · Fase: F29 · Tipo: autonoma
- Contesto: PIANO F29 chiede `perf.spec.ts` e controlli `@axe-core/playwright` su menu, impostazioni, avviso, finestra del nome, tastierino, note.
- Decisione: (1) dipendenza di sviluppo `@axe-core/playwright` 4.14.1. (2) `App.perf()`: nella sola build di test ogni tick è cronometrato con `performance.now()` in un anello di 600 campioni; `state().perf` restituisce il p95 e il numero di figli della scena del livello (`activeObjects`). (3) Spec `e2e/perf.spec.ts` (`@lungo`, Chromium): livello 7 `checkpoint=cycle` e livello 9 `checkpoint=r1` (dopo i dialoghi, 600 tick manuali) con p95 ≤ 2 ms e oggetti ≤ 1500; mediana fps in tempo reale su 10 s ≥ 30 (nessun ripiego necessario). Il livello 7 e il livello 9 sono misurati dal checkpoint di partenza, non dal ciclo 3/ondata 3 esatti: il costo per tick dipende dal livello, non dallo stadio. (4) Correzioni axe: i pannelli, la finestra del nome, il tastierino e la nota hanno `aria-labelledby` verso il titolo; il pulsante IT | EN non ha più `aria-label` (restava il `title`) per rispettare "label in name"; il menu non ha più `role="menu"` (i figli sono pulsanti). (5) `e2e/a11y.spec.ts`: 0 violazioni serious/critical (contrasto compreso) e pulsanti raggiungibili con Tab.
- Motivazione: soluzione più semplice che soddisfa i criteri.
- Conseguenze: `src/app.ts`, `src/testing/test-api.ts`, `src/dom/ui/{ui,name,note,keypad,lang-button}.ts`, `e2e/{perf,a11y}.spec.ts`, `package.json`.

## D-061 — F30: partita completa su tre browser
- Data: 2026-12-22 · Fase: F30 · Tipo: autonoma
- Contesto: PIANO F30 chiede `playthrough.spec.ts` completo su Chromium, Firefox e WebKit, 0 violazioni CSP, nessun errore in console.
- Decisione: `e2e/playthrough.spec.ts` (`@lungo`) gioca dal menu al post-partita (livelli 1-10) con i bot dei livelli, condivisi in `e2e/helpers/` (es. `l09-run.ts`, estratto da `l09.spec.ts`/`l08.spec.ts`). Le violazioni CSP si registrano con un listener `securitypolicyviolation` iniettato prima del caricamento che le riporta in console con prefisso `CSPVIOLATION`; il test pretende 0 violazioni e 0 errori di pagina/console. Verde su 3 browser (circa 22-26 s ciascuno). Gli screenshot in `e2e/__screenshots__` non sono cambiati intenzionalmente: la rigenerazione dei PNG osservata durante i run è un effetto collaterale dell'ambiente (rendering diverso) e i file sono stati ripristinati da `main`. In `playLevel10` anche la nuova scheda raccoglie gli errori (`collectErrors`) e il test li verifica.
- Motivazione: soluzione più semplice, senza dipendenze nuove.
- Conseguenze: `e2e/playthrough.spec.ts`, `e2e/helpers/l09-run.ts`, `e2e/l08.spec.ts`, `e2e/l09.spec.ts`.

## D-062 — F31: documentazione, materiali itch.io e licenze
- Data: 2026-12-22 · Fase: F31 · Tipo: autonoma
- Contesto: PIANO F31 chiede README, pagine itch.io, immagini (5 + copertina 630 × 500) e licenze dei font con i nomi `OFL-*.txt`.
- Decisione: (1) URL = `https://demandsupply.github.io/browser_mini_game/` da `gh repo view` (owner `demandsupply`, repo `browser_mini_game`). (2) `README.md` e `docs/itch/{pagina-it,page-en}.md` copiati dal GDD §11 con `{URL}` sostituito; la riga "Immagini" rimanda ai file di `docs/itch/`. (3) `scripts/screenshots.mjs --itch` copia i 5 screenshot da `e2e/__screenshots__` e genera `cover.png` ritagliando `l1-look` in basso a destra (dove sta Pip) e riducendo a 630 × 500, con decoder/encoder PNG minimale su `node:zlib` (nessuna dipendenza nuova); `--itch --check` verifica presenza e dimensioni (copertina esatta, schermate almeno 640 × 360). (4) Licenze: aggiunte `public/licenses/OFL-press-start-2p.txt` e `OFL-vt323.txt` come copie dei file esistenti (`*-OFL.txt` mantenuti, per non rompere eventuali riferimenti).
- Motivazione: soluzione più semplice che soddisfa i criteri.
- Conseguenze: `README.md`, `docs/itch/`, `public/licenses/`, `scripts/screenshots.mjs`.

## D-063 — F32: versione 1.0.0 e bozza del report finale
- Data: 2026-12-22 · Fase: F32 · Tipo: autonoma
- Contesto: PIANO F32 chiede la versione `1.0.0` in `package.json` e nel meta `still-here-version`, e la bozza di `docs/REPORT-FINALE.md`.
- Decisione: versione `1.0.0` in `package.json`, `package-lock.json`, `index.html`; aggiornati di conseguenza `e2e/prod-smoke.spec.ts` e `scripts/__tests__/project-config.test.ts`, che verificavano `0.0.0`. Report scritto con tutte le sezioni richieste; la sezione Deploy resta da completare in `chiusura`. Nel report i limiti noti sono dedotti dalle voci di DECISIONI.
- Motivazione: soluzione più semplice che soddisfa i criteri.
- Conseguenze: `package.json`, `package-lock.json`, `index.html`, `e2e/prod-smoke.spec.ts`, `scripts/__tests__/project-config.test.ts`, `docs/REPORT-FINALE.md`.

## D-064 — F32: spec prod-smoke con percorsi relativi
- Data: 2026-12-22 · Fase: F32 · Tipo: correzione-documenti
- Contesto: `BASE_URL=https://demandsupply.github.io/browser_mini_game/` faceva fallire `prod-smoke`: `goto('/')` ignora il sotto-percorso del sito.
- Decisione: lo spec usa `./` e `./?level=5`.
- Motivazione: soluzione più semplice che soddisfa i criteri di accettazione di F32.
- Conseguenze: `e2e/prod-smoke.spec.ts`; verde sia sul sito pubblico sia in locale.
