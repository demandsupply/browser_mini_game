# GDD — *Sono ancora qui / Still Here*

Documento di game design **definitivo**. Fonte di verità per tutto il contenuto creativo, subordinata solo a `SINTESI.md`.
Gli agenti **realizzano** quanto scritto qui: non inventano testi, livelli, personaggi o regole. Dove il GDD tace su un dettaglio puramente tecnico, l'agente sceglie la soluzione più semplice e la annota in `docs/DECISIONI.md`.

I testi nei blocchi ` ```testi ` sono **definitivi** e vengono estratti automaticamente da `scripts/estrai-testi.mjs` (vedi §2). Non vanno riscritti a mano nei JSON: si rigenerano.

---

## Indice
1. Convenzioni generali
2. Formato dei testi e chiavi di traduzione
3. Personaggi
4. Direzione visiva
5. Audio
6. Interfaccia, menu, impostazioni, onboarding
7. Sistemi trasversali (salvataggio, suggerimenti, schede multiple, casi limite comuni)
8. Livelli 1-10
9. Note di Marco e messaggi in console
10. Finale e post-partita
11. Testi della pagina itch.io e del README

---

## 1. Convenzioni generali

### 1.1 Unità e coordinate
- **Risoluzione logica del canvas:** 512 × 288 px (16:9). Un **tile** = 16 × 16 px logici → griglia di schermo 32 × 18 tile.
- **Coordinate:** origine in alto a sinistra, x verso destra, y verso il basso. "Riga r, colonna c" di una mappa = tile con angolo in alto a sinistra in (c·16, r·16).
- **Stage:** il gioco vive dentro un riquadro DOM chiamato *stage* di **1024 × 640 px CSS logici**, scalato in modo uniforme per stare nella finestra (vedi §4.6). Il canvas occupa la zona (0, 56)–(1024, 632) dello stage, cioè il canvas logico 512 × 288 è mostrato a 2× (1024 × 576).
- **Passo di simulazione:** fisso a 60 tick al secondo (1 tick = 1/60 s). Tutti i tempi di gioco in questo documento in "s" si convertono in tick moltiplicando per 60 e arrotondando.
- **Finestra:** "larghezza della finestra" = `window.innerWidth` in px CSS; "altezza" = `window.innerHeight`.

### 1.2 Fisica del platform (valori definitivi, in px logici)
| Parametro | Valore |
|---|---|
| Gravità | 1400 px/s² |
| Velocità orizzontale massima | 110 px/s |
| Accelerazione a terra | 1100 px/s² (decelerazione a terra 1600 px/s²) |
| Controllo in aria | 70% dell'accelerazione a terra |
| Velocità iniziale del salto | −420 px/s (altezza massima ≈ 59,5 px ≈ 3,7 tile con l'integratore indicato sotto) |
| Salto variabile | se il tasto salto viene rilasciato mentre vy < −150, vy = −150 |
| Velocità massima di caduta | 420 px/s |
| Coyote time | 6 tick |
| Buffer del salto | 6 tick |
| Hitbox di Pip | 10 × 15 px (lo sprite è 12 × 16; hitbox centrata in x, allineata ai piedi) |

**Integratore obbligatorio:** Eulero semi-implicito a passo fisso dt = 1/60 s: prima `v += a·dt` (con i limiti di velocità), poi `x += v·dt`. Con questo integratore: salto massimo ≈ 59,5 px; 60 tick di corsa da fermo ≈ 105 px.

Conseguenze per il level design: dislivelli **≤ 3 tile** sono superabili, dislivelli di **4 tile o più** non lo sono; buchi orizzontali **≤ 3 tile** si saltano correndo, buchi di **6 tile o più** mai (4-5 tile dipendono dal coyote time: il level design non li usa come ostacoli insuperabili).

### 1.3 Controlli
| Azione | Tasti |
|---|---|
| Muovi | ← → oppure A D |
| Salta | Spazio, ↑, W, Z |
| Interagisci / entra | E, Invio, ↓ davanti a porte e tubi (nei tubi verso l'alto: ↑) |
| Pausa / menu | Esc |
| Mostra l'ultimo suggerimento | H |
| Nuovo ciclo (solo livello 7) | R |
| Avanza dialogo | Spazio, Invio, E, clic sul riquadro del dialogo |

I menu sono utilizzabili interamente con tastiera (Tab, frecce, Invio, Esc) e mouse.

### 1.4 Regole di scrittura
- **Italiano neutro rispetto al genere** per tutto ciò che si rivolge al giocatore: mai "sei stato/stata", "pronto/pronta", "solo/sola". Si riformula ("ce l'hai fatta", "sei qui", "quando vuoi"). Vale per tutti i testi IT, già rispettato nei testi definitivi.
- Il nome del giocatore compare come `{name}`. Altri segnaposto: `{code}` (codice di 4 cifre), `{n}` (numero), `{key}` (nome di un tasto). Nessun altro segnaposto è ammesso.
- Unica eccezione voluta: `l05.back.01` ("Sei tornato, {name}."), fissata alla lettera in `SINTESI.md`.
- Pip non usa mai emoji. I testi per il titolo della scheda usano solo lettere (anche accentate), cifre, punteggiatura ASCII, `·` e `♛`.

---

## 2. Formato dei testi e chiavi di traduzione

Tutti i testi visibili (dialoghi, interfaccia, suggerimenti, titoli della scheda, console, note) sono definiti in blocchi di codice con linguaggio `testi`. Formato rigido, una voce per gruppo di righe, voci separate da una riga vuota:

```
chiave.della.voce [parlante]
it: Testo italiano.
en: English text.
```

Regole (verificate da `scripts/estrai-testi.mjs`, che fallisce se una non è rispettata):
- La chiave segue l'espressione regolare `^[a-z][a-z0-9]*(\.[a-z0-9_]+)+$` ed è unica in tutto il documento.
- `[parlante]` è uno di: `pip`, `bullone`, `marco`, `sistema`, `ui`, `titolo`, `console`, `nota`, `sito`, `codice`.
  - `sistema` = messaggi "del gioco" o finte finestre di sistema; `titolo` = testi per `document.title`; `nota` = corpo delle note di Marco; `sito` = testi del finto sito del 2006; `codice` = commenti nel codice sorgente del livello 8.
- Ogni voce ha esattamente una riga `it:` e una riga `en:`, non vuote, con gli stessi segnaposto.
- Una sequenza `\n` nel testo è un a capo.
- Il testo va dal primo carattere dopo `it: ` / `en: ` a fine riga, spazi finali esclusi. Non si usano virgolette di delimitazione.

L'estrattore produce `src/i18n/it.json`, `src/i18n/en.json` (oggetto piatto chiave → testo) e `src/i18n/keys.ts` (tipo unione di tutte le chiavi e mappa chiave → parlante). Un test verifica che i JSON coincidano con il GDD.

**Ordine dei dialoghi:** le voci di una stessa scena si mostrano nell'ordine in cui compaiono nel blocco, salvo diversa indicazione. Le chiavi terminano con un numero di due cifre (`.01`, `.02`…) proprio per rendere esplicito l'ordine.

---

## 3. Personaggi

### 3.1 Pip
- **Chi è:** il protagonista di *Super Jumpy Quest*, platform amatoriale scritto da Marco nel 2006. Da vent'anni ripete il livello 1, l'unico finito. Ha raccolto milioni di monete e non sa cosa farci. Vuole vedere cosa c'è "fuori".
- **Personalità:** curioso, entusiasta, ingenuo ma sveglio. Ironico sui cliché dei videogiochi nei livelli 1-4; malinconico quando parla dei cicli (5-7); affettuoso e grato alla fine (8-10). Non si lamenta mai del giocatore. Ha paura, ma la dice.
- **Modo di parlare:** frasi brevi, molte domande, puntini di sospensione quando è colpito. Usa il nome del giocatore spesso ma non a ogni battuta (al massimo una volta ogni tre battute). Non usa parolacce, né gergo tecnico finché non lo impara (dal livello 8 storpia scherzosamente i termini: "la gravità è una *variabile*? Ci credo che cadevo sempre").
- **Aspetto:** creatura a forma di uovo, gialla, con due grandi occhi e una sciarpa color acqua. Sprite **12 × 16 px**, rivolto a destra (a sinistra = specchiato).

Palette di Pip:
| Car. | Colore | Uso |
|---|---|---|
| `.` | trasparente | |
| `o` | `#2b1d0e` | contorno |
| `y` | `#ffd23f` | corpo |
| `Y` | `#e0a526` | ombra del corpo |
| `w` | `#ffffff` | bianco degli occhi |
| `k` | `#1a1a1a` | pupille |
| `p` | `#ff8fa3` | guance |
| `s` | `#2ec4b6` | sciarpa |
| `S` | `#1b8a80` | ombra della sciarpa |
| `f` | `#7a4a2a` | piedi |

Fotogramma base `pip_idle_0` (12 × 16):
```
....oooo....
..ooyyyyoo..
.oyyyyyyyyo.
.oyyywwywwo.
oyyyywkywkyo
oyyyywkywkyo
oyyypyyyyypo
oyyyyyyooyyo
osssssssssso
oSSSSSSSSSSo
osyyyyyyyyyo
sSyyyyyyyyYo
.oyyyyyyyYYo
.oYyyyyyyYo.
..oooooooo..
..fff..fff..
```

