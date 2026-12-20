# ADR 0006 — Interfaccia in DOM e testi generati dal GDD

- **Stato:** accettata (2026-12-20, pianificazione)
- **Contesto:** testi IT/EN lunghi, cambio lingua in qualsiasi momento, accessibilità, test end-to-end che leggono i testi; il GDD contiene i testi definitivi e gli agenti non devono riscriverli.
- **Decisione:** menu, dialoghi, fumetti, avvisi, tastierino, note e overlay sono elementi DOM sopra lo stage, con attributi `data-testid` (PIANO §11.1). Nel canvas restano solo testi di gioco (banner, HUD, codice del livello 8). I dizionari `src/i18n/it.json` e `en.json` e il tipo delle chiavi sono **generati** da `scripts/estrai-testi.mjs` leggendo i blocchi `testi` del GDD; `check-i18n.mjs` verifica che coincidano con il GDD, che IT e EN siano completi e che ogni chiave sia usata.
- **Conseguenze:** cambiare un testo significa cambiare il GDD (vietato salvo ripieghi) e rigenerare. Nessuna stringa visibile scritta nel codice (regola di review).
