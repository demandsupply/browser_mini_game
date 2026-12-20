# ADR 0005 — Simulazione deterministica con fisica propria

- **Stato:** accettata (2026-12-20, pianificazione)
- **Contesto:** servono replay esatti (eco del livello 7), bot deterministici, la stessa fisica dentro il canvas e sulla pagina HTML (livello 2) e test della fisica senza avviare Phaser.
- **Decisione:** una piccola fisica da platform scritta in TypeScript puro (AABB contro griglia e rettangoli, piattaforme attraversabili dal basso, parametri del GDD §1.2), avanzata a passo fisso di 1/60 s da un `FixedStepper` con modalità manuale. Phaser non usa Arcade né Matter. Il RNG è mulberry32 con seme salvato.
- **Conseguenze:** Phaser resta il motore di rendering e di scene (la ragione principale per cui è stato scelto, insieme ai filtri); la fisica è poca e completamente coperta da test. La stessa fisica, con parametri ×2, muove Pip sulla pagina del livello 2.
- **Alternative scartate:** Arcade Physics di Phaser (non utilizzabile fuori dal canvas e non testabile senza istanziare Phaser; determinismo del replay da dimostrare).