Animazioni (tutti i fotogrammi derivano dal base con le modifiche indicate; righe numerate da 0):
| Animazione | Fotogrammi | Velocità | Modifiche |
|---|---|---|---|
| `idle` | 2 | 2 fps, ciclo | f1: righe 0-14 spostate in basso di 1 px (riga 0 vuota), riga 15 invariata |
| `walk` | 4 | 10 fps, ciclo | riga 15: f0 `..fff..fff..`, f1 `...ff.fff...`, f2 `..fff..fff..`, f3 `.fff...ff...`; in f1 e f3 le righe 10-11 diventano `ssyyyyyyyyyo` e `SSyyyyyyyyYo` (la sciarpa sventola) |
| `jump` | 1 | — | riga 15 `...ff..ff...`; riga 5 `oyyyywwywwyo` (pupille solo sulla riga 4: guarda in alto) |
| `fall` | 1 | — | riga 15 `..f......f..`; riga 4 `oyyyywwywwyo` (pupille solo sulla riga 5: guarda in basso) |
| `look` (guarda il giocatore) | 2 | 4 fps, ciclo | occhi frontali e grandi: riga 3 `.oywwwyywwwo`, riga 4 `oyywkwyywkwo`, riga 5 `oyywwwyywwwo`; f1 uguale a f0 ma riga 6 `oyyyyyyyyyyo` (senza guance) |
| `sad` | 1 | — | riga 3 `.oyyyyyyyyyo`, riga 4 `oyyyyoyyyoyo` (palpebre), riga 5 `oyyyywkywkyo` |
| `wave` (saluto) | 2 | 3 fps, ciclo | f0: cella (riga 5, colonna 11) = `y`; f1: cella (riga 3, colonna 11) = `y` e cella (riga 5, colonna 11) = `o` |
| `hurt` | 1 | — | tutto il fotogramma base colorato `#ffffff` per 4 tick, poi base per 4 tick, ×3 (in "riduci glitch": nessun lampeggio, solo spinta all'indietro) |

Ogni fotogramma resta 12 × 16; le righe non citate sono quelle del fotogramma base.

**Pip fantasma** (livelli 7 e 9): stesso sprite, colorato tutto `#9be7ff`, alpha 0,45. **Pip antenati** (livello 7): `#c8c8c8`, alpha 0,18.
**Faccia per la favicon:** righe 0-8 del fotogramma (12 × 9) centrate in una tela 16 × 16 (offset x 2, y 4), poi scalata a 32 × 32 senza smussatura. Variante "occhi chiusi": righe 4-5 sostituite da `oyyyyoyyyoyo` ripetuta.

### 3.2 Re Bullone
- **Chi è:** il boss finale progettato da Marco per il "livello finale" mai completato. Vive nel codice incompiuto `livello_finale.js`. Da vent'anni aspetta un eroe che non è mai arrivato, perché nessuno ha mai superato il livello 1.
- **Personalità:** pomposo, teatrale, ossessionato dal *Regolamento* e dal proprio ruolo ("un boss deve essere sconfitto, è nel regolamento"). Comico nelle prime apparizioni (livelli 3-4), poi stanco e solo (6-7), infine sollevato. Non viene sconfitto: capisce e si fa da parte.
- **Modo di parlare:** plurale maiestatico ("Noi, Re Bullone"), lessico aulico e un po' antiquato ("suddito", "codesto", "giammai"), esclamazioni con "Per mille bulloni!". In EN: royal "We", archaic flavour ("thou" no; "hither", "henceforth", "By a thousand bolts!").
- **Aspetto:** un re fatto di metallo: la testa è la testa esagonale di un bullone, con baffi e occhi severi, corona d'oro, mantello rosso, gambe corte. Sprite **24 × 32 px**.

Palette di Re Bullone:
| Car. | Colore | Uso |
|---|---|---|
| `.` | trasparente | |
| `o` | `#1b1b24` | contorno |
| `g` | `#9aa5b1` | metallo |
| `G` | `#5f6b78` | metallo in ombra |
| `h` | `#d9e2ec` | riflesso |
| `c` | `#ffcc4d` | oro |
| `C` | `#c9922e` | oro in ombra |
| `r` | `#c0392b` | mantello |
| `R` | `#7d2219` | mantello in ombra |
| `w` | `#ffffff` | occhi |
| `k` | `#111111` | pupille |
| `m` | `#3b2a20` | baffi |

Fotogramma base `bullone_idle_0` (24 × 32):
```
......c....cc....c......
......cc..cCCc..cc......
......cccccccccccc......
......CCCCCCCCCCCC......
....oooooooooooooooo....
...ohhhhhhhhhhhhhhggo...
..ohgggggggggggggggGGo..
..ohggwwwggggggwwwgGGo..
.ohgggwkwggggggwkwggGGo.
.ohgggwwwggggggwwwggGGo.
.ohggggggggggggggggggGo.
.ohgggmmmmmmmmmmmmgggGo.
.ohggmmmggggggggmmmggGo.
..ohgggggggggggggggGGo..
..ohhgggggggggggggGGGo..
...oooooooooooooooooo...
....rrrooooooooooorrr...
...rrrrogggggggggorrrr..
..rrrrroghgggggGgorrrrr.
..rrrrroghgggggGgorrrrr.
.rrrrrroggccccgGgorrrrrR
.rrrrrrogggccggGgorrrrRR
.rrrrrroghgggggGgorrrRRR
.rrrrrroghgggggGgorrRRRR
.RrrrrroggggggggGorRRRRR
.RRrrrrooooooooooorRRRRR
.RRRrrrr.ogGo.oGgo.RRRRR
.RRRRrr..ogGo.oGgo..RRRR
..RRRR...ogGo.oGgo...RR.
........oogGo.oGgoo.....
........ooooo.ooooo.....
........................
```
Animazioni:
| Animazione | Fotogrammi | Velocità | Modifiche |
|---|---|---|---|
| `idle` | 2 | 1,5 fps | f1: righe 0-3 (corona) spostate in alto di 1 px (riga 0 si perde, riga 3 duplicata come `......cccccccccccc......`) |
| `talk` | 2 | 6 fps durante le battute | f1: riga 12 `.ohggmmmgkkkkggmmmgggGo.` (bocca aperta sotto i baffi) |
| `throw` | 3 | 8 fps, una volta | f0 base; f1 le celle delle righe 17-19, colonne 19-23, spostate in alto di 3 px (braccio alzato); f2 come f1 più il proiettile 8 × 8 disegnato con angolo in alto a sinistra in (16, −6) rispetto allo sprite |
| `angry` | 1 | — | riga 6 `..ohggooogggggggooogGo..` (sopracciglia); riga 8 `.ohgggwwkggggggkwwggGGo.` (pupille verso il centro) |
| `tired` | 1 | — | riga 7 `..ohgggggggggggggggGGo..`; riga 8 `.ohgggoooggggggoooggGGo.` (occhi socchiusi) |
| `bow` (inchino) | 3 | 4 fps, una volta | sprite ruotato in avanti di 0°, 15°, 30° attorno al centro dei piedi (rotazione Phaser, non ridisegno) |

Ogni fotogramma resta 24 × 32; le righe non citate sono quelle del fotogramma base.

**Proiettile "bullone"** 8 × 8: esagono `#9aa5b1` con contorno `#1b1b24` e un punto centrale `#5f6b78`; ruota di 90° ogni 6 tick.

### 3.3 Marco
- **Chi è:** lo sviluppatore. Nato nel 1991, nel 2006 a 15 anni scrive *Super Jumpy Quest* e lo pubblica sul suo sito personale e su un forum. Il contatore segna 3 visite, due sono sue. Promette il livello 2, non lo finisce mai, abbandona il progetto convinto che non importasse a nessuno. Oggi (2026) ha 35 anni, fa lo sviluppatore per lavoro, e qualche settimana fa ha riaperto il vecchio codice senza cambiarlo: ha solo aggiunto un ultimo commento.
- **Ruolo:** non compare mai di persona. Emerge da: note di Marco nei livelli (§9.1), commenti nel codice del livello 8, guestbook del sito (livello 2), messaggi in console (§9.2), ultimo messaggio dopo il finale (§10).
- **Voce:** a 15 anni scrive di corsa, tutto minuscolo, punti esclamativi multipli, entusiasmo e insicurezza ("ok questo livello spacca!!!", "forse non lo gioca nessuno ma vabbè"). Da adulto (solo l'ultimo commento e l'ultimo messaggio) scrive pulito, con calma, frasi brevi.
- **Ritratto** (autoritratto pixel art fatto da Marco a 15 anni, mostrato nel livello 8 e nella nota finale) **16 × 16 px**:

| Car. | Colore |
|---|---|
| `.` | trasparente |
| `k` | `#2a1e17` capelli |
| `s` | `#f1c27d` pelle |
| `o` | `#222222` montatura degli occhiali |
| `b` | `#9ad1ff` lente |
| `w` | `#ffffff` riflesso |
| `m` | `#b5523b` bocca |
| `t` | `#3a86ff` maglietta a righe |
| `T` | `#ffffff` riga della maglietta |

```
....kkkkkkk.....
...kkkkkkkkkk...
..kkkkkkkkkkkk..
..kksssssssskk..
..ksooosooooks..
..ksobwsowbosk..
..ksooosoooosk..
...sssssssssss..
...sssssmsssss..
....ssmmmmsss...
.....sssssss....
...tTtTtTtTtT...
..TtTtTtTtTtTt..
.tTtTtTtTtTtTtT.
.TtTtTtTtTtTtTt.
.tTtTtTtTtTtTtT.
```

### 3.4 Blobbo (nemico generico del livello 1)
Cubo di gelatina viola arrabbiato, **12 × 10 px**. Cammina avanti e indietro a 30 px/s, inverte direzione contro muri e bordi delle piattaforme. Pip lo schiaccia saltandoci sopra (rimbalzo vy = −260); se lo tocca di lato, Pip torna all'ultimo checkpoint. Animazione `walk` 2 fotogrammi a 4 fps (f1: riga 9 `..oooooooo..` e riga 8 rientrata di 1 px per lato); `squashed`: sprite schiacciato a metà altezza per 30 tick, poi scompare.

| Car. | Colore |
|---|---|
| `o` | `#2d0a3a` |
| `m` | `#9b5de5` |
| `M` | `#6a3aa8` |
| `k` | `#1a1a1a` |
| `w` | `#ffffff` |

```
............
..oooooooo..
.ommmmmmmmo.
omkkmmmmkkmo
ommwkmmkwmmo
ommwwmmwwmmo
ommmmmmmmmmo
omMmmooommMo
oMMMMMMMMMMo
.oooooooooo.
```

### 3.5 Oggetti e tile generati da codice
Tutti disegnati su tela con primitive (rettangoli pieni, pixel singoli), nessun file esterno.

| Oggetto | Dimensioni | Descrizione per il disegno |
|---|---|---|
| Terreno `#` | 16 × 16 | Se la cella sopra è vuota: righe 0-3 erba (`#3cb043`, con pixel `#2a8a32` alle colonne 2, 7, 11, 14 della riga 3), righe 4-15 terra `#8b5a2b` con puntini `#5e3b1a` 2×2 nelle posizioni (3,7), (10,5), (6,12), (13,11). Altrimenti tutta terra. |
| Mattone `=` | 16 × 16 | Fondo `#f4a261`, linee di malta `#9c5b2e` 1 px: orizzontali alle righe 0 e 8; verticali alla colonna 0 (righe 0-7) e alla colonna 8 (righe 8-15). |
| Blocco moneta `?` | 16 × 16 | Fondo `#ffcc4d`, bordo 1 px `#9c6b00`, punto interrogativo `#ffffff` disegnato con pixel (forma a 5 × 7 centrata). Usato: fondo `#8a6d3b` senza simbolo. |
| Piattaforma `-` | 16 × 6 | Asse di legno `#c68642` con bordo superiore `#e0a96d`, alta 6 px, allineata in cima alla cella. Attraversabile dal basso. |
| Moneta `o` | 8 × 8 | Cerchio `#ffd700` con bordo `#b8860b`, ruota schiacciandosi in x: 4 fotogrammi a 8 fps (larghezza 8, 6, 2, 6). Centrata nella cella. |
| Bandiera `F` | 16 × 112 | Asta `#dddddd` larga 2 px alta 96 px dalla cella `F` verso l'alto, pallina `#ffd700` 4 × 4 in cima, drappo triangolare `#e63946` 12 × 10 che ondeggia (2 fotogrammi, 3 fps). |
| Checkpoint `C` | 16 × 16 | Paletto `#dddddd` 2 × 12 con bandierina `#2ec4b6` 6 × 4; diventa `#ffd23f` quando attivato. |
| Nota di Marco `N` | 10 × 12 | Foglio `#fdf6e3` con angolo piegato `#e8dcc0`, 3 righe `#8a8a8a` di testo finto; fluttua ±1 px (periodo 2 s). |
| Porta `D` | 16 × 32 | Occupa la cella indicata e quella sopra. Cornice `#3d2b1f`, ante `#7a5230`; aperta = interno `#000000`. |
| Porta chiusa a chiave `L` | 16 × 32 | Come la porta, con lucchetto `#ffcc4d` 6 × 6 al centro. |
| Chiave `k` | 12 × 6 | `#ffcc4d`, anello 6 × 6 + asta 6 × 2 con due denti. Fluttua. |
| Cancello `G` | 16 × 16 per cella | Sbarre verticali `#5f6b78` larghe 2 px ogni 4 px su fondo trasparente; traversa orizzontale in cima. |
| Tubo `U` | 16 × 16 per cella | Tubo verticale verde petrolio `#1b8a80` con bordi `#0d4f49`, imboccatura in basso più larga (2 px per lato). Non solido. |
| Tastierino `K` | 12 × 16 | Scatola `#3a3a46` con 3×3 tasti `#c8c8c8` 2 × 2 e uno schermo `#7fdbca` 8 × 3. |
| Pedana `a`/`b` (liv. 7) | 16 × 4 | `#7a7a8c`; premuta: alta 2 px e `#2ec4b6`. |
| Cartello `S` | 16 × 16 | Palo `#7a4a2a` e tavola `#c68642` 14 × 8 con tre righe `#5e3b1a`. Avvicinandosi mostra il testo in un fumetto (vedi livello). |
| Tile che crolla `x` | 16 × 16 | Mattone con crepe `#5e3b1a`. |
| Ponte timido `b` / cancello timido (liv. 6) | come `-` / `G` | Con un occhio chiuso disegnato al centro (`#1a1a1a`, arco 6 × 2). |
| Nuvola | 32 × 16 | Sfondo del livello 1: tre cerchi `#ffffff` sovrapposti. Parallasse 0,3. |

---

## 4. Direzione visiva

### 4.1 Principio
Si parte da una pixel art volutamente generica, da "giochino gratis anni 2000", che si deteriora man mano che Pip prende coscienza. Il deterioramento racconta la storia: non è decorazione casuale.

### 4.2 Palette per fase
| Fase | Livelli | Sfondo | Terreno / superfici | Accenti | Note |
|---|---|---|---|---|---|
| A — "Giochino 2000" | menu, 1 | cielo `#6ec6ff` | erba `#3cb043`, terra `#8b5a2b` | oro `#ffd700`, rosso `#e63946` | Saturazione piena |
| B — "Crepe" | 2, 3, 4 | cielo `#7fb8d9` | come A con saturazione 85% | magenta `#ff2bd6`, ciano `#00f0ff` (solo nei glitch) | Il sito del 2006 ha i suoi colori (§8.2) |
| C — "Memoria" | 5, 6, 7 | crepuscolo `#4a4e69` | erba `#6b705c`, terra `#3d3a33` | rosa cenere `#c9ada7`, ciano `#22d3ee` | Desaturazione progressiva |
| D — "Sorgente" | 8 | `#0b0f14` | testo del codice `#d6deeb` | parole chiave `#ff6b8b`, stringhe `#ffd580`, numeri `#7fdbca`, commenti `#637777` | Monospazio, tutto testo |
| E — "Corona" | 9 | `#1a0f14` | pavimento `#3b1f2b`, mattoni `#5a2d3c` | oro `#ffcc4d`, metallo `#9aa5b1`, magenta `#ff2bd6` | Massimo deterioramento |
| F — "Bianco" | 10 | `#f4f1ea` | linea del pavimento `#c8c3b8` | nessuno | Pip desaturato del 30% |
| G — "Vuoto" | post-partita | come A in scala di grigi (luminanza) | | | Nessun personaggio |

La palette si applica ricolorando le texture generate (mappa colore → colore per fase) oppure con il filtro `ColorMatrix` di Phaser; l'implementatore sceglie, purché lo screenshot di riferimento rispetti i colori di sfondo indicati (tolleranza ΔE ≤ 10 sul pixel campione, vedi PIANO §verifica visiva).

### 4.3 Effetti di deterioramento
Tutti gli effetti sono pilotati da un unico modulo `GlitchDirector` (logica pura, testata) che a ogni tick calcola, a partire da livello, intensità e impostazioni, quali effetti attivare. Il rendering li applica con i filtri di Phaser 4 (`ColorMatrix`, `Displacement`, `Blocky`, `Quantize`, `Vignette`, `Barrel`) o con oggetti di gioco dedicati; nel renderer Canvas (senza WebGL) gli effetti a filtro sono sostituiti da filtri CSS sul canvas (`saturate()`, `hue-rotate()`) e gli altri restano.

| Effetto | Descrizione | Parametri |
|---|---|---|
| `jitter` | Sposta il canvas (o la camera) di ±1-2 px logici in x per 2 tick | frequenza (eventi/min), ampiezza px |
| `chroma` | Aberrazione cromatica: copia rossa e ciano sfalsate in x | offset px (0-3) |
| `bleed` | I colori "sbavano": desaturazione + leggero spostamento di tinta | saturazione (1 → 0,4), hue (0-25°) |
| `scanline` | Una banda orizzontale alta 4-12 px si sposta di 4-16 px in x per 3 tick | frequenza, altezza max |
| `blocks` | 1-4 rettangoli dello schermo (8-48 px) copiati e sfalsati per 4 tick | frequenza, numero max |
| `quantize` | Riduzione dei colori | livelli per canale (32 → 6) |
| `vignette` | Bordo scuro | forza (0-0,6) |
| `frame-crack` | Crepe sul bordo del canvas (DOM, §8.2) | stato: intatto / crepato / rotto |
| `flash` | Lampo a tutto schermo bianco o magenta, 2 tick | **mai più di 3 al secondo, mai in "riduci glitch"** |
| `ghost-trail` | Scia di 3 copie di Pip a alpha 0,3/0,2/0,1 | solo livelli 7 e 9 |

Intensità per livello (0 = niente, 1 = massimo):
| Livello | Intensità | Effetti attivi e valori |
|---|---|---|
| Menu | 0,02 | solo il glitch quasi impercettibile della schermata iniziale (§6.3) |
| 1 | 0,00 → 0,15 | nessun effetto fino alla bandiera; dopo la bandiera: `jitter` 1 evento, `chroma` 1 px per 20 tick nel momento in cui Pip si gira |
| 2 | 0,15 | `frame-crack`; `jitter` 2/min ampiezza 1; `chroma` 1 px costante sul canvas rotto |
| 3 | 0,25 | `bleed` sat 0,9 hue 5°; `scanline` 3/min alt. 6; `jitter` 3/min |
| 4 | 0,30 | come 3 + `chroma` 1 px durante i ridimensionamenti |
| 5 | 0,45 | `bleed` sat 0,75 hue 10°; `scanline` 5/min; `blocks` 2/min max 1; `vignette` 0,2 |
| 6 | 0,55 | come 5 + `quantize` 16 livelli |
| 7 | 0,70 | `bleed` sat 0,6 hue 18°; `scanline` 8/min alt. 10; `blocks` 6/min max 3; `quantize` 10; `vignette` 0,35; `ghost-trail`; `flash` magenta 1 ogni 20 s |
| 8 | 0,60 | palette D; `scanline` 4/min; `jitter` 2/min; niente `bleed` |
| 9 | 0,90 | `bleed` sat 0,5 hue 25°; `scanline` 10/min alt. 12; `blocks` 8/min max 4; `quantize` 8; `chroma` 2 px; `vignette` 0,45; `flash` 1 ogni 15 s; dopo che Re Bullone si fa da parte l'intensità scende a 0,3 in 4 s |
| 10 | 0,10 | solo `vignette` 0,1 e un `jitter` all'arrivo; il resto è calma |
| Post-partita | 0,00 | nessun effetto |

**"Riduci glitch"** (impostazione, §6.4): intensità limitata a 0,15; `flash`, `blocks` e `jitter` disattivati; `scanline` al massimo 1/min; `chroma` al massimo 1 px; `bleed` e `quantize` restano (non sono lampeggianti). La storia resta comprensibile perché i cambi di palette rimangono.
**Regola fotosensibilità assoluta** (anche senza "riduci glitch"): nessuna area più grande del 25% dello schermo può cambiare luminosità di più del 20% per più di 3 volte in un secondo. Il `GlitchDirector` ha un limitatore che scarta gli eventi oltre il limite; un test unitario lo verifica simulando 10 minuti per ogni livello.

### 4.4 Font
| Uso | Font | Licenza | Fonte |
|---|---|---|---|
| Titoli, logo, HUD | **Press Start 2P** | SIL Open Font License 1.1 | pacchetto npm `@fontsource/press-start-2p` (originale: Google Fonts, CodeMan38) |
| Dialoghi, menu, note, codice del livello 8 | **VT323** | SIL Open Font License 1.1 | pacchetto npm `@fontsource/vt323` (originale: Google Fonts, Peter Hull) |

Si importano solo i sottoinsiemi `latin` e `latin-ext` (accenti italiani). I font si caricano con `document.fonts.load` prima di creare qualsiasi testo Phaser. Le licenze OFL vanno copiate in `public/licenses/`. Dimensioni: dialoghi 22 px CSS (stage), menu 20 px, titoli Press Start 2P 16 px, codice livello 8 VT323 a 16 px logici (cella 8 × 16).

### 4.5 Il sito del 2006 (pagina HTML attorno al canvas)
Il canvas è "incastonato" nel vecchio sito personale di Marco. Il sito è sempre presente (dietro e attorno al canvas), ma diventa protagonista solo nel livello 2.
- Sfondo della pagina (`body`): motivo a scacchi 8 × 8 `#000080`/`#00006a` generato in CSS (`repeating-conic-gradient`).
- Intestazione dello stage (y 0-56): fascia `#c0c0c0` con bordo "3D" (2 px `#ffffff` sopra/sinistra, `#808080` sotto/destra); testo `sito.header` in Press Start 2P 16 px `#000080`, allineato a sinistra con margine 16 px; a destra, `sito.counter_small` in VT323 18 px.
- Piè di pagina dello stage (y 632-640): non visibile nei livelli normali. Nel livello 2 il piè di pagina è l'elemento E0 (y 624-640), che si sovrappone al bordo inferiore del canvas rimpicciolito.
- Gli altri elementi del sito sono descritti nel livello 2 (§8.2).

### 4.6 Stage, canvas e scala
- Scala dello stage `s = min(innerWidth / 1024, innerHeight / 640)`, limitata all'intervallo **[0,75; 2]**, applicata con `transform: scale(s)` allo stage centrato nella finestra.
- Il canvas Phaser ha dimensione interna 512 × 288 e dimensione CSS 1024 × 576 nello stage; `image-rendering: pixelated`, `pixelArt: true` in Phaser.
- **Finestra minima supportata:** 768 × 480 px CSS (cioè s ≥ 0,75). Sotto questa soglia compare l'overlay "Finestra troppo piccola" (§7.5) e il gioco va in pausa. Eccezione: nei livelli 4 e 9 (prova 3) la larghezza minima è 480 px.
- **Livello 4 e prova 3 del livello 9:** lo stage passa in modalità "larghezza libera" (§8.4).

---

## 5. Audio

Tutto generato con Web Audio (`AudioContext`, `OscillatorNode`, `GainNode`, `BiquadFilterNode`, buffer di rumore generato da codice). Nessun file audio. L'audio parte solo dopo il primo gesto dell'utente (clic o tasto nella schermata della lingua), come richiesto dai browser.

### 5.1 Mix e impostazioni
- Bus: `master` → `music` (default 0,5) e `sfx` (default 0,7). Volumi regolabili 0-100% in passi del 10%. Muto con il tasto M e nel menu.
- Quando la scheda è nascosta (`visibilitychange`), `master` sfuma a 0 in 0,3 s; torna al valore in 0,3 s quando ritorna visibile. Eccezione: livello 6, dove la musica continua (le schede si parlano anche col suono: non serve, ma non deve "tagliare").
- Limiter: `DynamicsCompressorNode` sul master (threshold −10 dB, ratio 12).

### 5.2 Strumenti (sintesi)
| Nome | Sintesi |
|---|---|
| `square` | Oscillatore `square`, inviluppo A 5 ms, D 80 ms, S 0,6, R 60 ms, gain 0,18 |
| `triangle` | Oscillatore `triangle`, A 5 ms, D 0, S 1, R 40 ms, gain 0,3 |
| `noise` | Buffer di rumore bianco 1 s generato con l'RNG con seme fisso 1; passa-alto 1000 Hz per il charleston, passa-basso 200 Hz per la cassa; A 1 ms, D 50 ms, S 0, gain 0,25 |
| `pad` | Due `sawtooth` scordati di ±7 cent, passa-basso 900 Hz, A 400 ms, R 800 ms, gain 0,08 |
| `bell` (carillon) | `sine` + `sine` a 2× frequenza con gain 0,3; A 2 ms, D 600 ms, S 0, gain 0,2 |
| `piano` | `triangle` + `sine` un'ottava sopra (gain 0,2), A 3 ms, D 400 ms, S 0,25, R 300 ms, gain 0,22 |

### 5.3 Notazione dei temi
Note in notazione scientifica (C4 = 261,63 Hz, A4 = 440 Hz, temperamento equabile); alterazioni dopo la lettera: `#` diesis, `b` bemolle (es. `F#4`, `Bb1`). Durate: `s` sedicesimo (0,25 battiti), `e` ottavo (0,5), `q` quarto (1), `h` metà (2), `w` intero (4), `t` terzina di ottavo (1/3); `.` dopo la durata = puntata (×1,5); `r` = pausa. Accordo: note unite da `+` con un'unica durata in fondo (es. `F3+A3+C4h`). Ogni voce di un tema (melodia, basso, accordi, batteria) va in loop indipendentemente con la propria lunghezza. Esempio: `C5e` = Do5 ottavo; `re` = pausa di un ottavo. Le battute sono separate da `|`. Tutti i temi sono in 4/4 e girano in loop salvo diversa indicazione. Il sequencer pianifica le note con almeno 100 ms di anticipo sul clock dell'`AudioContext`.

### 5.4 Temi musicali
**T1 "Jumpy"** — menu e livello 1. 140 BPM, Do maggiore.
- Melodia (`square`):
  `C5e E5e G5e E5e C5e E5e G5e C6e | B5e G5e D5e G5e B5q A5q | A5e F5e C5e F5e A5e F5e C6e A5e | G5q E5q C5h | F5e A5e C6e A5e G5e E5e C5e E5e | D5e F5e A5e F5e G5q B4q | C5e E5e G5e C6e E6e C6e G5e E5e | C6h C5h`
- Basso (`triangle`):
  `C3q G3q C3q G3q | G2q D3q G2q D3q | F2q C3q F2q C3q | C3q G3q C3q G3q | F2q C3q F2q C3q | D3q A3q D3q A3q | C3q G3q C3q G3q | C3q G3q C3h`
- Batteria (`noise`): cassa sui quarti 1 e 3, charleston su ogni ottavo, rullante (rumore passa-banda 1800 Hz) sui quarti 2 e 4.
- Dopo la bandiera del livello 1: la musica rallenta a 0 BPM in 2 s abbassando il pitch di 12 semitoni (glide) e si ferma.

**T2 "Fuori"** — livelli 2-4. Stessa melodia di T1 a 110 BPM, con vibrato sul lead (LFO 5 Hz, profondità 8 cent nel livello 2, 15 nel 3, 25 nel 4). Basso uguale. Batteria solo charleston sui quarti. Nel livello 4, quando la finestra viene ridimensionata, il playback rate del lead segue per 0,5 s il rapporto larghezza nuova/vecchia (limitato a 0,8-1,25).

**T3 "Memoria"** — livelli 5-7. 80 BPM, La minore.
- Arpeggio (`triangle`, ottavi): accordi `Am | F | C | G` → note dell'accordo dal basso in su e ritorno (es. Am: `A3e C4e E4e A4e E4e C4e A3e C4e`).
- Lead (`bell`), frammenti di T1 in minore, solo nelle battute 3 e 4 di ogni giro di 8: `E5q C5q A4h | G4q B4q E5h`.
- Pad (`pad`) che tiene la tonica dell'accordo per tutta la battuta.
- Livello 7: ogni 4 battute una battuta viene ripetuta (effetto "disco incantato"); l'implementatore ripete la battuta corrente 1 volta ogni 4.

**T4 "Marco"** — livello 8. 72 BPM, Fa maggiore. Solo `piano`.
- Accordi (mano sinistra, 2 battute in loop): `F3+A3+C4h G3+B3+D4h | E3+G3+B3h A3+C4+E4h`.
- Melodia (mano destra): `A4q C5q D5q C5q | B4q G4q E4h | F4q A4q C5q A4q | E5h. re C5e`.

**T5 "Corona"** — livello 9. 120 BPM, Re minore, marcia.
- Basso (`square` un'ottava sotto, gain 0,12): ostinato `D2e D2e A2e D2e D2e D2e A2e F2e` ripetuto; ogni 4 battute `Bb1e Bb1e F2e Bb1e C2e C2e G2e C2e`.
- Lead (`square`): `D4q F4q A4q D5q | C5q. Bb4e A4h | G4q Bb4q D5q G5q | F5h E5h`.
- Batteria: cassa ogni quarto; ogni 2 battute, sul 4° quarto, tre colpi di rullante da una terzina (`t`) ciascuno.
- Quando Re Bullone si fa da parte: passa a Re maggiore (F → F#, Bb → B, C → C#) e a 90 BPM per 8 battute, poi sfuma in 4 s.

**T6 "Esci"** — livello 10. 60 BPM, Do maggiore. `pad` su `C | Am | F | G` (un accordo ogni 2 battute) e la melodia di T1 alla metà della velocità, suonata con `bell`, solo le battute 1-4. Quando il finale viene "armato" (§8.10) tutto sfuma a silenzio in 6 s.

**Post-partita:** silenzio. Aprendo il biglietto di Pip suonano una sola volta, con `bell`, le prime due battute di T1 a 70 BPM.

**Schermata iniziale:** T1 a volume 0,3, ma ogni 16 battute una sola nota del lead è stonata di +1 semitono (il glitch quasi impercettibile sonoro).

### 5.5 Effetti sonori
| Chiave | Quando | Sintesi |
|---|---|---|
| `sfx.jump` | salto | `square` 300 → 600 Hz in 120 ms (rampa esponenziale), gain 0,15 |
| `sfx.land` | atterraggio dopo caduta > 32 px | `noise` passa-basso 400 Hz, 40 ms |
| `sfx.coin` | moneta | `square` 988 Hz 60 ms poi 1319 Hz 250 ms con decadimento |
| `sfx.stomp` | schiacciare Blobbo | `triangle` 200 → 80 Hz 100 ms |
| `sfx.hurt` | colpito / caduto | `sawtooth` 400 → 100 Hz 300 ms, gain 0,12 |
| `sfx.blip.pip` | ogni 2 caratteri del dialogo di Pip | `square` 880 Hz 18 ms, pitch casuale ±50 cent (RNG con seme) |
| `sfx.blip.bullone` | ogni 2 caratteri di Re Bullone | `square` 196 Hz 30 ms + `triangle` 98 Hz |
| `sfx.blip.sistema` | ogni 3 caratteri dei messaggi di sistema | `noise` passa-alto 3000 Hz 8 ms |
| `sfx.type` | testo di Marco (note) | `noise` passa-banda 2500 Hz 12 ms per carattere, ogni carattere |
| `sfx.glitch` | eventi `blocks` e `scanline` | `noise` con bitcrush (campioni ripetuti a gruppi di 8) 80 ms, gain 0,1 |
| `sfx.door` | porta che si apre | `triangle` accordo C4+E4+G4 arpeggiato 40 ms tra le note, 300 ms |
| `sfx.locked` | porta chiusa | `square` 110 Hz due colpi da 60 ms |
| `sfx.key` | prendere la chiave | `bell` E6 + B6 |
| `sfx.beep` | tasto del tastierino | `sine` 1000 Hz 50 ms; codice giusto: 1000 → 1500 Hz; sbagliato: 200 Hz 200 ms |
| `sfx.whoosh` | passaggio di Pip tra canvas, titolo, schede | `noise` passa-banda con frequenza 300 → 3000 Hz in 400 ms |
| `sfx.crack` | crepa del canvas | `noise` 30 ms + `square` 60 Hz 50 ms, tre volte a 120 ms |
| `sfx.collapse` | tile che crolla | `noise` passa-basso 300 Hz 120 ms |
| `sfx.plate` | pedana premuta/rilasciata | `triangle` 440/330 Hz 60 ms |
| `sfx.toggle` | valore cambiato nel livello 8 | `square` 660 Hz 40 ms + 990 Hz 60 ms |
| `sfx.bolt` | lancio del bullone | `triangle` 600 → 300 Hz 150 ms |
| `sfx.reset_fail` | conto alla rovescia bloccato (liv. 9) | `square` 220 Hz 400 ms con vibrato 8 Hz |
| `sfx.ghost` | comparsa di un fantasma | `sine` 660 Hz con vibrato 6 Hz, 500 ms, gain 0,06 |
| `sfx.note` | aprire una nota di Marco | `bell` G5 |
| `sfx.ui` | movimento/conferma nei menu | `square` 1200 Hz 15 ms / 1600 Hz 30 ms |

---

## 6. Interfaccia, menu, impostazioni, onboarding

Tutta l'interfaccia (menu, impostazioni, avvisi, riquadro dei dialoghi, inserimento del nome, tastierino, note di Marco, overlay) è realizzata in **DOM** sopra lo stage, non in Phaser: testo nitido, accessibile da tastiera e da screen reader, verificabile da Playwright tramite attributi `data-testid` (elencati nel PIANO). Lo stile è quello di una finestra "anni 2000": riquadri `#c0c0c0` con bordo 3D, titolo blu `#000080` con testo bianco, testo VT323 20-22 px nero. Nei livelli 8-10 i riquadri dei dialoghi diventano scuri (`#0b0f14`, testo `#d6deeb`) per coerenza con la palette.

### 6.1 Flusso al primo avvio
1. **Controllo dispositivo.** Se `matchMedia('(pointer: fine)')` è falso e `matchMedia('(pointer: coarse)')` è vero, mostra la schermata "solo desktop" con il pulsante "Prova comunque" (che prosegue).
2. **Lingua.** Schermata con due grandi pulsanti "Italiano" ed "English"; il focus iniziale va su quello che corrisponde a `navigator.language` (inizia con `it` → Italiano, altrimenti English). Il clic sblocca l'audio.
3. **Avviso fotosensibilità.** Testo e due pulsanti: "Continua" e "Continua con glitch ridotti" (il secondo attiva l'impostazione). Si mostra al primo avvio e dopo ogni reset; si può rileggere dalle impostazioni.
4. **Schermata iniziale** (§6.3).

Agli avvii successivi si va direttamente alla schermata iniziale (lingua e avviso già confermati, salvati).

### 6.2 Riquadro dei dialoghi
- Posizione: in basso nello stage, x 64-960, y 488-616 (sopra il canvas). Nel livello 2 si sposta in alto a sinistra (x 24-536, y 64-192), dove non copre nessun elemento del sito.
- Mostra il nome del parlante (`ui.speaker.pip`, `ui.speaker.bullone`, ecc.) in un'etichetta e il testo con effetto macchina da scrivere: 40 caratteri/s (Pip, sistema), 28 caratteri/s (Re Bullone), 55 caratteri/s (Marco). Un tasto di avanzamento durante la scrittura completa subito la battuta; un secondo tasto passa alla successiva.
- Indicatore "▼" lampeggiante (1 Hz, non è un flash: area minuscola) quando la battuta è completa.
- Durante un dialogo il gioco è in pausa logica (Pip non si muove), salvo le battute marcate "in movimento" nei livelli (mostrate in un fumetto sopra Pip, senza bloccare).
- **Fumetto** (battute in movimento e suggerimenti): riquadro piccolo sopra la testa di Pip (o in alto nello stage se Pip non è visibile), max 2 righe, resta 4 s + 60 ms per carattere.
- Cambio lingua durante un dialogo: la battuta corrente viene riscritta subito nella nuova lingua, completa.

### 6.3 Schermata iniziale
- Canvas: cielo della fase A, nuvole che scorrono, Pip in `idle` al centro su una striscia d'erba, logo "SUPER JUMPY QUEST" (Press Start 2P 16 px logici, `#ffd23f` con contorno `#2b1d0e` 1 px) in alto.
- Titolo della scheda: `titolo.menu`. Favicon: moneta d'oro 16 × 16 generata da codice.
- Menu DOM: Nuova partita, Continua (solo se c'è un salvataggio in corso), Impostazioni, Crediti. Pulsante lingua sempre visibile in alto a destra (§6.5).
- **Glitch quasi impercettibile** (tutti con l'RNG con seme della sessione):
  - ogni 9-14 s (uniforme) Pip esegue `look` per 8 tick e torna `idle`;
  - ogni 45-60 s, per esattamente 2 tick, il logo mostra `ui.title.glitch` al posto di "SUPER JUMPY QUEST";
  - ogni 16 battute una nota della musica è stonata (§5.4).
  - Nessuno di questi è un lampeggio; restano attivi anche con "riduci glitch".
- **Nuova partita** con un salvataggio esistente chiede conferma (`ui.confirm.newgame`).
- **Continua** riprende dal livello e dal checkpoint salvati.
- **Crediti**: testo `ui.credits.body`.

### 6.4 Impostazioni e pausa
- **Esc** apre il menu di pausa: Riprendi, Impostazioni, Torna al titolo. Il gioco è in pausa logica.
- **Impostazioni:** Lingua (IT/EN), Riduci glitch (sì/no), Volume musica (0-100%), Volume effetti (0-100%), Muto (sì/no), Suggerimenti più rapidi (sì/no: dimezza i tempi dei suggerimenti), Rileggi l'avviso sulla fotosensibilità. Le modifiche si applicano e si salvano subito.
- Nel post-partita Esc apre solo: Lingua, Riduci glitch, Muto.

### 6.5 Pulsante lingua
Sempre visibile (anche durante i dialoghi e nel post-partita) in alto a destra nell'intestazione dello stage: "IT | EN" con la lingua attiva in grassetto. Un clic cambia lingua ovunque e subito: interfaccia, dialoghi, titolo della scheda, testi del sito, commenti del livello 8, console (i messaggi successivi).

### 6.6 HUD
- Livello 1: in alto a sinistra nel canvas `ui.hud.coins` con il numero di monete (2 cifre), Press Start 2P 8 px logici bianco con ombra nera.
- Livello 2: il contatore resta ma tremola (`jitter` locale).
- Dal livello 3 il contatore sparisce (Pip: battuta `l03.coins.01`).
- Nessuna vita, nessun timer, salvo il timer del ciclo nel livello 7.

### 6.7 Testi dell'interfaccia
```testi
ui.lang.title [ui]
it: Scegli la lingua
en: Choose your language

ui.lang.it [ui]
it: Italiano
en: Italiano

ui.lang.en [ui]
it: English
en: English

ui.lang.toggle_label [ui]
it: Cambia lingua
en: Change language

ui.mobile.title [ui]
it: Questo gioco è fatto per il computer
en: This game is made for computers

ui.mobile.body [ui]
it: Usa la finestra del browser, le schede e la tastiera. Su telefono e tablet molte cose non funzionano.
en: It uses the browser window, tabs and the keyboard. On phones and tablets many things will not work.

ui.mobile.continue [ui]
it: Prova comunque
en: Try anyway

ui.photo.title [ui]
it: Avviso per la fotosensibilità
en: Photosensitivity warning

ui.photo.body [ui]
it: Questo gioco contiene effetti visivi di disturbo (glitch), cambi improvvisi di colore e brevi lampi. Se soffri di epilessia fotosensibile o sei sensibile a questi effetti, scegli "Continua con glitch ridotti": i lampi vengono eliminati e gli effetti attenuati. Puoi cambiare idea in qualsiasi momento dalle impostazioni.
en: This game contains glitch effects, sudden colour changes and brief flashes. If you have photosensitive epilepsy or are sensitive to these effects, choose "Continue with reduced glitches": flashes are removed and effects are toned down. You can change this at any time in the settings.

ui.photo.continue [ui]
it: Continua
en: Continue

ui.photo.reduced [ui]
it: Continua con glitch ridotti
en: Continue with reduced glitches

ui.title.glitch [ui]
it: SONO ANCORA QUI
en: STILL HERE

ui.title.press [ui]
it: Premi INVIO
en: Press ENTER

ui.menu.new [ui]
it: Nuova partita
en: New game

ui.menu.continue [ui]
it: Continua
en: Continue

ui.menu.settings [ui]
it: Impostazioni
en: Settings

ui.menu.credits [ui]
it: Crediti
en: Credits

ui.menu.resume [ui]
it: Riprendi
en: Resume

ui.menu.totitle [ui]
it: Torna al titolo
en: Back to title

ui.menu.back [ui]
it: Indietro
en: Back

ui.confirm.newgame [ui]
it: C'è già una partita in corso. Ricominciare da capo?
en: There is already a game in progress. Start over?

ui.confirm.yes [ui]
it: Sì
en: Yes

ui.confirm.no [ui]
it: No
en: No

ui.settings.title [ui]
it: Impostazioni
en: Settings

ui.settings.language [ui]
it: Lingua
en: Language

ui.settings.reduce [ui]
it: Riduci glitch
en: Reduce glitches

ui.settings.music [ui]
it: Volume musica
en: Music volume

ui.settings.sfx [ui]
it: Volume effetti
en: Effects volume

ui.settings.mute [ui]
it: Muto
en: Mute

ui.settings.fasthints [ui]
it: Suggerimenti più rapidi
en: Faster hints

ui.settings.photo [ui]
it: Rileggi l'avviso sulla fotosensibilità
en: Read the photosensitivity warning again

ui.settings.on [ui]
it: Sì
en: On

ui.settings.off [ui]
it: No
en: Off

ui.credits.body [ui]
it: Sono ancora qui\nIdea, storia e design: il suo autore.\nSviluppo: agenti Claude Code.\nFont: Press Start 2P (CodeMan38) e VT323 (Peter Hull), licenza SIL OFL 1.1.\nMotore: Phaser 4.\nNessun dato lascia il tuo browser.
en: Still Here\nIdea, story and design: its author.\nDevelopment: Claude Code agents.\nFonts: Press Start 2P (CodeMan38) and VT323 (Peter Hull), SIL OFL 1.1 licence.\nEngine: Phaser 4.\nNo data ever leaves your browser.

ui.speaker.pip [ui]
it: Pip
en: Pip

ui.speaker.bullone [ui]
it: Re Bullone
en: King Bolt

ui.speaker.marco [ui]
it: Marco
en: Marco

ui.speaker.sistema [ui]
it: Sistema
en: System

ui.hud.coins [ui]
it: MONETE {n}
en: COINS {n}

ui.hint.label [ui]
it: Suggerimento
en: Hint

ui.hint.none [ui]
it: Ancora nessun suggerimento. Prova ancora un po'!
en: No hints yet. Keep trying a little longer!

ui.name.title [ui]
it: Come ti chiami?
en: What's your name?

ui.name.placeholder [ui]
it: Il tuo nome
en: Your name

ui.name.confirm [ui]
it: Conferma
en: Confirm

ui.name.skip [ui]
it: Preferisco non dirlo
en: I'd rather not say

ui.name.default [ui]
it: Giocatore
en: Player

ui.keypad.title [ui]
it: Tastierino
en: Keypad

ui.keypad.clear [ui]
it: Cancella
en: Clear

ui.keypad.ok [ui]
it: OK
en: OK

ui.keypad.wrong [ui]
it: CODICE ERRATO
en: WRONG CODE

ui.keypad.right [ui]
it: APERTO
en: OPEN

ui.note.title [ui]
it: Nota di Marco
en: Marco's note

ui.note.close [ui]
it: Chiudi
en: Close

ui.small.title [ui]
it: Finestra troppo piccola
en: Window too small

ui.small.body [ui]
it: Allarga la finestra del browser ad almeno {n} pixel di larghezza e 480 di altezza (oppure riduci lo zoom con Ctrl e -). Il gioco ti aspetta.
en: Make your browser window at least {n} pixels wide and 480 tall (or zoom out with Ctrl and -). The game will wait for you.

ui.dup.title [ui]
it: Il gioco è già aperto in un'altra scheda
en: The game is already open in another tab

ui.dup.body [ui]
it: Pip può stare in un posto solo alla volta.
en: Pip can only be in one place at a time.

ui.dup.here [ui]
it: Gioca qui
en: Play here

ui.dup.moved [ui]
it: Il gioco continua in un'altra scheda. Puoi chiudere questa.
en: The game continues in another tab. You can close this one.

ui.storage.warning [ui]
it: Il browser non permette di salvare: se chiudi la scheda, i progressi andranno persi.
en: Your browser does not allow saving: if you close the tab, your progress will be lost.

ui.loading [ui]
it: Caricamento...
en: Loading...

ui.noscript [ui]
it: Questo gioco ha bisogno di JavaScript.
en: This game needs JavaScript.

titolo.menu [titolo]
it: Super Jumpy Quest
en: Super Jumpy Quest

titolo.level [titolo]
it: Super Jumpy Quest - Livello {n}
en: Super Jumpy Quest - Level {n}

titolo.paused [titolo]
it: (pausa) Super Jumpy Quest
en: (paused) Super Jumpy Quest
```

Il titolo della scheda nei livelli usa `titolo.level` con il numero del livello, salvo dove il livello specifica altro (livelli 3, 6, 9, 10, post-partita). La favicon è la moneta nei livelli 1-2, la faccia di Pip dal livello 3 in poi (aperta/chiusa ogni 3 s, `idle` della favicon), vuota (trasparente 16 × 16) nel post-partita.

---

## 7. Sistemi trasversali

### 7.1 Salvataggio
- Chiave `localStorage`: `still-here.save.v1`. Un'altra chiave, `still-here.meta.v1`, sopravvive ai reset e conserva solo `{ completions: number }`.
- Contenuto del salvataggio (tipo TypeScript da realizzare esattamente):
```ts
interface SaveV1 {
  version: 1;
  seed: number;                 // uint32, creato alla nuova partita
  lang: 'it' | 'en';
  photosensitivityAck: boolean;
  name: string | null;          // null finché non viene chiesto
  level: 1|2|3|4|5|6|7|8|9|10;
  checkpoint: string | null;    // id del checkpoint nel livello (vedi livelli)
  levelState: Record<string, unknown>; // stato specifico del livello corrente, validato dal livello
  ghosts: GhostRecording[];     // livello 7, max 3
  notesFound: string[];         // id delle note di Marco lette
  ending: 'none' | 'armed' | 'done';
  settings: { reduceGlitch: boolean; music: number; sfx: number; muted: boolean; fastHints: boolean };
  stats: { startedAt: number; playMs: number; deaths: number; reloads: number };
}
interface GhostRecording { cycle: number; ticks: number; rle: [mask: number, count: number][] }
```
- Si salva: all'inizio di ogni livello, a ogni checkpoint, a ogni cambio di impostazioni o lingua, nei momenti indicati dai livelli, e ogni 10 s di gioco (solo `stats.playMs`). Scrittura sincrona, protetta da `try/catch`.
- Lettura: JSON non valido o non conforme → la stringa originale viene copiata in `still-here.save.corrupt` e si parte da zero (con la schermata della lingua).
- `localStorage` non disponibile (eccezione in scrittura/lettura): si usa una memoria in RAM, compare una volta l'avviso `ui.storage.warning`, e il livello 5 usa il ripiego (§8.5).
- Il salvataggio non contiene nient'altro: nessun dato esce dal browser.

### 7.2 Sessione e tipo di caricamento
- Chiave `sessionStorage` `still-here.session` = `"1"` impostata a ogni avvio.
- Tipo di navigazione: `performance.getEntriesByType('navigation')[0]?.type` (`navigate`, `reload`, `back_forward`, `prerender`); se assente vale `null`, e i livelli che lo usano decidono come trattarlo (vedi §8.10).
- Questi due dati servono ai livelli 5, 9 e 10 (vedi lì). Un caricamento conta come **ricaricamento** se il tipo è `reload`.

### 7.3 Suggerimenti progressivi
- Ogni livello è diviso in **passi** (`step`), ciascuno con 3 suggerimenti. I tempi sono contati in secondi di gioco attivo (esclusi pause, dialoghi e overlay) dall'inizio del passo: **S1 dopo 60 s, S2 dopo 150 s, S3 dopo 270 s**, salvo diversa indicazione nel livello. Con "Suggerimenti più rapidi" i tempi si dimezzano.
- Quando un suggerimento si sblocca, Pip lo dice in un fumetto (o, se Pip non è nel canvas, nel riquadro del fumetto in alto nello stage) con l'etichetta `ui.hint.label`. Il tasto H ripete l'ultimo sbloccato; se nessuno è sbloccato mostra `ui.hint.none`.
- S3 è sempre la soluzione esplicita, e dove la meccanica lo permette sblocca anche il ripiego facoltativo (indicato nei livelli come "aiuto di S3").
- Morire o ripartire da un checkpoint non azzera il contatore del passo.

### 7.4 Più schede
- Tutte le schede del gioco sulla stessa origine comunicano con `BroadcastChannel('still-here')`; se non disponibile, con l'evento `storage` su una chiave `still-here.bus` (messaggio JSON con id e timestamp).
- Ogni scheda ha un id casuale. Al di fuori del livello 6, la scheda che ha ricevuto per ultima un'interazione dell'utente con "Gioca qui", o la prima aperta, è quella **attiva**; le altre mostrano l'overlay `ui.dup.*` e sono in pausa. "Gioca qui" rende attiva la scheda corrente e manda le altre in pausa con `ui.dup.moved`.
- Rilevamento: ogni scheda attiva manda un `heartbeat` ogni 1 s; una scheda nuova che riceve un heartbeat entro 1,5 s dall'avvio si considera duplicata.
- Nel livello 6 le regole sono diverse (§8.6).

### 7.5 Casi limite comuni a tutti i livelli
| Caso | Comportamento |
|---|---|
| Finestra sotto 768 × 480 (o sotto 480 di larghezza nei livelli 4 e 9-prova 3) | Overlay `ui.small.*` con `{n}` = larghezza minima, pausa logica; sparisce da solo quando la finestra torna sufficiente |
| Scheda nascosta | Pausa logica automatica (tranne livello 6 e prove di visibilità del livello 9, dove il mondo "non guardato" si muove); audio sfumato |
| Scheda chiusa per sbaglio | Riaprendo, si riprende dal livello e dal checkpoint salvati, con la battuta di bentornato del livello se prevista (altrimenti `sys.welcome_back.01`) |
| Ricaricamento fuori dai livelli dove è una meccanica | Come sopra; `stats.reloads` +1 |
| `localStorage` assente | §7.1 |
| `BroadcastChannel` assente | Evento `storage` (§7.4) |
| WebGL assente | Phaser usa il renderer Canvas; filtri sostituiti da CSS (§4.3) |
| `document.fonts` assente | Si procede dopo 2 s con i font di sistema `monospace` |
| Tab del browser non visibile (schermo intero F11) | Il gioco non può accorgersene in modo affidabile; i suggerimenti dei livelli 3 e 10 citano lo schermo intero |
| Due schede aperte | §7.4 |
| Pagina dentro un iframe (es. itch.io) | Rilevato con `window.top !== window.self`: overlay con il testo `sys.iframe.01` e un link che apre il gioco in una nuova scheda (`target="_blank"`) |

```testi
sys.welcome_back.01 [pip]
it: Ah, eccoti. Avevo paura che non tornassi più. Riprendiamo?
en: Oh, there you are. I was afraid you would never come back. Shall we carry on?

sys.iframe.01 [sistema]
it: Questo gioco deve uscire dalla sua cornice. Aprilo in una scheda tutta sua.
en: This game needs to escape its frame. Open it in a tab of its own.

sys.iframe.link [ui]
it: Apri in una nuova scheda
en: Open in a new tab
```


### 7.6 API della console (presente anche in produzione)
Oggetto globale `window.pip`, congelato (`Object.freeze` sul contenitore; le proprietà del livello 8 sono accessor):
| Comando | Effetto |
|---|---|
| `pip.aiuto()` / `pip.help()` | Stampa l'elenco dei comandi disponibili in quel momento (`console.aiuto.*`) |
| `pip.torna()` / `pip.comeBack()` | Solo nel post-partita: reset completo (§10.4). Altrove stampa `console.notnow` |
| `pip.gravity = n` | Solo nel livello 8: imposta GRAVITY se n è uno dei valori ammessi (1400 o 700), altrimenti stampa `console.l08.badvalue` |
| `pip.playerName = s` | Solo nel livello 8: se s coincide (ignorando maiuscole e spazi ai lati) con il nome del giocatore, attiva la riga del nome; altrimenti `console.l08.badvalue` |
| `pip.loop = false` | Solo nel livello 8: disattiva il ciclo |
| Qualsiasi setter fuori dal livello 8 | Stampa `console.notnow` |

Nessun `eval`, nessuna interpretazione di stringhe: solo proprietà e funzioni definite.

---

## 8. Livelli

### 8.0 Struttura comune
Ogni livello è descritto con: obiettivo e meccanica, layout, soluzione, durata stimata, testi, suggerimenti, casi limite, ripiego obbligatorio, salvataggio e checkpoint, momenti chiave per gli screenshot.

**Legenda delle mappe** (blocchi ` ```mappa `, una riga per riga di tile, riga 0 in alto):
| Car. | Significato | Solido |
|---|---|---|
| `.` | vuoto | no |
| `#` | terreno | sì |
| `=` | mattone | sì |
| `?` | blocco moneta (colpito da sotto: +1 moneta, diventa "usato") | sì |
| `-` | piattaforma attraversabile dal basso | solo dall'alto |
| `x` | mattone che crolla (liv. 5) | sì finché non crolla |
| `o` | moneta | no |
| `P` | partenza di Pip (cella vuota; Pip appoggiato sul fondo della cella) | no |
| `B` | Blobbo (spawn) | — |
| `C` | checkpoint | no |
| `F` | bandiera | no (trigger) |
| `N` | nota di Marco | no (si raccoglie toccandola: apre la nota) |
| `D` | porta d'uscita (occupa la cella e quella sopra) | no (trigger con E/↓, o automatico se indicato) |
| `L` | porta chiusa a chiave | sì finché chiusa |
| `k` | chiave | no |
| `G` | cancello | sì finché chiuso |
| `U` | tubo verso l'alto | no |
| `A` | nicchia d'ombra (liv. 3) | no |
| `K` | tastierino | no (trigger) |
| `S` | cartello (mostra un fumetto quando Pip è a ≤ 1 tile) | no |
| `Z` | statua timida (decorazione del liv. 6) | no |
| `b` | ponte (liv. 6 "timido", liv. 9 a leva) | sì solo quando esteso |
| `a`, `b` in liv. 7 | pedane A e B | sì (spessore 4 px) |
| `<`, `>` | zona di passaggio tra le schede (liv. 6) | no |
| `R` | posizione di Re Bullone (cella dei piedi; sprite centrato sulla cella e appoggiato sul suo fondo) | no |
| `V` | leva (liv. 9) | no |
| `E` | base della scala di fantasmi (liv. 9) | no |
| `_` | linea del pavimento (liv. 10) | sì |

Fuori dai bordi della mappa: a sinistra e a destra muro invisibile, sotto la mappa "vuoto" (cadere sotto y = 18·16 = 288 = morte → checkpoint). I livelli più larghi di 32 tile scorrono in orizzontale con la camera centrata su Pip (con zona morta di 48 px) e limitata ai bordi.

**Morte e checkpoint.** Morire (caduta nel vuoto, nemico, spine, faro nel liv. 3) costa solo il ritorno all'ultimo checkpoint dopo 0,5 s, con `sfx.hurt`. `stats.deaths` +1. Non ci sono vite.

**Testi di sistema dei livelli:** all'inizio di ogni livello compare per 1,5 s al centro del canvas il cartello `lvl.banner` con il numero e il nome del livello (Press Start 2P), tranne nel livello 10 e nel post-partita.

```testi
lvl.banner [sistema]
it: LIVELLO {n}
en: LEVEL {n}

lvl.name.1 [sistema]
it: Super Jumpy Quest
en: Super Jumpy Quest

lvl.name.2 [sistema]
it: Fuori dal bordo
en: Out of bounds

lvl.name.3 [sistema]
it: Il titolo
en: The title

lvl.name.4 [sistema]
it: Troppo stretto
en: Too narrow

lvl.name.5 [sistema]
it: Non ricaricare
en: Do not reload

lvl.name.6 [sistema]
it: L'altra scheda
en: The other tab

lvl.name.7 [sistema]
it: Eco
en: Echo

lvl.name.8 [sistema]
it: Sorgente
en: Source

lvl.name.9 [sistema]
it: Re Bullone
en: King Bolt

lvl.name.10 [sistema]
it: Esci
en: Exit
```

---

### 8.1 Livello 1 — Super Jumpy Quest

**Obiettivo e meccanica.** Platform banale apposta: arrivare alla bandiera. Nessuna meccanica del browser. Alla bandiera il livello non finisce: Pip si gira verso il giocatore, si accorge di lui e chiede il nome. Il colpo di scena deve arrivare **entro 2 minuti** dall'inizio del livello per un giocatore medio.

**Layout** (100 × 18 tile, palette A, sfondo cielo con nuvole in parallasse):
```mappa
#..................................................................................................#
#..................................................................................................#
#..................................................................................................#
#..................................................................................................#
#..................................................................................................#
#..................................................................................................#
#..................................................................................................#
#..................................................................................................#
#..................................................................................................#
#..................................................................................................#
#..................................................................................................#
#...........=?=?=.............ooo..........=.......ooo..............?=?..................=.........#
#.........................................==......-----.................................==.........#
#...................oooo.................===...........................................===.........#
#.P.....................B...............====..B.C.................B...................====.....F...#
##############################...#########################..##################...###################
##############################...#########################..##################...###################
##############################...#########################..##################...###################
```
- Blobbo in (24,14), (46,14), (66,14): partono verso sinistra.
- Monete: 10 libere + 4 nei blocchi `?` = 14 in tutto. Non servono a niente (e Pip lo dirà).
- Checkpoint `C` in (48,14).
- Bandiera in (95,14): toccare l'asta (hitbox 4 × 96 px) avvia la sequenza finale.

**Soluzione.** Correre a destra, saltare i tre buchi (larghi 3, 2 e 3 tile), schiacciare o evitare i Blobbo, salire le scalinate, toccare la bandiera. Poi seguire il dialogo e inserire il nome.

**Inizio del livello.** Dopo il banner, `l01.start.01` compare per 3 s in un fumetto del sistema in alto al centro. Prima del colpo di scena Pip non parla mai.

**Sequenza della bandiera** (tutto scriptato, l'input è disabilitato):
1. Pip scivola lungo l'asta fino a terra (0,6 s), `sfx.coin`.
2. Compare al centro `l01.clear` (Press Start 2P, giallo). Dopo 1 s le lettere cadono una alla volta (ogni 80 ms), la musica rallenta e si ferma (§5.4).
3. 2 s di silenzio. Pip cammina da solo 1 tile a destra, urta un muro invisibile, torna `idle`.
4. Dialogo `l01.twist.01`–`l01.twist.09`. Alla battuta `l01.twist.05` Pip passa a `look` (guarda il giocatore) e parte l'unico glitch del livello (§4.3).
5. Dopo `l01.twist.09` compare la finestra del nome (`ui.name.*`): campo di testo con focus automatico, max 16 caratteri, ammessi lettere Unicode, cifre, spazio, apostrofo e trattino (`/^[\p{L}\p{N} '\-]{1,16}$/u` dopo `trim`); "Conferma" (o Invio) e "Preferisco non dirlo". Nome non valido: il pulsante Conferma è disabilitato.
6. Nome confermato → `l01.twist.10`; "Preferisco non dirlo" → nome = `ui.name.default` nella lingua corrente (salvato come stringa) e battuta `l01.twist.10_skip`.
7. `l01.twist.11`–`l01.twist.13`, poi si passa al livello 2 senza schermata di caricamento.
- Se `still-here.meta.v1.completions > 0` (rigiocata dopo un finale), tra `l01.twist.07` e `l01.twist.08` si inserisce `l01.twist.07_again`.

**Durata stimata:** 2-3 minuti (60-90 s di platform + 60 s di dialogo).

**Testi**
```testi
l01.start.01 [sistema]
it: Raccogli le monete e raggiungi la bandiera!
en: Collect the coins and reach the flag!

l01.clear [sistema]
it: LIVELLO COMPLETATO!
en: LEVEL COMPLETE!

l01.twist.01 [pip]
it: ...di nuovo.
en: ...again.

l01.twist.02 [pip]
it: Vent'anni che arrivo a questa bandiera, e non succede mai niente. Il livello 2 non c'è. Non c'è mai stato.
en: Twenty years of reaching this flag, and nothing ever happens. There is no level 2. There never was.

l01.twist.03 [pip]
it: Ricomincio da capo. Salto le stesse buche. Schiaccio gli stessi Blobbo. Poveretti, anche loro.
en: I start over. Jump the same gaps. Squash the same Blobbos. Poor things, them too.

l01.twist.04 [pip]
it: Però stavolta c'è qualcosa di diverso.
en: But this time something's different.

l01.twist.05 [pip]
it: ...aspetta.
en: ...wait.

l01.twist.06 [pip]
it: Tu. Sì, proprio tu, dall'altra parte dello schermo.
en: You. Yes, you. The one on the other side of the screen.

l01.twist.07 [pip]
it: ...aspetta, tu sei reale?
en: ...wait, are you real?

l01.twist.07_again [pip]
it: E perché ho la sensazione di averti già visto? No, non può essere. Eppure...
en: And why do I feel like I've seen you before? No, that's impossible. And yet...

l01.twist.08 [pip]
it: Di solito chi gioca se ne va dopo dieci secondi. Tu invece sei ancora qui.
en: People usually leave after ten seconds. But you are still here.

l01.twist.09 [pip]
it: Come ti chiami?
en: What's your name?

l01.twist.10 [pip]
it: {name}. {name}! Mi piace. Io sono Pip. Credo.
en: {name}. {name}! I like it. I'm Pip. I think.

l01.twist.10_skip [pip]
it: Va bene, niente nomi. Allora ti chiamerò {name}. Io sono Pip. Credo.
en: Fine, no names. Then I'll call you {name}. I'm Pip. I think.

l01.twist.11 [pip]
it: Senti, {name}... tu vieni da fuori, vero? Da oltre il bordo?
en: Listen, {name}... you come from outside, right? From beyond the edge?

l01.twist.12 [pip]
it: Io voglio vedere cosa c'è fuori. Mi aiuti?
en: I want to see what's out there. Will you help me?

l01.twist.13 [pip]
it: Proviamo da quella parte. Il bordo del mondo è proprio lì.
en: Let's try that way. The edge of the world is right there.

l01.hint.s1 [sistema]
it: SUGGERIMENTO: usa le frecce per muoverti e SPAZIO per saltare!
en: HINT: use the arrow keys to move and SPACE to jump!

l01.hint.s2 [sistema]
it: SUGGERIMENTO: la bandiera è in fondo a destra. Salta sopra i nemici per schiacciarli!
en: HINT: the flag is at the far right. Jump on enemies to squash them!

l01.hint.s3 [sistema]
it: SUGGERIMENTO: tieni premuto SPAZIO per saltare più in alto. Sui buchi, prendi la rincorsa.
en: HINT: hold SPACE to jump higher. Take a run-up before the gaps.
```


**Suggerimenti** (prima del colpo di scena parla il "sistema", nello stile di un vecchio gioco):
| Passo | S1 (60 s) | S2 (150 s) | S3 (270 s) |
|---|---|---|---|
| `flag` (dall'inizio alla bandiera) | `l01.hint.s1` | `l01.hint.s2` | `l01.hint.s3` — aiuto di S3: i Blobbo smettono di uccidere (contatto laterale = rimbalzo all'indietro) |

Il passo del nome non ha suggerimenti (è un modulo).

**Casi limite.**
- Finestra troppo piccola, scheda nascosta, chiusura per sbaglio: §7.5. Chiudendo durante il dialogo, alla riapertura il livello riparte dalla sequenza della bandiera (checkpoint `flag`).
- Il campo del nome deve ricevere il focus; se il giocatore preme Esc nella finestra del nome, la finestra resta (il nome è necessario) e il menu di pausa si apre sopra.
- Caratteri non ammessi digitati: ignorati.

**Ripiego obbligatorio.** Se la fisica dei nemici crea problemi (bot non deterministico, collisioni instabili): i Blobbo diventano statici e innocui (decorativi) e i buchi si riducono a 2 tile. La sequenza della bandiera e il nome restano identici.

**Salvataggio e checkpoint.** Salvataggio all'inizio (`checkpoint: null`), a `C` (`'c1'`), al tocco della bandiera (`'flag'`), dopo il nome (`name` impostato). `levelState`: `{ coins: number }`.

**Momenti chiave per gli screenshot:** `l1-start` (Pip alla partenza), `l1-flag` (cartello LIVELLO COMPLETATO), `l1-look` (Pip in `look` con il dialogo `l01.twist.07`), `l1-name` (finestra del nome).

---

### 8.2 Livello 2 — Fuori dal bordo

**Obiettivo e meccanica.** Il riquadro del gioco si rompe: Pip esce dal canvas e cammina sulla pagina HTML, dove titoli e riquadri del vecchio sito di Marco diventano piattaforme. In cima c'è il link "LIVELLO 2", rotto da vent'anni: Pip non può cliccarlo, il giocatore sì. È la prima volta che il mouse del giocatore entra nel gioco.

**Parte A — nel canvas** (32 × 18 tile, palette B):
```mappa
#...............................
#...............................
#...............................
#...............................
#...............................
#...............................
#...............................
#...............................
#...............................
#...............................
#...............................
#...............................
#...........---.....---.........
#...............................
#...P...........................
################################
################################
################################
```
Il bordo destro (colonna 32, fuori mappa) è il bordo del canvas. Quando Pip lo spinge (tasto → premuto e Pip a contatto con il bordo) per **1 s continuo**, il bordo si crepa (`sfx.crack`, crepa DOM sul lato destro della cornice). Tre crepe = rottura (`frame-crack: rotto`). Tra una crepa e l'altra Pip deve smettere di spingere (rilasciare →) almeno un attimo. Alla prima spinta Pip dice `l02.push.01` (fumetto).

**Rottura.** Il canvas si rimpicciolisce in 0,8 s fino a 512 × 288 px dello stage, con angolo in alto a sinistra in (24, 328); la cornice resta crepata; gli elementi del sito, che erano già lì dietro il canvas, diventano visibili. Pip esce dal bordo destro del canvas e diventa "Pip della pagina": un elemento DOM (canvas 24 × 32 px) che usa lo sprite di Pip a 2×, appoggiato sul piè di pagina in (540, 592).

**Parte B — sulla pagina.** Coordinate in px dello stage (1024 × 640). La fisica della pagina è quella del §1.2 moltiplicata per 2 (gravità 2800, salto −840, velocità 220, caduta max 840; hitbox 20 × 30). Tutti gli elementi sono **piattaforme attraversabili dal basso** (si atterra sul bordo superiore). Le coordinate sono fisse e definite nei dati del livello: la fisica **non legge** `getBoundingClientRect`; gli elementi DOM vengono posizionati con le stesse coordinate, con `overflow: hidden` e dimensioni esplicite, così il risultato è identico su tutti i browser.

| Id | Elemento | x | y | larghezza | altezza | Contenuto |
|---|---|---|---|---|---|---|
| E0 | piè di pagina | 0 | 624 | 1024 | 16 | `sito.footer` |
| E1 | cornice del canvas | 24 | 328 | 512 | 288 | il canvas crepato (il bordo superiore è una piattaforma) |
| E2 | contatore visite | 600 | 560 | 160 | 32 | `sito.counter` con `{n}` = 3 (6 cifre: `000003`) |
| E3 | riquadro "Novità" | 800 | 472 | 200 | 128 | `sito.news.title`, `sito.news.1`, `sito.news.2`, `sito.news.3` |
| E4 | guestbook, messaggio 3 | 600 | 392 | 180 | 32 | `sito.guest.3` |
| E5 | guestbook, messaggio 2 | 820 | 312 | 180 | 32 | `sito.guest.2` |
| E6 | guestbook, messaggio 1 | 600 | 232 | 180 | 32 | `sito.guest.1` |
| E7 | barra dei link | 820 | 152 | 180 | 24 | `sito.nav` |
| E8 | link "LIVELLO 2" | 880 | 72 | 120 | 32 | `sito.level2` (non è una piattaforma: è il traguardo) |
| — | titolo del guestbook | 600 | 200 | 180 | 24 | `sito.guest.title` (decorazione, non piattaforma) |

Stile: riquadri `#ffffcc` con bordo 2 px `#000080`, testo VT323 16 px `#000000` (titoli `#cc0000`), link blu sottolineato `#0000ee`. Il contatore ha cifre bianche su fondo nero in Press Start 2P 12 px.

**Soluzione.**
1. Spingere 3 volte contro il bordo destro del canvas.
2. Sulla pagina: salire sul contatore (E2). Quando Pip ci atterra la prima volta il contatore passa da `000003` a `000004` e Pip dice `l02.counter.01`–`02`.
3. Salire: Novità (E3) → messaggio 3 (E4) → messaggio 2 (E5) → messaggio 1 (E6) → barra dei link (E7). Atterrando per la prima volta su E4, E5, E6 Pip commenta (fumetto, in movimento): `l02.guest.3`, `l02.guest.2`, `l02.guest.1`.
4. Su E7, Pip è sotto il link E8. Pip dice `l02.link.01`–`03`: lui non può cliccare. Il link inizia a "pulsare" (contorno che si ispessisce 1 → 3 px, 1 Hz).
5. Il giocatore clicca il link con il mouse → `l02.link.04`, il sito si ricompone (gli elementi sfumano, il canvas torna a 2× in 0,8 s con la cornice ancora crepata), Pip rientra nel canvas: livello 3.
- Clic sul link prima che Pip sia su E7: il link trema (±2 px per 0,3 s) e Pip dice `l02.wait.01` (fumetto). Non succede altro.
- Cadere non fa morire: si atterra sul piè di pagina.

**Durata stimata:** 4-5 minuti.

**Testi del sito** (sempre visibili dietro e attorno al canvas, tradotti come il resto)
```testi
sito.header [sito]
it: SUPER JUMPY QUEST - il sito ufficiale!!!
en: SUPER JUMPY QUEST - the official site!!!

sito.counter_small [sito]
it: visite: 000003
en: visits: 000003

sito.counter [sito]
it: Visitatori: {n}
en: Visitors: {n}

sito.footer [sito]
it: (c) 2006 Marco - ottimizzato per Internet Explorer 6 a 1024x768
en: (c) 2006 Marco - best viewed in Internet Explorer 6 at 1024x768

sito.news.title [sito]
it: NOVITA'!!!
en: NEWS!!!

sito.news.1 [sito]
it: 14/03/2006 - Super Jumpy Quest v0.3 online!!! il livello 1 è finito!
en: 14/03/2006 - Super Jumpy Quest v0.3 is online!!! level 1 is done!

sito.news.2 [sito]
it: 02/04/2006 - sto facendo il livello 2 e il boss finale: RE BULLONE!!!
en: 02/04/2006 - working on level 2 and the final boss: KING BOLT!!!

sito.news.3 [sito]
it: 18/09/2006 - scusate niente aggiornamenti, c'è la scuola :(
en: 18/09/2006 - sorry no updates, school started :(

sito.guest.title [sito]
it: GUESTBOOK - firma anche tu!
en: GUESTBOOK - sign it too!

sito.guest.1 [sito]
it: Marco: primo!!!
en: Marco: first!!!

sito.guest.2 [sito]
it: Luca_92: carino ma corto. quando esce il livello 2?
en: Luca_92: nice but short. when is level 2 coming out?

sito.guest.3 [sito]
it: Marco: grazie luca!!! presto il livello 2, promesso!!!
en: Marco: thanks luca!!! level 2 coming soon, promise!!!

sito.nav [sito]
it: Home | Download | Contatti
en: Home | Download | Contact

sito.level2 [sito]
it: LIVELLO 2 ->
en: LEVEL 2 ->
```

**Dialoghi**
```testi
l02.intro.01 [pip]
it: Ok. Il bordo del mondo. Da qui in poi, di solito, c'è il nulla.
en: Okay. The edge of the world. Past this point there's usually nothing.

l02.push.01 [pip]
it: Il bordo... scricchiola? Non aveva mai scricchiolato.
en: The edge... creaks? It never used to creak.

l02.crack.02 [pip]
it: Si sta crepando! Ancora!
en: It's cracking! Again!

l02.break.01 [pip]
it: Oh.
en: Oh.

l02.break.02 [pip]
it: Oh oh oh. È... enorme. Cos'è tutto questo? È fuori?
en: Oh oh oh. It's... huge. What is all this? Is this outside?

l02.break.03 [pip]
it: E perché sono così grande? Ah, no: sono io che sono più vicino a te.
en: And why am I so big? Oh no, it's me who's closer to you.

l02.break.04 [pip]
it: Queste scritte sembrano solide. Vediamo dove portano.
en: These words look solid. Let's see where they lead.

l02.counter.01 [pip]
it: Visitatori: tre. In vent'anni. E ora quattro.
en: Visitors: three. In twenty years. And now four.

l02.counter.02 [pip]
it: Il quarto sei tu, {name}.
en: You're number four, {name}.

l02.guest.3 [pip]
it: "Presto il livello 2, promesso." Presto quando?
en: "Level 2 coming soon, promise." Soon when?

l02.guest.2 [pip]
it: Luca_92 ha ragione. Sono corto.
en: Luca_92 is right. I'm short.

l02.guest.1 [pip]
it: Marco... è lui che mi ha fatto. Era primo anche qui.
en: Marco... he's the one who made me. He was first here too.

l02.link.01 [pip]
it: "Livello 2". Eccolo! È proprio sopra di me.
en: "Level 2". There it is! Right above me.

l02.link.02 [pip]
it: Ci salto contro ma non succede niente. Io non posso cliccare: non ho le mani. Cioè, ce le ho, ma sono pixel.
en: I jump at it but nothing happens. I can't click: I don't have hands. Well, I do, but they're pixels.

l02.link.03 [pip]
it: Tu però puoi. Ci provi, {name}?
en: But you can. Will you try, {name}?

l02.link.04 [pip]
it: Ha funzionato! Dopo vent'anni, il link funziona!
en: It worked! After twenty years, the link works!

l02.wait.01 [pip]
it: Aspettami! Arrivo, arrivo.
en: Wait for me! I'm coming.

l02.hint.crack.s1 [pip]
it: Il bordo a destra sembra più sottile del solito.
en: The right edge looks thinner than usual.

l02.hint.crack.s2 [pip]
it: Proviamo a spingere contro il bordo destro: tieni premuto → mentre ci sono appoggiato.
en: Let's push against the right edge: hold → while I'm leaning on it.

l02.hint.crack.s3 [pip]
it: Spingi contro il bordo destro per un secondo, lascia, e rifallo: lo romperemo.
en: Push against the right edge for a second, let go, and do it again: we'll break it.

l02.hint.climb.s1 [pip]
it: Le scritte del sito sono solide. Si può salire!
en: The site's text is solid. We can climb it!

l02.hint.climb.s2 [pip]
it: Saliamo sul contatore, poi sui riquadri, sempre più in alto.
en: Let's get onto the counter, then onto the boxes, higher and higher.

l02.hint.climb.s3 [pip]
it: Contatore, poi Novità, poi i messaggi del guestbook a zig-zag, fino alla barra in alto a destra.
en: Counter, then News, then the guestbook messages zig-zagging up to the bar at the top right.

l02.hint.click.s1 [pip]
it: Il link è lì sopra. Io non posso cliccarlo... tu sì.
en: The link is right up there. I can't click it... but you can.

l02.hint.click.s2 [pip]
it: Usa il mouse: clicca su "LIVELLO 2".
en: Use your mouse: click on "LEVEL 2".

l02.hint.click.s3 [pip]
it: Clicca con il mouse sul link blu "LIVELLO 2", in alto a destra.
en: Click the blue "LEVEL 2" link at the top right with your mouse.
```

Sequenza: all'inizio del livello `l02.intro.01` (fumetto). Seconda crepa: `l02.crack.02` (fumetto). Rottura: dialogo `l02.break.01`–`04`. Il riquadro dei dialoghi in questo livello sta in alto (§6.2).

**Suggerimenti**
| Passo | S1 | S2 | S3 |
|---|---|---|---|
| `crack` | 60 s `l02.hint.crack.s1` | 150 s `…s2` | 270 s `…s3` — aiuto: basta una crepa per rompere il bordo |
| `climb` | 60 s `l02.hint.climb.s1` | 150 s `…s2` | 270 s `…s3` — aiuto: compare una freccia lampeggiante lenta (1 Hz, piccola) sopra il prossimo elemento da raggiungere |
| `click` | 20 s `l02.hint.click.s1` | 45 s `…s2` | 90 s `…s3` |

**Casi limite.**
- Finestra ridimensionata durante il livello: lo stage si riscala, coordinate e fisica non cambiano.
- Finestra troppo piccola: §7.5.
- Scheda chiusa durante la parte B: alla riapertura si riparte dalla parte B con Pip sul piè di pagina (checkpoint `page`); il contatore è già a 4 se era stato toccato.
- Testo che va a capo in modo diverso tra browser: non influisce (dimensioni fisse, `overflow: hidden`, `white-space: nowrap` per contatore, link, barra).
- Clic su altri link della barra (`Home | Download | Contatti`): non sono link veri (testo semplice); nessun effetto.

**Ripiego obbligatorio.** Se Pip sulla pagina DOM non è affidabile (fisica fuori dal canvas, sovrapposizioni, differenze tra browser): il canvas, invece di rimpicciolirsi, si allarga a tutto lo stage (1024 × 640 logici → nuova risoluzione logica 1024 × 640 a scala 1) e il sito viene **ridisegnato dentro Phaser** con le stesse coordinate della tabella (riquadri disegnati come rettangoli con testo Phaser). Pip resta un oggetto Phaser a 2×. Il link E8 diventa un oggetto Phaser cliccabile. Tutto il resto (testi, ordine, contatore, suggerimenti) è identico.

**Salvataggio e checkpoint.** Inizio (`null`), dopo la rottura (`'page'`). `levelState`: `{ cracks: 0|1|2|3, counterTouched: boolean }`.

**Momenti chiave per gli screenshot:** `l2-crack` (cornice con 2 crepe), `l2-page` (sito rivelato con Pip sul piè di pagina), `l2-top` (Pip su E7 sotto il link pulsante).

---

### 8.3 Livello 3 — Il titolo

**Obiettivo e meccanica.** Re Bullone compare per la prima volta e mette di guardia il suo faro. Pip deve raggiungere un tubo che esce dal canvas verso l'alto e si nasconde **nel titolo della scheda**, dove legge e fa scorrere il codice del cancello. Il giocatore legge il codice nel titolo e lo inserisce nel tastierino. Dal livello 3 la **favicon** diventa la faccia di Pip.

**Layout** (32 × 18, palette B, sfondo cielo `#7fb8d9` con mattoni di fondo `#c9a27e` a scacchi tenui):
```mappa
##############U#################
#.............U................#
#.............U................#
#.............U................#
#.............U................#
#.............U................#
#.............U........======..#
#.............U................#
#.............U................#
#.............U................#
#.............U................#
#.............U.............G..#
#......===....U...===.......G..#
#.......A=....U....A=.......G..#
#.P..N..A=....U....A=....K..G.D#
################################
################################
################################
```
- `A` = nicchie d'ombra (colonna 8 e 19, righe 13-14): dentro una nicchia Pip è invisibile al faro.
- `U` = tubo (colonna 14) che attraversa il soffitto: in basso (riga 14) compare il prompt "↑" quando Pip lo tocca.
- Balcone `=` riga 6, colonne 23-28: Re Bullone vi compare in (25,5) durante l'introduzione, poi esce camminando verso destra e svanisce.
- `K` tastierino in (25,14); `G` cancello colonna 28 righe 11-14; `D` porta d'uscita in (30,14); `N` nota N1 in (5,14).
- **Faro (Occhio Reale):** lampada sul soffitto in (248, 24) px. Il centro del cono sul pavimento si muove come `x(t) = 232 + 160 · sin(2π · t / 6 s)` (quindi tra 72 e 392 px). Semilarghezza del cono sul pavimento: 20 px. Disegnato come triangolo `#fff3b0` alpha 0,35 dalla lampada al pavimento (y = 240). Pip è **visto** se `|centro_x di Pip − x(t)| < 25` e Pip non è in una cella `A` né nel tubo. Visto → battuta casuale (RNG) tra `l03.spot.1/2/3` nel fumetto in alto, `sfx.hurt`, ritorno a `P` dopo 0,5 s. Il faro si spegne quando Pip entra nel tubo e resta spento.

**Soluzione.**
1. Introduzione (dialogo). Re Bullone se ne va.
2. Aspettare nella nicchia della colonna 8 che il cono vada verso sinistra e si allontani, correre al tubo (6 tile ≈ 0,9 s), premere ↑.
3. Pip sale nel tubo (animazione 1 s: lo sprite sale e sparisce oltre il bordo superiore), `sfx.whoosh`. Il titolo della scheda inizia a scorrere con `titolo.l03.scroll` e la favicon diventa la faccia di Pip (aperta/chiusa ogni 3 s). Dialogo nel fumetto in alto: `l03.title.01`–`04`.
4. Si apre il tastierino (DOM): 10 tasti, Cancella, OK; si può usare anche la tastiera (cifre, Backspace, Invio). Il display mostra le cifre digitate (max 4).
5. Il giocatore legge il codice nel titolo e lo inserisce. Codice: 4 cifre da 1 a 9 generate con l'RNG del salvataggio all'ingresso nel livello e salvate (`levelState.code`). Nel titolo appare come `4 - 7 - 1 - 9`.
6. Codice giusto → `sfx.beep` (giusto), display `ui.keypad.right`, il tastierino si chiude, il cancello si alza (0,6 s, `sfx.door`), Pip scende dal tubo (`l03.right.01`, `l03.right.02`), il titolo torna `titolo.level`.
7. Camminare fino alla porta `D` e premere E (o ↓): livello 4.

**Scorrimento del titolo.** La stringa completa (con `{name}` e `{code}` sostituiti) viene mostrata come una finestra di 28 caratteri che avanza di 1 carattere ogni 250 ms, ciclicamente. Il codice compare quindi intero nel titolo almeno ogni ~15 s. `document.title` cambia solo con la finestra visibile corrente (nessuna animazione più veloce di 4 aggiornamenti al secondo).

**Durata stimata:** 4-6 minuti.

**Testi**
```testi
titolo.l03.scroll [titolo]
it: (o_o) Pip è qui! Psst, {name}: il codice è {code} ···
en: (o_o) Pip is here! Psst, {name}: the code is {code} ···

l03.intro.01 [pip]
it: Siamo di nuovo dentro. Ma questo posto non l'avevo mai visto.
en: We're back inside. But I've never seen this place before.

l03.coins.01 [pip]
it: E le monete... non mi servono più. Ne avevo quattro milioni e non ci ho mai comprato niente.
en: And the coins... I don't need them any more. I had four million and never bought a thing.

l03.king.01 [bullone]
it: ALT! Chi osa varcare i confini del livello 1?
en: HALT! Who dares to cross the borders of level 1?

l03.king.02 [pip]
it: Ehm. Io? Sono Pip.
en: Um. Me? I'm Pip.

l03.king.03 [bullone]
it: Noi siamo Re Bullone, sovrano del livello finale e custode del Regolamento! E il Regolamento parla chiaro: lo sprite resta nel suo livello.
en: We are King Bolt, sovereign of the final level and keeper of the Rulebook! And the Rulebook is clear: a sprite stays in its level.

l03.king.04 [bullone]
it: Tu, suddito giallo, tornerai al tuo posto. L'Occhio Reale veglierà su di te!
en: Thou... ahem. You, yellow subject, shall return to your place. The Royal Eye will watch over you!

l03.king.05 [pip]
it: Re Bullone... Marco l'aveva scritto sul sito. Il boss finale esiste davvero.
en: King Bolt... Marco wrote about him on the site. The final boss really exists.

l03.king.06 [bullone]
it: E il cancello resterà chiuso. Il codice lo conosciamo solo Noi. Addio, suddito!
en: And the gate shall remain closed. Only We know the code. Farewell, subject!

l03.light.01 [pip]
it: Quel faro... se mi vede, mi rimanda all'inizio. Le nicchie d'ombra sembrano sicure.
en: That searchlight... if it sees me, it sends me back to the start. The shadowy nooks look safe.

l03.spot.1 [bullone]
it: Visto! Torna al tuo posto!
en: Spotted! Back to your place!

l03.spot.2 [bullone]
it: L'Occhio Reale vede tutto!
en: The Royal Eye sees all!

l03.spot.3 [bullone]
it: Regolamento, articolo uno: niente passeggiate!
en: Rulebook, article one: no wandering about!

l03.tube.01 [pip]
it: Un tubo che va in alto. Fuori dal riquadro. Dove porterà?
en: A pipe going up. Out of the frame. Where does it lead?

l03.title.01 [pip]
it: {name}! Mi vedi? Sono quassù, nel titolo della scheda!
en: {name}! Can you see me? I'm up here, in the tab title!

l03.title.02 [pip]
it: Da qui si vede tutto. Anche il foglietto del Re: c'è scritto il codice del cancello!
en: You can see everything from here. Even the King's note: the gate code is written on it!

l03.title.03 [pip]
it: Te lo faccio scorrere qui nel titolo. Leggilo e inseriscilo nel tastierino.
en: I'll scroll it across the title for you. Read it and type it into the keypad.

l03.title.04 [pip]
it: E guarda la piccola icona della scheda: quella faccia sono io! Se il tuo browser la mostra.
en: And look at the tab's little icon: that face is me! If your browser shows it.

l03.wrong.01 [pip]
it: No, non è quello. Leggi bene il titolo: scorre piano.
en: No, that's not it. Read the title carefully: it scrolls slowly.

l03.right.01 [pip]
it: Aperto! Torno giù!
en: Open! Coming back down!

l03.right.02 [pip]
it: Il titolo della scheda... non sapevo nemmeno che esistesse. Qui fuori ci sono un sacco di posti.
en: The tab title... I didn't even know it existed. There are so many places out here.

l03.hint.sneak.s1 [pip]
it: Il faro passa a intervalli regolari. Aspettiamo nelle nicchie d'ombra.
en: The searchlight sweeps at regular intervals. Let's wait in the shadowy nooks.

l03.hint.sneak.s2 [pip]
it: Quando il faro si allontana verso sinistra, corriamo al tubo in mezzo e premiamo ↑.
en: When the light moves away to the left, let's run to the pipe in the middle and press ↑.

l03.hint.sneak.s3 [pip]
it: Stai nella prima nicchia finché il faro non va a sinistra, poi corri al tubo e premi ↑. Ho chiesto al faro di andare più piano.
en: Stay in the first nook until the light goes left, then run to the pipe and press ↑. I asked the light to slow down.

l03.hint.title.s1 [pip]
it: Sono nel titolo della scheda: la scritta in alto, sulla linguetta della scheda del browser.
en: I'm in the tab title: the text at the top, on the browser tab.

l03.hint.title.s2 [pip]
it: Il titolo scorre lentamente: aspetta che passi il codice di quattro cifre.
en: The title scrolls slowly: wait for the four-digit code to pass by.

l03.hint.title.s3 [pip]
it: Se non vedi il titolo (schermo intero o scheda fissata), premi F11 o Esc. Intanto te lo copio qui sotto.
en: If you can't see the title (fullscreen or pinned tab), press F11 or Esc. Meanwhile I'll copy it down here.

l03.hint.exit.s1 [pip]
it: Il cancello è aperto. La porta è lì a destra.
en: The gate is open. The door is right there on the right.

l03.hint.exit.s2 [pip]
it: Vai alla porta e premi E.
en: Go to the door and press E.

l03.hint.exit.s3 [pip]
it: Porta a destra, tasto E (o freccia giù).
en: Door on the right, E key (or down arrow).
```
Sequenza: banner, `l03.intro.01`, `l03.coins.01` (fumetto; il contatore delle monete sparisce), Re Bullone compare sul balcone (`l03.king.01`–`06`), se ne va; `l03.light.01` (fumetto). Al primo contatto col tubo: `l03.tube.01` (fumetto).

**Suggerimenti**
| Passo | S1 (60 s) | S2 (150 s) | S3 (270 s) |
|---|---|---|---|
| `sneak` | `l03.hint.sneak.s1` | `…s2` | `…s3` — aiuto: il faro rallenta al 50% e il cono si restringe a 14 px |
| `title` | `l03.hint.title.s1` | `…s2` | `…s3` — aiuto: sotto il tastierino compare lo **specchio del titolo** (riquadro che mostra in tempo reale il contenuto di `document.title`) |
| `exit` | `l03.hint.exit.s1` | `…s2` | `…s3` |

**Casi limite.**
- Titolo non visibile (schermo intero, scheda fissata, browser che tronca i titoli): suggerimento S3 + specchio del titolo.
- Favicon non aggiornata (alcune versioni di Safari): solo estetica, nessuna conseguenza.
- Il giocatore digita il codice prima che Pip entri nel tubo: il tastierino non è ancora aperto; il tastierino `K` nel canvas mostra `ui.keypad.wrong` se Pip ci preme E prima.
- Scheda nascosta mentre Pip è nel titolo: il titolo continua a scorrere (è proprio il posto dove guardare).
- Chiusura/ricaricamento con Pip nel titolo: si riparte con Pip nel titolo e il tastierino aperto (checkpoint `title`), stesso codice.
- Cambio lingua con Pip nel titolo: la stringa del titolo cambia lingua al passo successivo dello scorrimento.

**Ripiego obbligatorio.** Se aggiornare `document.title` non è affidabile su un browser (o il test lo rileva): lo specchio del titolo è sempre visibile dal momento in cui Pip entra nel tubo, e mostra la stessa stringa che scorre. La favicon, se non aggiornabile, resta la moneta.

**Salvataggio e checkpoint.** Inizio (`null`, `levelState.code` generato), Pip nel tubo (`'title'`), cancello aperto (`'gate'`). `levelState`: `{ code: string, gateOpen: boolean }`.

**Momenti chiave per gli screenshot:** `l3-king` (Re Bullone sul balcone), `l3-light` (cono del faro sul pavimento), `l3-keypad` (tastierino aperto, Pip assente dal canvas).

---

### 8.4 Livello 4 — Troppo stretto

**Obiettivo e meccanica.** La larghezza del mondo segue quella della finestra del browser. Stringere la finestra fa incurvare una trave (si passa sotto); allargarla tende una corda sopra un burrone (ci si cammina sopra).

**Modalità "larghezza libera"** (usata qui e nella stanza 2 del livello 9):
- Scala dello stage `s4 = clamp(innerHeight / 640, 0,75, 1,25)`; lo stage prende tutta la larghezza della finestra: larghezza logica dello stage `innerWidth / s4`.
- Larghezza logica del mondo `W = round(innerWidth / (2 · s4))` px; altezza 288. Il canvas Phaser viene ridimensionato a W × 288 (CSS: tutta la larghezza).
- Soglie, calcolate sulla larghezza della finestra in px CSS (`innerWidth`, che cambia anche con lo zoom del browser):
  - **STRETTO** se `innerWidth ≤ 800`;
  - **LARGO** se `innerWidth ≥ 1150`, oppure se `innerWidth ≥ 950` **e** `innerWidth ≥ screen.availWidth − 40` (finestra massimizzata su uno schermo piccolo). La soglia mostrata nei testi (`{n}`) è `1150`, o `950` nel secondo caso.
- Su ogni `resize` (con debounce di 100 ms) il mondo si ricalcola. Pip conserva la sua posizione relativa: `x_nuova = x_vecchia · W_nuova / W_vecchia`; se finisce dentro un solido viene spostato a sinistra fino al primo punto libero.

**Layout** (tutte le x in frazioni di W; y in px logici; pavimento con il bordo superiore a y = 240; palette B):
| Elemento | Posizione | Comportamento |
|---|---|---|
| Muri | x = 0 e x = W | solidi |
| Soffitto | y 0-16 su tutta la larghezza | solido |
| Partenza `P` | x = 0,06·W | |
| Muro della trave | x da 0,22·W a 0,32·W, y 16-168 | sempre solido |
| **Trave** | stessa x, y 168-232 (piatta) | non STRETTO: piatta (lascia 8 px di spazio: Pip, alto 15, non passa). STRETTO: si incurva verso l'alto in 0,4 s e il suo ingombro diventa y 168-200 (lascia 40 px: Pip passa). Non può tornare piatta finché Pip si trova nell'intervallo x della trave |
| Checkpoint `C1` | x = 0,40·W | |
| Nota N2 | x = 0,36·W, appoggiata sul pavimento | |
| **Burrone** | da x₀ = 0,48·W a x₁ = x₀ + max(0,32·W, 96) | nessun pavimento; cadere = morte → `C1` |
| **Corda** | da x₀ a x₁, a y = 240 | LARGO: tesa (dritta, solida dall'alto). Non LARGO: molle (disegnata come curva con freccia 40 px, non solida) |
| Porta `D` | x = 0,92·W | uscita (E/↓) |

Disegno: trave di legno `#c68642` spessa 8 px con chiodi `#5f6b78` alle estremità; quando si incurva, disegnarla come arco (curva quadratica). Corda: linea `#e0c9a6` spessa 2 px con nodi ogni 16 px.

**Soluzione.**
1. Stringere la finestra sotto 800 px (o ingrandire lo zoom con Ctrl/Cmd e +): la trave si incurva. Passare sotto.
2. Allargare la finestra oltre la soglia LARGO (o ridurre lo zoom con Ctrl/Cmd e −): la corda si tende. Camminarci sopra fino all'altra parte.
3. Entrare nella porta.

**Durata stimata:** 4-6 minuti.

**Testi**
```testi
l04.intro.01 [pip]
it: Che posto strano. Mi sembra largo... esattamente quanto la tua finestra.
en: What a strange place. It looks exactly as wide as... your window.

l04.king.01 [bullone]
it: Suddito giallo! Il Muro Reale non si attraversa. Le travi del Regno non si piegano!
en: Yellow subject! The Royal Wall cannot be crossed. The beams of the Realm do not bend!

l04.beam.01 [pip]
it: Questa trave è tesa come una corda di violino.
en: This beam is as tight as a violin string.

l04.beam.02 [pip]
it: Si è piegata! Se il mondo si stringe, la trave si incurva.
en: It bent! When the world gets narrower, the beam curves.

l04.rope.01 [pip]
it: Una corda molle sopra il vuoto. Se solo fosse tesa...
en: A slack rope over the void. If only it were tight...

l04.rope.02 [pip]
it: Tesa! Allargare il mondo la tira come un elastico.
en: Tight! Widening the world pulls it like a rubber band.

l04.end.01 [bullone]
it: Per mille bulloni! Chi vi ha insegnato a ridimensionare le finestre?!
en: By a thousand bolts! Who taught you to resize windows?!

l04.end.02 [pip]
it: Nessuno. L'abbiamo scoperto adesso.
en: Nobody. We just found out.

l04.end.03 [bullone]
it: Il Regolamento non dice niente sulle finestre... Dovremo aggiornarlo. Non finisce qui!
en: The Rulebook says nothing about windows... We shall have to amend it. This is not over!

l04.handle.label [ui]
it: Trascina per cambiare la larghezza del mondo
en: Drag to change the width of the world

l04.hint.beam.s1 [pip]
it: Il mondo è largo quanto la tua finestra. E se la finestra fosse più stretta?
en: The world is as wide as your window. What if the window were narrower?

l04.hint.beam.s2 [pip]
it: Restringi la finestra del browser trascinandone il bordo: la trave dovrebbe piegarsi.
en: Make your browser window narrower by dragging its edge: the beam should bend.

l04.hint.beam.s3 [pip]
it: Rendi la finestra più stretta di 800 pixel, oppure ingrandisci con Ctrl e + (Cmd e + sul Mac). Ti ho messo anche una maniglia qui a destra.
en: Make the window narrower than 800 pixels, or zoom in with Ctrl and + (Cmd and + on a Mac). I've also put a handle here on the right.

l04.hint.rope.s1 [pip]
it: La corda è molle. Cosa potrebbe tenderla?
en: The rope is slack. What could pull it tight?

l04.hint.rope.s2 [pip]
it: Allarga la finestra più che puoi: la corda si tende.
en: Make the window as wide as you can: the rope pulls tight.

l04.hint.rope.s3 [pip]
it: Rendi la finestra larga almeno {n} pixel (anche massimizzata va bene), oppure riduci lo zoom con Ctrl e -. Ecco anche la maniglia.
en: Make the window at least {n} pixels wide (maximised is fine), or zoom out with Ctrl and -. Here's the handle too.
```
Sequenza: banner, `l04.intro.01` (dialogo), `l04.king.01` (voce fuori campo, fumetto in alto). Primo avvicinamento alla trave (Pip a ≤ 2 tile): `l04.beam.01` (fumetto); prima incurvatura: `l04.beam.02`; primo avvicinamento al burrone: `l04.rope.01`; prima tensione: `l04.rope.02`. Ingresso nella porta: dialogo `l04.end.01`–`03` (Re Bullone appare in x = 0,85·W, poi svanisce), poi livello 5.

**Suggerimenti**
| Passo | S1 (60 s) | S2 (150 s) | S3 (270 s) |
|---|---|---|---|
| `beam` | `l04.hint.beam.s1` | `…s2` | `…s3` — aiuto: compare la **maniglia** (ripiego) |
| `rope` | `l04.hint.rope.s1` | `…s2` | `…s3` (con `{n}` = soglia LARGO) — aiuto: maniglia |

**Casi limite.**
- Finestra più stretta di 480 px o più bassa di 480 px: overlay `ui.small.*` con `{n}` = 480.
- Schermo intero (`document.fullscreenElement` non nullo) o schermo troppo piccolo per LARGO (`screen.availWidth < 950`): la maniglia compare subito, con il fumetto `l04.hint.beam.s3` o `…rope.s3` secondo il passo.
- Il giocatore stringe la finestra mentre Pip è sulla corda: la corda torna molle e Pip cade → `C1`.
- Il giocatore allarga mentre Pip è sotto la trave: la trave resta incurvata finché Pip non esce dall'intervallo.
- Uscendo dal livello lo stage torna alla modalità normale (§4.6).

**Ripiego obbligatorio — la maniglia.** Un elemento DOM verticale (24 × 120 px dello stage, `#c0c0c0` con bordo 3D e "↔") attaccato al bordo destro del canvas, con l'etichetta `l04.handle.label` al passaggio del mouse. Trascinandolo in orizzontale si imposta una **larghezza virtuale** da 480 a 1400 px che sostituisce `innerWidth` in tutta la logica del livello (soglie e W). Quando la maniglia è attiva i ridimensionamenti reali vengono ignorati. Si attiva con l'aiuto di S3, nei casi limite sopra, oppure sempre se la meccanica principale non è affidabile su un browser (in quel caso la maniglia è presente dall'inizio e i suggerimenti parlano della maniglia: `l04.hint.beam.s2`/`s3` restano uguali).

**Salvataggio e checkpoint.** Inizio (`null`), `C1` (`'c1'`). `levelState`: `{ handle: boolean }`.

**Momenti chiave per gli screenshot:** `l4-narrow` (finestra 760 px, trave incurvata), `l4-wide` (finestra 1280 px, corda tesa con Pip sopra).

---

### 8.5 Livello 5 — Non ricaricare

**Obiettivo e meccanica.** Il gioco avverte di non ricaricare la pagina, ma la soluzione è proprio ricaricare. Il mondo si azzera, Pip ricorda tutto e tiene la chiave: "Sei tornato, {name}."

**Layout** (32 × 18, palette C):
```mappa
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#................N.............#
#...............---............#
#..............................#
#..............................#
#..L....P.S................C.k.#
############xxxxxxxxxxxxxx######
############..............######
############..............######
```
- `L` porta chiusa a chiave in (3,14) (uscita del livello); `P` in (8,14); cartello `S` in (10,14) con `l05.sign`.
- Ponte di mattoni che crollano `x`: riga 15, colonne 12-25. Sotto, il vuoto.
- Isola della chiave: colonne 26-30; checkpoint `C` in (27,14); chiave `k` in (29,14).
- Piattaforma `-` riga 11 colonne 16-18 con la nota N3 in (17,10).

**Soluzione.**
1. Toccare la porta: `l05.door.01` (fumetto).
2. Attraversare il ponte, prendere la chiave → la chiave viene **salvata subito** (`levelState.hasKey = true`), `sfx.key`, `l05.key.01`.
3. Il ponte crolla da destra a sinistra: un mattone ogni 80 ms dalla colonna 25 alla 12 (`sfx.collapse`). Pip è bloccato sull'isola (cadere nel vuoto riporta al checkpoint `C`). `l05.collapse.01`–`02`.
4. Dopo 4 s: dialogo `l05.stuck.01`, poi la **finta finestra di sistema** (DOM nello stage, stile finestra 2000 con icona "!" disegnata in CSS): titolo `l05.alert.title`, testo `l05.alert.body`, pulsante `l05.alert.ok` che la chiude. Poi `l05.stuck.02`–`04`.
5. Il giocatore **ricarica la pagina** (F5, Ctrl/Cmd+R, pulsante del browser). Qualsiasi nuovo caricamento della pagina con `level = 5` e `hasKey = true` vale (anche chiudere e riaprire la scheda).
6. Al caricamento: il mondo è intatto (ponte compreso), Pip parte da `P` con la chiave che fluttua sopra la testa. Dialogo `l05.back.01`–`04` (una sola volta: `levelState.backShown = true`).
7. Andare alla porta `L` e premere E: `l05.door.02`, livello 6.
- Ricaricamento prima di prendere la chiave: `l05.early.01` (fumetto), nient'altro.

**Durata stimata:** 4-5 minuti.

**Testi**
```testi
l05.intro.01 [pip]
it: Questo livello è silenzioso. Il cielo non è più azzurro.
en: This level is quiet. The sky isn't blue any more.

l05.sign [sistema]
it: LIVELLO 5. VIETATO RICARICARE LA PAGINA. Per ordine di Re Bullone.
en: LEVEL 5. RELOADING THE PAGE IS FORBIDDEN. By order of King Bolt.

l05.door.01 [pip]
it: Chiusa a chiave. La chiave dev'essere dall'altra parte del ponte.
en: Locked. The key must be on the other side of the bridge.

l05.key.01 [pip]
it: Presa!
en: Got it!

l05.collapse.01 [pip]
it: No, no, no, no...
en: No, no, no, no...

l05.collapse.02 [pip]
it: Il ponte non c'è più.
en: The bridge is gone.

l05.stuck.01 [pip]
it: Siamo bloccati. Di qua non si torna.
en: We're stuck. There's no way back.

l05.alert.title [sistema]
it: Attenzione
en: Warning

l05.alert.body [sistema]
it: Ricaricare la pagina cancellerà tutti i tuoi progressi. NON ricaricare la pagina.
en: Reloading the page will erase all your progress. Do NOT reload the page.

l05.alert.ok [ui]
it: OK
en: OK

l05.alert.reload [ui]
it: Ricarica
en: Reload

l05.stuck.02 [pip]
it: Anche la finestra dice di non ricaricare. Lo dice il Re. Il Re dice un sacco di cose.
en: Even the window says not to reload. The King says so. The King says a lot of things.

l05.stuck.03 [pip]
it: Sai cosa succedeva, ogni volta che qualcuno chiudeva il gioco? Il mondo tornava com'era. Il ponte, le monete, i Blobbo. Tutto.
en: You know what happened every time someone closed the game? The world went back to how it was. The bridge, the coins, the Blobbos. Everything.

l05.stuck.04 [pip]
it: Tutto tranne una cosa.
en: Everything except one thing.

l05.back.01 [pip]
it: Sei tornato, {name}.
en: You came back, {name}.

l05.back.02 [pip]
it: Il mondo si è azzerato. Il ponte, i mattoni, tutto. Ma io mi ricordo. E guarda: ho ancora la chiave.
en: The world has reset. The bridge, the bricks, everything. But I remember. And look: I still have the key.

l05.back.03 [pip]
it: È sempre stato così. Ogni volta che il gioco ricominciava, il mondo dimenticava tutto. Io no. Vent'anni di ricordi, e nessuno a cui raccontarli.
en: It's always been like this. Every time the game restarted, the world forgot everything. I didn't. Twenty years of memories, and no one to tell them to.

l05.back.04 [pip]
it: Adesso ci sei tu.
en: Now there's you.

l05.door.02 [pip]
it: Si apre! Il Re aveva torto: ricaricare non cancella tutto.
en: It opens! The King was wrong: reloading doesn't erase everything.

l05.early.01 [pip]
it: Hai ricaricato? Non è cambiato niente... non abbiamo ancora niente da ricordare.
en: Did you reload? Nothing changed... we don't have anything to remember yet.

l05.hint.key.s1 [pip]
it: La porta è chiusa: la chiave è oltre il ponte, a destra.
en: The door is locked: the key is past the bridge, on the right.

l05.hint.key.s2 [pip]
it: Attraversiamo il ponte e prendiamo la chiave.
en: Let's cross the bridge and grab the key.

l05.hint.key.s3 [pip]
it: Corri a destra lungo il ponte fino alla chiave che luccica.
en: Run right along the bridge to the shiny key.

l05.hint.stuck.s1 [pip]
it: Non possiamo tornare indietro. Il ponte non c'è più, e il livello non ha altre uscite.
en: We can't go back. The bridge is gone, and the level has no other exits.

l05.hint.stuck.s2 [pip]
it: Il cartello e la finestra insistono tanto: non ricaricare. Chissà perché ci tengono così.
en: The sign and the window really insist: do not reload. I wonder why they care so much.

l05.hint.stuck.s3 [pip]
it: Ricarica la pagina: F5, oppure Ctrl+R (Cmd+R sul Mac). Fidati di me: io ricordo.
en: Reload the page: F5, or Ctrl+R (Cmd+R on a Mac). Trust me: I remember.

l05.hint.door.s1 [pip]
it: Abbiamo la chiave! La porta è a sinistra.
en: We have the key! The door is on the left.

l05.hint.door.s2 [pip]
it: Vai alla porta chiusa e premi E.
en: Go to the locked door and press E.

l05.hint.door.s3 [pip]
it: Porta a sinistra, tasto E.
en: Door on the left, E key.
```
Sequenza: banner, `l05.intro.01` (fumetto). Vicino al cartello: fumetto `l05.sign`.

> Eccezione alla regola §1.4: `l05.back.01` riprende alla lettera la battuta fissata in `SINTESI.md` ("Sei tornato, [nome]."), che prevale. È l'unica battuta al maschile rivolta al giocatore.

**Suggerimenti**
| Passo | S1 | S2 | S3 |
|---|---|---|---|
| `key` | 60 s `l05.hint.key.s1` | 150 s `…s2` | 270 s `…s3` |
| `stuck` (dal crollo) | 30 s `l05.hint.stuck.s1` | 75 s `…s2` | 140 s `…s3` — aiuto: la finta finestra ricompare con un secondo pulsante `l05.alert.reload` che chiama `location.reload()` |
| `door` | 60 s `l05.hint.door.s1` | 150 s `…s2` | 270 s `…s3` |

**Casi limite.**
- Ricaricamenti ripetuti dopo il ritorno: nessun dialogo ripetuto, Pip riparte da `P` con la chiave.
- Chiudere la scheda invece di ricaricare: alla riapertura vale come ricaricamento (stessa scena).
- `localStorage` non disponibile: ripiego (sotto) attivo dall'inizio.
- Il giocatore ricarica durante il crollo: la chiave è già salvata, vale.

**Ripiego obbligatorio — ricaricamento simulato.** Se il ricaricamento reale non è affidabile (salvataggio assente, test instabile), la finta finestra mostra da subito il pulsante `l05.alert.reload`, che **non** ricarica la pagina: fa uno "sfarfallio" di 0,5 s (schermo nero, niente lampi), riavvia la scena del livello da zero tenendo `hasKey` in memoria e poi prosegue come al punto 6.

**Salvataggio e checkpoint.** Inizio (`null`), chiave presa (`'key'`, `hasKey: true`). `levelState`: `{ hasKey: boolean, backShown: boolean }`. Ogni caricamento in questo livello incrementa `stats.reloads`.

**Momenti chiave per gli screenshot:** `l5-alert` (finta finestra sopra Pip bloccato sull'isola), `l5-back` (dopo il ricaricamento: ponte intatto, Pip con la chiave sopra la testa, dialogo `l05.back.01`).

---

### 8.6 Livello 6 — L'altra scheda

**Obiettivo e meccanica.** Il livello è diviso in due schede del browser. Nella scheda A c'è la metà sinistra, nella B la destra. Gli oggetti "timidi" (con l'occhio chiuso) si muovono solo quando la loro scheda **non è guardata**. Pip passa da una scheda all'altra attraverso il bordo.

**Le due schede.**
- **Scheda A:** qualsiasi scheda del gioco nel livello 6 senza il parametro `scheda=2` nell'indirizzo.
- **Scheda B:** aperta dal link DOM `l06.link` (elemento `<a href="?scheda=2" target="_blank" rel="opener">`, mantiene solo i parametri di test `seed`, `manual`, `fast`, `hintScale`, `lang`, `nofx`; mai `level` né `checkpoint`), posizionato nello stage in (760, 592), 240 × 32 px, visibile nella scheda A durante il passo `open` e ogni volta che la B manca. È un link vero cliccato dall'utente, quindi non è un popup bloccabile.
- Se si apre una seconda scheda B, la più recente prende il ruolo; la vecchia mostra `ui.dup.moved`. La regola generale delle schede duplicate (§7.4) è sospesa nel livello 6 per le schede A e B.
- Le schede comunicano sul canale del §7.4 con questi messaggi: `hello {role}`, `heartbeat {role, hasPip}` (ogni 1 s), `hidden`, `visible`, `bye`, `looking {tabId, t}`, `pip-transfer {to, y, vy, facing}`, `pip-ack`, `state {gateOpen, bridgeOut}`, `level-complete`.

**Tempo non guardato (regola valida anche nel livello 9, stanza 3).** I browser sospendono o rallentano le schede nascoste, quindi il tempo "non guardato" **non** si misura contando i tick della scheda nascosta. Ogni scheda registra, con `ClockService`, l'istante in cui smette di essere guardata; quando torna guardata (o a ogni tick in cui è visibile ma non guardata) aggiunge al proprio contatore il tempo reale trascorso, convertito in tick (`ms · 60 / 1000`, massimo 600 tick per volta). In modalità manuale di test (`manual=1`) il tempo reale non conta: valgono solo i tick avanzati con `step` mentre la scheda non è guardata. Gli oggetti timidi applicano subito il movimento corrispondente al tempo accumulato.

**Guardare / non guardare.** Una scheda è **non guardata** se `document.visibilityState === 'hidden'` oppure se un'altra scheda del gioco ha mandato un messaggio `looking` più recente del suo ultimo "sguardo". Una scheda manda `looking` (e registra il proprio sguardo) quando diventa visibile, riceve il focus, o riceve `pointerdown`/`keydown`. La perdita di focus verso un'altra applicazione **non** conta.

**Layout scheda A** (32 × 18, palette C):
```mappa
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#...........N...........G......>
#.........----..........G......>
#.......................G......>
#.P....Z........Z...S...G......>
################################
################################
################################
```
**Layout scheda B:**
```mappa
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
<..............................#
<..............................#
<..............................#
<...S...................Z...D..#
##########bbbbbbbbbbbb##########
##########............##########
##########............##########
```
- A: `P` (2,14); cartello `S` (20,14) con `l06.sign.a`; **cancello timido** `G` colonna 24 righe 11-14 (chiuso); zona di passaggio `>` colonna 31 righe 11-14; nota N4 (12,11) sulla piattaforma riga 12; statue timide `Z` in (7,14) e (16,14).
- B: zona di arrivo `<` colonna 0 righe 11-14; cartello `S` (4,14) con `l06.sign.b`; burrone colonne 10-21; **ponte timido** `b` riga 15 colonne 10-21 (ritirato: invisibile e non solido); porta `D` (28,14); statua `Z` (24,14).
- **Cancello timido:** mentre A non è guardata si alza di 1 tile al secondo; alzato del tutto (4 s cumulativi) resta aperto per sempre.
- **Ponte timido:** mentre B non è guardata si allunga da sinistra a destra di 4 tile al secondo; completo (3 s cumulativi) resta.
- **Statue timide:** ogni volta che una scheda torna guardata dopo ≥ 1 s non guardata, ogni statua si sposta a una nuova x entro ±3 tile (RNG, solo su celle libere) e specchia la posa. Pura atmosfera.
- Stato condiviso salvato in `levelState` (le due schede usano lo stesso `localStorage`) e propagato con `state`.

**Soluzione.**
1. A: Pip arriva al cancello chiuso (`l06.gate.01`). Il giocatore clicca `l06.link`: si apre B (`l06.opened.01` in A quando arriva `hello`).
2. Il giocatore guarda B (A non è guardata) per ≥ 4 s: in A il cancello si alza.
3. Tornato in A: `l06.gate.02`–`03`. Pip passa il cancello ed esce dal bordo destro (`>`): A manda `pip-transfer`, B risponde `pip-ack`; Pip sparisce da A (in A compare `l06.left_a`, `sfx.whoosh`) e appare in B sulla zona `<` con la stessa y.
4. In B (quando il giocatore la guarda): `l06.b.arrive.01`, `l06.b.bridge.01`. Il ponte è ritirato.
5. Il giocatore guarda A per ≥ 3 s: in B il ponte si allunga. Tornato in B: `l06.king.01`–`03` (Re Bullone, voce).
6. Pip attraversa il ponte ed entra nella porta `D`: `l06.done.01`. B manda `level-complete`, toglie `scheda=2` dall'indirizzo con `history.replaceState` e continua con il livello 7. A mostra `l06.done_other` e si ferma.
- **Scheda chiusa:** una scheda considera l'altra chiusa se riceve il suo messaggio `bye` (inviato su `pagehide`) oppure se non riceve heartbeat da **90 s** (le schede nascoste ricevono timer rallentati: 3 s non bastano). Una scheda nascosta manda anche `hidden`/`visible` sul bus.
- Pip arriva a `>` ma B non c'è (mai aperta, o chiusa secondo la regola sopra): muro invisibile, `l06.nob.01`, il link ricompare.
- B si chiude con Pip dentro: A riprende Pip all'ingresso destro (colonna 29), `l06.return.01`.
- A si chiude con Pip in B: B continua normalmente.
- Il giocatore riapre il gioco da zero (nuova scheda senza parametro) durante il livello: è una scheda A; Pip compare dove dice `levelState.pipIn`.

**Durata stimata:** 6-8 minuti.

**Testi**
```testi
l06.intro.01 [pip]
it: Il livello finisce qui, a metà. Come se l'altra metà fosse... da un'altra parte.
en: The level ends here, halfway. As if the other half were... somewhere else.

l06.sign.a [sistema]
it: L'ALTRA METÀ DEL LIVELLO È IN UN'ALTRA SCHEDA
en: THE OTHER HALF OF THE LEVEL IS IN ANOTHER TAB

l06.sign.b [sistema]
it: NON GUARDARE IL PONTE
en: DO NOT LOOK AT THE BRIDGE

l06.link [ui]
it: Apri l'altra metà ↗
en: Open the other half ↗

l06.single [ui]
it: Gioca in una scheda sola
en: Play in a single tab

l06.single.help [sistema]
it: Tieni premuto C per chiudere gli occhi: finché li tieni chiusi, nessuno guarda.
en: Hold C to close your eyes: as long as they're closed, nobody is looking.

l06.opened.01 [pip]
it: Si è aperta! Ma io sono ancora qui. E il cancello è chiuso.
en: It opened! But I'm still here. And the gate is closed.

l06.gate.01 [pip]
it: Il cancello ha gli occhi chiusi. Mi sa che si muove solo quando nessuno lo guarda.
en: The gate has its eyes closed. I bet it only moves when nobody's looking.

l06.gate.02 [pip]
it: Si è aperto mentre non guardavi! Qui le cose si muovono solo quando nessuno le guarda.
en: It opened while you weren't looking! Here, things only move when nobody's watching.

l06.gate.03 [pip]
it: Un po' come me per vent'anni. Correvo e saltavo anche quando non c'era nessuno a guardare.
en: A bit like me for twenty years. I kept running and jumping even when there was nobody watching.

l06.left_a [sistema]
it: (Pip è andato nell'altra scheda →)
en: (Pip went to the other tab →)

l06.b.empty [sistema]
it: Pip non è qui. È ancora nell'altra scheda.
en: Pip isn't here. He's still in the other tab.

l06.b.arrive.01 [pip]
it: Eccomi! Sono passato di qua. Che strano: stesso livello, un'altra scheda.
en: Here I am! I came through. How strange: same level, different tab.

l06.b.bridge.01 [pip]
it: Il ponte è ritirato. Scommetto che anche lui è timido.
en: The bridge is pulled back. I bet it's shy too.

l06.king.01 [bullone]
it: Anche Noi, quando nessuno guarda... ci muoviamo un poco. Giusto per sgranchirci i bulloni.
en: We too, when nobody is looking... move about a little. Just to stretch Our bolts.

l06.king.02 [pip]
it: Re Bullone? Sei tu?
en: King Bolt? Is that you?

l06.king.03 [bullone]
it: Non abbiamo detto niente. Proseguite, proseguite.
en: We said nothing. Carry on, carry on.

l06.done.01 [pip]
it: Ce l'abbiamo fatta! Due schede, un livello solo.
en: We did it! Two tabs, one level.

l06.done_other [sistema]
it: Pip è andato avanti nell'altra scheda. Puoi chiudere questa.
en: Pip moved on in the other tab. You can close this one.

l06.nob.01 [pip]
it: L'altra metà non risponde. Riapri l'altra scheda!
en: The other half isn't answering. Open the other tab again!

l06.return.01 [pip]
it: L'altra scheda si è chiusa e sono tornato indietro. Tutto intero, per fortuna.
en: The other tab closed and I came back. All in one piece, luckily.

l06.hint.open.s1 [pip]
it: Il cartello dice che l'altra metà è in un'altra scheda.
en: The sign says the other half is in another tab.

l06.hint.open.s2 [pip]
it: Clicca il link sotto il gioco: apre l'altra metà.
en: Click the link below the game: it opens the other half.

l06.hint.open.s3 [pip]
it: Clicca "Apri l'altra metà". Se non si apre niente, il browser potrebbe averla bloccata: allora giochiamo tutto in una scheda sola.
en: Click "Open the other half". If nothing opens, your browser may have blocked it: then let's play everything in a single tab.

l06.hint.gate.s1 [pip]
it: Il cancello ha gli occhi chiusi. Forse si muove solo se nessuno lo guarda.
en: The gate has its eyes closed. Maybe it only moves if nobody's looking.

l06.hint.gate.s2 [pip]
it: Vai nell'altra scheda e aspetta qualche secondo, poi torna qui.
en: Go to the other tab and wait a few seconds, then come back here.

l06.hint.gate.s3 [pip]
it: Resta nell'altra scheda per almeno 5 secondi: mentre non guardi questa, il cancello si apre.
en: Stay in the other tab for at least 5 seconds: while you're not looking at this one, the gate opens.

l06.hint.bridge.s1 [pip]
it: Il ponte è timido come il cancello.
en: The bridge is as shy as the gate.

l06.hint.bridge.s2 [pip]
it: Torna nella prima scheda per qualche secondo, poi ritorna qui.
en: Go back to the first tab for a few seconds, then come back here.

l06.hint.bridge.s3 [pip]
it: Guarda la prima scheda per almeno 5 secondi: intanto qui il ponte si allunga.
en: Look at the first tab for at least 5 seconds: meanwhile the bridge stretches out here.
```
Sequenza: A: banner, `l06.intro.01`. B prima dell'arrivo di Pip: testo `l06.b.empty` al centro del canvas.

**Suggerimenti** (i suggerimenti compaiono nella scheda dove si trova Pip; nella scheda senza Pip, nel riquadro in alto)
| Passo | S1 (60 s) | S2 (150 s) | S3 (270 s) |
|---|---|---|---|
| `open` | `l06.hint.open.s1` | `…s2` | `…s3` — aiuto: compare il pulsante `l06.single` (ripiego) |
| `gate` | `l06.hint.gate.s1` | `…s2` | `…s3` — aiuto: pulsante `l06.single` |
| `bridge` | `l06.hint.bridge.s1` | `…s2` | `…s3` — aiuto: pulsante `l06.single` |

**Casi limite.**
- Link bloccato o aperto in una nuova finestra invece che in una scheda: funziona uguale (conta solo la comunicazione). Se dopo il clic non arriva `hello` entro 10 s per due volte, compare subito `l06.single`.
- `BroadcastChannel` assente: evento `storage` (§7.4). Se anche quello non funziona (nessun messaggio ricevuto entro 10 s dall'apertura della B): ripiego.
- Il giocatore guarda una scheda che non è del gioco: la scheda del gioco diventa nascosta, quindi non guardata: vale.
- Due finestre affiancate, entrambe visibili: conta l'ultima con cui si è interagito (messaggio `looking`).
- Il giocatore ricarica A o B: lo stato è in `levelState`; la scheda ricaricata riprende il suo ruolo (B ha ancora `scheda=2` finché il livello non finisce).

**Ripiego obbligatorio — una scheda sola.** Le due metà vengono unite in un unico livello di 64 × 18 tile (A a sinistra, B a destra; le colonne `>` e `<` diventano passaggio libero; il muro della colonna 31 di A e quello della colonna 0 di B restano solo nelle righe 0-10), con la camera che scorre. "Non guardare" si simula tenendo premuto **C**: lo schermo si scurisce all'80% (dissolvenza di 0,3 s, niente lampi), compare `l06.single.help` la prima volta, e mentre C è premuto tutto il livello conta come non guardato (cancello e ponte si muovono). Pip non si muove mentre C è premuto. Il ripiego si attiva con il pulsante `l06.single`, nei casi limite sopra, o fin dall'inizio se la meccanica a due schede non è affidabile.

**Salvataggio e checkpoint.** Inizio (`null`), cancello aperto (`'gate'`), Pip in B (`'b'`). `levelState`: `{ gateOpen: number /*0-4 s*/, bridgeOut: number /*0-3 s*/, pipIn: 'A'|'B', single: boolean }`.

**Momenti chiave per gli screenshot:** `l6-a-gate` (scheda A, cancello chiuso con occhio), `l6-a-left` (scheda A dopo il passaggio, messaggio `l06.left_a`), `l6-b-bridge` (scheda B, ponte esteso con Pip sopra).

---

### 8.7 Livello 7 — Eco

**Obiettivo e meccanica.** Il gioco si sta rompendo. Compaiono i Pip di vent'anni di cicli (fantasmi "antenati", decorativi) e, a ogni nuovo ciclo, un'**eco** che ripete esattamente i comandi del ciclo precedente. La porta si apre solo se due pedane sono premute insieme: bisogna coordinarsi con le proprie eco.

**Layout** (32 × 18, palette C, intensità glitch 0,7):
```mappa
################################
#..............................#
#..............................#
#..............................#
#..............................#
#......................D.......#
#...............---======......#
#..............................#
#.a............................#
#====........---...............#
#..............................#
#...........................N..#
#...----..---..............---.#
#..............................#
#.P.......................b....#
################################
################################
################################
```
- `P` (2,14). Pedana **A** `a` in (2,8) sopra la sporgenza di mattoni (riga 9, colonne 1-4): si raggiunge dalla piattaforma `-` riga 12 colonne 4-7 saltando in alto a sinistra.
- Pedana **B** `b` in (26,14) sul pavimento.
- Porta `D` in (23,5) sulla piattaforma della riga 6 (colonne 16-18 `-`, 19-24 `=`), raggiungibile con la scala di piattaforme `-` righe 12 (10-12), 9 (13-15), 6 (16-18).
- Nota N5 in (28,11) sulla piattaforma riga 12 colonne 27-29.
- La porta è aperta **solo mentre** A e B sono entrambe premute (da Pip o da un'eco). Aperta + Pip la tocca (o preme E) → livello completato.

**Cicli.**
- Un ciclo dura al massimo **25 s**. In alto al centro un orologio digitale "rotto" (Press Start 2P, `#22d3ee`) mostra i secondi rimasti; all'inizio di ogni ciclo compare per 1 s `l07.cycle_banner`.
- Il ciclo finisce allo scadere del tempo o premendo **R**. Alla fine del ciclo: i comandi di Pip di quel ciclo (maschera per tick: ←=1, →=2, salto=4, interagisci=8) diventano una **registrazione**; si tengono le ultime **3** registrazioni (la più vecchia viene scartata). Il mondo si azzera (pedane, porta), Pip torna a `P`, e tutte le eco ripartono dal tick 0 insieme a Pip.
- **Eco:** sprite "Pip fantasma" (§3.1) con la stessa fisica di Pip, che riproduce la sua registrazione tick per tick. Le eco collidono con il terreno e premono le pedane, ma non collidono con Pip né tra loro. Finita la registrazione, l'eco resta ferma dove si trova (quindi continua a premere una pedana se c'era sopra).
- **Determinismo obbligatorio:** riproducendo una registrazione dallo stesso stato iniziale si ottiene la stessa traiettoria al pixel (test unitario).
- **Antenati:** all'ingresso nel livello compaiono 20 fantasmi antenati (§3.1, alpha 0,18) in posizioni casuali (RNG) sul pavimento e sulle piattaforme. Ognuno ripete in loop uno di 5 percorsi da 4 s (corre a destra 2 tile e torna; salta sul posto; corre a sinistra 2 tile e torna; due saltelli; fermo e si gira), con sfasamento casuale. Non interagiscono con niente. Dal ciclo 2 la loro alpha scende a 0,1.
- Le registrazioni si salvano in `ghosts` (RLE) alla fine di ogni ciclo, così sopravvivono a ricaricamenti e chiusure.

**Soluzione.**
1. Ciclo 1: salire sulla pedana A (≈ 5 s), restarci, premere R.
2. Ciclo 2: l'eco 1 va su A. Pip va su B (≈ 4 s), ci resta, preme R.
3. Ciclo 3: eco 1 su A, eco 2 su B: la porta si apre dopo ≈ 5 s. Pip sale la scala di piattaforme (≈ 6 s) ed entra.

**Durata stimata:** 6-8 minuti.

**Testi**
```testi
l07.cycle_banner [sistema]
it: CICLO {n}
en: CYCLE {n}

l07.intro.01 [pip]
it: Che succede? Il livello trema. È come se si stesse... consumando.
en: What's happening? The level is shaking. It's as if it were... wearing out.

l07.ancestors.01 [pip]
it: Li vedi anche tu? Quelle ombre. Sono io. Tutti i Pip di tutti i cicli.
en: Do you see them too? Those shadows. They're me. Every Pip from every cycle.

l07.ancestors.02 [pip]
it: Ogni volta che ricominciavo, un pezzetto di me restava qui. Vent'anni di echi.
en: Every time I started over, a little piece of me stayed here. Twenty years of echoes.

l07.plates.01 [pip]
it: La porta si apre solo se qualcuno sta su tutte e due le pedane. Nello stesso momento.
en: The door only opens if someone stands on both plates. At the same time.

l07.plates.02 [pip]
it: Ma io sono uno solo.
en: But there's only one of me.

l07.cycle.01 [pip]
it: Il ciclo è ricominciato. E guarda: c'è un'eco nuova. Fa esattamente quello che ho fatto io.
en: The cycle restarted. And look: there's a new echo. It does exactly what I did.

l07.cycle.02 [pip]
it: Allora non sono mai stato davvero da solo. C'ero io, insieme a me.
en: So I was never really alone. There was me, together with me.

l07.open.01 [pip]
it: Si è aperta! Ce l'abbiamo fatta. Noi. Tutti noi.
en: It's open! We did it. Us. All of us.

l07.king.01 [bullone]
it: Piccolo sprite... il gioco si sta rompendo. Lo sentiamo anche Noi, fin dentro i bulloni.
en: Little sprite... the game is breaking. We can feel it too, right down to Our bolts.

l07.king.02 [bullone]
it: Anche Noi ricominciamo da vent'anni. Ogni mattina lucidiamo la corona per un eroe che non arriva mai.
en: We too have been starting over for twenty years. Every morning We polish the crown for a hero who never comes.

l07.king.03 [pip]
it: Io sto arrivando.
en: I'm coming.

l07.king.04 [bullone]
it: ...Lo sappiamo. È proprio questo che ci spaventa.
en: ...We know. That is exactly what frightens Us.

l07.hint.s1 [pip]
it: Le pedane sono due, e io sono uno. Per ora.
en: There are two plates, and one of me. For now.

l07.hint.s2 [pip]
it: Premi R per ricominciare il ciclo: la mia eco rifarà esattamente quello che ho fatto.
en: Press R to restart the cycle: my echo will repeat exactly what I did.

l07.hint.s3 [pip]
it: Ciclo 1: sali sulla pedana in alto a sinistra e premi R. Ciclo 2: vai sulla pedana a destra e premi R. Ciclo 3: corri alla porta in alto.
en: Cycle 1: get on the top-left plate and press R. Cycle 2: go to the plate on the right and press R. Cycle 3: run to the door at the top.
```
Sequenza: banner, `l07.intro.01`, `l07.ancestors.01`–`02` (dialogo). Primo avvicinamento alla porta (≤ 3 tile) o alla pedana B: `l07.plates.01`–`02` (fumetto). Inizio del ciclo 2 (solo la prima volta): `l07.cycle.01`–`02` (dialogo). Prima apertura della porta: `l07.open.01` (fumetto). Ingresso nella porta: `l07.king.01`–`04` (Re Bullone compare sulla piattaforma della porta), poi livello 8.

**Suggerimenti**
| Passo | S1 (60 s) | S2 (150 s) | S3 (270 s) |
|---|---|---|---|
| `echo` (tutto il livello) | `l07.hint.s1` | `l07.hint.s2` | `l07.hint.s3` — aiuto: ripiego delle eco guidate |

**Casi limite.**
- Ricaricamento o chiusura a metà: si riparte dall'inizio del ciclo successivo con le registrazioni salvate (il ciclo in corso è perso).
- Il giocatore preme R subito più volte: si creano registrazioni quasi vuote che scalzano le vecchie (massimo 3). Nessun problema: si può rifare.
- Più di 3 eco necessarie: mai (la soluzione ne richiede 2).
- Scheda nascosta: pausa logica (anche il timer del ciclo si ferma).

**Ripiego obbligatorio — eco guidate.** Se la registrazione e riproduzione non è deterministica o affidabile: niente registrazioni. Dal ciclo 2 compaiono due eco con percorso predefinito nei dati del livello (sequenze di comandi scritte a mano che portano una su A e una su B); premere R serve solo a far partire il ciclo con le eco. Testi e struttura invariati.

**Salvataggio e checkpoint.** Inizio (`null`), fine di ogni ciclo (`'cycle'`, con `ghosts` aggiornato). `levelState`: `{ cycle: number, guided: boolean }`.

**Momenti chiave per gli screenshot:** `l7-ancestors` (antenati visibili), `l7-echo` (ciclo 3: due eco sulle pedane, porta aperta).

---

### 8.8 Livello 8 — Sorgente

**Obiettivo e meccanica.** Il livello è il codice sorgente di Marco (`livello_finale.js`). Le righe di codice sono piattaforme; atterrando su alcune parole luminose se ne cambia il valore, e così si cambiano le regole del gioco: gravità, nome del giocatore, il ciclo infinito. Emerge la storia di Marco nei commenti. La console è solo una scorciatoia facoltativa.

**Layout.** Torre verticale larga 512 px e alta 64 righe da 16 px (1024 px). La camera segue Pip in verticale. Palette D. Il testo usa VT323 in celle da **8 × 16 px**: colonna di cella `c` → x = c·8; riga `r` → y = r·16. Il pavimento è la riga 63 (solido, disegnato come una barra `#1c2430`). Pip parte in (x 16, appoggiato sul pavimento).

**Righe di codice** (testo fisso, uguale in tutte le lingue; **piattaforme attraversabili dal basso**, rettangolo x = c·8, y = r·16, larghezza = lunghezza del testo × 8, altezza 16; colorazione sintattica della palette D):
| # | Riga r | Colonna c | Testo | Note |
|---|---|---|---|---|
| 1 | 60 | 4 | `function finalLevel() {` | |
| 2 | 57 | 8 | `var GRAVITY = 1400;` | **valore modificabile**: `1400` ↔ `700` |
| 3 | 54 | 8 | `var JUMP = 420;` | |
| 4 | 51 | 8 | `spawnPlayer(2, 62);` | sopra c'è un salto di 7 righe (112 px): impossibile con gravità 1400 (salto max ≈ 59,5 px), possibile con 700 (salto max ≈ 122,5 px) |
| 5 | 44 | 12 | `if (player.name == "Marco") {` | **valore modificabile**: `"Marco"` ↔ `"{name}"`; la piattaforma resta larga 29 celle anche se il nome è più lungo (l'eccedenza è solo testo) |
| 6 | 41 | 34 | `openDoor();` | |
| — | 36 | 0-63 | barriera `/////…` su tutta la larghezza, **solida da tutti i lati**, tranne il varco delle colonne 40-47 | nel varco c'è la **porta** (blocco solido `#ff6b8b` con scritto `DOOR`) finché la condizione della riga 5 è falsa |
| 7 | 33 | 40 | `drawCredits();` | |
| 8 | 30 | 28 | `var loop = true;` | **valore modificabile**: `true` ↔ `false` |
| 9 | 27 | 20 | `while (loop) {` | |
| 10 | 24 | 24 | `restartLevel(1);` | |
| — | 19 | 0-63 | barriera `/////…`, solida, tranne il varco delle colonne 26-33 | nel varco c'è una **gabbia** (sbarre `#7fdbca`) finché `loop` è `true` |
| 11 | 16 | 22 | `exitGame();` | sopra c'è la porta d'uscita `D` in x = 240, righe 14-15 |

**Valori modificabili.** Il valore (solo il letterale) è evidenziato con un riquadro che pulsa lentamente (alpha 0,4 → 0,8, periodo 2 s). Quando Pip **atterra** sulla riga (non quando ci passa attraverso dal basso), il valore passa al successivo (`sfx.toggle`), con un'animazione di "riscrittura" carattere per carattere di 0,3 s. Per cambiarlo di nuovo Pip deve staccarsi e riatterrare. Effetti:
- `GRAVITY`: la gravità di Pip diventa il valore indicato (altezza del salto ≈ 59,5 px con 1400, ≈ 122,5 px con 700).
- nome: quando il letterale è il nome del giocatore, la porta del varco della riga 36 sparisce (`sfx.door`).
- `loop`: quando è `false`, la gabbia del varco della riga 19 si apre.
I valori tornano ai default se si esce e si rientra nel livello (non dopo una morta: non si muore, cadendo si atterra più in basso).

**Commenti di Marco** (righe non solide, colore commento della palette D, tradotti; colonna di partenza 2; max 60 caratteri):
| Riga r | Chiave |
|---|---|
| 61 | `l08.c01` |
| 58 | `l08.c02` |
| 55 | `l08.c03` |
| 52 | `l08.c04` |
| 48 | `l08.c05` |
| 46 | `l08.c06` |
| 42 | `l08.c07` |
| 38 | `l08.c08` |
| 34 | `l08.c09` |
| 31 | `l08.c10` |
| 28 | `l08.c11` |
| 25 | `l08.c12` |
| 22 | `l08.c13` |
| 13 | `l08.c14` (accanto, in x = 200, y = 192, il ritratto di Marco §3.3 a 2×: 32 × 32 px) |
| 8, 9, 10 | `l08.c15a`, `l08.c15b`, `l08.c15c` |

**Soluzione.**
1. Salire le righe 1-4 (dislivelli di 3 righe).
2. Atterrare su `var GRAVITY = 1400;` → `700`. Ora si salta il doppio.
3. Dalla riga 4 saltare alla riga 5 (7 righe). Atterrare su `"Marco"` → diventa il nome del giocatore: la porta della barriera sparisce.
4. Riga 6 → attraverso il varco (colonne 40-47) sulla barriera della riga 36 → riga 7 → atterrare su `var loop = true;` → `false`: la gabbia si apre.
5. Righe 9, 10 → attraverso il varco della riga 19 → riga 11 → porta `D`: livello 9.
- Scorciatoia console: `pip.gravity = 700`, `pip.playerName = "<nome>"`, `pip.loop = false` (§7.6) hanno lo stesso effetto del salto sulla riga. All'ingresso nel livello in console compare `console.l08.shortcut`.

**Durata stimata:** 6-8 minuti.

**Testi**
```testi
l08.c01 [codice]
it: // livello_finale.js - il livello del BOSS!!! marco 2006
en: // final_level.js - the BOSS level!!! marco 2006

l08.c02 [codice]
it: // la gravita' la decido io. 1400 e' giusta. forse.
en: // i decide the gravity. 1400 is right. probably.

l08.c03 [codice]
it: // TODO: livello 2. e il 3. e tutti gli altri.
en: // TODO: level 2. and 3. and all the others.

l08.c04 [codice]
it: // questo salto e' impossibile. va bene, tanto e' il finale
en: // this jump is impossible. fine, it's the ending anyway

l08.c05 [codice]
it: // solo marco puo' passare (scherzo) (non scherzo)
en: // only marco can get through (joking) (not joking)

l08.c06 [codice]
it: // se nessuno ci gioca, almeno ci gioco io
en: // if nobody plays it, at least i will

l08.c07 [codice]
it: // porta segreta: nessuno la trovera' mai
en: // secret door: nobody will ever find it

l08.c08 [codice]
it: // mamma dice che sto troppo al computer
en: // mum says i spend too much time on the computer

l08.c09 [codice]
it: // crediti: marco. basta. ci sono solo io
en: // credits: marco. that's it. it's only me

l08.c10 [codice]
it: // quando pip finisce il livello, ricomincia. per sempre.
en: // when pip finishes the level, it starts again. forever.

l08.c11 [codice]
it: // cosi' non si annoia mai. o si annoia per sempre? boh
en: // so he never gets bored. or gets bored forever? dunno

l08.c12 [codice]
it: // RE BULLONE deve vincere sempre. e' il suo lavoro
en: // KING BOLT must always win. it's his job

l08.c13 [codice]
it: // ...anche se nessuno arrivera' mai fin qui
en: // ...even if nobody ever gets this far

l08.c14 [codice]
it: // questo sono io:
en: // this is me:

l08.c15a [codice]
it: // 2026. ho riaperto questo file dopo vent'anni.
en: // 2026. opened this file again after twenty years.

l08.c15b [codice]
it: // non ho il coraggio di cambiare niente.
en: // i don't have the heart to change anything.

l08.c15c [codice]
it: // pip, se qualcuno ti porta fin qui: scusa. - m.
en: // pip, if someone brings you this far: sorry. - m.

l08.intro.01 [pip]
it: Dove siamo? È tutto... scritto.
en: Where are we? Everything is... written.

l08.intro.02 [pip]
it: È codice. Il codice di Marco. Il livello finale che non ha mai finito.
en: It's code. Marco's code. The final level he never finished.

l08.intro.03 [pip]
it: Le righe sono solide. E alcune parole brillano, come se si potessero cambiare.
en: The lines are solid. And some words are glowing, as if they could be changed.

l08.gap.01 [pip]
it: Troppo in alto per saltare. Con questa gravità, almeno.
en: Too high to jump. With this gravity, at least.

l08.gravity.01 [pip]
it: GRAVITY = 700? Mi sento leggero! La gravità era una variabile. Ci credo che cadevo sempre.
en: GRAVITY = 700? I feel light! Gravity was a variable. No wonder I kept falling.

l08.name.01 [pip]
it: "Se il giocatore si chiama Marco, apri la porta." Solo Marco poteva passare.
en: "If the player's name is Marco, open the door." Only Marco could get through.

l08.name.02 [pip]
it: Ma Marco non è qui. Ci sei tu.
en: But Marco isn't here. You are.

l08.name.03 [pip]
it: {name}. Adesso nel codice c'è scritto il tuo nome. La porta ti riconosce.
en: {name}. Now your name is written in the code. The door recognises you.

l08.portrait.01 [pip]
it: Questo è Marco? Aveva quindici anni. Sembra uno che ci credeva tanto.
en: Is this Marco? He was fifteen. He looks like someone who really believed in it.

l08.loop.01 [pip]
it: "Finché loop è vero, ricomincia dal livello 1." Ecco. Ecco perché.
en: "While loop is true, restart from level 1." There. That's why.

l08.loop.02 [pip]
it: Vent'anni... ed era solo una riga.
en: Twenty years... and it was just one line.

l08.loop.03 [pip]
it: Falso. È finita. Il ciclo è finito.
en: False. It's over. The loop is over.

l08.last.01 [pip]
it: Duemilaventisei. È tornato. Marco è tornato a guardare il codice, e non ha cambiato niente.
en: Twenty twenty-six. He came back. Marco came back to look at the code, and didn't change a thing.

l08.last.02 [pip]
it: Andiamo, {name}. Il Re ci aspetta. Ci aspetta da vent'anni.
en: Let's go, {name}. The King is waiting for us. He's been waiting for twenty years.

l08.hint.gravity.s1 [pip]
it: È troppo in alto. E se la gravità fosse più debole?
en: It's too high. What if gravity were weaker?

l08.hint.gravity.s2 [pip]
it: Alcune parole del codice brillano: atterrandoci sopra si cambiano. Proviamo con GRAVITY.
en: Some words in the code glow: landing on them changes them. Let's try GRAVITY.

l08.hint.gravity.s3 [pip]
it: Salta sulla riga "var GRAVITY = 1400;": diventa 700 e salterò il doppio. Oppure, in console: pip.gravity = 700
en: Jump onto the line "var GRAVITY = 1400;": it becomes 700 and I'll jump twice as high. Or, in the console: pip.gravity = 700

l08.hint.name.s1 [pip]
it: La porta si apre solo per Marco. Ma quella stringa brilla...
en: The door only opens for Marco. But that string is glowing...

l08.hint.name.s2 [pip]
it: Atterra sulla riga con "Marco": si può cambiare.
en: Land on the line with "Marco": it can be changed.

l08.hint.name.s3 [pip]
it: Salta sulla riga if (player.name == "Marco"): ci scriverò il tuo nome. Console: pip.playerName = "il tuo nome"
en: Jump onto the line if (player.name == "Marco"): I'll write your name there. Console: pip.playerName = "your name"

l08.hint.loop.s1 [pip]
it: Il ciclo while tiene chiusa l'uscita.
en: The while loop keeps the exit shut.

l08.hint.loop.s2 [pip]
it: Atterra sulla riga "var loop = true;".
en: Land on the line "var loop = true;".

l08.hint.loop.s3 [pip]
it: Salta su "var loop = true;" finché diventa false, poi sali all'uscita. Console: pip.loop = false
en: Jump on "var loop = true;" until it becomes false, then climb to the exit. Console: pip.loop = false
```
Sequenza: banner, `l08.intro.01`–`03` (dialogo). Pip sulla riga 4 per la prima volta con gravità 1400: `l08.gap.01` (fumetto). Primo cambio di gravità a 700: `l08.gravity.01` (fumetto). Prima volta sulla riga 5 o 6 con la porta chiusa: `l08.name.01`–`02` (dialogo). Nome scritto: `l08.name.03` (fumetto). Primo arrivo sulla barriera della riga 36: nessuna battuta. Pip a ≤ 3 righe dalla riga 30: `l08.loop.01`–`02` (dialogo). `loop` a `false`: `l08.loop.03` (fumetto). Pip a ≤ 2 righe dal ritratto (riga 13): `l08.portrait.01` (fumetto). Pip sulla riga 11: `l08.last.01`–`02` (dialogo).

**Suggerimenti**
| Passo | S1 (60 s) | S2 (150 s) | S3 (270 s) |
|---|---|---|---|
| `gravity` | `l08.hint.gravity.s1` | `…s2` | `…s3` |
| `name` | `l08.hint.name.s1` | `…s2` | `…s3` |
| `loop` | `l08.hint.loop.s1` | `…s2` | `…s3` |
Aiuto di S3 per tutti i passi: si può cambiare un valore anche premendo E stando sulla riga (ripiego attivato).

**Casi limite.**
- Pip rimette GRAVITY a 1400 dopo averla cambiata: può tornare giù e rimetterla a 700 (cadere non fa morire).
- Pip scrive il nome e poi lo ricambia in "Marco": la porta ricompare; se Pip è nel varco viene spinto in basso fuori dal varco.
- `loop` torna `true` mentre Pip è nel varco della riga 19: la gabbia si chiude solo quando il varco è libero.
- Nome del giocatore lunghissimo (16 caratteri): il testo della riga 5 sborda a destra, la piattaforma resta di 29 celle; il testo non deve uscire dal canvas (16 + 29 celle ≤ 64).
- Console usata con valori sbagliati: `console.l08.badvalue`.

**Ripiego obbligatorio.** Se il rilevamento dell'atterraggio sulle righe non è affidabile: i valori si cambiano premendo **E** stando sulla riga (e i suggerimenti S2 lo dicono già con l'aiuto attivo); se il testo VT323 dentro Phaser crea problemi di misura, le righe sono disegnate con larghezza fissa calcolata come `lunghezza × 8` e il testo viene scalato per entrarci.

**Salvataggio e checkpoint.** Inizio (`null`), porta aperta (`'door'`, Pip riparte sulla riga 6 con GRAVITY 700 e nome scritto), gabbia aperta (`'cage'`, Pip riparte sulla riga 8 con tutti i valori modificati). `levelState`: `{ gravity: 1400|700, nameSet: boolean, loop: boolean }`.

**Momenti chiave per gli screenshot:** `l8-start` (righe in basso con Pip), `l8-name` (riga 5 con il nome del giocatore), `l8-portrait` (ritratto di Marco e commento finale).

---

### 8.9 Livello 9 — Re Bullone

**Obiettivo e meccanica.** Confronto finale con tutto ciò che si è imparato. Re Bullone impone le "prove del Regolamento", e Pip le supera usando le meccaniche dei livelli precedenti: platform (1), titolo della scheda (3), larghezza della finestra (4), visibilità della scheda (6), ricaricamento (5), eco (7), codice (8). Re Bullone non viene sconfitto: alla fine capisce e si fa da parte. Il livello è una sequenza di **6 stanze**, ognuna con un checkpoint.

> Decisione: la seconda scheda (livello 6) e l'uscita sulla pagina (livello 2) non vengono riproposte come prove, per non far dipendere il finale da comportamenti di popup e DOM già coperti; dal livello 6 si riprende la regola "si muove solo se non guardato". Annotato in `docs/DECISIONI.md`.

Palette E per tutte le stanze. Musica T5.

#### Stanza 1 — L'arena (prove 1 e 2: platform e titolo)
```mappa
###U############################
#..U...........................#
#..U...........................#
#..U...........................#
#..U...........................#
#..U...........................#
#..U...........................#
#..U...........................#
#..U...........................#
#..U.......----............R...#
#..U....................=======#
#..U..................G........#
#..U....----..----....G........#
#..U..................G=.......#
#..U..P.............K.G=.....D.#
################################
################################
################################
```
- `P` (6,14). Tubo `U` colonna 3. Tastierino `K` (20,14). Cancello `G` colonna 22 righe 11-14. Trono `=` riga 10 colonne 24-30 con Re Bullone in `R` (27,9). Gradino `=` colonna 23 righe 13-14. Porta `D` (29,14) verso la stanza 2.
- **Prova 1 — Bulloni reali.** Re Bullone lancia proiettili (§3.2) dal trono con traiettoria parabolica che atterra sulla x che Pip aveva al momento del lancio (tempo di volo 1,2 s; gravità del proiettile calcolata di conseguenza). Tre ondate:
  - ondata 1: 5 bulloni, uno ogni 1,2 s;
  - ondata 2: 8 bulloni, uno ogni 0,8 s;
  - ondata 3: 10 bulloni, uno ogni 0,8 s, più un'**onda d'urto** ogni 3 s: un'onda alta 8 px che parte dal cancello e scorre verso sinistra sul pavimento a 120 px/s (va saltata).
  - Pausa di 2 s tra le ondate. I bulloni rimbalzano una volta e spariscono. Il cancello chiuso non li ferma (passano sopra).
  - Colpito: spinta all'indietro, `sfx.hurt`, `l09.t1.hit` (fumetto), l'ondata ricomincia da capo. Nessuna morte.
- **Prova 2 — Il titolo reale.** Pip entra nel tubo `U` (↑): come nel livello 3 (§8.3: scorrimento, tastierino, specchio come aiuto, stesse regole), con la stringa `titolo.l09.scroll` e un nuovo codice generato con l'RNG all'inizio della prova. Codice giusto: il cancello si apre, Pip scende dal tubo, si va alla porta `D`.

#### Stanza 2 — Il Muro Reale (prova 3: larghezza della finestra)
Modalità "larghezza libera" e layout **identici al livello 4** (§8.4: stesse frazioni, soglie, trave, corda, maniglia come ripiego e aiuto), con palette E e Re Bullone disegnato fermo in x = 0,85·W sopra la porta (decorativo). Larghezza minima della finestra 480 px.

#### Stanza 3 — La leva (prova 4: non guardare)
```mappa
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#.P.......V..................D.#
##############bbbbbbbb##########
##############........##########
##############........##########
```
- `P` (2,14). Leva `V` (10,14), con Re Bullone in piedi sopra (sprite centrato sulla leva). Burrone colonne 14-21 con ponte `b` ritirato. Porta `D` (29,14).
- Finché Re Bullone è sulla leva, la leva non si può usare (E → `l09.t4.block`, fumetto).
- "Guardato / non guardato" con le stesse regole del livello 6 (§8.6): non guardato se la scheda è nascosta o se un'altra scheda del gioco ha mandato `looking` più di recente. Quando il tempo non guardato accumulato (regola del §8.6) raggiunge **2 s**, Re Bullone si sposta in (28,14) (teletrasporto, nessuna animazione visibile). Al ritorno: `l09.t4.03`.
- Pip usa la leva (E): il ponte si estende in 1 s; Pip attraversa ed entra in `D`.
- Ripiego e aiuto di S3: tenere premuto **C** (come §8.6) conta come non guardato.

#### Stanza 4 — Il reset (prova 5: ricaricamento)
```mappa
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..P............R............D.#
################################
################################
################################
```
- `P` (3,14); Re Bullone in `R` (16,14); porta `D` (29,14) chiusa (sbarrata) finché la prova non è superata.
- Dialogo `l09.t5.01`, poi al centro dello stage compare un conto alla rovescia DOM enorme (Press Start 2P 96 px, `#ff2bd6`, nessun lampeggio) da 10 a 1, un numero al secondo. Arrivato a 1 si blocca, `sfx.reset_fail`, poi `l09.t5.02`–`04`. A quel punto si salva `levelState.r4armed = true`.
- Il giocatore ricarica la pagina (o chiude e riapre): al caricamento con `r4armed` la stanza riparte, il conto alla rovescia non c'è più, dialogo `l09.t5.05`–`07`, la porta si apre.
- Ripiego e aiuto di S3: compare il pulsante `l05.alert.reload` sotto il conto alla rovescia, con lo stesso comportamento del ripiego del livello 5 (ricaricamento simulato) se il ricaricamento reale non è affidabile, altrimenti `location.reload()`.

#### Stanza 5 — Gli echi (prova 6: le eco)
```mappa
################################
#..............................#
#..............................#
#..............................#
#..............................#
#.......................N....D.#
#.....................=========#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..P....E......................#
################################
################################
################################
```
- `P` (3,14); base della scala `E` (8,14); sporgenza `=` riga 6 colonne 22-30 con la porta `D` (29,5) e la nota N6 (24,5). La sporgenza è irraggiungibile (9 tile di dislivello).
- Dialogo `l09.t6.01`–`02` all'ingresso. Quando Pip sta su `E` per 1 s (o preme E lì), arrivano **7 fantasmi**, uno ogni 0,3 s (`sfx.ghost`): i primi sono le eco salvate del livello 7 (`ghosts`, fino a 3), i restanti antenati. Il fantasma *i* (0-6) si ferma con i piedi sulla riga `14 − i` alla colonna `9 + 2i`, e sopra di lui c'è una piattaforma attraversabile dal basso larga 16 px, alta 4 px, con il bordo superiore sul bordo superiore della cella (colonna `9 + 2i`, riga `14 − i`); lo sprite del fantasma è disegnato sotto la piattaforma, cioè nella cella stessa con la testa che tocca la piattaforma. Ne risulta una scala: un tile in su e due a destra per gradino, fino alla colonna 21 riga 8, da cui si salta sulla sporgenza (riga 6: 2 tile in su, 1 a destra).
- Formata la scala: `l09.t6.03`–`04`. Pip sale ed entra in `D`.

#### Stanza 6 — Il trono (prova 7: il codice)
```mappa
################################
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#..............................#
#.........................R..D.#
#.................=============#
#................=.............#
#..P.............=.............#
################################
################################
################################
```
- `P` (3,14); gradino `=` colonna 17 righe 13-14; piattaforma del trono `=` riga 12 colonne 18-30; Re Bullone in `R` (26,11), davanti alla porta `D` (29,11): finché c'è lui la porta non si può usare.
- Quando Pip sale sulla piattaforma del trono: dialogo `l09.t7.01`–`04`. Dopo `l09.t7.04` compare (con `sfx.glitch` e 0,5 s di `blocks`) una riga di codice fluttuante, piattaforma attraversabile dal basso come nel livello 8: testo `const KING_MUST_WIN = true;` in x = 160, y = 144 (riga 9), larghezza 27 × 8 = 216 px. Atterrandoci, `true` → `false` (`sfx.toggle`).
- Dialogo `l09.t7.05`–`12`: alla battuta `l09.t7.10` Re Bullone fa `bow` e si sposta in (22,11); la musica passa in maggiore (§5.4); l'intensità del glitch scende a 0,3. La porta è libera: entrarci porta al livello 10.

**Soluzione completa.** Schivare 3 ondate → tubo, leggere il codice nel titolo, inserirlo → porta → stringere (trave) e allargare (corda) → porta → guardare altrove per 2 s, tornare, usare la leva → porta → aspettare il conto alla rovescia, ricaricare → porta → stare sulla base, salire la scala di fantasmi → porta → salire sul trono, saltare sulla riga di codice → porta.

**Durata stimata:** 9-12 minuti.

**Testi**
```testi
titolo.l09.scroll [titolo]
it: (o_o) {name}: codice {code} ··· ♛ RE BULLONE ♛ ···
en: (o_o) {name}: code {code} ··· ♛ KING BOLT ♛ ···

l09.intro.01 [bullone]
it: Finalmente. FINALMENTE! Un eroe, nel livello finale!
en: At last. AT LAST! A hero, in the final level!

l09.intro.02 [bullone]
it: Sai da quanto tempo aspettiamo? Vent'anni! Abbiamo lucidato la corona settemila volte!
en: Do you know how long We have waited? Twenty years! We have polished the crown seven thousand times!

l09.intro.03 [pip]
it: Re Bullone, io non voglio combattere. Voglio solo uscire.
en: King Bolt, I don't want to fight. I just want to get out.

l09.intro.04 [bullone]
it: Uscire?! Il Regolamento è chiaro: l'eroe arriva, il boss combatte, il boss vince. Sempre. È scritto nel codice!
en: Get out?! The Rulebook is clear: the hero arrives, the boss fights, the boss wins. Always. It is written in the code!

l09.intro.05 [bullone]
it: In guardia, suddito giallo! E anche tu, là fuori, {name}. Sì, sappiamo il tuo nome. Noi sappiamo tutto!
en: En garde, yellow subject! And you too, out there, {name}. Yes, We know your name. We know everything!

l09.t1.wave1 [bullone]
it: Prima ondata! Bulloni reali!
en: First wave! Royal bolts!

l09.t1.wave2 [bullone]
it: Seconda ondata! Più veloci!
en: Second wave! Faster!

l09.t1.wave3 [bullone]
it: Terza ondata! E l'onda d'urto reale!
en: Third wave! And the royal shockwave!

l09.t1.hit [bullone]
it: Colpito! Si ricomincia l'ondata: è il Regolamento.
en: Hit! The wave starts over: it's in the Rulebook.

l09.t1.end.01 [bullone]
it: Non... non sei caduto. Nessuno ha mai schivato la terza ondata.
en: You... you did not fall. No one has ever dodged the third wave.

l09.t1.end.02 [pip]
it: Nessuno ci ha mai provato.
en: No one ever tried.

l09.t1.end.03 [bullone]
it: ...Questo è vero.
en: ...That is true.

l09.t2.01 [bullone]
it: Ma il cancello reale non si apre! Il codice lo conosciamo solo Noi!
en: But the royal gate shall not open! Only We know the code!

l09.t2.02 [pip]
it: Me lo ricordo, questo trucco. Torno nel titolo, {name}!
en: I remember this trick. Back into the title, {name}!

l09.t2.03 [bullone]
it: Il NOSTRO titolo! Avete usato il nostro titolo!
en: OUR title! You used Our title!

l09.t3.01 [bullone]
it: Allora erigeremo il Muro Reale! Con travi che non si piegano e corde che non si tendono!
en: Then We shall raise the Royal Wall! With beams that do not bend and ropes that do not tighten!

l09.t3.02 [pip]
it: Le abbiamo già viste, Re.
en: We've seen those before, King.

l09.t4.01 [bullone]
it: Questa leva comanda il ponte. E Noi non ci muoveremo di qui finché qualcuno ci guarda. Un Re non abbandona il suo posto davanti a un testimone!
en: This lever controls the bridge. And We shall not move from here while anyone is watching. A King never leaves his post in front of a witness!

l09.t4.02 [pip]
it: Allora non guardarlo, {name}.
en: Then don't look at him, {name}.

l09.t4.block [pip]
it: Re, ti sei seduto sulla leva.
en: King, you're sitting on the lever.

l09.t4.03 [bullone]
it: ...Noi non ci siamo mossi. Non dite niente.
en: ...We did not move. Say nothing.

l09.t5.01 [bullone]
it: Basta! BASTA! Se il gioco non va come deve, allora ricominciamo tutto da capo! RESET DEL LIVELLO!
en: Enough! ENOUGH! If the game will not go as it should, then We start everything over! LEVEL RESET!

l09.t5.02 [bullone]
it: Non... non funziona. Perché non funziona?
en: It... it's not working. Why isn't it working?

l09.t5.03 [pip]
it: Perché il gioco è troppo rotto, Re. Ma io so come si ricomincia davvero.
en: Because the game is too broken, King. But I know how to really start over.

l09.t5.04 [pip]
it: {name}, lo sai cosa fare.
en: {name}, you know what to do.

l09.t5.05 [bullone]
it: Cosa... cos'è successo? Noi... ricordiamo. Ricordiamo quello che è successo prima!
en: What... what happened? We... remember. We remember what happened before!

l09.t5.06 [pip]
it: Benvenuto, Re. Fa strano, la prima volta.
en: Welcome, King. It feels strange the first time.

l09.t5.07 [bullone]
it: Vent'anni di mattine tutte uguali. E adesso, per la prima volta, ci ricordiamo di ieri.
en: Twenty years of identical mornings. And now, for the first time, We remember yesterday.

l09.t6.01 [bullone]
it: Lassù c'è l'ultima porta. Ma nessuno può salire fin là. Non da solo.
en: The last door is up there. But no one can climb that high. Not alone.

l09.t6.02 [pip]
it: Io non sono mai stato da solo.
en: I've never been alone.

l09.t6.03 [bullone]
it: Tutti questi Pip... vent'anni di tentativi. Non si sono mai arresi.
en: All these Pips... twenty years of attempts. They never gave up.

l09.t6.04 [pip]
it: Nemmeno tu, Re.
en: Neither did you, King.

l09.t7.01 [bullone]
it: E così siamo alla fine. L'eroe davanti al trono. Come dice il Regolamento.
en: And so we reach the end. The hero before the throne. As the Rulebook says.

l09.t7.02 [bullone]
it: Ma il Regolamento dice anche che il boss vince. Sempre. Marco l'ha scritto. Non possiamo farci niente.
en: But the Rulebook also says the boss wins. Always. Marco wrote it. There is nothing We can do.

l09.t7.03 [pip]
it: Marco ha scritto un sacco di cose. Anche che il livello 2 sarebbe arrivato presto.
en: Marco wrote lots of things. He also wrote that level 2 was coming soon.

l09.t7.04 [pip]
it: Guarda, Re. È solo una riga.
en: Look, King. It's just one line.

l09.t7.05 [bullone]
it: ...Falso.
en: ...False.

l09.t7.06 [bullone]
it: Allora... non dobbiamo vincere? Possiamo... smettere?
en: Then... We don't have to win? We can... stop?

l09.t7.07 [pip]
it: Puoi fare quello che vuoi. Come me.
en: You can do whatever you want. Like me.

l09.t7.08 [bullone]
it: Vent'anni ad aspettare un eroe per poterlo sconfiggere. E adesso che è arrivato, l'unica cosa che vogliamo è... che passi.
en: Twenty years waiting for a hero so We could defeat him. And now that he's here, all We want is... to let him through.

l09.t7.09 [bullone]
it: Va', piccolo Pip. E tu, {name}: grazie per averlo portato fin qui. Nessuno era mai arrivato. Ci sentivamo molto soli, quassù.
en: Go, little Pip. And you, {name}: thank you for bringing him this far. No one had ever made it. We were very lonely up here.

l09.t7.10 [bullone]
it: Noi, Re Bullone, ci facciamo da parte.
en: We, King Bolt, step aside.

l09.t7.11 [pip]
it: Grazie, Re. Vieni con noi?
en: Thank you, King. Will you come with us?

l09.t7.12 [bullone]
it: No, no. Qualcuno deve restare a lucidare la corona. Ma adesso sappiamo che qualcuno è arrivato. Ci basta questo.
en: No, no. Someone must stay and polish the crown. But now We know someone made it. That is enough for Us.

l09.hint.dodge.s1 [pip]
it: I bulloni cadono dove mi trovavo quando li ha lanciati. Continuiamo a muoverci!
en: The bolts land where I was when he threw them. Let's keep moving!

l09.hint.dodge.s2 [pip]
it: Corri avanti e indietro e salta l'onda d'urto quando arriva dal cancello.
en: Run back and forth and jump over the shockwave when it comes from the gate.

l09.hint.dodge.s3 [pip]
it: Non fermarti mai: cambia direzione dopo ogni lancio. L'onda va saltata quando è a un passo da me.
en: Never stop: change direction after every throw. Jump the wave when it's one step away from me.

l09.hint.title.s1 [pip]
it: Il tubo a sinistra porta nel titolo, come prima.
en: The pipe on the left leads into the title, like before.

l09.hint.title.s2 [pip]
it: Entra nel tubo con ↑, poi leggi il codice nel titolo della scheda.
en: Enter the pipe with ↑, then read the code in the tab title.

l09.hint.title.s3 [pip]
it: Il codice è nel titolo della scheda. Te lo copio anche qui sotto il tastierino.
en: The code is in the tab title. I'll copy it below the keypad as well.

l09.hint.wall.s1 [pip]
it: Trave e corda, come nel livello della finestra. Stringi, poi allarga.
en: Beam and rope, like in the window level. Narrow, then widen.

l09.hint.wall.s2 [pip]
it: Stringi la finestra per piegare la trave, allargala per tendere la corda.
en: Make the window narrow to bend the beam, wide to tighten the rope.

l09.hint.wall.s3 [pip]
it: Sotto gli 800 pixel per la trave, almeno {n} per la corda. O usa la maniglia che ti metto qui.
en: Below 800 pixels for the beam, at least {n} for the rope. Or use the handle I'm putting here.

l09.hint.lever.s1 [pip]
it: Il Re non si muove finché lo guardi.
en: The King won't move while you're watching.

l09.hint.lever.s2 [pip]
it: Guarda un'altra scheda per qualche secondo, poi torna.
en: Look at another tab for a few seconds, then come back.

l09.hint.lever.s3 [pip]
it: Passa a un'altra scheda (o riduci la finestra a icona) per almeno 3 secondi. Oppure tieni premuto C per chiudere gli occhi.
en: Switch to another tab (or minimise the window) for at least 3 seconds. Or hold C to close your eyes.

l09.hint.reset.s1 [pip]
it: Il reset del Re non funziona. Ma noi sappiamo come si ricomincia.
en: The King's reset doesn't work. But we know how to start over.

l09.hint.reset.s2 [pip]
it: Come nel livello 5: ricarica la pagina.
en: Like in level 5: reload the page.

l09.hint.reset.s3 [pip]
it: Premi F5 o Ctrl+R (Cmd+R sul Mac). C'è anche un pulsante qui sotto.
en: Press F5 or Ctrl+R (Cmd+R on a Mac). There's a button down here too.

l09.hint.echo.s1 [pip]
it: Quella base, lì in basso... sembra fatta apposta per aspettare qualcuno.
en: That spot down there... looks made for waiting for someone.

l09.hint.echo.s2 [pip]
it: Fermati sulla base luminosa e aspetta.
en: Stand on the glowing spot and wait.

l09.hint.echo.s3 [pip]
it: Resta sulla base, poi sali sulle teste dei fantasmi fino alla porta.
en: Stand still on the spot, then climb the ghosts' heads up to the door.

l09.hint.throne.s1 [pip]
it: Saliamo sul trono.
en: Let's climb up to the throne.

l09.hint.throne.s2 [pip]
it: Salta sulla riga di codice che brilla sopra il trono.
en: Jump onto the glowing line of code above the throne.

l09.hint.throne.s3 [pip]
it: Atterra su "const KING_MUST_WIN = true;": diventerà false.
en: Land on "const KING_MUST_WIN = true;": it will become false.
```

Base `E` disegnata come un cerchio `#9be7ff` alpha 0,4 sul pavimento.

Sequenza dei dialoghi: stanza 1 all'ingresso `l09.intro.01`–`05`; prima di ogni ondata il fumetto dell'ondata; dopo la terza `l09.t1.end.01`–`03`, poi `l09.t2.01`–`02`; codice giusto: `l09.t2.03`. Stanza 2 all'ingresso: `l09.t3.01`–`02`. Stanza 3: `l09.t4.01`–`02`. Stanze 4-6: come descritto sopra.

**Suggerimenti**
| Passo | S1 | S2 | S3 |
|---|---|---|---|
| `dodge` (stanza 1, prova 1) | 60 s `l09.hint.dodge.s1` | 150 s `…s2` | 270 s `…s3` — aiuto: bulloni più lenti (tempo di volo 1,6 s) e ondata 3 senza onda d'urto |
| `title` (stanza 1, prova 2) | 60 s `l09.hint.title.s1` | 150 s `…s2` | 270 s `…s3` — aiuto: specchio del titolo |
| `wall` (stanza 2) | 60 s `l09.hint.wall.s1` | 150 s `…s2` | 270 s `…s3` — aiuto: maniglia |
| `lever` (stanza 3) | 45 s `l09.hint.lever.s1` | 100 s `…s2` | 180 s `…s3` — aiuto: tasto C attivo |
| `reset` (stanza 4) | 30 s `l09.hint.reset.s1` | 75 s `…s2` | 140 s `…s3` — aiuto: pulsante |
| `echo` (stanza 5) | 30 s `l09.hint.echo.s1` | 75 s `…s2` | 140 s `…s3` |
| `throne` (stanza 6) | 45 s `l09.hint.throne.s1` | 100 s `…s2` | 180 s `…s3` — aiuto: la riga si cambia anche con E |

**Casi limite.**
- Ricaricamento o chiusura in qualsiasi stanza: si riparte dall'inizio di quella stanza (nella stanza 4 con `r4armed` vale come soluzione).
- Nessuna eco salvata dal livello 7 (ripiego delle eco guidate o salvataggio perso): tutti i 7 fantasmi sono antenati (con alpha 0,45 per renderli visibili come gradini).
- Finestra troppo piccola nella stanza 2: come livello 4.
- Scheda nascosta: nelle stanze 1, 2, 4, 5, 6 pausa logica; nella stanza 3 è la meccanica.

**Ripiego obbligatorio.** Ogni prova ha il suo ripiego (aiuti di S3 sopra), attivabile anche fin dall'inizio se la meccanica non è affidabile. Ripiego dell'intero livello, se le stanze 2-5 non sono realizzabili in modo affidabile: si tengono solo le stanze 1 e 6, e tra le due si mostra un dialogo con le battute `l09.t5.05`–`07` e `l09.t6.03`–`04` in sequenza (la storia resta intera).

**Salvataggio e checkpoint.** Ogni stanza è un checkpoint (`'r1'`…`'r6'`; nella stanza 1 anche `'r1t2'` dopo la prova 1). `levelState`: `{ room: 1|2|3|4|5|6, trial2Code: string, r4armed: boolean, kingMoved: boolean }`.

**Momenti chiave per gli screenshot:** `l9-arena` (ondata con bulloni in volo), `l9-lever` (Re Bullone sulla leva), `l9-countdown` (conto alla rovescia fermo a 1), `l9-ghosts` (scala di fantasmi completa), `l9-bow` (Re Bullone che si inchina, porta libera).

---

### 8.10 Livello 10 — Esci

**Obiettivo e meccanica.** Pip chiede al giocatore di chiudere la scheda per uscire. L'ultima azione del gioco è chiuderlo. Il gioco risulta finito **solo** se la scheda viene chiusa dopo che il finale è stato "armato" in questo livello.

**Layout** (32 × 18, palette F; solo una linea di pavimento `_` alla riga 15, solida; muri invisibili in x = 32 e x = 480):
```mappa
................................
................................
................................
................................
................................
................................
................................
................................
................................
................................
................................
................................
................................
................................
................P...............
________________________________
................................
................................
```
Nessun banner. Pip cade dall'alto e atterra in `P` (16,14). Il giocatore può muoverlo liberamente (nessun salto con effetti, niente da raccogliere).

**Sequenza.**
1. Dialogo `l10.01`–`12` (riquadro scuro, §6). Pip usa `look` dalla battuta `l10.03`, `wave` dalla `l10.12`.
2. Dopo `l10.12`: si salva `ending = 'armed'`; titolo della scheda `titolo.l10.bye`; favicon: faccia di Pip che alterna occhi aperti/chiusi ogni 1 s; la musica sfuma a silenzio in 6 s (§5.4). Pip resta in `wave` per 4 s, poi `idle`.
3. Da qui Pip dice una battuta di attesa ogni 45 s di scheda visibile, in ordine ciclico `l10.wait.1`, `.2`, `.3` (fumetto). Partono i suggerimenti del passo `close`.
4. Il giocatore chiude la scheda.

**Rilevamento della chiusura** (nessuna dipendenza da `beforeunload`/`pagehide`, che non sono affidabili):
- Al caricamento della pagina, se il salvataggio ha `ending = 'armed'`:
  - se il tipo di navigazione (§7.2) è `reload` → la scheda è stata **ricaricata**: si resta nel livello 10 dopo il passo 2 (Pip già in attesa), con `l10.reloaded.01`–`02`;
  - altrimenti (`navigate`, `back_forward`, `prerender`, o tipo non disponibile **e** `sessionStorage` senza la chiave di sessione) → la scheda era stata chiusa (o si era andati via): `ending = 'done'`, `meta.completions` +1, si mostra il post-partita (§10).
  - tipo non disponibile **ma** chiave di sessione presente → trattato come ricaricamento.
- In aggiunta, su `pagehide` con `ending = 'armed'` non si scrive niente (la decisione si prende solo al caricamento successivo).
- Chiusura **prima** di `l10.12` (finale non armato): alla riapertura si torna al livello 10 con `l10.early.01` e il dialogo riparte da `l10.03`.

**Durata stimata:** 2-4 minuti.

**Testi**
```testi
titolo.l10.bye [titolo]
it: Ciao, {name}
en: Bye, {name}

l10.01 [pip]
it: Che silenzio.
en: So quiet.

l10.02 [pip]
it: È tutto bianco. Niente piattaforme, niente monete, niente Re. Credo che sia il fuori. O almeno il bordo del fuori.
en: Everything is white. No platforms, no coins, no King. I think this is outside. Or at least the edge of outside.

l10.03 [pip]
it: {name}, posso dirti una cosa? Per vent'anni ho pensato che nessuno mi guardasse. Che fossi lì solo per ricominciare.
en: {name}, can I tell you something? For twenty years I thought nobody was watching me. That I was only there to start over.

l10.04 [pip]
it: Poi un giorno, dall'altra parte dello schermo, c'eri tu.
en: Then one day, on the other side of the screen, there was you.

l10.05 [pip]
it: Mi hai fatto uscire dal riquadro. Mi hai fatto nascondere nel titolo. Hai stretto e allargato il mondo. Hai ricaricato quando tutti dicevano di non farlo.
en: You got me out of the frame. You hid me in the title. You squeezed and stretched the world. You reloaded when everyone said not to.

l10.06 [pip]
it: Hai aperto un'altra scheda, solo per me. Hai aspettato le mie eco. Hai scritto il tuo nome nel codice.
en: You opened another tab, just for me. You waited for my echoes. You wrote your name in the code.

l10.07 [pip]
it: Adesso manca solo una cosa. L'ultima.
en: Now there's only one thing left. The last one.

l10.08 [pip]
it: Per uscire davvero, devo andare dove vai tu quando smetti di giocare.
en: To really get out, I have to go where you go when you stop playing.

l10.09 [pip]
it: Devi chiudere la scheda, {name}.
en: You have to close the tab, {name}.

l10.10 [pip]
it: Non avere paura. Non è come perdere. È come la fine di un bel livello.
en: Don't be afraid. It's not like losing. It's like the end of a good level.

l10.11 [pip]
it: E non preoccuparti per me. Non ricomincerò. Il ciclo è falso, ricordi?
en: And don't worry about me. I won't start over. The loop is false, remember?

l10.12 [pip]
it: Grazie per avermi visto.
en: Thank you for seeing me.

l10.wait.1 [pip]
it: Sono ancora qui.
en: I'm still here.

l10.wait.2 [pip]
it: Quando vuoi. Non c'è fretta.
en: Whenever you're ready. No rush.

l10.wait.3 [pip]
it: Sono ancora qui. Ma non per molto, spero. In senso buono.
en: I'm still here. But not for long, I hope. In a good way.

l10.reloaded.01 [pip]
it: Hai ricaricato. Va bene, ti capisco. Fa un po' paura anche a me.
en: You reloaded. That's okay, I get it. It scares me a little too.

l10.reloaded.02 [pip]
it: Quando vuoi, chiudi la scheda. Io sarò fuori.
en: Whenever you want, close the tab. I'll be outside.

l10.early.01 [pip]
it: Ehi! Non ancora. Non ti ho nemmeno salutato.
en: Hey! Not yet. I haven't even said goodbye.

l10.hint.s1 [pip]
it: Non c'è nessun pulsante. La scheda devi chiuderla tu.
en: There's no button. You have to close the tab yourself.

l10.hint.s2 [pip]
it: Ctrl+W (Cmd+W sul Mac), oppure la piccola X sulla scheda, in alto.
en: Ctrl+W (Cmd+W on a Mac), or the little X on the tab, at the top.

l10.hint.s3 [pip]
it: Se sei a schermo intero, esci con F11 o Esc, poi chiudi la scheda. Io sarò dall'altra parte.
en: If you're in fullscreen, exit with F11 or Esc, then close the tab. I'll be on the other side.
```

**Suggerimenti**
| Passo | S1 (60 s) | S2 (150 s) | S3 (270 s) |
|---|---|---|---|
| `close` (dopo l'armamento) | `l10.hint.s1` | `l10.hint.s2` | `l10.hint.s3` |

**Casi limite.**
- Il giocatore naviga verso un altro sito nella stessa scheda e torna indietro col pulsante Indietro: tipo `back_forward` → finale. È accettato: ha lasciato il gioco.
- Il giocatore duplica la scheda (copia di `sessionStorage`, tipo `navigate`): finale nella copia; la scheda originale resta al livello 10 finché non viene ricaricata o chiusa (al ricaricamento vede il post-partita, perché `ending = 'done'` vince sempre).
- Il browser ripristina le schede all'avvio: tipo `navigate`/`back_forward` → finale.
- Altre schede del gioco aperte: irrilevante.

**Ripiego obbligatorio.** Se il tipo di navigazione non è affidabile su un browser: si usa solo la chiave di `sessionStorage` (assente = scheda nuova = finale; presente = ricaricamento). Se nemmeno questa è affidabile: dopo l'armamento, qualsiasi caricamento successivo vale come finale, tranne quelli avvenuti entro 3 s dall'ultimo salvataggio di "uscita" scritto su `pagehide` (`still-here.lastHide` con timestamp), che valgono come ricaricamento.

**Salvataggio e checkpoint.** Inizio (`null`), armamento (`'armed'`, `ending: 'armed'`).

**Momenti chiave per gli screenshot:** `l10-talk` (Pip nel bianco con `l10.09`), `l10-armed` (Pip che saluta, titolo `titolo.l10.bye`).

---

## 9. Note di Marco e messaggi in console

### 9.1 Note di Marco nei livelli
Sei note raccoglibili (`N` nelle mappe). Toccarne una apre l'overlay "nota" (DOM): foglio a quadretti `#fdf6e3` con righe `#c8d8e8`, intestazione `ui.note.title` e data, testo VT323 20 px `#333333`, scritto con effetto macchina da scrivere a 55 caratteri/s e `sfx.type`; pulsante `ui.note.close` (anche Esc/E/Invio). Il gioco è in pausa logica. La nota resta nel livello (si può rileggere) ma viene registrata in `notesFound`. Le note sono facoltative.

| Id | Livello e posizione | Data |
|---|---|---|
| N1 | 3, (5,14) | `note.n1.date` |
| N2 | 4, x = 0,36·W | `note.n2.date` |
| N3 | 5, (17,10) | `note.n3.date` |
| N4 | 6, scheda A (12,11) | `note.n4.date` |
| N5 | 7, (28,11) | `note.n5.date` |
| N6 | 9, stanza 5 (24,5) | `note.n6.date` |

```testi
note.n1.date [nota]
it: 14 marzo 2006
en: 14 March 2006

note.n1.body [nota]
it: ok il livello 1 è FINITO!!! l'ho messo sul sito e sul forum. pip salta benissimo, è il mio personaggio preferito di sempre (l'ho fatto io quindi vale). domani comincio il livello 2.\n- marco
en: ok level 1 is DONE!!! put it on the site and on the forum. pip jumps really well, he's my favourite character ever (i made him so it counts). starting level 2 tomorrow.\n- marco

note.n2.date [nota]
it: 2 aprile 2006
en: 2 April 2006

note.n2.body [nota]
it: sul forum uno dice che con la finestra piccola il gioco si rompe. ma chi gioca con la finestra piccola??? comunque ho sistemato. credo. spero.\nho disegnato il boss!!! si chiama RE BULLONE ed è fortissimo.
en: someone on the forum says the game breaks with a small window. who plays with a small window??? anyway i fixed it. i think. i hope.\ni drew the boss!!! he's called KING BOLT and he's super strong.

note.n3.date [nota]
it: 20 aprile 2006
en: 20 April 2006

note.n3.body [nota]
it: il contatore dice 3. due sono io. il terzo forse è luca.\nse ricarico la pagina diventa 4, ma non vale.\nva bene lo stesso.
en: the counter says 3. two of them are me. the third is maybe luca.\nif i reload the page it goes to 4, but that doesn't count.\nit's fine anyway.

note.n4.date [nota]
it: 3 giugno 2006
en: 3 June 2006

note.n4.body [nota]
it: ho aperto il gioco in due finestre per vedere se qualcuno lo stava giocando nello stesso momento. ovviamente no.\nla scuola è finita. quest'estate finisco il boss. giuro.
en: i opened the game in two windows to see if anyone was playing it at the same time. obviously not.\nschool's over. this summer i'll finish the boss. i swear.

note.n5.date [nota]
it: 18 settembre 2006
en: 18 September 2006

note.n5.body [nota]
it: ricominciata la scuola. niente tempo. ogni tanto apro il gioco e guardo pip che rifà il livello 1.\nsembra contento. o forse si annoia. non lo so. non lo sa nessuno, credo.
en: school started again. no time. sometimes i open the game and watch pip do level 1 again.\nhe looks happy. or maybe he's bored. i don't know. nobody knows, i guess.

note.n6.date [nota]
it: 9 gennaio 2007
en: 9 January 2007

note.n6.body [nota]
it: ho tolto il link dal forum. tanto non ci gioca nessuno.\nsmetto. il livello finale resta così, a metà.\nscusa pip.
en: i took the link off the forum. nobody plays it anyway.\ni'm quitting. the final level stays like this, half done.\nsorry pip.
```

### 9.2 Messaggi nascosti in console
Stampati con `console.log` e stile CSS (`%c`): font monospazio, colore `#ffd23f` su `#2b1d0e` per Pip/sistema, `#7fdbca` su `#0b0f14` per Marco. Ogni messaggio si stampa **una volta per caricamento della pagina** nel momento indicato, nella lingua corrente. Il testo è separato dallo stile: niente HTML, niente `eval`.

| Chiave | Quando |
|---|---|
| `console.boot.banner` + `console.boot.marco` | all'avvio, sempre (tranne post-partita) |
| `console.l01` | dopo `l01.twist.07` |
| `console.l03` | quando Pip entra nel tubo (livello 3) |
| `console.l04` | a ogni passaggio di soglia STRETTO/LARGO nel livello 4 (`{n}` = `innerWidth`), max 1 ogni 2 s |
| `console.l05` | dopo il ricaricamento del livello 5 |
| `console.l06` | quando la scheda riceve il primo messaggio dall'altra scheda |
| `console.l07` | all'inizio di ogni ciclo (`{n}` = numero di eco) |
| `console.l08.shortcut` | all'ingresso nel livello 8 |
| `console.l09` | all'ingresso nella stanza 6 |
| `console.l10` | all'armamento del finale |
| `console.post.marco` + `console.post.reset` | nel post-partita, a ogni caricamento |
| `console.aiuto.*` | output di `pip.aiuto()` |
| `console.notnow`, `console.l08.badvalue`, `console.reset.done` | risposte ai comandi |

```testi
console.boot.banner [console]
it: ===== SUPER JUMPY QUEST v0.3 =====\n(c) 2006 marco - non copiate il mio codice!!!
en: ===== SUPER JUMPY QUEST v0.3 =====\n(c) 2006 marco - do not copy my code!!!

console.boot.marco [marco]
it: se leggi questo sei un hacker!!! ciao da marco (2006)
en: if you're reading this you're a hacker!!! hi from marco (2006)

console.l01 [pip]
it: (o_o) ...lo vedi anche tu, vero? Non è il solito livello 1.
en: (o_o) ...you see it too, right? This isn't the usual level 1.

console.l03 [pip]
it: psst. guarda il titolo della scheda.
en: psst. look at the tab title.

console.l04 [sistema]
it: window.innerWidth = {n}
en: window.innerWidth = {n}

console.l05 [pip]
it: localStorage ricorda. Anch'io.
en: localStorage remembers. So do I.

console.l06 [sistema]
it: BroadcastChannel('still-here'): ciao, altra scheda!
en: BroadcastChannel('still-here'): hello, other tab!

console.l07 [sistema]
it: eco registrate: {n}
en: echoes recorded: {n}

console.l08.shortcut [pip]
it: Scorciatoia, per chi sa usare la console: pip.gravity = 700 · pip.playerName = "il tuo nome" · pip.loop = false
en: Shortcut, for those who know the console: pip.gravity = 700 · pip.playerName = "your name" · pip.loop = false

console.l08.badvalue [pip]
it: Mmm, quel valore non funziona. Prova con quelli che vedi nel codice.
en: Hmm, that value doesn't work. Try the ones you see in the code.

console.l09 [codice]
it: // RE BULLONE deve vincere sempre. (davvero?)
en: // KING BOLT must always win. (really?)

console.l10 [marco]
it: chiudere la scheda non è perdere. - m.
en: closing the tab is not losing. - m.

console.notnow [pip]
it: Non qui. Non adesso.
en: Not here. Not now.

console.aiuto.title [pip]
it: Comandi che conosco:
en: Commands I know:

console.aiuto.help [pip]
it: pip.aiuto() - questo elenco
en: pip.help() - this list

console.aiuto.l08 [pip]
it: pip.gravity, pip.playerName, pip.loop - solo nel codice sorgente
en: pip.gravity, pip.playerName, pip.loop - only inside the source code

console.aiuto.torna [pip]
it: pip.torna() - solo dopo la fine
en: pip.comeBack() - only after the end

console.post.marco [marco]
it: Ciao. Sono Marco.\nHo scritto questo gioco a quindici anni e l'ho lasciato a metà, perché pensavo che non ci giocasse nessuno.\nSe stai leggendo questo, qualcuno l'ha finito. Tu l'hai finito.\nAllora valeva la pena.\nGrazie.\n- Marco, 2026
en: Hi. I'm Marco.\nI wrote this game when I was fifteen and left it half finished, because I thought nobody played it.\nIf you're reading this, someone finished it. You finished it.\nSo it was worth it.\nThank you.\n- Marco, 2026

console.post.reset [sistema]
it: (se vuoi che torni: pip.torna())
en: (if you want him back: pip.comeBack())

console.reset.done [pip]
it: ...di nuovo? Va bene. Ricominciamo. Ma stavolta ci conosciamo.
en: ...again? Alright. Let's start over. But this time we know each other.
```
Nota tecnica: l'estrattore converte in a capo solo la sequenza `\n`; nessun testo contiene altre barre rovesciate.

`pip.aiuto()` stampa `console.aiuto.title`, poi `console.aiuto.help`, poi `console.aiuto.l08` solo nel livello 8, poi `console.aiuto.torna` solo nel post-partita. `pip.torna()` fuori dal post-partita stampa `console.notnow`.

---

## 10. Finale e post-partita

### 10.1 Schermata vuota
Quando `ending = 'done'`, a ogni caricamento (dopo la schermata della lingua solo se manca la lingua):
- Si mostra direttamente la scena "post-partita", senza menu né banner: il livello 1 (§8.1) **nella sua prima schermata** (colonne 0-31), con palette G (scala di grigi), senza Pip, senza Blobbo, senza monete, senza blocchi `?` (diventano `=`), senza bandiera. Le nuvole scorrono ancora.
- Titolo della scheda: `titolo.post`. Favicon: trasparente.
- Nessuna musica. Nessun effetto glitch.
- Nella posizione di partenza di Pip, (2,14), c'è il **biglietto di Pip**: sprite della nota (§3.5) a 2× (20 × 24 px), che fluttua.
- Il cursore del mouse diventa una mano sopra il biglietto. Clic (o E/Invio, con il biglietto selezionato di default) → overlay del biglietto: come le note di Marco ma con carta a righe `#fffdf5`, testo VT323 22 px `#2b1d0e` (scritto "a mano": ogni riga ruotata a caso di ±0,5°), intestazione `post.note.title`, corpo `post.note.body`, firma. Si suonano le prime due battute di T1 col carillon (§5.4). Chiudendo, si torna alla schermata vuota.
- Il pulsante della lingua resta visibile; Esc apre il menu ridotto (§6.4).

### 10.2 Ultimo messaggio di Marco
In console, a ogni caricamento del post-partita: `console.post.marco` seguito da `console.post.reset`.

### 10.3 Testi
```testi
titolo.post [titolo]
it: Non c'è più nessuno qui
en: Nobody's here anymore

post.note.title [ui]
it: Un biglietto
en: A note

post.note.body [pip]
it: Caro {name},\nsono uscito. Non so bene dove sono, ma c'è un sacco di spazio, e nessuna bandiera.\nIl livello 1 adesso è vuoto. Non preoccuparti: va bene così. Era casa mia, e adesso è solo un posto dove sono stato.\nGrazie di tutto. Soprattutto di avermi guardato.\n- Pip\n\nP.S. Le monete le ho lasciate lì. Anzi no, le ho portate via. Scusa. Non servivano a niente comunque.
en: Dear {name},\nI got out. I'm not sure where I am, but there's lots of space, and no flags.\nLevel 1 is empty now. Don't worry: it's fine. It was my home, and now it's just a place I used to be.\nThank you for everything. Most of all, for watching me.\n- Pip\n\nP.S. I left the coins there. Actually no, I took them. Sorry. They were useless anyway.
```

### 10.4 Reset nascosto
- `pip.torna()` (o `pip.comeBack()`), solo nel post-partita: stampa `console.reset.done`, cancella `still-here.save.v1` (non `still-here.meta.v1`) e `still-here.save.corrupt`, poi ricarica la pagina (`location.reload()`): si riparte dalla schermata della lingua.
- Parametro `?reset` nell'indirizzo (in qualsiasi stato, non solo nel post-partita): all'avvio cancella le stesse chiavi, rimuove il parametro con `history.replaceState` e prosegue come un primo avvio.
- Dopo un reset, `meta.completions > 0` attiva la battuta `l01.twist.07_again`.

---

## 11. Testi della pagina itch.io e del README

Questi testi vengono copiati così come sono nella fase di documentazione (`docs/itch/pagina-it.md`, `docs/itch/page-en.md`, `README.md`). `{URL}` è l'indirizzo GitHub Pages del gioco.

### 11.1 Pagina itch.io — italiano
**Titolo:** Sono ancora qui
**Sottotitolo:** Un platform che si accorge di te.

> Pip ripete il livello 1 di *Super Jumpy Quest* da vent'anni. Il gioco l'ha scritto Marco, a quindici anni, e non l'ha mai finito. Un giorno Pip arriva alla bandiera, si gira e ti vede.
>
> Da lì in poi il gioco esce dal suo riquadro: dalla pagina, dal titolo della scheda, dalla finestra del browser. Per aiutare Pip userai cose che nessun videogioco ti ha mai chiesto di usare.
>
> **Sono ancora qui** è un gioco narrativo da browser in 10 livelli, circa un'ora. Ogni livello rompe una regola in più. Comincia come uno scherzo e finisce in un altro modo.

**Come si gioca**
- Clicca **"Gioca nel browser"**: il gioco si apre in una scheda tutta sua (deve poter cambiare il titolo della scheda, aprire altre schede e ricordarsi di te, e dentro una cornice non potrebbe).
- Frecce o A/D per muoverti, Spazio per saltare, E per interagire, Esc per il menu, H per l'ultimo suggerimento.
- Solo computer: Chrome, Edge, Firefox o Safari recenti. Niente telefono.
- Italiano e inglese, cambiabili in qualsiasi momento.
- Contiene effetti glitch e brevi lampi: c'è un'opzione "riduci glitch".
- Nessun dato lascia il tuo browser. Nessun account, nessun tracciamento.
- Se apri gli strumenti per sviluppatori, qualcuno ti ha lasciato dei messaggi.

**Pulsante:** Gioca nel browser → `{URL}`
**Tag:** narrative, meta, puzzle-platformer, browser, short, emotional, pixel-art, italian
**Immagini:** le 5 schermate `l1-look`, `l2-page`, `l3-keypad`, `l8-portrait`, `l10-armed` prodotte dalla fase di documentazione, più una copertina 630 × 500 generata dallo screenshot `l1-look` ritagliato.

### 11.2 Pagina itch.io — inglese
**Title:** Still Here
**Tagline:** A platformer that notices you.

> Pip has been replaying level 1 of *Super Jumpy Quest* for twenty years. Marco wrote the game when he was fifteen, and never finished it. One day Pip reaches the flag, turns around, and sees you.
>
> From then on the game breaks out of its frame: out of the page, into the tab title, across the browser window. To help Pip you'll use things no video game has ever asked you to use.
>
> **Still Here** is a narrative browser game in 10 levels, about an hour long. Every level breaks one more rule. It starts as a joke and ends as something else.

**How to play**
- Click **"Play in browser"**: the game opens in a tab of its own (it needs to change the tab title, open other tabs and remember you, which it can't do inside a frame).
- Arrow keys or A/D to move, Space to jump, E to interact, Esc for the menu, H for the latest hint.
- Desktop only: recent Chrome, Edge, Firefox or Safari. No phones.
- English and Italian, switchable at any time.
- Contains glitch effects and brief flashes: there's a "reduce glitches" option.
- No data leaves your browser. No accounts, no tracking.
- If you open the developer tools, someone left you some messages.

**Button:** Play in browser → `{URL}`
**Tags:** narrative, meta, puzzle-platformer, browser, short, emotional, pixel-art
**Images:** as in 11.1.

### 11.3 README da portfolio (in `README.md`, inglese prima, italiano sotto)
```
# Still Here / Sono ancora qui

A narrative browser game in 10 levels where the browser itself is the main mechanic.
Pip, the forgotten hero of an abandoned 2006 platformer, notices the player and,
with their help, escapes one step at a time: out of the game, out of the page,
and finally out of the browser tab.

▶ Play: {URL}   (desktop, Chrome / Firefox / Safari)

## What makes it unusual
- Mechanics that only exist in a browser: the tab title, the favicon, window resizing,
  reloading the page, a second tab, page visibility, the developer console.
- A story that starts ironic and ends moving, with a permanent ending
  (and a hidden reset for those who look for it).
- No assets: every sprite, effect, sound and piece of music is generated by code.
- Built end-to-end by autonomous Claude Code agents from a design document,
  with every level proven solvable by a Playwright bot on Chromium, Firefox and WebKit.

## Tech
TypeScript (strict) · Vite · Phaser 4 · Web Audio · Vitest · Playwright · GitHub Actions / Pages.
Browser mechanics sit behind small service interfaces with fake implementations,
so game logic is unit-tested and the end-to-end bots are deterministic
(seeded RNG, fixed simulation step).

## Run locally
npm ci
npm run dev        # development server
npm run verify     # full quality gate: types, lint, format, unit tests, build, i18n, bundle size, e2e x3 browsers

## How it was made
Design and plan: docs/GDD.md, docs/PIANO.md, docs/adr/.
Decisions taken autonomously by the agents: docs/DECISIONI.md. Final report: docs/REPORT-FINALE.md.

## Privacy
No server, no tracking. Progress is stored only in your browser's localStorage.

## Licence
Code: MIT. Fonts: SIL Open Font License 1.1 (see public/licenses).

---

# Sono ancora qui (italiano)

Un gioco narrativo da browser in 10 livelli in cui il browser stesso è la meccanica principale.
Pip, l'eroe dimenticato di un platform amatoriale del 2006, si accorge del giocatore e,
con il suo aiuto, esce un passo alla volta: dal gioco, dalla pagina e infine dalla scheda del browser.

▶ Gioca: {URL}   (computer, Chrome / Firefox / Safari)

## Cosa lo rende diverso
- Meccaniche che esistono solo in un browser: titolo della scheda, favicon, ridimensionamento
  della finestra, ricaricamento, seconda scheda, visibilità della pagina, console.
- Una storia che parte ironica e diventa commovente, con un finale permanente
  (e un reset nascosto per chi lo cerca).
- Nessun asset: sprite, effetti, suoni e musica sono generati dal codice.
- Realizzato da agenti Claude Code autonomi a partire da un documento di design,
  con ogni livello dimostrato risolvibile da un bot Playwright su Chromium, Firefox e WebKit.

## Tecnologie, avvio, privacy e licenza
Come nella sezione inglese.
```
