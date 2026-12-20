# Sono ancora qui / Still Here
*(titolo provvisorio)*

## In una frase
Un gioco da browser desktop di 10 livelli. Uno sprite dimenticato si accorge del giocatore e, con il suo aiuto, esce un passo alla volta dal gioco, dalla pagina e infine dalla scheda del browser. Il browser stesso è la meccanica principale.

## Problema e scopo
- Unico requisito: il gioco deve **restare impresso**, **sorprendere** e **invogliare a giocare fino alla fine**.
- Scopo: pezzo da portfolio e gioco da pubblicare.
- Criterio di successo: il giocatore arriva al livello 10 e ci ripensa dopo aver chiuso la scheda.
- Leve scelte per centrare il requisito:
  - meccaniche possibili solo in un browser (titolo della scheda, favicon, ridimensionamento della finestra, ricaricamento, più schede, console);
  - una storia che parte ironica e diventa commovente;
  - un finale che continua anche dopo la partita.

## Utenti
- Giocatori desktop che lo trovano su itch.io o sul portfolio.
- Chi valuta il portfolio, compresi altri sviluppatori: per loro ci sono segreti nella console e un reset nascosto.
- Nessuna competenza tecnica richiesta per finirlo: la console è sempre facoltativa.

## Piattaforma di destinazione
- **Solo browser desktop:** Chrome/Chromium, Firefox, Safari. Mobile escluso.
- Lingue: **italiano e inglese**, selezionabili e cambiabili in qualsiasi momento.
- Durata: **45-90 minuti** in tutto (stima 55-70, cioè 4-8 minuti per livello).

## Stack tecnologico
| Ambito | Scelta | Motivazione |
|---|---|---|
| Linguaggio / build | TypeScript strict + Vite | Tipi a supporto degli agenti, build veloce |
| Engine | Phaser 4 (ultima versione: 4.3.0 del 10/12/2026) | Engine 2D maturo. Il repository include skill per agenti AI su ogni sottosistema, utili per uno sviluppo autonomo. I filtri servono all'estetica glitch |
| Meccaniche "meta" | DOM e API del browser senza librerie: `document.title`, favicon dinamica, `BroadcastChannel`, `visibilitychange`, `resize`, `localStorage`, `console`, `pagehide` | Nessuna dipendenza, pieno controllo |
| Test unitari | Vitest | Logica di gioco, stato, traduzioni |
| Test end-to-end | Playwright (Chromium, Firefox, WebKit) | Bot che completano ogni livello; test su più schede, viewport, ricaricamento, console |
| Traduzioni | Dizionari JSON con chiavi tipizzate | Nessuna libreria. La completezza IT/EN si verifica automaticamente |
| Audio | Generato da codice con Web Audio | Nessun file audio da licenziare |
| Hosting | GitHub Pages con deploy da GitHub Actions | Origine propria, necessaria per le meccaniche del browser |

**Alternative scartate**
- Canvas senza engine: più controllo, ma molto più codice da scrivere e testare.
- PixiJS: si occupa solo del disegno; fisica e gestione delle scene andrebbero scritte a mano.
- Una libreria di traduzioni (es. i18next): non serve per due lingue con chiavi tipizzate.

## Soluzioni esistenti
| Gioco | Cos'è | Cosa prendiamo in prestito | In cosa ci distinguiamo |
|---|---|---|---|
| **Refresh** (itch.io) | Puzzle-platformer in cui il ricaricamento manuale della scheda e la comunicazione tra schede fanno parte dei puzzle | Ricaricamento e seconda scheda come meccaniche (livelli 5 e 6) | Lui ha un'idea sola e nessuna storia; noi una meccanica diversa per livello e un arco narrativo |
| **OneShot** (2016, PC) | Il personaggio ti chiama per nome, usa finestre e file del sistema operativo, il finale si gioca una volta | Nome del giocatore usato dal personaggio; finale permanente | Lui è da scaricare; noi siamo interamente nel browser, a portata di clic |
| **There Is No Game** (dal 2015, nato come gioco da browser per una game jam) | Un narratore che non vuole farti giocare; umorismo e cambi di genere | Tono ironico nella prima parte | Lui è soprattutto comico; noi chiudiamo sul registro emotivo |
| **The Password Game** (Neal Agarwal, 2023) | Pagina web con regole sempre più assurde, diventata virale | Escalation: ogni livello rompe una regola in più | Abbiamo personaggi e una storia, non solo regole |

