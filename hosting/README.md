# Incastro · Presentazione pubblica e area riservata

Il sito usa Apache, PHP e HTTPS su [incastro.insegnai.ch](https://incastro.insegnai.ch/).
Il motore C++ viene eseguito nel browser tramite WebAssembly. Non serve Node.js sul server.

La [presentazione](https://incastro.insegnai.ch/) e la [guida](https://incastro.insegnai.ch/guida/) sono accessibili senza sessione. Il pulsante **Area riservata** apre [l’app](https://incastro.insegnai.ch/app). Lo stesso dominio conserva i progetti che il browser ha già salvato.

## Bozze da foto

La [guida al server MCP riservato](MCP.md) descrive il collegamento a Codex, i parametri delle bozze e il collaudo dei link cifrati.

## Accesso dal Mac

1. Apri **Chiave Incastro** nella cartella `dist` del progetto.
2. Premi **Copia e apri Incastro**. Se la versione della chiave apre la presentazione, scegli **Area riservata**. Verifica il dominio prima di incollare la password con ⌘V.
3. Premi **Accedi**. La freccia all'estrema destra della barra superiore permette di uscire da tutte le schede di quel browser.

La voce del portachiavi di login si chiama **Incastro · incastro.insegnai.ch**. Si può cercare anche in **Accesso Portachiavi**. L'app locale svuota gli appunti dopo un minuto se contengono ancora la stessa copia. I gestori esterni degli appunti possono avere una cronologia propria. L'app non contiene la password.

L'accesso è condiviso. La sessione dura al massimo 12 ore. Chiudere la sessione lascia i progetti sul dispositivo. Su un computer condiviso, usare un profilo del browser personale. Gli altri accessi e i file scaricati fuori dal sito non vengono revocati.

## Architettura

- Solo il punto di ingresso PHP e le regole di Apache vanno nella radice web, insieme ai due file di servizio del provider.
- L'applicazione, i cataloghi, i file di sessione, la configurazione con l'hash della password e la copia della pagina precedente stanno nella cartella privata dell'account, fuori da `sites`.
- PHP accetta solo i percorsi previsti. Prima del login sono disponibili il modulo e le sue risorse, la presentazione, le favicon e la guida. Il controller seleziona le sole pagine e immagini pubbliche da `site/`. Il manifesto e tutte le risorse applicative richiedono la sessione. Il controllo dei tentativi è condiviso fra i processi PHP.
- Il pacchetto statico `dist/web`, l'HTML portatile e l'app desktop funzionano autonomamente. Caricarli accanto alla versione protetta renderebbe disponibili copie prive di controllo d'accesso. Lasciarli fuori dalla radice web.
- La protezione riguarda solo questa installazione. La visibilità del repository e dei pacchetti distribuiti in precedenza è indipendente.

## Verifiche da eseguire dalla radice del progetto

```sh
node hosting/build.mjs
node hosting/tests/local.mjs
python3 -B hosting/tests/release.py
python3 -B hosting/deploy/release.py
```

Il collaudo locale per macOS usa PHP-FPM, Apache e Chrome con profilo, certificato e credenziale temporanei. Il test di distribuzione lavora in una home sintetica. Per provare la migrazione iniziale aggiungi `--precedente CARTELLA` a `hosting/tests/release.py` indicando la vecchia build verificata con `app`, `login` e `server`. L'ultimo comando ricompila e applica il controllo privacy senza scrivere sul server. I lettori locali usano Python 3, Pillow, fontTools, Brotli e Node.js.

## Prima installazione

Il comando `node hosting/macos/build.mjs` genera una sola volta l'app locale per il Portachiavi. Conservare la copia firmata localmente che ha creato la voce. Nessuna credenziale va inserita nei comandi, nei sorgenti o nei file di configurazione pubblici.

Solo con autorizzazione alla pubblicazione, `python3 -B hosting/deploy/release.py --pubblica` esegue l'installazione iniziale. Richiede la chiave SSH e l'identità dell'host già note al Mac. Accetta esclusivamente la pagina iniziale del provider con le impronte verificate. Evita di sovrascrivere un sito già attivo.

Il programma ricostruisce il pacchetto da un elenco chiuso, ispeziona i contenuti incorporati e applica la procedura di `~/.codex/publication-guard/README.md` prima di ogni scrittura remota. La password è generata sul server e passa in memoria al collaudo HTTPS e al Portachiavi. Se il collaudo o la registrazione falliscono, la procedura ripristina la pagina precedente dopo averne verificato le impronte. Un cambiamento esterno interrompe il ripristino automatico.

Per gli aggiornamenti conservare la cartella privata dei dati e la precedente versione verificata. Ricompilare e ripetere i controlli sui nuovi byte. Una nuova risorsa binaria richiede un esame della provenienza e dei formati prima di aggiornare l'inventario.

## Aggiornare l'applicazione già protetta

1. Ricompilare con `node hosting/build.mjs`, eseguire il collaudo locale con `node hosting/tests/local.mjs` ed eseguire `python3 -B hosting/tests/release.py` per provare installazione, aggiornamento e ripristino in una cartella temporanea.
2. Prima di aggiornare, confrontare l'impronta della versione attiva con l'ultima versione verificata. L'impronta è lo SHA-256 dell'elenco ordinato di righe prodotte da `sha256sum` sui soli file in `site`, `app`, `login`, `server` e `deploy` (la vecchia installazione non contiene `site`), con percorsi relativi alla versione attiva e ordinamento per byte. Se l'impronta è cambiata, identificare la modifica e integrarla prima di proseguire.
3. Per un aggiornamento autorizzato usare `python3 -B hosting/deploy/release.py --aggiorna IMPRONTA_VERIFICATA`. Il comando ricompila l’app e la presentazione in una cartella vuota. Verifica l’archivio in memoria, le sezioni interne e il comando prima di ogni trasferimento. Il canale ordinario aggiorna `app` e `site`. Solo per il passaggio dal sito di solo accesso, `PUBLIC_TRANSITION` richiede una coppia precisa di impronte vecchia e nuova sia per il router PHP sia per il logo. La migrazione MCP ha una verifica separata, `MCP_TRANSITION`, con le impronte del router, della pagina di accesso, dello script di login e del nuovo endpoint. Per il passaggio dalla prima versione MCP alla 2.1.0, `WORKFLOW_210_TRANSITION` controlla le tre coppie di impronte del router che serve il CSS riservato, dello schema MCP per le ante e della pagina di accesso con la versione aggiornata. L’aggiornamento non legge né genera password.
4. La versione precedente resta in area privata. Il passaggio sostituisce in modo atomico il riferimento alla versione attiva. Subito dopo, il programma verifica HTTPS, il modulo, gli asset pubblici, le risposte alle richieste prive di accesso e l'inventario privato. Se un controllo fallisce, tenta il ripristino solo se lo stato del server corrisponde ancora a quello della transazione. Anche il ripristino richiede un controllo privacy superato.

Il test con autenticazione completa avviene su Apache/PHP locale con una credenziale temporanea. La verifica pubblica di un aggiornamento evita di accedere al Portachiavi dell'utente. In caso di necessità, ricaricare una scheda rimasta aperta sulla versione precedente.
