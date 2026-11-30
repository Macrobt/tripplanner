# Pubblicare TripPlanner e condividere il viaggio

TripPlanner è un sito statico. Per mandare il link ai compagni di viaggio l'app deve essere online: qui usiamo **GitHub Pages**, gratuito.

## 1. Mettere il sito online (una volta sola)

1. Crea su GitHub un repository **pubblico**, per esempio `tripplanner`. GitHub Pages gratuito richiede un repository pubblico. I viaggi condivisi sono comunque cifrati.
2. Carica i file del progetto nel repository, sul branch `main`:
   ```sh
   git init
   git add .
   git commit -m "TripPlanner"
   git branch -M main
   git remote add origin https://github.com/TUONOME/tripplanner.git
   git push -u origin main
   ```
3. Nel repository apri **Settings → Pages** e imposta "Deploy from a branch", branch `main`, cartella `/ (root)`.
4. Dopo un paio di minuti il sito è su `https://TUONOME.github.io/tripplanner/`.

Il file `.nojekyll` serve a far pubblicare i file così come sono, senza l'elaborazione di Jekyll.

## 2. Collegare l'app alla pubblicazione

1. Crea un token "fine-grained" da <https://github.com/settings/personal-access-tokens/new>:
   - **Repository access:** only select repositories → `tripplanner`;
   - **Permissions → Contents:** Read and write;
   - una scadenza a tua scelta, per esempio la fine del viaggio.
2. Nell'app apri **Altro → Link per i compagni → Impostazioni di pubblicazione** e compila:
   - indirizzo del sito;
   - repository (`TUONOME/tripplanner`);
   - branch (`main`);
   - token.

   Il token resta salvato solo in quel browser.

## 3. Condividere

- Spunta i documenti da includere (carte d'imbarco sì, copia del passaporto magari no) e premi **Pubblica il link**.
- Dopo circa un minuto, il tempo che GitHub Pages aggiorni il sito, copia il link e mandalo ai compagni.
- Dopo ogni modifica premi **Pubblica aggiornamento**: il link resta lo stesso e chi lo apre con la rete vede la versione nuova.
- **Rinnova il link** crea un link nuovo e ritira quello vecchio: utile se il link è finito nelle mani sbagliate.

Senza token puoi usare **Scarica il file da caricare**: carica il file nella cartella `shared/` del repository, con il nome indicato dall'app.

## Come funziona la riservatezza

- Il viaggio viene cifrato nel browser con AES-GCM a 256 bit prima di uscire dal dispositivo. Sul sito c'è solo `shared/<id>.json`, illeggibile.
- La chiave sta nella parte del link dopo `#`, che i browser non mandano mai al server: chi trova il file senza il link non può aprirlo.
- Chi ha il link può leggere il viaggio. Mandalo solo alle persone giuste.