## Funzionalità

### MVP (versione completa da consegnare)

**Storia e personaggi**
- **Pip:** protagonista di *Super Jumpy Quest*, platformer amatoriale abbandonato. Ripete il livello 1 da vent'anni e vuole vedere cosa c'è "fuori".
- **Re Bullone:** boss originale, pomposo e ligio al suo ruolo. Vuole che tutto resti com'è; alla fine capisce e si fa da parte, senza essere sconfitto.
- **Marco:** sviluppatore originale. Ha scritto il gioco a 15 anni e l'ha abbandonato perché non ci giocava nessuno. La sua storia emerge dalle sue note nel gioco e nella console.
- **Tono:** ironico nei livelli 1-4, malinconico dal 5 al 7, commovente dall'8 al 10.

**I 10 livelli** (ognuno conserva le meccaniche precedenti e ne rompe una in più)

| # | Livello | Meccanica del browser | Momento chiave |
|---|---|---|---|
| 1 | Super Jumpy Quest | Nessuna (platformer banale apposta) | La bandiera finale non funziona. Pip si gira: "...aspetta, tu sei reale?" e chiede il nome del giocatore. Il colpo di scena arriva **entro 2 minuti** |
| 2 | Fuori dal bordo | Il riquadro del gioco si rompe | Pip esce dal canvas e cammina sulla pagina HTML: titoli e testi diventano piattaforme |
| 3 | Il titolo | Titolo della scheda + favicon | Pip si nasconde nel titolo della scheda, dove scorre il codice per proseguire. La favicon diventa la sua faccia |
| 4 | Troppo stretto | Ridimensionare la finestra | La larghezza del livello segue quella della finestra: stringere per passare sotto, allargare per saltare |
| 5 | Non ricaricare | Ricaricare la pagina + memoria persistente | Il gioco avverte di non ricaricare, ma la soluzione è ricaricare. Il mondo si azzera, Pip ricorda tutto: "Sei tornato, [nome]." |
| 6 | L'altra scheda | Seconda scheda + visibilità | Il livello si divide in due schede; il mondo si muove solo quando non lo guardi |
| 7 | Eco | Fantasmi dei tentativi | Il gioco si sta rompendo. Compaiono i Pip di vent'anni di cicli e bisogna coordinarsi con loro |
| 8 | Sorgente | Il codice del gioco come livello | Le piattaforme sono righe di codice: saltandoci sopra si cambiano valori come `gravity`. Emerge la storia di Marco. La console è solo una scorciatoia facoltativa |
| 9 | Re Bullone | Tutte le meccaniche insieme | Confronto finale con tutto ciò che si è imparato; Re Bullone si fa da parte |
| 10 | Esci | Chiudere la scheda | Pip chiede di chiudere la scheda per uscire. L'ultima azione del gioco è chiuderlo |

**Dopo la fine (finale permanente)**
- Riaprendo la pagina, il livello 1 è vuoto. Il titolo della scheda dice "Non c'è più nessuno qui" e c'è un biglietto di Pip con il nome del giocatore.
- In console compare l'ultimo messaggio di Marco: valeva la pena, perché qualcuno l'ha finito.
- Reset nascosto per rigiocare: comando `pip.torna()` in console oppure parametro `?reset` nell'indirizzo.

**Funzionalità trasversali**
- ✅ Nome del giocatore chiesto al livello 1 e usato da Pip.
- ✅ Finale permanente con reset nascosto.
- ✅ Ricaricamento e seconda scheda come meccaniche dei puzzle.
- ✅ Escalation tra i livelli.
- ✅ Suggerimenti che arrivano a poco a poco se il giocatore resta bloccato.
- ✅ Avviso per la fotosensibilità all'avvio e opzione "riduci glitch".
- ✅ Salvataggio automatico a ogni livello.
- ✅ Lingua IT/EN cambiabile in qualsiasi momento.
- ✅ Messaggi nascosti di Marco nella console per chi apre i DevTools.
- Schermata iniziale con un glitch quasi impercettibile, per far capire da subito che "qualcosa non torna".

**Grafica**
- Parte con una pixel art volutamente generica, da "giochino gratis anni 2000".
- Si deteriora man mano che Pip prende coscienza: colori che sbavano, glitch, il bordo del canvas che si rompe e mostra la pagina.
- Tutto realizzato con il codice: sprite generati e filtri di Phaser 4. Nessun asset esterno.

### Versioni successive
Da definire.

