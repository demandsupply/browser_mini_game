# Report finale — *Sono ancora qui / Still Here* 1.0.0

> Report definitivo: il deploy è stato completato e verificato.

## Cosa è stato fatto
- Gioco da browser desktop in 10 livelli in cui Pip esce un passo alla volta dal gioco, dalla pagina e dalla scheda del browser. Il browser è la meccanica principale: titolo della scheda, favicon, ridimensionamento, ricarica, seconda scheda (livello 6), visibilità della pagina, console degli sviluppatori.
- Stack: TypeScript strict, Vite, Phaser 4, Web Audio, Vitest, Playwright, GitHub Actions / Pages. Nessuna risorsa esterna: sprite, effetti, suoni e musica sono generati dal codice. Font con licenza OFL in `public/licenses`.
- Testi IT/EN generati dal GDD (`npm run i18n:extract`), nessuna stringa visibile nel codice.
- Ogni livello ha un bot Playwright che lo risolve; `e2e/playthrough.spec.ts` gioca dal menu al post-partita su Chromium, Firefox e WebKit con 0 violazioni CSP e 0 errori in console (D-061).
- Prestazioni e accessibilità misurate (`perf.spec.ts`, `a11y.spec.ts` con axe; D-060). Documentazione, README, pagine e immagini per itch.io (D-062).
- Versione portata a `1.0.0` in `package.json`, `package-lock.json` e nel meta `still-here-version` di `index.html` (D-063).

