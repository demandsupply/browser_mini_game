# ADR 0004 — Hosting su GitHub Pages, itch.io come vetrina

- **Stato:** accettata (2026-12-20, pianificazione)
- **Contesto:** le meccaniche richiedono un'origine propria (titolo della scheda, `localStorage` non partizionato, link in nuove schede). Dentro l'iframe di itch.io non funzionerebbero.
- **Decisione:** il gioco è un sito statico pubblicato su GitHub Pages con il workflow `deploy.yml` (GitHub Actions, sorgente "GitHub Actions"), attivato dal tag `v*` o manualmente. Vite usa `base: './'` così il sito funziona sotto `/<repo>/`. Il repository è **pubblico** con licenza **MIT** per il codice (i font restano OFL). itch.io ospita solo la pagina vetrina con il link al gioco: la sua creazione è un passo manuale indicato nel report finale, perché richiede l'account dell'utente.
- **Conseguenze:** nessun server, nessun dato raccolto. Se il gioco viene caricato in un iframe, mostra un invito ad aprirlo in una scheda (GDD §7.5).
- **Alternative scartate:** caricare la build su itch.io in iframe (rompe le meccaniche); repository privato (Pages gratuito richiede repository pubblico con l'account gratuito, e il progetto è da portfolio).