### Scartate (e perché)
- **Concept B "Eco"** come gioco a sé: la sua meccanica dei fantasmi è stata assorbita nel livello 7.
- **Concept C "Dieci stanze"**: 10 mini-giochi di generi diversi significano troppo lavoro e troppi test, ed è meno legato al browser.
- **Mobile:** molte meccaniche (ridimensionamento della finestra, più schede, console) lì non funzionano.
- **Gioco dentro l'iframe di itch.io:** rompe le meccaniche principali (vedi "Dati e integrazioni").

## Dati e integrazioni
- **Dati salvati:** solo in `localStorage`, nel browser del giocatore: nome, lingua, livello raggiunto, stato del finale, opzioni di accessibilità, tentativi registrati per il livello 7. Nessun server e nessun dato personale inviato altrove.
- **Pubblicazione:**
  - il gioco sta su GitHub Pages (origine propria);
  - itch.io fa da vetrina, con un pulsante che apre il gioco in una scheda normale.
  - Motivo: dentro l'iframe di itch.io non si può cambiare il titolo della scheda, il `localStorage` è separato in base al sito che ospita l'iframe, e `window.open` viene bloccato se non parte direttamente da un clic dell'utente.
- **Comunicazione tra schede:** `BroadcastChannel`.
- **Librerie da riutilizzare:** Phaser 4, comprese le skill per agenti AI incluse nel suo repository; Vitest; Playwright.

## Vincoli
- **Nessun intervento umano dopo il piano:** gli agenti sviluppano fino al completamento. La parte creativa è quindi chiusa in questo documento e nel piano, non viene lasciata agli agenti.
- **Solo Claude Pro:** ci saranno pause per i limiti d'uso. L'esecuzione durerà probabilmente qualche giorno.
- **Nessun budget per asset:** grafica e audio generati dal codice.

### Sviluppo autonomo con agenti
- **Esecuzione:** uno script lancia Claude Code in modalità headless, legge un file di stato e riparte da dove si era fermato. Se si ferma per i limiti d'uso, riprende da solo quando si azzerano.
- **Agenti previsti:**
  - implementazione;
  - **review del codice** a ogni fase, solo sulle modifiche;
  - **testing** a ogni fase;
  - la suddivisione esatta dei ruoli si definisce nel piano.
- **Best practice:**
  - TypeScript strict, lint e formattazione;
  - soglie di coverage;
  - commit a ogni fase;
  - ADR per le decisioni architetturali.
- **Controlli automatici che sostituiscono la valutazione umana:**
  - ogni livello ha un bot Playwright che lo completa, così è provato che si può risolvere;
  - nessuna traduzione IT/EN mancante;
  - limiti di performance (60 fps, peso del bundle);
  - test su Chromium, Firefox e WebKit.
- **Regole per non restare bloccati:**
  - numero massimo di cicli review→correzione;
  - soluzione di ripiego documentata;
  - registro delle decisioni prese dagli agenti, da leggere a lavoro finito.
- **Per risparmiare token:**
  - agenti uno alla volta, non in parallelo;
  - test, lint e build lanciati come script.
- **Modelli per ruolo:**

| Ruolo | Modello | Motivazione |
|---|---|---|
| Stesura del piano (in chat, una volta sola) | Opus | Gli errori del piano si propagano a tutto il resto |
| Orchestratore (legge lo stato, sceglie la fase, assegna il lavoro) | Sonnet | Resta attivo per tutta l'esecuzione con un contesto lungo: con Opus sarebbe la voce più costosa, e il suo lavoro è smistare, non ragionare |
| Mini-piano di fase, solo per le fasi difficili (meccaniche del browser, sincronizzazione tra schede, fantasmi del livello 7, livello 9) | Opus | Decisioni architetturali brevi ma critiche |
| Implementazione | Sonnet | Buon equilibrio tra qualità e consumo |
| Code review | Sonnet | Non deve mai essere più debole di chi scrive il codice: è l'unica rete di sicurezza |
| Scrittura dei test (unitari + bot Playwright) | Sonnet | Test scadenti danno una falsa sicurezza; i bot che completano i livelli sono codice non banale |
| Esecuzione di test, lint e build | Nessun modello (script) | Zero token |
| Lettura dei log, prima analisi dei fallimenti, controllo delle traduzioni, riepiloghi | Haiku | Compiti meccanici |
| Sblocco dopo troppi cicli falliti | Opus, una sola volta per blocco | Serve un ragionamento più profondo solo quando Sonnet non ne esce |

  - Modello dei subagent impostato nel campo `model` della loro definizione (`.claude/agents/*.md`); script headless con `claude -p --model sonnet --fallback-model haiku`.
  - Con il Pro il limite davvero stringente è quello settimanale: lo script deve saper attendere anche giorni, non solo il reset delle 5 ore.