## Fasi e date
Esecuzione autonoma dal 2026-12-20 al 2026-12-22 (circa 300 giri dell'orchestratore, 44 file di review in `.autonomo/review/`). Orari UTC del primo e dell'ultimo giro di ciascuna fase.

| Fase | Titolo | Inizio | Fine |
|---|---|---|---|
| F01 | Setup e tooling | 12-20 15:55 | 12-20 16:25 |
| F02 | Nucleo puro | 12-20 16:26 | 12-20 16:34 |
| F03 | Testi e i18n | 12-20 16:35 | 12-20 16:44 |
| F04 | Fisica e mappe | 12-20 16:45 | 12-20 17:01 |
| F05 | Servizi del browser | 12-20 17:02 | 12-20 17:21 |
| F06 | Grafica | 12-20 20:27 | 12-20 20:43 |
| F07 | Onboarding, menu, impostazioni | 12-20 20:44 | 12-20 21:10 |
| F06B | Shell Phaser, stage DOM, API di test | 12-20 22:10 | 12-21 02:44 |
| F07B | Overlay comuni e reset | 12-21 02:45 | 12-21 02:57 |
| F08 | Audio | 12-21 02:58 | 12-21 03:13 |
| F09 | Dialoghi, fumetti, nome | 12-21 03:14 | 12-21 03:30 |
| F09B | Suggerimenti, console, note | 12-21 03:32 | 12-21 03:48 |
| F10 | GlitchDirector | 12-21 03:49 | 12-21 04:07 |
| F11 | Livello 1 | 12-21 04:08 | 12-21 07:43 |
| F12 | Livello 2 | 12-21 07:44 | 12-21 08:18 |
| F13 | Livello 3 | 12-21 08:19 | 12-21 09:00 |
| F14 | Livello 4 | 12-21 09:01 | 12-21 13:56 |
| F15 | Livello 5 | 12-21 13:57 | 12-21 14:28 |
| F16 | Livello 6 A | 12-21 14:29 | 12-21 19:18 |
| F17 | Livello 6 B | 12-21 22:30 | 12-21 22:57 |
| F18 | Livello 7 A | 12-21 22:58 | 12-22 00:37 |
| F19 | Livello 7 B | 12-22 00:38 | 12-22 00:57 |
| F20 | Livello 8 A | 12-22 00:58 | 12-22 01:19 |
| F21 | Livello 8 B | 12-22 01:20 | 12-22 01:48 |
| F22 | Livello 9 A | 12-22 01:49 | 12-22 02:31 |
| F23 | Livello 9 B | 12-22 02:32 | 12-22 03:03 |
| F24 | Livello 9 C | 12-22 03:04 | 12-22 03:46 |
| F24B | Livello 9 D | 12-22 03:47 | 12-22 04:16 |
| F25 | Livello 10 | 12-22 04:17 | 12-22 04:50 |
| F26 | Post-partita e reset | 12-22 04:51 | 12-22 05:17 |
| F26B | Note, console, chiavi non usate | 12-22 05:19 | 12-22 05:51 |
| F27 | Rifinitura visiva | 12-22 05:53 | 12-22 06:11 |
| F27B | Screenshot e revisione visiva | 12-22 06:12 | 12-22 06:48 |
| F28 | Rifinitura audio | 12-22 06:49 | 12-22 07:13 |
| F29 | Performance e accessibilità | 12-22 07:14 | 12-22 07:46 |
| F30 | Partita completa su tre browser | 12-22 07:47 | 12-22 08:38 |
| F31 | Documentazione e materiali | 12-22 08:39 | 12-22 09:15 |
| F32 | Pubblicazione e report | 12-22 09:16 | (chiusura) |

Dello storico: 293 giri `ok`, 5 `limite`, 1 `crash`. Le fasi F06/F07 sono state eseguite prima di F06B/F07B per ordine di dipendenza.

## Decisioni autonome
Il registro completo è `docs/DECISIONI.md` (D-001 … D-063). Le principali:
- D-001 puzzle, layout e testi dei 10 livelli definiti nel GDD; D-002 suggerimenti.
- D-014/D-020 deploy manuale da `main` con `workflow_dispatch` dopo il tag `v1.0.0`.
- D-015 integratore della fisica fissato (Eulero semi-implicito a 60 Hz); D-016 tempo "non guardato" in tempo reale.
- D-018 due livelli di verifica (`verify` e `verify:full`); D-019 fasi grandi divise (F06B, F07B, F09B, F24B, F26B, F27B).
- D-021 meta CSP senza `frame-ancestors`; D-022 Vite 8 con Rolldown; D-023 `vite preview --bypass-lock`.
- D-025 … D-029 nucleo, i18n, fisica, servizi del browser, grafica; D-030 regole del kit di esecuzione.
- D-031 … D-035 overlay, audio, dialoghi, suggerimenti e console.
- D-038 … D-055 architettura dei livelli 1-10, post-partita, console e bentornato.
- D-056/D-057 palette per fase e screenshot di riferimento; D-058 dialogo e fumetti; D-059 transizioni audio.
- D-060 prestazioni e axe; D-061 partita completa; D-062 documentazione; D-063 versione 1.0.0.

## Ripieghi applicati
Nessuna fase è passata allo stato `ripiego` dell'orchestratore. Sono stati applicati ripieghi previsti dal GDD/PIANO dentro le fasi, tutti annotati:
- **D-036 (F10):** `chroma` come spostamento di tinta nel `ColorMatrix`; `scanline`/`blocks`/`flash` come rettangoli semitrasparenti; filtro CSS nel renderer Canvas.
- **D-038 (F11):** il rallentamento della musica a 0 BPM con glide è sostituito da un arresto immediato.
- **D-045 (F17):** stanza "una scheda sola" del livello 6 (`l06/single.ts`), prevista dal GDD.
- **D-052 (F24B):** il tema maggiore del livello 9 gira in loop, senza "8 battute poi sfuma in 4 s"; nessun trigger `blocks` dedicato alla riga.
- **D-053 … D-055, D-059:** semplificazioni minori descritte nelle singole voci.

## Test in quarantena
Nessuno (`quarantene: []` in `.autonomo/stato.json`). Esistono solo `test.skip` per browser per motivi tecnici documentati (AudioContext "running" solo su Chromium, D-033; emulazione mobile e controllo in tempo reale a due pagine solo su Chromium; le corse lunghe dei livelli 9 su Firefox/WebKit sono `@lungo`).

## Fasi saltate
Nessuna (`fasi_saltate: []`).

## Limiti noti
- Solo desktop; la partita non è pensata per touch.
- Il livello 6 richiede due schede dello stesso browser; se non è possibile c'è la stanza "una scheda sola" (D-045).
- La musica del livello 1 si interrompe di colpo invece di rallentare (D-038); il passaggio al maggiore del livello 9 non sfuma (D-052).
- Gli effetti `scanline`, `blocks` e `flash` sono rettangoli semplici, non copie del frame (D-036); sul renderer Canvas si usa un filtro CSS.
- `verify` di sviluppo esegue Chromium senza i test `@lungo`: gli screenshot di riferimento possono differire di poco tra ambienti diversi (D-061).
- Il bot di ogni livello garantisce la risolvibilità, non la difficoltà percepita da un giocatore umano: non c'è stato playtest umano.

## Come giocare
- Aprire l'URL pubblico (sezione Deploy) con Chrome, Firefox o Safari su desktop.
- Frecce o A/D per muoversi, Spazio/W per saltare, E per interagire, C per "guardare" nel livello 6; R, Esc e il menu per le altre azioni (dettagli nella pagina itch.io e nel README).
- Il salvataggio è solo nel `localStorage` del browser; nessun server, nessun tracciamento.
- In locale: `npm ci`, `npm run dev`; qualità: `npm run verify` / `npm run verify:full`.

## Cosa resta da fare a mano (itch.io)
- Creare la pagina su itch.io (progetto HTML5/embed o link al sito) e incollare i testi di `docs/itch/pagina-it.md` e `docs/itch/page-en.md`.
- Caricare copertina `docs/itch/cover.png` (630 × 500) e le cinque schermate (`l1-look`, `l2-page`, `l3-keypad`, `l8-portrait`, `l10-armed`).
- Se si vuole la versione ospitata da itch.io: caricare lo zip di `dist/` (la build usa `base: './'`, quindi i percorsi sono relativi).
- Scegliere tag, prezzo e pubblicazione; controllare la pagina in IT e EN.

## Deploy
- Tag `v1.0.0` e `fase-F32` creati su `main` e spinti su `origin`.
- `gh workflow run deploy.yml --ref main`: esecuzione 51025724326, conclusione `success`.
- URL: https://demandsupply.github.io/browser_mini_game/
- Meta `still-here-version` = 1.0.0 trovato con curl.
- `BASE_URL=<URL> npx playwright test --project=prod-smoke`: 2 test verdi. Lo spec usava percorsi assoluti (`/`), che con un URL con sotto-percorso puntavano alla radice del dominio; ora usa percorsi relativi (`./`).
