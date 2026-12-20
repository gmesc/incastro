# Incastro Spazio

Dopo la [ricompilazione](#ricompilazione) apri `Spazio/Incastro - Spazio.html` in Chrome. Il file include caratteri, icone, materiali e codice e funziona offline. Il logo apre **Progetto**. Premi una quota sul disegno per modificarla o il numero di un vano per regolare i ripiani e le ante.

Questa versione autonoma documenta l’interfaccia da portare nell’app principale. I progetti di Spazio utilizzano una memoria locale separata. Per conservare un progetto usa il dischetto. Per i progetti che richiedono le estensioni più recenti del motore usa l’[app principale](../Incastro.html).

## Interazioni

- La barra degli strumenti si espande sul disegno. Trascinala dal titolo o dalla presa. Con il focus sulla presa usa i tasti freccia. **Esc**, la freccia di chiusura e lo strumento attivo la riportano al suo posto.
- Puoi cambiare vista o ruotare il modello tenendo aperto il pannello. Aprirlo, spostarlo e richiuderlo mantiene l’inquadratura. Premi la percentuale di zoom per ricentrare.
- Le selezioni e la sottolineatura della navigazione seguono il comando attivo. La preferenza di sistema per il movimento ridotto disabilita le animazioni.
- Da **Officina → Laboratorio** scarichi un fascicolo HTML autonomo. Il comando **Salva copia** porta con sé anche spunte e appunti.

## Sorgenti e integrazione

La cartella `src` contiene la base della proposta. Il generatore [spazio.mjs](strumenti/spazio.mjs) la combina con i componenti della cartella `strumenti` senza leggere i sorgenti dell’app principale. Per integrare la UI nel motore attuale conserva i moduli di calcolo e i salvataggi dell’app e adatta i punti di collegamento elencati qui.

| Superficie | Riferimenti |
| --- | --- |
| Logo, barra e azioni | [03A1](03A1.svg), `src/pagina.html`, `src/comandi.css`, `src/icons.js` e composizione della testata in `spazio.mjs` |
| Colori e tipografia | Fogli di `src` nell’ordine di `files`, mappa `theme`, poi `strumenti/stili.css` e `strumenti/spazio.css`. Atkinson Hyperlegible Next e licenza in `fonti` |
| Modello e pannello | `strumenti/spazio.html`, `spazio.js`, `proiezione.js`, `materiali/`, collegamenti `appHooks` e `sceneHooks` |
| Navigazione, viste e selezioni | `strumenti/selezione.js` precede `spazio.js`. Le sette selezioni aggiuntive coprono fogli, viste e centri DOMINO, filtri dell’Assistente, ante, importazione e fasi del Laboratorio |
| Fascicolo offline | `src/laboratorio.js`, `src/banco.js`, `src/laboratorio.css` e risorse di `lab` in `strumenti/spazio.mjs` |

## Ricompilazione

Dalla radice del repository servono Node 22 o successivo e il comando `cwebp` di libwebp. Alla prima compilazione esegui

```sh
npm ci
node Spazio/strumenti/prepara.mjs
node Spazio/strumenti/spazio.mjs
```

La preparazione scarica da Google Fonts solo i due sottoinsiemi Atkinson mancanti e ne verifica le impronte SHA-256. Le cinque texture WebP sono sintetiche e vengono generate localmente. Caratteri, texture e HTML compilati restano sul computer. Le compilazioni successive richiedono solo `node Spazio/strumenti/spazio.mjs` e funzionano offline. Per modificare i materiali aggiorna e riesegui `node Spazio/strumenti/genera-materiali.mjs` prima di ricompilare.

Per i controlli visivi servono Chrome e Playwright. Con Playwright disponibile in Node esegui `node Spazio/strumenti/prova-spazio.mjs`. La suite usa un profilo temporaneo offline e verifica formati dello schermo, inquadratura, interazioni, selezioni, tastiera e riapertura del fascicolo. Per generare la dimostrazione interattiva delle transizioni esegui `node Spazio/strumenti/transizioni.mjs`.