- **Preparazione su GitHub, una sola volta, prima del lancio:**
  - creare un repository vuoto;
  - `gh auth login` sulla macchina che esegue lo script;
  - GitHub Pages attivato con sorgente Actions.

## Requisiti non funzionali
- **Accessibilità:** avviso per la fotosensibilità, opzione "riduci glitch", testi sempre leggibili, suggerimenti progressivi.
- **Performance:** 60 fps stabili su un desktop medio; bundle leggero.
- **Compatibilità:** ultime versioni desktop di Chrome, Firefox e Safari.
- **Privacy:** nessun server, nessun tracciamento, dati solo in locale.
- **Localizzazione:** IT/EN completi, verificati automaticamente.

## Criticità e rischi
| Rischio | Mitigazione |
|---|---|
| Un inizio volutamente mediocre fa chiudere la pagina | Colpo di scena entro 2 minuti; glitch nella schermata iniziale |
| I giocatori non sanno usare la console | La console è solo una scorciatoia; la soluzione principale è nel gioco |
| Ridimensionare la finestra su schermi piccoli | Limiti ragionevoli, controllo della dimensione minima, alternativa se lo schermo non basta |
| La scheda viene chiusa per sbaglio prima del finale | Il gioco risulta finito solo se la scheda viene chiusa durante il livello 10; i suggerimenti spiegano cosa fare |
| Popup bloccati e comportamenti diversi tra browser | Seconda scheda aperta solo con un clic dell'utente; test end-to-end su tre motori |
| I giochi "meta" sono un genere già visto | Meccaniche che esistono solo nel browser e una storia che commuove, non solo trovate |
| Un agente può verificare che il gioco funzioni, non che sia divertente | Design, testi e momenti chiave fissati nel piano; bot risolutori e limiti misurabili |
| Cicli infiniti di review o blocchi degli agenti | Massimo di iterazioni, soluzioni di ripiego, registro delle decisioni |
| Limiti d'uso del Pro | Script che riparte da solo, stato su file, commit a ogni fase, agenti uno alla volta |
| Effetti glitch e fotosensibilità | Avviso all'avvio e opzione "riduci glitch" |

## Decisioni prese
- Concept meta: il browser come meccanica (A), con la meccanica dei fantasmi di B nel livello 7.
- Portfolio + pubblicazione; IT/EN selezionabili; solo desktop; 45-90 minuti.
- Tono: ironico all'inizio, commovente alla fine.
- Storia, personaggi e scaletta dei 10 livelli come descritti sopra.
- Il gioco finisce chiudendo la scheda; finale permanente con reset nascosto.
- Tutte le funzionalità trasversali proposte sono accettate.
- Stack: TypeScript + Vite + Phaser 4 + Vitest + Playwright.
- Hosting su GitHub Pages; itch.io come vetrina.
- Sviluppo interamente autonomo con Claude Code (solo Pro) tramite script che riparte da solo.
- Titolo provvisorio: *Sono ancora qui* / *Still Here*.
- Modelli: Opus per il piano, i mini-piani delle fasi difficili e lo sblocco; Sonnet per orchestrazione, implementazione, review e scrittura dei test; Haiku per i compiti meccanici; nessun modello per eseguire test, lint e build (vedi la tabella in "Sviluppo autonomo con agenti").

## Domande aperte
Nessuna da porre all'utente. L'utente ha dato **carta bianca** su tutti i punti seguenti, che vanno decisi e fissati per intero nel piano, perché gli agenti non potranno chiedere:
- I puzzle dettagliati di ogni livello (layout, soluzione, tempi) e i testi dei dialoghi IT/EN.
- Il contenuto delle note di Marco.
- Dopo quanto tempo arrivano i suggerimenti, e quanti livelli di aiuto ci sono.
- La dimensione minima della finestra supportata.
- Le versioni minime dei browser.
- Lo stile musicale ed effetti sonori.
- Licenza del codice (repository pubblico o privato).
- Testi e immagini della pagina itch.io.

## Prossimo passo
Stesura del piano d'implementazione.
