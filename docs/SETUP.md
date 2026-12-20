# SETUP — cosa fare a mano, una volta sola

Dopo questi passi non serve più intervenire: lo sviluppo procede da solo fino alla pubblicazione. Tempo stimato: 20-30 minuti.

I comandi indicati con **(host)** si eseguono sul tuo computer, in **Git Bash** (Windows) o nel terminale (macOS/Linux), dalla cartella del progetto. Quelli indicati con **(container)** si eseguono dentro il container, nella shell aperta al passo 4.

## 0. Requisiti sul computer
1. **Docker Desktop** installato e avviato (Windows: con backend WSL 2). Verifica (host): `docker version`.
2. **Git** e **Git Bash** (su Windows sono inclusi in "Git for Windows").
3. Un account **GitHub** e un abbonamento **Claude Pro**.
4. Il computer deve restare acceso (e non in sospensione) per tutta l'esecuzione, probabilmente qualche giorno. Se si riavvia, il container riparte da solo appena Docker Desktop torna attivo.

## 1. Crea il repository GitHub vuoto
1. Apri https://github.com/new.
2. Nome del repository: `browser-mini-game`. Visibilità: **Public** (serve per GitHub Pages gratuito; il progetto è da portfolio, vedi ADR 0004).
3. **Non** aggiungere README, `.gitignore` né licenza (il repository deve essere vuoto).
4. Clicca "Create repository".

## 2. Imposta l'autore, collega il remote e fai il primo push (host)
Il primo commit con i documenti esiste già sul branch `main`. Imposta prima autore ed email dei commit **solo per questo repository** (finiscono in `.git/config`, che viene montato nel container; l'email sarà visibile nel repository pubblico, puoi usare quella `noreply` di GitHub):
```bash
git config user.name "Il tuo nome"
git config user.email "la-tua-email@example.com"
```
Il primo commit è stato creato con un autore provvisorio (`setup <setup@localhost>`). Prima del primo push, sostituiscilo con il tuo:
```bash
git commit --amend --reset-author --no-edit
```
Poi collega il remote e spingi:
```bash
git remote add origin https://github.com/<TUO-UTENTE>/browser-mini-game.git
git push -u origin main
```

## 3. Attiva GitHub Pages con sorgente Actions
1. Sul repository: **Settings → Pages**.
2. In "Build and deployment" → **Source**: scegli **GitHub Actions**.
3. Non serve altro: il workflow `deploy.yml` lo creeranno gli agenti nella fase F01 e lo useranno nella fase F32.

## 4. Costruisci l'immagine e apri una shell nel container (host)
```bash
scripts/avvia-container.sh build
scripts/avvia-container.sh shell
```
La prima costruzione scarica l'immagine di Playwright (alcuni GB): può richiedere 10-20 minuti.

## 5. Autentica Claude Code con l'account Pro (container)
Nella shell del container:
```bash
claude
```
- Alla prima esecuzione scegli il tema, poi il login con **account Claude (Pro)**: Claude Code mostra un link; aprilo nel browser del tuo computer, accedi, copia il codice e incollalo nel terminale.
- Quando vedi il prompt di Claude Code, scrivi `/status` per controllare che l'account sia quello Pro, poi esci con `/exit`.
- Se ti chiede di fidarti della cartella `/workspace`, rispondi sì.

Le credenziali restano nel volume Docker `sono-ancora-qui-home`: non vanno rifatte a ogni avvio.

## 6. Autentica `gh` (container)
Sempre nella shell del container:
```bash
gh auth login --scopes workflow
```
(lo scope `workflow` serve per spingere i file `.github/workflows/` creati nella fase F01). Rispondi: **GitHub.com** → **HTTPS** → **Yes** (autentica Git con le credenziali GitHub) → **Login with a web browser**. Copia il codice mostrato, apri https://github.com/login/device nel browser del computer e incollalo.
Poi:
```bash
gh auth setup-git
gh auth status                    # tra gli scope deve comparire workflow
git push --dry-run origin main    # deve rispondere "Everything up-to-date"
```

## 7. Prova a vuoto (container)
```bash
bash scripts/run-autonomo.sh --dry-run --simula-limite --giri 30
shellcheck scripts/*.sh
exit
```
Il dry-run simula 30 giri del ciclo senza chiamare Claude e senza toccare git (lavora su una copia dello stato in `.autonomo/dry-run/`). Deve terminare con "Raggiunto il limite di 30 giri: esco."

## 8. Avvia l'esecuzione autonoma (host)
```bash
scripts/avvia-container.sh avvia
```
Lo script parte in background nel container `sono-ancora-qui-autonomo`, con riavvio automatico. Puoi chiudere il terminale. Quando l'esecuzione finisce (o la fermi), il container resta acceso ma inattivo: nel log compare "Esecuzione ferma".

## 9. Controllare l'avanzamento senza intervenire (host)
| Cosa vuoi sapere | Comando o luogo |
|---|---|
| Log in tempo reale | `scripts/avvia-container.sh log` (Ctrl+C per uscire: il lavoro continua) |
| Fase e passo correnti | `scripts/avvia-container.sh stato` oppure apri `.autonomo/stato.json` |
| Storia dei giri (uno per riga) | `.autonomo/storico.jsonl` |
| Log completi | `.autonomo/log/run-autonomo.log`, `.autonomo/log/giro-NNNNN.json` |
| Decisioni prese dagli agenti | `docs/DECISIONI.md` |
| Review delle fasi | `.autonomo/review/` |
| Avanzamento su GitHub | tab **Commits** e **Tags** (`fase-F01`, `fase-F02`, …) del repository |
| Fine | il file `docs/REPORT-FINALE.md` e il tag `v1.0.0`; il gioco su `https://<TUO-UTENTE>.github.io/browser-mini-game/` |

Le pause per i limiti d'uso del Pro sono normali: nel log compare "Attesa di … per: limite". Lo script riprende da solo, anche dopo giorni.

## 10. Solo se serve
- **Fermare con calma:** `scripts/avvia-container.sh ferma` (si ferma alla fine del giro in corso). **Riprendere:** `scripts/avvia-container.sh riprendi`.
- **Fermare del tutto il container** (per esempio a lavoro finito): `docker rm -f sono-ancora-qui-autonomo`.
- **"ERRORE DI AUTENTICAZIONE" nel log:** il login di Claude Code è scaduto. Esegui `scripts/avvia-container.sh shell`, poi `claude` e rifai il login (passo 5). Lo script riprova da solo ogni ora.
- **Push non riusciti nel log:** rifai il passo 6.

## 11. Dopo la fine (facoltativo)
Crea la pagina su itch.io (non si può automatizzare senza il tuo account): nuovo progetto di tipo **HTML** con un link esterno al gioco, oppure di tipo "Other" con il pulsante che porta all'URL di GitHub Pages. Testi e immagini pronti in `docs/itch/`.
