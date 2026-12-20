# ADR 0001 — Stack tecnologico

- **Stato:** accettata (2026-12-20, pianificazione)
- **Contesto:** gioco 2D da browser desktop, sviluppato da agenti senza intervento umano, con meccaniche che usano le API del browser. `SINTESI.md` fissa lo stack.
- **Decisione:** TypeScript strict + Vite 8 per build e sviluppo; Phaser 4.3.0 per rendering, scene, texture generate, tween e filtri; nessuna libreria per le meccaniche "meta" (API del DOM); Vitest 5 per i test unitari; Playwright 1.66.1 per i test end-to-end su Chromium, Firefox e WebKit; traduzioni con dizionari JSON generati dal GDD e chiavi tipizzate; audio generato con Web Audio; font OFL da `@fontsource`. Versioni esatte fissate nel `package.json` (PIANO F01). TypeScript 6.0.x e non 7.x, perché `typescript-eslint` 8.76 supporta TypeScript fino a < 6.1.
- **Conseguenze:** bundle dominato da Phaser (~410 KB gzip): il budget del bundle (PIANO §3) lo tiene in un chunk separato. Le skill per agenti incluse nel pacchetto `phaser` (`node_modules/phaser/skills/*/SKILL.md`) sono la documentazione di riferimento per l'API di Phaser 4.
- **Alternative scartate:** canvas senza engine, PixiJS, i18next (vedi `SINTESI.md`).
