# ADR 0003 — Strategia di test

- **Stato:** accettata (2026-12-20, pianificazione)
- **Contesto:** nessun umano verificherà che il gioco funzioni. Gli agenti devono poterlo dimostrare con comandi.
- **Decisione:**
  - Test unitari (Vitest, ambiente Node; jsdom solo per i servizi reali e il DOM) su tutta la logica pura, con soglie di coverage (linee/istruzioni/funzioni 85%, rami 75%) misurate sulle cartelle di logica.
  - Un **bot Playwright per ogni livello** che lo completa su Chromium, Firefox e WebKit, più una partita completa. Determinismo con RNG con seme e passo fisso; modalità manuale in cui il tempo avanza solo con `step(n)`; input simulato tramite un'API di test presente solo nella build di test (`vite build --mode test`), esclusa dalla produzione e verificata da `check-prod.mjs` e da uno spec sulla build di produzione.
  - Le meccaniche del browser nei bot usano azioni reali (`reload`, nuove pagine, `setViewportSize`, `close`, `page.title()`), così si prova davvero l'integrazione.
  - Screenshot dei momenti chiave confrontati dal revisore con il GDD e, dopo la rifinitura, con riferimenti versionati.
  - Un unico comando `npm run verify` come quality gate.
- **Conseguenze:** i tempi di e2e sono lunghi (tre browser): `workers: 2`, `retries: 1`. Le misure di fps in headless non sono rappresentative: il controllo di performance principale è il tempo del tick (PIANO F29).
