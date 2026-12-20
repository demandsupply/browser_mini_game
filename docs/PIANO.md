# PIANO d'implementazione — *Sono ancora qui / Still Here*

Questo documento dice **come** si costruisce il gioco descritto in `docs/GDD.md` (il **cosa**). Ordine di autorità: `SINTESI.md` > `docs/GDD.md` > questo piano > `docs/adr/` > `docs/DECISIONI.md`. In caso di contrasto vince il documento più in alto; il contrasto va annotato in `docs/DECISIONI.md`.

Il lavoro è svolto da agenti Claude Code senza intervento umano. Ogni requisito qui è un **controllo verificabile da un comando**.

## Indice
1. Architettura
2. Testabilità e API di test
3. Quality gate `npm run verify`
4. Verifica visiva
5. Fasi (F01-F32, con F06B, F07B, F09B, F24B, F26B, F27B: 38 in tutto)
6. Ciclo di una fase e macchina a stati
7. Regole per non restare bloccati
8. Checklist di review
9. Git, branch, commit
10. Pubblicazione
11. Riferimenti rapidi (attributi `data-testid`, parametri URL, chiavi di storage)

---

## 1. Architettura

### 1.1 Principi
- **Logica pura separata dal rendering.** Tutta la logica di gioco (fisica, stati dei livelli, dialoghi, suggerimenti, glitch, salvataggio, schede) è TypeScript puro senza `window`, `document` né Phaser, testabile con Vitest in Node.
- **Il browser dietro interfacce.** Ogni servizio "meta" (titolo, favicon, console, schede, visibilità, ridimensionamento, salvataggio, navigazione/ricaricamento, chiusura) è un'interfaccia in `src/services/types.ts` con un'implementazione reale (`*.browser.ts`) e una finta (`*.fake.ts`). La logica riceve un oggetto `Services`, mai le API globali.
- **Simulazione deterministica.** Passo fisso di 1/60 s, RNG con seme, nessun `Math.random()` né `Date.now()` nella logica (vietati da lint nelle cartelle di logica).
- **Phaser solo per disegnare.** Phaser 4 gestisce rendering, scene, texture generate, tween, filtri, testo nel canvas e lettura della tastiera. La fisica è un modulo proprio (ADR 0005). L'interfaccia utente è DOM (ADR 0006).

### 1.2 Struttura delle cartelle
```
/
├─ index.html                     # stage, meta CSP, meta still-here-version, noscript
├─ public/licenses/               # OFL dei font
├─ src/
│  ├─ main.ts                     # avvio: legge servizi, salvataggio, URL; monta DOM e Phaser
│  ├─ config.ts                   # costanti del GDD (fisica, tempi, soglie) — unica fonte numerica
│  ├─ core/                       # LOGICA PURA
│  │  ├─ rng.ts                   # mulberry32 con seme; fork(nome) per flussi indipendenti
│  │  ├─ stepper.ts               # FixedStepper: accumulatore, max 5 tick per frame, modalità manuale
│  │  ├─ events.ts                # piccolo event bus tipizzato
│  │  ├─ input.ts                 # Action, maschera di bit, InputState, Recorder/Replayer (RLE)
│  │  ├─ physics/                 # body.ts, collide.ts (AABB vs tile e rettangoli, one-way), platformer.ts (controller di Pip)
│  │  ├─ map/                     # parseMap.ts (mappe ASCII del GDD → griglia tipizzata), tiles.ts
│  │  ├─ save/                    # schema.ts (SaveV1, validate), store.ts (SaveStore su StorageService), migrate.ts
│  │  ├─ dialogue/                # runner.ts (code di battute, segnaposto, avanzamento), types.ts
│  │  ├─ hints/                   # scheduler.ts (passi, tempi S1-S3, fastHints, aiuti)
│  │  ├─ glitch/                  # director.ts (GDD §4.3, limitatore fotosensibilità)
│  │  └─ tabs/                    # protocol.ts (messaggi), leader.ts (scheda attiva), watch.ts (guardato/non guardato)
│  ├─ services/
│  │  ├─ types.ts                 # tutte le interfacce + tipo Services
│  │  ├─ title.browser.ts / title.fake.ts
│  │  ├─ favicon.browser.ts / favicon.fake.ts
│  │  ├─ console.browser.ts / console.fake.ts       # stampa stilizzata + installazione di window.pip
│  │  ├─ storage.browser.ts / storage.fake.ts       # localStorage e sessionStorage, con rilevamento disponibilità
│  │  ├─ bus.browser.ts / bus.fake.ts               # BroadcastChannel con ripiego su evento storage; rete finta multi-scheda
│  │  ├─ visibility.browser.ts / visibility.fake.ts
│  │  ├─ viewport.browser.ts / viewport.fake.ts     # innerWidth/Height, screen.avail*, fullscreen, resize con debounce
│  │  ├─ navigation.browser.ts / navigation.fake.ts # tipo di navigazione, parametri URL, replaceState, reload, iframe
│  │  ├─ lifecycle.browser.ts / lifecycle.fake.ts   # pagehide, focus, input globale (per "looking")
│  │  ├─ clock.browser.ts / clock.fake.ts           # timestamp per heartbeat (solo servizi, mai logica di gioco)
│  │  └─ index.ts                 # createBrowserServices(), createFakeServices(opts)
│  ├─ i18n/
│  │  ├─ it.json, en.json, keys.ts   # GENERATI da scripts/estrai-testi.mjs: non modificare a mano
│  │  └─ i18n.ts                  # t(key, params), lingua corrente, eventi di cambio lingua
│  ├─ art/
│  │  ├─ palettes.ts              # palette per fase (GDD §4.2)
│  │  ├─ sprites.ts               # griglie del GDD §3 (copiate esattamente) e derivazione dei fotogrammi
│  │  ├─ pixelart.ts              # griglia + palette → ImageData/canvas (puro rispetto alla griglia)
│  │  └─ procedural.ts            # tile e oggetti di GDD §3.5
│  ├─ audio/
│  │  ├─ logic/                   # notation.ts (parser della notazione GDD §5.3), sequencer.ts (pianificazione), themes.ts, sfx-defs.ts
│  │  ├─ engine.ts                # interfaccia AudioEngine
│  │  ├─ webaudio.ts              # implementazione Web Audio
│  │  └─ fake.ts                  # implementazione finta che registra le note
│  ├─ game/
│  │  ├─ game-state.ts            # macchina a stati globale (menu, livello n, post-partita)
│  │  ├─ entities/                # logica pura: pip.ts, blobbo.ts, bolt.ts, ghost.ts, king.ts
│  │  └─ levels/
│  │     ├─ types.ts              # interfaccia LevelLogic (init, tick, onEvent, steps per i suggerimenti, serializzazione)
│  │     └─ l01 … l10/            # data.ts (mappe e coordinate), logic.ts (puro), view.ts (Phaser), dom.ts (se serve)
│  ├─ render/                     # adattatori Phaser: textures.ts, level-view.ts base, glitch-fx.ts, camera.ts
│  ├─ scenes/                     # BootScene, TitleScene, LevelScene (ospita la LevelLogic corrente), PostGameScene
│  ├─ dom/                        # stage.ts (scala §4.6 e larghezza libera), site.ts (sito 2006), ui/*.ts (menu, impostazioni,
│  │                              # avvisi, dialoghi, fumetti, nome, tastierino, note, overlay, maniglia), page-pip.ts (liv. 2)
│  ├─ console-api/pip.ts          # oggetto window.pip (GDD §7.6), solo proprietà e funzioni definite
│  ├─ styles/*.css
│  └─ testing/test-api.ts         # SOLO build di test (vedi §2)
├─ scripts/                       # estrai-testi.mjs, check-i18n.mjs, check-bundle.mjs, check-prod.mjs, verify.mjs,
│                                 # screenshots.mjs, run-autonomo.sh, avvia-container.sh, stato.mjs
├─ e2e/                           # spec Playwright, helpers/, screenshots di riferimento in e2e/__screenshots__/
├─ docs/                          # GDD, PIANO, ADR, DECISIONI, SETUP, fasi/ (mini-piani), REPORT-FINALE
├─ docker/Dockerfile
├─ .autonomo/                     # stato.json, fasi.json, prompt-orchestratore.md, storico.jsonl, review/, log/ (ignorato)
└─ .claude/agents/                # definizioni dei subagent
```

### 1.3 Confini (regole verificate da ESLint con `no-restricted-imports` e `no-restricted-globals`)
| Cartella | Può importare | Non può usare |
|---|---|---|
| `src/core/**`, `src/game/entities/**`, `src/game/levels/*/logic.ts`, `src/game/levels/*/data.ts`, `src/audio/logic/**`, `src/i18n/i18n.ts` | solo `core`, `config`, `i18n/keys`, `services/types` | `phaser`, `window`, `document`, `localStorage`, `sessionStorage`, `navigator`, `Math.random`, `Date.now`, `performance`, `setTimeout`, `setInterval` |
| `src/services/*.browser.ts` | `services/types`, `core` | `phaser` |
| `src/game/levels/*/view.ts`, `src/render/**`, `src/scenes/**` | tutto tranne `testing` | accesso diretto alle API meta (titolo, storage, ecc.): solo tramite `Services` |
| `src/dom/**` | `core`, `i18n`, `services/types`, `config` | `phaser` (salvo `dom/stage.ts` che riceve il canvas) |
| tutto `src/` tranne `main.ts` | — | `src/testing/**` |

### 1.4 Interfacce dei servizi (firma minima obbligatoria; si possono aggiungere metodi)
```ts
export interface TitleService { get(): string; set(text: string): void }
export interface FaviconService { set(image: HTMLCanvasElement | null): void } // null = trasparente
export interface ConsoleService { print(msg: { text: string; style: 'pip' | 'marco' }): void; installGlobal(name: 'pip', api: object): void }
export interface KeyValueStore { readonly available: boolean; get(key: string): string | null; set(key: string, value: string): boolean; remove(key: string): void }
export interface TabBus { readonly tabId: string; post(msg: BusMessage): void; subscribe(h: (msg: BusMessage) => void): () => void; close(): void }
export interface VisibilityService { isHidden(): boolean; onChange(h: (hidden: boolean) => void): () => void }
export interface ViewportService { size(): { w: number; h: number }; screenAvail(): { w: number; h: number }; isFullscreen(): boolean; onResize(h: (s: { w: number; h: number }) => void): () => void }
export interface NavigationService { navType(): 'navigate' | 'reload' | 'back_forward' | 'prerender' | null; params(): URLSearchParams; replaceParams(p: URLSearchParams): void; reload(): void; isFramed(): boolean; href(): string }
export interface LifecycleService { onPageHide(h: () => void): () => void; onUserLook(h: () => void): () => void } // focus, visibile, pointerdown, keydown
export interface ClockService { now(): number }
export interface Services { title: TitleService; favicon: FaviconService; console: ConsoleService; local: KeyValueStore; session: KeyValueStore;
  bus: TabBus; visibility: VisibilityService; viewport: ViewportService; nav: NavigationService; lifecycle: LifecycleService; clock: ClockService }
```
Le implementazioni finte espongono controlli per i test (es. `fakeViewport.resize(w, h)`, `fakeNav.setNavType('reload')`, `createFakeBusNetwork()` che collega più `TabBus` finti, `fakeVisibility.setHidden(true)`).

### 1.5 Flusso di avvio (`main.ts`)
1. `createBrowserServices()`; se build di test, applica i parametri di test (§2).
2. Gestione `?reset` (GDD §10.4). Rilevamento iframe (GDD §7.5).
3. Imposta `sessionStorage['still-here.session']`, legge il tipo di navigazione, carica il salvataggio (`SaveStore`).
4. Decide la schermata: lingua / avviso / titolo / livello salvato / post-partita, applicando le regole dei livelli 5, 9 (stanza 4) e 10 (GDD) **prima** di avviare la scena.
5. Monta lo stage DOM, avvia Phaser (`type: AUTO`, `pixelArt: true`, `width: 512`, `height: 288`, `parent` = contenitore del canvas, nessun `physics`).
6. Avvia lo stepper e il loop di gioco; in build di test registra l'API di test.

### 1.6 Contratto di un livello
```ts
interface LevelLogic<S> {
  readonly id: 1|2|3|4|5|6|7|8|9|10;
  init(ctx: LevelContext, saved: { checkpoint: string | null; levelState: unknown }): void; // valida levelState, altrimenti default
  tick(input: InputState): void;               // un passo fisso
  currentStep(): string;                       // id del passo per i suggerimenti (GDD)
  snapshot(): { checkpoint: string | null; levelState: S }; // per il salvataggio
  events: EventBus<LevelEvent>;                // dialogue(keys[]), bubble(key), sfx(key), music(theme), glitch(...), complete, save
}
```
`LevelContext` contiene `services`, `rng`, `save` (sola lettura), `t` (i18n), `config`. La view Phaser legge lo stato della logica e lo disegna; non decide niente.

---

## 2. Testabilità e API di test

### 2.1 Determinismo
- `core/rng.ts`: mulberry32; seme da salvataggio; `rng.fork('l07.ancestors')` crea flussi indipendenti per non far dipendere un sistema dall'altro.
- `core/stepper.ts`: accumula il tempo reale e chiama `tick()` a 60 Hz (max 5 tick per frame). In **modalità manuale** ignora il tempo reale: i tick avanzano solo con `step(n)`.
- I tempi del GDD (suggerimenti, ondate, cicli) si contano in tick, non in millisecondi. Fanno eccezione solo i tempi di servizio (heartbeat delle schede, debounce del resize), che usano `ClockService`.

### 2.2 Build di test
- `vite build --mode test` legge `.env.test` con `VITE_TEST_API=1` e scrive in `dist-test/`. La build di produzione (`vite build`) non definisce la variabile.
- In `main.ts` l'unico punto d'ingresso: `if (import.meta.env.VITE_TEST_API === '1') { const m = await import('./testing/test-api'); m.install(...) }`. Vite elimina il ramo in produzione.
- Parametri URL validi **solo** nella build di test: `seed=<uint32>`, `manual=1` (stepper manuale), `fast=1` (macchina da scrivere istantanea, transizioni e attese di regia ×0,05; **non** cambia i tempi di gioco né dei suggerimenti), `hintScale=<0.01-1>` (moltiplica i tempi dei suggerimenti), `level=<0-10>&checkpoint=<id>` (salta a un livello creando un salvataggio coerente con nome `Tester` e lingua `it`, salvo `lang=en`; `level=0` è la stanza di prova di F06B). **Subito dopo averli applicati, `level` e `checkpoint` vengono tolti dall'indirizzo con `history.replaceState`**, così `page.reload()` e i link interni (es. `?scheda=2` del livello 6) ripartono dal salvataggio e non lo ricreano. Gli altri parametri restano. `lang=<it|en>`, `diag=services` (pagina di diagnostica di F05), `nofx=1` (disattiva tutti gli effetti del GlitchDirector e la ricolorazione dei filtri, solo per gli screenshot campione di §4).
- **Controllo automatico** (`scripts/check-prod.mjs`, parte di `verify`): fallisce se in `dist/` compare una di queste stringhe: `__STILL_HERE_TEST__`, `test-api`, `VITE_TEST_API`, `hintScale`; oppure `eval(`, `new Function(`; oppure se `dist/index.html` non contiene il meta CSP (§2.4) e `<meta name="still-here-version"`. Inoltre lo spec `e2e/prod-smoke.spec.ts` apre la build di produzione e verifica che `window.__STILL_HERE_TEST__` sia `undefined` e che `?level=5` non abbia effetto.

### 2.3 API di test (`window.__STILL_HERE_TEST__`)
```ts
interface StillHereTestApi {
  ready(): boolean;                                   // true quando la scena corrente è pronta
  state(): { screen: 'lang'|'photo'|'title'|'level'|'post'|'mobile'|'iframe'; level: number|null; checkpoint: string|null;
             step: string|null; ending: 'none'|'armed'|'done'; name: string|null; lang: 'it'|'en';
             levelState: unknown; ghosts: number; settings: object; tick: number;
             audio: { state: 'none'|'suspended'|'running'|'closed'; theme: string|null; muted: boolean };
             perf: { tickMsP95: number; activeObjects: number } };
  player(): { x: number; y: number; vx: number; vy: number; onGround: boolean; where: 'canvas'|'page'|'title'|'none' } | null;
  entity(id: string): Record<string, unknown> | null; // es. 'gate', 'bridge', 'beam', 'rope', 'king', 'door', 'plateA'
  step(ticks: number): void;                          // solo con manual=1
  hold(actions: Action[]): void; release(actions?: Action[]): void; // input simulato, sommato a quello reale
  dialogue(): { key: string | null; open: boolean };
  advanceDialogue(): void;                            // equivale a un tasto di avanzamento
  skipDialogues(): void;                              // avanza finché non ci sono dialoghi aperti
  hints(): { step: string; unlocked: 0|1|2|3 };
  events(): string[];                                 // registro degli eventi di livello (dialogue:key, sfx:key, complete, save...)
}
type Action = 'left'|'right'|'jump'|'interact'|'up'|'down'|'restart'|'eyes';
```
I bot Playwright usano: input simulato + `step()` in modalità manuale per il platforming; azioni reali del browser per le meccaniche meta (`page.reload()`, `context.newPage()`, `page.setViewportSize()`, `page.close()`, `page.title()`, clic sui link, `page.bringToFront()` + clic per "guardare"). Helper condivisi in `e2e/helpers/` (`bot.ts`: `walkTo(x)`, `jumpTo(x,y)`, `runPath(path)`; `pages.ts`: `look(page)`).

### 2.4 Content Security Policy
Meta nel `<head>` di `index.html` (produzione e test):
`default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; media-src 'self' data: blob:; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'self'`
(nota: `frame-ancestors` nel meta è ignorato dai browser; si lascia per documentazione). Il server di sviluppo Vite non usa la CSP. Uno spec e2e registra gli eventi `securitypolicyviolation` e fallisce se ce n'è almeno uno durante la partita completa.

---

## 3. Quality gate `npm run verify`

`npm run verify` esegue `node scripts/verify.mjs`, che lancia in ordine i passi sotto, si ferma al primo fallimento, stampa un riepilogo e scrive `.autonomo/ultimo-verify.json` (`{ ok, failedStep, steps: [{name, ok, ms}] }`). L'output completo di ogni passo va su `.autonomo/log/verify-<passo>.log`.

| # | Passo | Script npm | Criterio |
|---|---|---|---|
| 1 | Typecheck | `typecheck` = `tsc --noEmit` | 0 errori. `tsconfig`: `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `noFallthroughCasesInSwitch`, `useUnknownInCatchVariables`, `verbatimModuleSyntax`, target ES2022 |
| 2 | Lint | `lint` = `eslint . --max-warnings 0` | 0 errori e 0 warning. Config: `typescript-eslint` `strictTypeChecked` + `stylisticTypeChecked`, regole di §1.3, `no-console` (salvo `services/console.browser.ts` e `scripts/`), `no-eval`, `no-implied-eval`, `no-new-func`, `@typescript-eslint/no-explicit-any`, `no-warning-comments` per `FIXME` |
| 3 | Formattazione | `format:check` = `prettier --check .` | nessun file da formattare (`printWidth` 110, `singleQuote`, `trailingComma: all`) |
| 4 | Shell | `check:sh` = `shellcheck scripts/*.sh` | 0 avvisi (livello predefinito) |
| 5 | Test unitari | `test:unit` = `vitest run --coverage` | tutti verdi; coverage (v8) su `src/core/**`, `src/services/**`, `src/i18n/i18n.ts`, `src/audio/logic/**`, `src/game/entities/**`, `src/game/levels/*/logic.ts`, `src/game/game-state.ts`, `src/console-api/**`, `src/art/pixelart.ts`: **linee ≥ 85%, istruzioni ≥ 85%, funzioni ≥ 85%, rami ≥ 75%** |
| 6 | Testi | `check:i18n` = `node scripts/check-i18n.mjs` | vedi §3.1 |
| 7 | Build di produzione | `build` = `vite build` | nessun errore, nessun warning di Rollup |
| 8 | Controllo produzione | `check:prod` | §2.2 |
| 9 | Peso del bundle | `check:bundle` | JS totale gzip ≤ **600 KB**; JS esclusa la libreria Phaser (chunk `phaser` separato con `manualChunks`) gzip ≤ **160 KB**; CSS gzip ≤ 20 KB; font totali ≤ 200 KB; `dist/` totale ≤ **3 MB** |
| 10 | Build di test | `build:test` = `vite build --mode test --outDir dist-test` | nessun errore |
| 11 | End-to-end | `e2e` = `playwright test` | **`verify`**: solo progetti `chromium` e `prod-smoke`, esclusi i test con `@lungo` nel titolo (`--grep-invert @lungo`). **`verify:full`**: progetti `chromium`, `firefox`, `webkit`, `prod-smoke`, compresi i test `@lungo`. `retries: 1`; `workers: 2`; nessun test con `.only`; i test in quarantena (§7.4) sono ammessi solo se annotati |

**Due livelli di verifica.** `npm run verify` (passi 1-11, e2e solo Chromium) si usa durante lo sviluppo: passi `verifica` e `correzione`, e negli agenti. `npm run verify:full` (`node scripts/verify.mjs --full`) si usa in `verifica-finale`, `ripiego`, nel controllo di chiusura, nel controllo finale dello script e in CI. Una fase si chiude solo con `verify:full` verde. Sono `@lungo` almeno `playthrough.spec.ts` e `perf.spec.ts`.

**Tempi.** Il container imposta `BASH_DEFAULT_TIMEOUT_MS=1800000` e `BASH_MAX_TIMEOUT_MS=7200000`, così Claude Code non interrompe un `verify:full` lungo. Gli agenti eseguono comunque i comandi lunghi con l'output su file. Prima di ogni verify, `scripts/verify.mjs` termina eventuali server `vite preview` rimasti attivi sulle porte 4173 e 4174.

### 3.1 `check-i18n.mjs`
1. Riesegue l'estrazione dal GDD in memoria e confronta con `src/i18n/it.json`, `en.json`, `keys.ts`: devono coincidere byte per byte (quindi i JSON sono sempre rigenerati, mai modificati a mano).
2. Stesse chiavi in IT e EN, nessun valore vuoto, stessi segnaposto per chiave, solo segnaposto `{name}`, `{code}`, `{n}`, `{key}`.
3. Ogni chiave usata nel codice (`t('…')`, `t("…")`, e stringhe-chiave nei `data.ts` dei livelli marcate con `k('…')`) esiste.
4. Ogni chiave del GDD è usata nel codice almeno una volta, **tranne** quelle elencate in `scripts/i18n-allow-unused.json` (inizialmente vuoto; ogni aggiunta va giustificata in `docs/DECISIONI.md`). Questo controllo è attivo solo dalla fase F26B in poi (prima stampa un avviso): il file `scripts/i18n-strict-from.txt` contiene `F26B`, e lo script confronta la posizione della fase corrente di `.autonomo/stato.json` con quella di `F26B` in `.autonomo/fasi.json`.

### 3.2 Test end-to-end obbligatori (crescono con le fasi)
- `boot.spec.ts` — avvio, lingua, avviso, titolo; nessun errore in console (`pageerror`, `console.error`).
- `lNN.spec.ts` per ogni livello — il **bot che completa il livello** partendo da `?level=NN`, più i casi limite indicati nella fase.
- `playthrough.spec.ts` (`@lungo`) — partita completa da zero al post-partita, con `fast=1` e `hintScale=1`, su tutti e tre i browser (timeout 15 minuti).
- `prod-smoke.spec.ts` — build di produzione (§2.2).
- `perf.spec.ts` (`@lungo`, solo Chromium) — vedi F29.
- `visual.spec.ts` — screenshot (§4).

---

## 4. Verifica visiva

- `e2e/visual.spec.ts` produce, solo su Chromium, gli screenshot dei **momenti chiave** elencati in ogni livello del GDD (es. `l1-look`, `l3-keypad`…), con `seed=1`, `manual=1`, viewport 1280 × 800 (gli screenshot campione dei colori anche con `nofx=1`, nome `<nome>-nofx.png`), animazioni ferme (`step` controllato), in `e2e/__screenshots__/<nome>.png`.
- Controlli automatici (falliscono `verify`): per ogni screenshot, il colore del pixel campione indicato in `e2e/visual-samples.json`, misurato sullo screenshot `-nofx` (scritto nella fase F27B, un campione di sfondo per livello, coordinate nel canvas) deve essere entro ΔE76 ≤ 10 dal colore di sfondo della palette del GDD §4.2; e lo screenshot non deve essere uniforme (deviazione standard della luminanza > 5).
- Confronto con il GDD da parte del **revisore**: nelle fasi dei livelli e nelle fasi F27, F27B e F28, il revisore apre gli screenshot con lo strumento Read (immagini) e li confronta con la descrizione del GDD (palette, posizione degli elementi, presenza dei personaggi, testi). Le differenze sono problemi di review come gli altri.
- Dopo F27B gli screenshot diventano **riferimento**: `toHaveScreenshot` con `maxDiffPixelRatio: 0.02`. Aggiornarli (`--update-snapshots`) è ammesso solo nelle fasi che cambiano volutamente la grafica, e va scritto nel messaggio di commit.

---

## 5. Fasi

Legenda: **MP** = richiede il mini-piano di Opus (`pianificatore-fase`) prima dell'implementazione. Ogni fase eredita i criteri delle precedenti (`npm run verify` verde sempre). "Verificare" significa: il comando indicato termina con codice 0.

Criteri comuni a **tutte** le fasi (non ripetuti sotto):
- `npm run verify:full` verde (durante lo sviluppo basta `npm run verify`).
- Nessun `TODO`/`FIXME` nuovo senza riferimento a una fase futura (`TODO(F21): ...`).
- `docs/DECISIONI.md` aggiornato per ogni scelta non scritta in GDD/PIANO.
- Stato aggiornato e fase taggata (`fase-FNN`).

---

### F01 — Setup e tooling
- **Obiettivo:** progetto che compila, con tutto il quality gate funzionante su un gioco "vuoto".
- **File:** `package.json` (con `"type": "module"`, `engines.node >= 22.12`), `package-lock.json`, `tsconfig.json`, `vite.config.ts` (`base: './'`, `build.target: 'es2022'`, `manualChunks` per `phaser`, `assetsInlineLimit: 0`), `eslint.config.js`, `.prettierrc`, `.prettierignore`, `vitest.config.ts`, `playwright.config.ts`, `.env.test`, `index.html` (stage vuoto, CSP, meta versione `0.0.0`), `src/main.ts` (mostra "Caricamento..."), `scripts/verify.mjs`, `scripts/check-bundle.mjs`, `scripts/check-prod.mjs`, `scripts/check-i18n.mjs` (scheletro che passa se i JSON non esistono ancora: stampa "i18n: nessun testo ancora"), `.github/workflows/ci.yml`, `.github/workflows/deploy.yml` (§10), `e2e/boot.spec.ts`, `src/core/rng.ts` con test (per avere coverage misurabile), `LICENSE` (MIT, titolare "Gli autori di Sono ancora qui").
- **Script npm** obbligatori: tutti quelli di §3 più `dev` (vite), `preview` (vite preview), `format` (prettier --write .), `i18n:extract` (node scripts/estrai-testi.mjs), `verify` (node scripts/verify.mjs), `verify:full` (node scripts/verify.mjs --full). `playwright.config.ts` avvia due `webServer`: `vite preview --outDir dist-test --port 4173` (progetti chromium/firefox/webkit) e `vite preview --port 4174` (progetto `prod-smoke`), e accetta `BASE_URL` per puntare a un sito esterno.
- **Versioni fissate** (esatte, senza `^`): `phaser@4.3.0`, `@playwright/test@1.66.1` (deve coincidere con l'immagine Docker), `vite@8.4.4`, `vitest@5.1.2`, `@vitest/coverage-v8@5.1.2`, `typescript@6.0.3`, `typescript-eslint@8.76.0`, `eslint@10.17.0`, `prettier@3.10.3`, `@fontsource/press-start-2p` e `@fontsource/vt323` all'ultima versione disponibile al momento dell'installazione (fissata nel lockfile). Se una versione non è installabile, usare la più recente compatibile e annotarlo.
- **Dipendenze:** nessuna.
- **Accettazione:**
  - `npm ci` e `npm run verify` verdi.
  - `node -e "const p=require('./package.json'); if(p.devDependencies['@playwright/test']!=='1.66.1') process.exit(1)"`.
  - `e2e/boot.spec.ts` verde sui 3 browser: la pagina mostra `data-testid="stage"`, nessun errore in console.
  - `prod-smoke.spec.ts` verde (§2.2).
  - `grep -q "VITE_TEST_API" dist/assets/*.js` fallisce (stringa assente).
- **MP:** no.
- **Ripiego:** se una dipendenza ha versioni incompatibili tra loro, scendere alla major precedente della dipendenza che crea il conflitto (es. TypeScript 5.x) e annotare. Se WebKit non parte nel container, lasciare il progetto `webkit` con `test.fixme` annotato in DECISIONI solo dopo 3 tentativi documentati (il requisito dei 3 browser resta un limite noto nel report finale).

### F02 — Nucleo puro: stepper, eventi, input, salvataggio
- **Obiettivo:** moduli `core/stepper.ts`, `core/events.ts`, `core/input.ts` (maschera, `InputState`, `Recorder`/`Replayer` RLE), `core/save/*` (schema `SaveV1` esatto del GDD §7.1, validazione manuale senza librerie, gestione del corrotto, meta `completions`), `services/types.ts` (solo `KeyValueStore` e `ClockService` per ora) + `storage.fake.ts`, `config.ts` (tutte le costanti numeriche del GDD §1.2, §7.3).
- **Dipendenze:** F01.
- **Accettazione (test che devono esistere e passare):**
  - `stepper.test.ts`: 1 s di tempo reale → 60 tick; frame da 200 ms → max 5 tick; modalità manuale → 0 tick senza `step`.
  - `input.test.ts`: registrazione → RLE → riproduzione identica su 1500 tick casuali (seme fisso); RLE di 1500 tick tutti uguali = 1 coppia.
  - `save.test.ts`: round-trip; JSON non valido → copia in `still-here.save.corrupt` e default; campo di tipo sbagliato → default; storage non disponibile → memoria RAM e flag `available=false`; `meta` sopravvive al reset.
  - lint: `Math.random`/`Date.now` vietati in `src/core/**` (verifica: `! printf 'export const x = Math.random();\n' | npx eslint --stdin --stdin-filename src/core/__lint_fixture__.ts`, cioè ESLint deve **fallire** su un file virtuale in `src/core/` che usa `Math.random`; il comando è in `scripts/__tests__/lint-boundaries.test.ts`, che controlla anche che l'errore sia proprio quello della regola dei confini).
- **MP:** no.
- **Ripiego:** nessuno necessario (logica pura).

### F03 — Testi: estrattore dal GDD e i18n
- **Obiettivo:** `scripts/estrai-testi.mjs` (regole GDD §2; `npm run i18n:extract`), generazione di `src/i18n/it.json`, `en.json`, `keys.ts` (tipo `TextKey`, mappa `SPEAKER`), `src/i18n/i18n.ts` (`t(key, params)`, cambio lingua con evento, sostituzione segnaposto, `\n` → a capo), `check-i18n.mjs` completo (§3.1).
- **Dipendenze:** F01.
- **Accettazione:**
  - `npm run i18n:extract && git diff --exit-code src/i18n/` (idempotente).
  - `node scripts/estrai-testi.mjs --check` esce 0; con un GDD di fixture contenente chiave duplicata / segnaposto diversi / riga `en:` mancante / parlante non valido esce ≠ 0 (4 test in `scripts/__tests__/estrai-testi.test.ts` eseguiti da Vitest).
  - Il numero di chiavi estratte è ≥ 420 (test).
  - `i18n.test.ts`: segnaposto mancante → errore in sviluppo e stringa con `{name}` lasciato in produzione; cambio lingua emette evento.
- **MP:** no.
- **Ripiego:** se il formato di qualche voce del GDD non è estraibile, correggere **solo la forma** (spazi, righe vuote) senza cambiare il testo, e annotare.

### F04 — Fisica e mappe
- **Obiettivo:** `core/map/parseMap.ts` (legge i blocchi ` ```mappa ` già copiati in `src/game/levels/*/data.ts` come array di stringhe; valida larghezze uguali e caratteri della legenda GDD §8.0), `core/physics/*` (AABB contro griglia e contro rettangoli; piattaforme one-way; parametri GDD §1.2; coyote, buffer, salto variabile; scala dei parametri per la pagina del livello 2), `game/entities/pip.ts` (controller).
- **Dipendenze:** F02.
- **Accettazione:**
  - `physics.test.ts`: integratore Eulero semi-implicito (GDD §1.2); altezza massima del salto 59,5 ± 1 px; un dislivello di 3 tile è superabile, di 4 no (simulazione con input); un buco di 3 tile si salta correndo, di 6 no (anche sfruttando il coyote time); one-way: si attraversa dal basso, si atterra dall'alto; coyote 6 tick; buffer 6 tick; velocità massima rispettata.
  - `parseMap.test.ts`: tutte le mappe del GDD (estratte con un piccolo helper di test che legge `docs/GDD.md`) hanno righe di uguale lunghezza e caratteri validi, e coincidono con quelle in `data.ts` quando esistono.
  - Determinismo: due simulazioni identiche di 3000 tick producono posizioni identiche.
- **MP:** no.
- **Ripiego:** se il controller con coyote/buffer crea instabilità, rimuovere coyote e buffer (annotare); i limiti di salto restano.

### F05 — Servizi del browser — **MP**
- **Obiettivo:** tutte le interfacce di §1.4 con implementazioni reali e finte; `core/tabs/protocol.ts`, `core/tabs/leader.ts` (scheda attiva, duplicati: GDD §7.4), `core/tabs/watch.ts` (guardato/non guardato: GDD §8.6); `services/index.ts`.
- **Dipendenze:** F02.
- **Accettazione:**
  - Test unitari con i finti: due e tre schede (`createFakeBusNetwork`): elezione della scheda attiva, rilevamento duplicato entro 1,5 s, "Gioca qui"; `watch`: nascosta → non guardata; messaggio `looking` più recente da un'altra scheda → non guardata; propria interazione → guardata.
  - Test con jsdom (`@vitest-environment jsdom`) per le implementazioni reali di `title`, `favicon` (crea/aggiorna `<link rel="icon">`), `storage` (disponibile e non disponibile simulando eccezioni), `navigation` (tipo da `performance` simulato, `replaceParams`), `bus` (ripiego `storage` quando `BroadcastChannel` non esiste).
  - E2E `services.spec.ts` (3 browser), su una pagina di diagnostica disponibile solo nella build di test (`?diag=services`): due pagine nello stesso contesto si scambiano un messaggio sul bus entro 2 s; `page.reload()` produce `navType() === 'reload'`; nuova pagina → `navigate` e `sessionStorage` vuoto; `document.title` aggiornato è letto da `page.title()`.
- **Ripiego:** se `BroadcastChannel` è instabile su un browser in e2e, usare sempre il ripiego `storage` su quel browser (rilevamento per funzionalità, non per user agent) e annotare.

### F06 — Grafica: sprite e texture
- **Obiettivo:** `art/pixelart.ts`, `art/sprites.ts` (tutte le griglie del GDD copiate esattamente + derivazione dei fotogrammi), `art/procedural.ts`, `render/textures.ts`, `scenes/BootScene` (font con `document.fonts.load`, creazione delle texture), pagina di prova solo nella build di test `?diag=sprites` che mostra tutti i fotogrammi in griglia.
- **Dipendenze:** F03, F04, F05.
- **Accettazione:**
  - `sprites.test.ts`: dimensioni di ogni fotogramma (Pip 12 × 16, Bullone 24 × 32, Marco 16 × 16, Blobbo 12 × 10); ogni carattere delle griglie è nella palette; il fotogramma base coincide con la griglia del GDD (test che legge il GDD).
  - `pixelart.test.ts` (jsdom con canvas finto): una griglia 2 × 2 produce i 4 pixel RGBA attesi; `.` è trasparente.
  - E2E `sprites.spec.ts` (Chromium): `?diag=sprites` si carica senza errori in console e produce lo screenshot `diag-sprites`.
- **MP:** no.
- **Ripiego:** se Phaser 4 crea problemi con texture generate da canvas, generare le texture come `data:` URL e caricarle con il loader.

### F06B — Shell Phaser, stage DOM e API di test
- **Obiettivo:** `dom/stage.ts` (scala GDD §4.6, larghezza libera §8.4, overlay "finestra troppo piccola"), `scenes/LevelScene` (ospita una `LevelLogic`; livello di prova `l00` solo nella build di test: stanza 32 × 18 con pavimento), `game/game-state.ts`, `testing/test-api.ts` (tutta l'API di §2.3; i campi `audio` e `perf` restituiscono valori neutri finché F08/F29 non li riempiono), lettura della tastiera (mappa GDD §1.3), parametri URL di test di §2.2 (compresa la rimozione di `level`/`checkpoint`).
- **Dipendenze:** F06.
- **Accettazione:**
  - `stage.test.ts` (jsdom): scala per 1280 × 800 = 1,25; per 768 × 480 = 0,75; per 700 × 480 → overlay; larghezza libera: `W` per `innerWidth` 1150 e `innerHeight` 640 = 575.
  - E2E `shell.spec.ts`: con `?level=0&manual=1&seed=1` (livello di prova), `hold(['right'])` + `step(60)` sposta Pip di 104-107 px; `player().onGround` vero dopo l'atterraggio; il canvas ha dimensioni CSS 1024 × 576 × scala; dopo il caricamento `page.url()` non contiene `level=`; dopo `page.reload()` il gioco riparte dal salvataggio (stesso livello, `state().tick` ripartito da 0).
  - `check:prod` verde (l'API di test non è in produzione).
- **MP:** no.
- **Ripiego:** se i font non vengono applicati al testo Phaser, usare il DOM per tutti i testi nel canvas tranne il livello 8 (che usa il ripiego del livello 8).

### F07 — Onboarding, menu e impostazioni
- **Obiettivo:** GDD §6 (tranne dialoghi): schermata "solo desktop", lingua, avviso fotosensibilità, schermata iniziale con glitch quasi impercettibile, menu, impostazioni, pausa, pulsante lingua, crediti, conferma nuova partita.
- **Dipendenze:** F06B.
- **Accettazione:**
  - E2E `onboarding.spec.ts` (3 browser): primo avvio → lingua → avviso → titolo; scelta "glitch ridotti" salvata (`state().settings.reduceGlitch === true`); ricaricando si arriva direttamente al titolo; il pulsante lingua cambia tutti i testi visibili (confronto con i JSON); Esc apre la pausa.
  - E2E `credits.spec.ts`: `menu-credits` mostra tutte le chiavi `ui.credits.*` del GDD nella lingua corrente e i nomi dei due font con la licenza OFL.
  - Unit: schedulazione del glitch della schermata iniziale (intervalli 9-14 s e 45-60 s con RNG con seme).
  - Navigazione completa da tastiera dei menu (test e2e con solo `keyboard.press`).
- **MP:** no.
- **Ripiego:** se il glitch del logo crea artefatti, ridurlo al solo `look` di Pip.

### F07B — Overlay comuni e reset
- **Obiettivo:** GDD §7.5 e §7.4: overlay duplicato (con invio di `looking` su `pointerdown`, come le altre pagine del gioco) e iframe, overlay "finestra troppo piccola" collegato allo stage, avviso storage non disponibile, `?reset`.
- **Dipendenze:** F07.
- **Accettazione:**
  - E2E `tabs.spec.ts`: seconda pagina dello stesso contesto mostra `data-testid="dup-overlay"`; "Gioca qui" sposta il gioco (la prima mostra `ui.dup.moved`); un clic sull'overlay della seconda pagina pubblica `looking` sul bus (verificato con `events()` della prima pagina).
  - E2E: viewport 700 × 480 → `small-overlay` visibile; 1024 × 640 → assente.
  - E2E: `?reset` cancella il salvataggio e torna alla lingua; storage che lancia eccezioni (script iniettato con `addInitScript`) → `storage-warning` visibile e il gioco parte.
- **MP:** no.
- **Ripiego:** se il rilevamento dell'iframe è inaffidabile su un browser, mostrare sempre il link "apri in una scheda" quando `window.top !== window` genera eccezione o differisce.

### F08 — Audio
- **Obiettivo:** `audio/logic/notation.ts`, `sequencer.ts`, `themes.ts` (T1-T6 esattamente come GDD §5.4), `sfx-defs.ts` (GDD §5.5), `audio/webaudio.ts`, `audio/fake.ts`, bus e volumi, sblocco al primo gesto, sfumatura quando la scheda è nascosta, tasto M.
- **Dipendenze:** F07B.
- **Accettazione:**
  - `notation.test.ts`: `C5e` → 523,25 Hz, 0,5 battiti; `Bb1q` → 58,27 Hz; `F#4s`; pause; puntate; terzine (`t` = 1/3); accordi `F3+A3+C4h` (3 frequenze, 2 battiti).
  - `themes.test.ts`: ogni tema ha battute complete da 4/4 (somma durate = 4 per battuta); T1 ha 8 battute di melodia.
  - `sequencer.test.ts` (con `fake`): a 140 BPM la terza nota di T1 parte a 0,4286 s ± 1 ms; la nota stonata della schermata iniziale cade ogni 16 battute.
  - E2E (Chromium): dopo la scelta della lingua `AudioContext.state === 'running'` (esposto dall'API di test in `state().audio`), e nessun errore.
- **MP:** no.
- **Ripiego:** se la pianificazione precisa non è stabile su un browser, usare un ciclo con `setInterval` di 25 ms e lookahead di 100 ms (schema classico); se `DynamicsCompressor` crea problemi, toglierlo.

### F09 — Dialoghi, fumetti e finestra del nome
- **Obiettivo:** `core/dialogue/runner.ts`, `dom/ui/dialogue.ts` (riquadro, velocità per parlante, `▼`, cambio lingua a metà), `dom/ui/bubble.ts`, finestra del nome (`dom/ui/name.ts`, regex GDD §8.1).
- **Dipendenze:** F07B, F08.
- **Accettazione:**
  - `dialogue.test.ts`: ordine, segnaposto, avanzamento in due tempi, riscrittura al cambio lingua.
  - `name.test.ts`: validi `Zoë`, `Anna-Maria`, `D'Amico`, `R2D2`; non validi stringa vuota, 17 caratteri, `<b>`.
  - E2E `dialogue.spec.ts` (livello di prova con un dialogo di prova solo nella build di test): `dialog` visibile, `advanceDialogue()` due volte passa alla battuta successiva, il nome inserito appare in `dialog-text` come testo (non HTML).
- **MP:** no.
- **Ripiego:** se l'effetto macchina da scrivere crea problemi di accessibilità o test, mostrare il testo intero subito (velocità infinita) e mantenere i blip audio solo all'apertura.

### F09B — Suggerimenti, console e note
- **Obiettivo:** `core/hints/scheduler.ts` (GDD §7.3, conteggio solo in gioco attivo, `fastHints`, tasto H, aiuti S3), `services/console.browser.ts` con stile, `console-api/pip.ts` (`aiuto`, `torna`, setter che rispondono `console.notnow`), messaggi di boot (GDD §9.2), overlay delle note di Marco (`dom/ui/note.ts`).
- **Dipendenze:** F09.
- **Accettazione:**
  - `hints.test.ts`: S1/S2/S3 a 60/150/270 s di gioco attivo (in tick), pause e dialoghi esclusi, dimezzati con `fastHints`, morire non azzera, `hintScale` (solo test).
  - `pip-console.test.ts`: `Object.isFrozen(window.pip)`; `pip.aiuto()` stampa le righe giuste per contesto; `pip.torna()` fuori dal post-partita stampa `console.notnow`; nessuna funzione accetta stringhe da eseguire.
  - E2E `console.spec.ts`: all'avvio la console contiene `console.boot.marco` (testo nella lingua corrente).
- **MP:** no.
- **Ripiego:** se lo stile della console non è supportato da un browser, stampare il testo senza stile.

### F10 — GlitchDirector ed effetti di base
- **Obiettivo:** `core/glitch/director.ts` (tabella GDD §4.3, "riduci glitch", limitatore fotosensibilità), `render/glitch-fx.ts` con gli effetti realizzati con i filtri di Phaser 4 (consultare `node_modules/phaser/skills/filters-and-postfx/SKILL.md`) e ripiego CSS per il renderer Canvas, crepe della cornice (`frame-crack`) in DOM.
- **Dipendenze:** F06B.
- **Accettazione:**
  - `glitch.test.ts`: per ogni livello e per 10 minuti simulati, nessuna finestra di 1 s contiene più di 3 `flash`; con `reduceGlitch` zero `flash`, zero `blocks`, zero `jitter`, `scanline` ≤ 1/min, intensità ≤ 0,15; i valori della tabella (frequenze per minuto) rispettati entro ±20% su 10 minuti.
  - E2E (Chromium) livello di prova con glitch al livello 9: nessun errore WebGL in console per 600 tick.
- **MP:** no.
- **Ripiego:** gli effetti non realizzabili con i filtri vengono sostituiti così: `chroma` → `ColorMatrix` con spostamento di tinta; `scanline` e `blocks` → oggetti `RenderTexture` copiati; se anche questo fallisce, solo `bleed`, `quantize`, `vignette`, `jitter`. Annotare.

### F11 — Livello 1
- **Obiettivo:** GDD §8.1 completo (mappa, Blobbo, monete, blocchi, checkpoint, bandiera, sequenza, nome, `twist.07_again`), schermata di transizione al livello 2 (stub del livello 2 che mostra solo il banner, sostituito in F12).
- **Dipendenze:** F09B, F10.
- **Accettazione:**
  - Unit `l01.logic.test.ts`: tocco della bandiera → sequenza con eventi nell'ordine `dialogue:l01.twist.01…09`, `name-prompt`, `dialogue:l01.twist.10…13`, `complete`; con `completions > 0` compare `l01.twist.07_again`; contatto laterale con Blobbo → checkpoint; schiacciamento → rimbalzo.
  - E2E `l01.spec.ts` (3 browser): bot da `P` alla bandiera con `manual=1` in **≤ 4200 tick** (70 s di gioco), dialogo, nome "Ada" inserito da tastiera, `state().name === 'Ada'`, `state().level === 2`. Variante "Preferisco non dirlo" → nome `Giocatore` (IT) / `Player` (EN).
  - E2E: tempo totale dall'inizio del livello alla battuta `l01.twist.07`, con bot che corre senza esitazioni e `fast=0`, **< 120 s** di gioco (misurato in tick dall'API).
  - Screenshot `l1-start`, `l1-flag`, `l1-look`, `l1-name` generati.
- **MP:** no.
- **Ripiego:** GDD §8.1.

### F12 — Livello 2 — **MP**
- **Obiettivo:** GDD §8.2: crepe, rottura, sito del 2006 (`dom/site.ts`, elementi E0-E8 con coordinate fisse), Pip della pagina (`dom/page-pip.ts`, fisica ×2), contatore, guestbook, link cliccabile, ritorno nel canvas.
- **Dipendenze:** F11.
- **Accettazione:**
  - Unit: dati E0-E8 identici alla tabella del GDD (test che legge il GDD); percorso del bot fattibile con la fisica ×2 (simulazione pura del percorso P → E7).
  - E2E `l02.spec.ts` (3 browser): bot rompe la cornice (3 spinte), sale fino a E7 (posizioni verificate con `player().where === 'page'`), il clic sul link (`data-testid="l2-link"`) prima di E7 non fa avanzare, dopo E7 porta al livello 3; il contatore mostra `000004` dopo l'atterraggio su E2.
  - E2E: con viewport 900 × 600 e 1600 × 1000 il bot funziona uguale (coordinate indipendenti dalla scala).
  - Screenshot `l2-crack`, `l2-page`, `l2-top`.
- **Ripiego:** GDD §8.2 (sito ridisegnato in Phaser).

### F13 — Livello 3 — **MP**
- **Obiettivo:** GDD §8.3: Re Bullone sul balcone, faro, nicchie, tubo, scorrimento del titolo, favicon di Pip, tastierino (`dom/ui/keypad.ts`), specchio del titolo, cancello, porta.
- **Dipendenze:** F12.
- **Accettazione:**
  - Unit: finestra scorrevole del titolo (28 caratteri, 1 passo ogni 15 tick) contiene il codice completo almeno una volta ogni 60 passi; codice generato dal seme; faro: posizione a t = 0, 1,5, 3 s come da formula; Pip in nicchia non è visto.
  - E2E `l03.spec.ts` (3 browser): bot attraversa con il faro (aspetta in nicchia usando `entity('light').x`), entra nel tubo, il test **legge il codice da `page.title()`** (non dallo stato), lo digita da tastiera, il cancello si apre, uscita. Variante: codice sbagliato → `ui.keypad.wrong` visibile.
  - E2E: favicon cambiata (`link[rel=icon]` con `href` che inizia con `data:image/png`).
  - E2E: ricaricando con Pip nel titolo, il tastierino è aperto e il codice è lo stesso.
  - Screenshot `l3-king`, `l3-light`, `l3-keypad`.
- **Ripiego:** GDD §8.3 (specchio sempre visibile).

### F14 — Livello 4 — **MP**
- **Obiettivo:** GDD §8.4: modalità larghezza libera, trave, corda, soglie, rimappatura di Pip, maniglia, nota N2, dialoghi.
- **Dipendenze:** F13.
- **Accettazione:**
  - Unit: soglie STRETTO/LARGO incluso il caso `screen.availWidth` piccolo; `W` per varie dimensioni; rimappatura proporzionale; la trave non torna piatta con Pip sotto; burrone mai saltabile (simulazione con W minima).
  - E2E `l04.spec.ts` (3 browser): `page.setViewportSize({width: 760, height: 700})` → trave incurvata (`entity('beam').arched`), bot passa sotto; `setViewportSize({width: 1280, height: 700})` → corda tesa, bot attraversa, porta. Variante maniglia: `?level=4` con aiuto forzato (`hintScale=0.01`), trascinamento con `page.mouse` della maniglia a sinistra e poi a destra, completamento senza ridimensionare.
  - E2E: viewport 470 × 700 → overlay con `{n}` = 480.
  - Screenshot `l4-narrow`, `l4-wide`.
- **Ripiego:** GDD §8.4 (maniglia sempre attiva).

### F15 — Livello 5 — **MP**
- **Obiettivo:** GDD §8.5: ponte che crolla, chiave salvata subito, finta finestra, ricaricamento come soluzione, ritorno con la chiave, ricaricamento anticipato, ripiego del ricaricamento simulato.
- **Dipendenze:** F14.
- **Accettazione:**
  - Unit: con `hasKey` e livello 5 all'avvio → scena di ritorno; senza → normale; `backShown` impedisce la ripetizione; crollo in 14 × 5 tick.
  - E2E `l05.spec.ts` (3 browser): bot prende la chiave, crollo, finestra `l5-alert` visibile, **`page.reload()`**, battuta `l05.back.01` col nome, bot apre la porta, livello 6. Variante: chiudere la pagina e aprirne una nuova (`context.newPage()`) invece di ricaricare → stesso risultato. Variante: ricaricamento prima della chiave → `l05.early.01`.
  - E2E ripiego: con aiuto forzato il pulsante `l5-alert-reload` porta allo stesso risultato.
  - Screenshot `l5-alert`, `l5-back`.
- **Ripiego:** GDD §8.5.

### F16 — Livello 6, parte A: due schede (logica e servizi) — **MP**
- **Obiettivo:** logica pura del livello 6 con due istanze collegate dalla rete finta: ruoli A/B, link `?scheda=2`, heartbeat, trasferimento di Pip con ack, oggetti timidi, statue, stato condiviso in `levelState`, casi B mancante/chiusa, completamento.
- **Dipendenze:** F15.
- **Accettazione:**
  - Unit `l06.logic.test.ts` con due (e tre) istanze e `createFakeBusNetwork`: cancello apre in 240 tick cumulativi di "non guardato"; ponte in 180; trasferimento con ack; B chiusa con Pip dentro (messaggio `bye`, oppure 90 s senza heartbeat) → ritorno in A colonna 29; tempo non guardato misurato col `ClockService` finto quando la scheda è nascosta (GDD §8.6): 4 s di tempo finto con la scheda nascosta e nessun tick → cancello aperto al ritorno; B più recente prende il ruolo; `level-complete` → A mostra `l06.done_other`.
- **Ripiego:** passare direttamente alla variante "una scheda sola" (GDD §8.6) come meccanica principale.

### F17 — Livello 6, parte B: scena, bot multi-pagina, ripiego
- **Obiettivo:** view Phaser delle due metà, link DOM, testi, suggerimenti, ripiego "una scheda sola" con tasto C.
- **Dipendenze:** F16.
- **Accettazione:**
  - E2E `l06.spec.ts` (3 browser): pagina A → clic su `l6-link` (con `context.waitForEvent('page')`) → pagina B; "guardare" B = `pageB.bringToFront()` + clic sul canvas di B, poi `step` per ≥ 300 tick in A → cancello aperto; trasferimento; guardare A, ponte esteso in B; bot completa in B; A mostra `l06.done_other`; B prosegue al livello 7 e l'URL di B non contiene più `scheda=2`.
  - E2E ripiego: `l6-single` → livello unico 64 tile, `hold(['eyes'])` per 300 tick apre cancello e ponte, completamento.
  - E2E: chiudere B con Pip dentro → Pip torna in A.
  - E2E `l06-realtime.spec.ts` (Chromium, **senza** `manual=1`): A apre B; B portata in primo piano e cliccata; dopo `expect.poll` (max 15 s) `entity('gate').open` di A è vero, senza alcuno `step`.
  - Screenshot `l6-a-gate`, `l6-a-left`, `l6-b-bridge`.
- **MP:** no (coperto dal mini-piano di F16).
- **Ripiego:** se l'e2e con due pagine è instabile su un browser dopo i cicli previsti, su quel browser lo spec principale usa il ripiego "una scheda sola" e lo spec a due pagine va in quarantena (annotare); la versione a due schede resta nel gioco.

### F18 — Livello 7, parte A: eco deterministiche — **MP**
- **Obiettivo:** `game/entities/ghost.ts`, ciclo (25 s, R), registrazioni (max 3, RLE, salvate in `ghosts`), pedane, porta, antenati (posizioni e 5 percorsi), logica pura del livello.
- **Dipendenze:** F04, F17.
- **Accettazione:**
  - Unit: registrazione di un ciclo e replay → traiettoria identica al pixel su 1500 tick; con 3 registrazioni + Pip la porta si apre solo con A e B premute; la quarta registrazione scarta la prima; round-trip delle registrazioni nel salvataggio; antenati deterministici dato il seme.
  - Unit: la soluzione del GDD (3 cicli con percorsi scritti a mano nel test) apre la porta entro il ciclo 3.
- **Ripiego:** eco guidate (GDD §8.7).

### F19 — Livello 7, parte B: scena e bot
- **Obiettivo:** view, orologio, banner dei cicli, scie, dialoghi, note, ripiego eco guidate.
- **Dipendenze:** F18.
- **Accettazione:**
  - E2E `l07.spec.ts` (3 browser): bot esegue i 3 cicli del GDD con `manual=1` e completa; dopo un `page.reload()` a metà del ciclo 3 le eco sono ancora presenti (`state().ghosts === 2`).
  - E2E ripiego: eco guidate con aiuto forzato → completamento.
  - Screenshot `l7-ancestors`, `l7-echo`.
- **MP:** no.
- **Ripiego:** GDD §8.7.

### F20 — Livello 8, parte A: righe di codice e console
- **Obiettivo:** rendering del codice (VT323, celle 8 × 16), piattaforme-riga, valori modificabili all'atterraggio, barriere con porta e gabbia, setter di `window.pip` attivi nel livello 8.
- **Dipendenze:** F19.
- **Accettazione:**
  - Unit: tabella delle righe identica al GDD (test che legge il GDD); fattibilità: con gravità 1400 il salto riga 4 → riga 5 è impossibile, con 700 possibile (simulazione); cambio valore solo all'atterraggio; setter console con valori validi/non validi.
  - E2E (Chromium): `page.evaluate(() => { window.pip.gravity = 700 })` cambia `entity('gravity').value`.
- **MP:** no.
- **Ripiego:** GDD §8.8.

### F21 — Livello 8, parte B: commenti, ritratto, bot
- **Obiettivo:** commenti tradotti, ritratto di Marco, dialoghi e trigger, suggerimenti, checkpoint.
- **Dipendenze:** F20.
- **Accettazione:**
  - E2E `l08.spec.ts` (3 browser): bot completa saltando sulle righe; variante che usa solo la console per i tre valori.
  - E2E: cambio lingua nel livello 8 cambia i commenti e non le righe di codice.
  - Screenshot `l8-start`, `l8-name`, `l8-portrait`.
- **MP:** no.
- **Ripiego:** GDD §8.8.

### F22 — Livello 9, parte A: stanze, Re Bullone, stanza 1 — **MP**
- **Obiettivo:** struttura a stanze con checkpoint, sprite e animazioni di Re Bullone, proiettili, onde d'urto, prova 1 (ondate) e prova 2 (riuso del titolo/tastierino del livello 3).
- **Dipendenze:** F21.
- **Accettazione:**
  - Unit: traiettoria dei bulloni (atterrano sulla x bersaglio ±2 px dopo 72 tick); numero e cadenza delle ondate; colpo → ripartenza dell'ondata; aiuto S3 cambia i tempi.
  - E2E `l09.spec.ts` (parziale, 3 browser): bot schiva le tre ondate (strategia: oscillare tra x = 40 e x = 200 cambiando direzione a ogni lancio, saltando l'onda), legge il codice da `page.title()`, arriva alla stanza 2.
  - Screenshot `l9-arena`.
- **Ripiego:** GDD §8.9 (aiuto S3 attivo dall'inizio se il bot non è stabile).

### F23 — Livello 9, parte B: stanze 2 e 3
- **Obiettivo:** Muro Reale (riuso del livello 4) e leva con "non guardare".
- **Dipendenze:** F22.
- **Accettazione:** E2E: stanza 2 con `setViewportSize` come F14; stanza 3: seconda pagina dello stesso contesto (che mostra l'overlay duplicato e pubblica `looking` al clic) portata in primo piano e cliccata sull'overlay, **non** su "Gioca qui"; poi `step(150)` nella prima pagina → Re Bullone si sposta; variante in tempo reale come `l06-realtime` (Chromium); ritorno, leva, ponte, porta. Variante tasto C. Screenshot `l9-lever`.
- **MP:** no.
- **Ripiego:** GDD §8.9.

### F24 — Livello 9, parte C: stanze 4 e 5
- **Obiettivo:** stanza 4 (reset con conto alla rovescia e ricaricamento), stanza 5 (scala di fantasmi con eco del livello 7 o antenati).
- **Dipendenze:** F23.
- **Accettazione:** E2E `l09-r45.spec.ts` (3 browser): da `?level=9&checkpoint=r4`, conto alla rovescia visibile (`l9-countdown`), `page.reload()` → `levelState.r4armed` gestito come da GDD e stanza superata; stanza 5 completata con eco salvate e, in una seconda esecuzione, senza eco (antenati). Screenshot `l9-countdown`, `l9-ghosts`.
- **MP:** no.
- **Ripiego:** GDD §8.9.

### F24B — Livello 9, parte D: stanza 6 e bot completo
- **Obiettivo:** trono, riga di codice, inchino, cambio musica, uscita verso il livello 10.
- **Dipendenze:** F24.
- **Accettazione:** E2E `l09.spec.ts` completo (3 browser, `@lungo` per Firefox e WebKit) da `?level=9` al livello 10, con `page.reload()` nella stanza 4. Screenshot `l9-bow`.
- **MP:** no.
- **Ripiego:** GDD §8.9 (versione ridotta a stanze 1 e 6).

### F25 — Livello 10 e rilevamento della chiusura — **MP**
- **Obiettivo:** GDD §8.10 completo: dialogo, armamento, titolo e favicon, attese, rilevamento al caricamento (tipo di navigazione + `sessionStorage`), ricaricamento, chiusura anticipata, `meta.completions`.
- **Dipendenze:** F24B.
- **Accettazione:**
  - Unit (navigazione finta): `armed` + `reload` → resta; `armed` + `navigate` → `done`; `armed` + `null` + sessione presente → resta; `armed` + `null` + sessione assente → `done`; non armato + chiusura → `l10.early.01`.
  - E2E `l10.spec.ts` (3 browser): dialogo fino all'armamento; `page.title()` = `Ciao, Ada`; `page.reload()` → `l10.reloaded.01`; `page.close()` + `context.newPage()` + `goto` dell'indirizzo base senza `level` → post-partita (`state().screen === 'post'`), `still-here.meta.v1` con `completions: 1`.
  - Screenshot `l10-talk`, `l10-armed`.
- **Ripiego:** GDD §8.10.

### F26 — Post-partita e reset
- **Obiettivo:** GDD §10 (scena vuota, biglietto, carillon, titolo, favicon vuota, console di Marco, `pip.torna()`, `?reset`).
- **Dipendenze:** F25.
- **Accettazione:**
  - E2E `post.spec.ts` (3 browser): con `ending = 'done'` il titolo è `titolo.post`; clic su `post-note` apre il biglietto col nome; la console contiene `console.post.marco`; `pip.torna()` riporta alla schermata della lingua; dopo il reset e un nuovo livello 1 compare `l01.twist.07_again`.
- **MP:** no.
- **Ripiego:** se la favicon vuota non viene aggiornata da un browser, usare una favicon di 1 pixel trasparente.

### F26B — Note, console complete e chiavi non usate
- **Obiettivo:** verifica che tutte le note N1-N6 siano piazzate e tutti i messaggi di console del GDD §9.2 siano stampati nel momento giusto; attivazione del controllo "chiavi non usate" (§3.1 punto 4: `scripts/i18n-strict-from.txt` contiene `F26B` e lo script confronta la posizione delle fasi in `.autonomo/fasi.json`).
- **Dipendenze:** F26.
- **Accettazione:**
  - E2E `notes.spec.ts`: per ogni nota, `?level=N` + bot fino alla nota → overlay con il testo giusto; `notesFound` aggiornato.
  - E2E `console-messages.spec.ts`: per ogni messaggio di §9.2, il livello o evento indicato produce in console il testo della chiave.
  - `npm run check:i18n` in modalità rigorosa verde (nessuna chiave inutilizzata).
- **MP:** no.
- **Ripiego:** se la stampa di un messaggio in un momento preciso è inaffidabile, stamparlo all'ingresso del livello corrispondente (annotare).

### F27 — Rifinitura visiva: palette, sfondi e animazioni
- **Obiettivo:** palette per fase e ricolorazione, intensità del glitch per livello come da tabella, parallasse, nuvole, animazioni mancanti.
- **Dipendenze:** F26B.
- **Accettazione:** `palette.test.ts`: per ogni livello la palette attiva è quella del GDD §4.2; `glitch.test.ts` esteso: l'intensità per livello coincide con la tabella di §4.3; ogni animazione del GDD §3 esiste in `art/sprites.ts` con il numero di fotogrammi indicato (test che legge il GDD).
- **MP:** no.
- **Ripiego:** gli effetti che non si riescono a rendere fedelmente seguono il ripiego di F10.

### F27B — Screenshot di riferimento e revisione visiva
- **Obiettivo:** `e2e/visual-samples.json`, screenshot di riferimento definitivi, revisione visiva di tutti i momenti chiave contro il GDD.
- **Dipendenze:** F27.
- **Accettazione:** `visual.spec.ts` verde con i campioni di colore; `node scripts/screenshots.mjs --check` (elenca i nomi attesi leggendo il GDD e verifica che i file esistano) esce 0; il revisore scrive `.autonomo/review/F27B-visiva.md` con una riga per screenshot (`nome | esito | nota`) e `grep -c '| bloccante |' .autonomo/review/F27B-visiva.md` restituisce 0.
- **MP:** no.
- **Ripiego:** uno screenshot che resta "bloccante" dopo lo sblocco si annota come limite noto nel report finale.

### F28 — Rifinitura audio e mix
- **Obiettivo:** temi associati ai livelli, transizioni (rallentamento T1, passaggio a maggiore in T5, sfumature di T6), blip per parlante, volumi, muto, comportamento con scheda nascosta (eccezione del livello 6).
- **Dipendenze:** F27B.
- **Accettazione:** unit con `audio/fake.ts` per ogni livello: tema corretto (GDD §5.4, tabella dei temi per livello); transizioni negli eventi elencati in GDD §5.4 (fine del livello 1: rallentamento e stop di T1 alla caduta delle lettere; inchino del livello 9: passaggio a maggiore di T5; livello 10: sfumatura di T6 all'armamento; post-partita: carillon); con la scheda nascosta il volume generale scende a 0 entro 0,5 s, tranne nel livello 6; e2e (Chromium): nessun errore audio durante la partita completa.
- **MP:** no.
- **Ripiego:** eliminare le transizioni con glide, sostituendole con dissolvenze.

### F29 — Performance e accessibilità
- **Obiettivo:** misure e correzioni.
- **Dipendenze:** F28.
- **Accettazione:**
  - `perf.spec.ts` (Chromium): nei livelli 7 (ciclo 3) e 9 (stanza 1, ondata 3) il tempo di `tick()` misurato dall'API (`state().perf`) ha p95 ≤ **2 ms** su 600 tick; in tempo reale (non manuale) per 10 s la mediana degli fps misurati con `requestAnimationFrame` è ≥ **30** nel container headless (su una GPU reale l'obiettivo è 60: annotato nel report come limite di misura); oggetti attivi in scena ≤ 1500.
  - Accessibilità: test e2e con `@axe-core/playwright` su menu, impostazioni, avviso, finestra del nome, tastierino, note: **0 violazioni** di livello `serious` o `critical`; tutti i pulsanti raggiungibili con Tab; contrasto del testo dei riquadri ≥ 4,5:1 (axe).
  - Bundle (già in verify) rispettato.
- **MP:** no.
- **Ripiego:** se gli fps headless sono sotto soglia per limiti del renderer software, abbassare la soglia a 20 e annotare; mai abbassare quella del tick.

### F30 — Partita completa su tre browser
- **Obiettivo:** `playthrough.spec.ts` completo dall'avvio al post-partita su Chromium, Firefox e WebKit; registrazione delle violazioni CSP; nessun errore in console; stabilizzazione dei test instabili (eseguire l'intera suite e2e 3 volte di fila).
- **Dipendenze:** F29.
- **Accettazione:** `for i in 1 2 3; do npx playwright test || exit 1; done` verde; `playthrough.spec.ts` verde sui 3 browser; 0 eventi `securitypolicyviolation`.
- **MP:** no.
- **Ripiego:** un test instabile dopo i cicli previsti va in quarantena con annotazione (§7.4), purché il bot del livello corrispondente resti verde in almeno uno spec non in quarantena per ogni browser.

### F31 — Documentazione e materiali
- **Obiettivo:** `README.md` (GDD §11.3, con l'URL reale calcolato come `https://<owner>.github.io/<repo>/` da `gh repo view --json owner,name`), `docs/itch/pagina-it.md`, `docs/itch/page-en.md` (GDD §11.1-11.2), `docs/itch/` con le 5 immagini e la copertina 630 × 500 (generate da `scripts/screenshots.mjs --itch`), licenze dei font in `public/licenses/`.
- **Dipendenze:** F30.
- **Accettazione:** i file esistono; `node scripts/screenshots.mjs --itch --check` verifica dimensioni delle immagini; `! grep -q "{URL}" README.md` (segnaposto sostituito); `test -f public/licenses/OFL-press-start-2p.txt && test -f public/licenses/OFL-vt323.txt`; `credits.spec.ts` (F07) verde.
- **MP:** no.
- **Ripiego:** se `gh` non restituisce l'owner, usare `git remote get-url origin` per ricavarlo.

### F32 — Pubblicazione e report finale
- **Obiettivo:** versione `1.0.0` (in `package.json` e nel meta `still-here-version`), bozza di `docs/REPORT-FINALE.md` sul branch di fase; **in `chiusura`, su `main`**: tag `v1.0.0`, push, deploy su GitHub Pages con `gh workflow run deploy.yml --ref main` (l'ambiente `github-pages` accetta per default solo il branch predefinito: non si pubblica dal tag), verifica del sito pubblicato, report definitivo, `stato.finito = true`.
- **Dipendenze:** F31.
- **Accettazione:**
  - `gh run list --workflow deploy.yml --limit 1 --json conclusion -q '.[0].conclusion'` = `success`.
  - `curl -fsSL <URL> | grep -q 'still-here-version" content="1.0.0"'`.
  - `BASE_URL=<URL> npx playwright test e2e/prod-smoke.spec.ts --project=chromium` verde (lo spec accetta `BASE_URL`).
  - `docs/REPORT-FINALE.md` contiene le sezioni: Cosa è stato fatto, Fasi e date, Decisioni autonome (con riferimenti D-xxx), Ripieghi applicati, Test in quarantena, Fasi saltate, Limiti noti, Come giocare, Cosa resta da fare a mano (itch.io).
- **MP:** no.
- **Ripiego:** se Pages non è attivo, provare `gh api -X POST repos/{owner}/{repo}/pages -f build_type=workflow`; se il deploy viene rifiutato per le regole dell'ambiente, aggiungere `main` e i tag `v*` con `gh api -X POST repos/{owner}/{repo}/environments/github-pages/deployment-branch-policies -f name='v*' -f type=tag`; se il deploy fallisce ancora dopo lo sblocco, completare comunque il report indicando il deploy come "non riuscito" con la causa, impostare `stato.deploy.fatto = false` e `finito = true` (lo script si ferma e lo segnala; vedi §7.7).

---

## 6. Ciclo di una fase e macchina a stati

### 6.1 Ciclo
```
inizio → [mini-piano] → implementazione → verifica → review ⇄ correzione (max 3) → test → verifica-finale → chiusura
                                                    ↘ sblocco (1 volta) ↘ ripiego
```
Ogni esecuzione dell'orchestratore ("giro") esegue **un solo passo** e aggiorna `.autonomo/stato.json`. Gli agenti lavorano uno alla volta, mai in parallelo.

| Passo | Chi | Cosa | Esito → passo successivo |
|---|---|---|---|
| `inizio` | orchestratore | `git checkout main && git pull --ff-only` (se c'è il remote); crea o riprende `fase/FNN` (`git checkout -B fase/FNN` solo se non esiste, altrimenti `git checkout fase/FNN`); azzera i contatori | `mini-piano` se la fase è MP e `docs/fasi/FNN.md` non esiste, altrimenti `implementazione` |
| `mini-piano` | `pianificatore-fase` (Opus) | scrive `docs/fasi/FNN.md` | `implementazione` |
| `implementazione` | `implementatore` (Sonnet) | realizza la fase (riprende il lavoro già presente sul branch) | `verifica` |
| `verifica` | orchestratore + `analista-log` (Haiku) + `implementatore` | `npm run verify`; se rosso: riassunto dell'analista → correzione dell'implementatore → `verify`, fino a 3 tentativi nello stesso giro | verde: `review`; rosso: resta `verifica` con `tentativi_fix += 1`; con `tentativi_fix ≥ 2` → `sblocco` o `ripiego` |
| `review` | `revisore` (Sonnet) | review del diff `main...HEAD` con la checklist §8; scrive `.autonomo/review/FNN-<ciclo>.md` | `approvato` → `test`; `modifiche` → `correzione` se `ciclo_review < 3` (e `ciclo_review += 1`), altrimenti `sblocco`/`ripiego` |
| `correzione` | `implementatore` | applica i problemi della review, poi `verify` con lo stesso schema di `verifica` | verde: `review`; rosso: come `verifica` |
| `test` | `autore-test` (Sonnet) | aggiunge test significativi (unit e bot) per la fase | `verifica-finale` |
| `verifica-finale` | orchestratore (+ analista + autore-test/implementatore) | come `verifica` | verde: `chiusura`; rosso dopo 2 giri: `sblocco`/`ripiego` |
| `chiusura` | orchestratore | commit, squash in `main`, tag, push, pulizia branch, stato → fase successiva | `inizio` della fase successiva |
| `sblocco` | `sblocco` (Opus), una sola volta per fase | analizza e corregge il blocco | il passo da cui si veniva (`passo_rientro`), con `tentativi_fix = 0` e, se si veniva da `review`, `ciclo_review = 3` (una sola review ancora) |
| `ripiego` | orchestratore + `implementatore` | applica il ripiego scritto (GDD o §5), annota `docs/DECISIONI.md`; se `verify` resta rosso applica la quarantena (§7.4) | `chiusura` (o salto, §7.5) |

"`sblocco`/`ripiego`" significa: `sblocco` se `sblocco_usato` è falso (e lo si imposta a vero), altrimenti `ripiego`.

### 6.2 File di stato `.autonomo/stato.json`
```json
{
  "versione": 1,
  "fase": "F01",
  "passo": "inizio",
  "passo_rientro": null,
  "ciclo_review": 0,
  "tentativi_fix": 0,
  "sblocco_usato": false,
  "ripiego": false,
  "giri_fase": 0,
  "giri_senza_progresso": 0,
  "ultimo_errore": null,
  "ultimo_esito": null,
  "fasi_completate": [],
  "fasi_saltate": [],
  "quarantene": [],
  "deploy": { "fatto": false, "url": null },
  "finito": false,
  "aggiornato": null
}
```
L'elenco delle fasi (id, titolo, MP, dipendenze) è in `.autonomo/fasi.json`. `scripts/stato.mjs valida` controlla la forma dello stato, che `fase` esista in `fasi.json` e che `passo` sia uno dei valori ammessi.

### 6.3 Ripresa dopo un'interruzione
- Dopo **ogni** giro lo script fa un commit di lavoro sul branch della fase (`chore(fNN): wip <passo> giro <n>`) e lo spinge su `origin` (se esiste). Nulla va perso se il container si ferma.
- Un giro interrotto (limite d'uso, crash, timeout) lascia `passo` invariato: il giro successivo rifà lo stesso passo partendo dal lavoro già committato. Ogni agente è istruito a **leggere prima lo stato del branch** (`git log main..HEAD`, `git diff main...HEAD --stat`) e a continuare, non a ricominciare.
- Se lo stato non è valido dopo un giro, lo script ripristina la copia fatta prima del giro.

---

## 7. Regole per non restare bloccati

1. **Review:** al massimo 3 cicli review → correzione per fase.
2. **Verifica:** al massimo 2 giri di `verifica` (o `verifica-finale`, o `correzione`) rossi consecutivi, ciascuno con 3 tentativi interni.
3. **Sblocco:** superati i limiti, un solo intervento dell'agente `sblocco` (Opus) per fase.
4. **Ripiego e quarantena:** se dopo lo sblocco il problema resta, si applica il ripiego scritto nel GDD (sezione del livello) o in §5 (fase), si annota in `docs/DECISIONI.md` e si prosegue. Se dopo il ripiego `verify` è rosso **solo** per test e2e o unitari, quei test vengono messi in **quarantena**: `test.fixme(...)` (Playwright) o `it.skip(...)` (Vitest) con il commento `// QUARANTENA D-xxx: <motivo>`; l'elenco va in `stato.quarantene` e nel report finale. Non si possono mettere in quarantena: il bot principale di un livello su **tutti** i browser, `prod-smoke`, `boot`. Non si abbassano mai soglie di coverage, bundle o lint, salvo quanto previsto esplicitamente nei ripieghi di F29.
5. **Salto:** se nemmeno la quarantena rende `verify` verde (es. typecheck o build rotti), si torna all'ultimo commit verde del branch (o a `main`), si lascia il branch `fase/FNN` su `origin` com'è, si annota il salto in `DECISIONI.md`, si aggiunge la fase a `stato.fasi_saltate` e si passa alla successiva. Le fasi che dipendono da una fase saltata partono comunque e ne realizzano il minimo indispensabile (annotandolo).
6. **Limiti di giri** (applicati dallo script, indipendentemente dall'orchestratore): 3 giri consecutivi senza progresso (firma dello stato, `HEAD` e modifiche ai file fuori da `.autonomo/` invariati) → passo forzato a `sblocco`/`ripiego`; 40 giri nella stessa fase → `ripiego` forzato; 60 giri → salto forzato.
7. **Fine:** quando `finito = true` lo script esegue `npm run verify:full` e controlla il sito; se è rosso riporta F32 al passo `inizio` (nuovo branch `fase/F32` da `main`; la `chiusura` è idempotente: tag già esistenti e branch già eliminati non sono errori) (max 3 volte, poi si ferma segnalando lo stato nel report). Se il deploy non è riuscito, si ferma comunque: il report lo dice.

---

## 8. Checklist di review

Il revisore valuta **solo le modifiche della fase** (`git diff main...HEAD`), più gli screenshot della fase. Ogni problema ha gravità `bloccante`, `importante` o `minore`. Il verdetto è `modifiche` se c'è almeno un problema bloccante o importante, altrimenti `approvato` (i minori vengono elencati ma non bloccano).

1. **Aderenza al GDD:** testi solo tramite chiavi, comportamenti, numeri, coordinate, tempi, sequenze e casi limite come scritti; ripieghi presenti dove richiesti.
2. **Correttezza:** logica, casi limite, condizioni di gara tra schede, gestione degli errori dei servizi, salvataggio coerente.
3. **Tipi:** nessun `any`, nessun `as` non giustificato, nessun `!` non giustificato; tipi delle chiavi di testo usati.
4. **Leggibilità:** nomi chiari in inglese, funzioni brevi, nessuna duplicazione evitabile.
5. **Codice morto:** nessun codice non usato, nessun commento di codice vecchio, nessun log di debug.
6. **Performance:** niente allocazioni per tick evitabili nel loop, niente lavoro DOM per tick se non necessario, niente texture rigenerate a ogni frame.
7. **Accessibilità:** controlli da tastiera, `aria-label` sui pulsanti a icona, focus visibile, rispetto di "riduci glitch" e della regola sui lampi.
8. **Traduzioni:** nessuna stringa visibile scritta nel codice; IT e EN entrambe usate; segnaposto corretti.
9. **Sicurezza:** niente `eval`, `new Function`, `innerHTML` con dati non costanti (il nome del giocatore va inserito con `textContent`), CSP rispettata, nessuna richiesta di rete.
10. **Confini architetturali** (§1.3) rispettati.
11. **Test:** significativi (verificano il comportamento richiesto dal GDD, non l'implementazione), deterministici, senza attese a tempo fisso (`waitForTimeout` vietato: usare `step` o `expect.poll`), nessun test che passa sempre.

---

## 9. Git, branch, commit

- Branch principale `main`; un branch per fase `fase/FNN`.
- Commit in inglese, Conventional Commits: `feat(f11): add level 1 flag sequence`, `fix(f13): ...`, `test(f15): ...`, `chore(f07): wip implementazione giro 3`, `docs(f31): ...`.
- In `chiusura`: `git add -A && git commit` (se serve) → `git checkout main` → `git merge --squash fase/FNN` → `git commit -m "feat(fNN): <titolo inglese della fase>"` → `git tag fase-FNN` (se esiste già: `git tag -f fase-FNN` solo per i tag `fase-*`, mai per `v*`) → `git push origin main --tags` → `git branch -D fase/FNN` → `git push origin --delete fase/FNN` (ignorando l'errore se non esiste).
- Se `git merge --squash` non porta modifiche (fase già unita, ad esempio dopo un rientro dal controllo finale), si salta il commit e si prosegue.
- Se il push fallisce (rete, credenziali), il lavoro resta locale: si annota in `ultimo_errore` e si prosegue; lo script riprova a spingere a ogni giro.
- Nessun `--force` su `main`. Mai riscrivere la storia di `main`.

---

## 10. Pubblicazione

### 10.1 `.github/workflows/ci.yml` (creato in F01)
```yaml
name: ci
on:
  push: { branches: [main] }
  workflow_dispatch:
jobs:
  verify:
    runs-on: ubuntu-latest
    container: mcr.microsoft.com/playwright:v1.66.1-noble
    steps:
      - uses: actions/checkout@v4
      - run: apt-get update && apt-get install -y shellcheck
      - run: npm ci
      - run: npm run verify:full
        env: { HOME: /root }
```

### 10.2 `.github/workflows/deploy.yml` (creato in F01, usato in F32)
```yaml
name: deploy
on:
  workflow_dispatch:
permissions: { contents: read, pages: write, id-token: write }
concurrency: { group: pages, cancel-in-progress: false }
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: npm run build
      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v3
        with: { path: dist }
  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment: { name: github-pages, url: '${{ steps.d.outputs.page_url }}' }
    steps:
      - id: d
        uses: actions/deploy-pages@v4
```
Le versioni delle azioni possono essere aggiornate alla major più recente disponibile; annotare.

### 10.3 Backup
Push del branch di fase dopo ogni giro e di `main` + tag a ogni chiusura (§9). Il deploy avviene solo con `workflow_dispatch` lanciato in F32 dopo il tag `v1.0.0`, così durante lo sviluppo non viene pubblicata una versione a metà.

---

## 11. Riferimenti rapidi

### 11.1 Attributi `data-testid` obbligatori
`stage`, `game-canvas`, `loading`, `mobile-screen`, `mobile-continue`, `lang-screen`, `lang-it`, `lang-en`, `lang-toggle`, `photo-screen`, `photo-continue`, `photo-reduced`, `title-menu`, `menu-new`, `menu-continue`, `menu-settings`, `menu-credits`, `confirm-yes`, `confirm-no`, `pause-menu`, `menu-resume`, `menu-totitle`, `settings`, `set-reduce`, `set-music`, `set-sfx`, `set-mute`, `set-fasthints`, `set-photo`, `dialog`, `dialog-speaker`, `dialog-text`, `bubble`, `hint`, `name-dialog`, `name-input`, `name-confirm`, `name-skip`, `keypad`, `keypad-display`, `keypad-0` … `keypad-9`, `keypad-ok`, `keypad-clear`, `title-mirror`, `note`, `note-close`, `small-overlay`, `dup-overlay`, `dup-here`, `iframe-overlay`, `storage-warning`, `site`, `site-e0` … `site-e8`, `l2-link` (= E8), `l4-handle`, `l5-alert`, `l5-alert-ok`, `l5-alert-reload`, `l6-link`, `l6-single`, `l9-countdown`, `post-note`, `post-note-overlay`.

### 11.2 Parametri URL
Produzione: `reset`, `scheda=2`. Solo test: `seed`, `manual`, `fast`, `hintScale`, `level`, `checkpoint`, `lang`, `diag`, `nofx`.

### 11.3 Chiavi di storage
`localStorage`: `still-here.save.v1`, `still-here.meta.v1`, `still-here.save.corrupt`, `still-here.bus`, `still-here.lastHide`. `sessionStorage`: `still-here.session`.
