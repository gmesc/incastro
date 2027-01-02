# Incastro 2.1.0

## Quale versione usare

| Uso | Comando da questa repository | Risultato |
| --- | --- | --- |
| File unico completo | `npm run build` | `Incastro.html`, apribile da disco |
| File unico leggero | `npm run build:lite` | `dist/lite/Incastro.html`, senza lettore PDF e OCR |
| Sito riservato Apache/PHP | `node hosting/build.mjs` | [Procedura separata per il sito con password](../hosting/README.md) |
| Hosting statico | `npm run build:web` | `dist/web/`, compreso `assets/` |
| Tutte e tre le versioni HTML | `npm run build:all` | I tre risultati precedenti |
| App locale per macOS | `npm run build:desktop` sul Mac | `dist/desktop/Incastro.app` |
| Copia personale | `npm run build:personal` | `dist/personale/Incastro.html`, riservato alla postazione |

Il sito conserva le funzioni del file completo. L'indice pesa circa 396 KB. Alla prima apertura la pagina di prova carica circa 4,07 MB prima della compressione HTTP, inclusi il codice, il catalogo, i motori di geometria e il rovere visibile. Il traffico può variare con i pannelli e le finiture già salvate. Il lettore PDF, i dizionari OCR e i processi di calcolo più pesanti vengono richiesti quando servono. L'intero sito pesa circa 14,57 MB. Il file portatile completo pesa circa 17,59 MB e il Lite circa 6,37 MB. MB indica un milione di byte.

### Punti di estensione

- `src/progetti-ui.js` espone il menu dei progetti. `src/famiglie.js` definisce tavoli e volumi. `src/mobile.js` e `src/cucina.js` ricostruiscono i pannelli da dati convalidati.
- [Modellazione diretta](MODELLAZIONE-DIRETTA.md) usa `src/quote-modello.js` per ricavare le misure e validare le bozze. `src/interni.js` costruisce ripiani e separatori tenendo conto delle battute reali. `src/quote3d.js` collega lo stesso comando alla scena e alle tavole. La bozza resta in memoria fino alla conferma. `src/impatto.js` confronta la distinta e il taglio comune dopo il gesto.
- La [rimozione](MODELLAZIONE-DIRETTA.md#rimuovere-gli-interni-di-un-vano) parte da `src/componenti.js`. `src/rimozione.js` ricostruisce solo i dati della prova e `src/riferimenti-pezzi.js` trasferisce materiali, dettagli e scelte di giunzione quando cambia la numerazione.
- Le [aperture](APERTURE-E-PRESE.md) derivano dal catalogo in `src/aperture.js`. `src/posa-aperture.js` assegna ciascun dispositivo a un pannello e distingue il foro in costa dal semplice riferimento di posa. `src/profilo-presa.js` definisce i ritorni e i fondelli delle maniglie fresate.
- `src/coste.js` applica le coste alle dimensioni dei grezzi. `src/giunti-pannelli.js` definisce orientamento e origini delle file. `src/interferenze.js` controlla gli ingombri rispetto ad altre lavorazioni. Sezioni e tavole riusano queste stesse quote.
- `src/utensili.js` valida le importazioni e conserva le schede nel progetto. `src/processo.js` assegna le operazioni dopo il sezionamento. La pagina per macchina e la finestra del piano leggono la stessa sequenza.
- `src/vista-base.css` è comune alla pagina e al fascicolo. `src/runtime/input.js` gestisce Invio all’ingresso di entrambi i documenti. Le [linee guida](LINEE-GUIDA.md) specificano le verifiche richieste per una nuova vista.

### Provare il sito in locale

Dopo la compilazione avvia un server di prova dalla radice della repository.

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist/web
```

Apri [Incastro in locale](http://127.0.0.1:8080/) e ferma il server con Ctrl+C. Il sito funziona anche in una sottocartella. Per ospitarlo prepara esclusivamente il contenuto di `dist/web/`. Il server deve servire JavaScript, CSS (`text/css`), WebP, JSON, file binari e `application/wasm` senza modificare i byte. Il foglio di stile è una risorsa locale dell’edizione web e delle app desktop. Nelle versioni HTML singole è incorporato nel documento. Puoi abilitare gzip o Brotli HTTP e memorizzare a lungo i file in `assets/` che hanno un'impronta nel nome. Fai riconvalidare `index.html` e `manifest.json`. Durante un aggiornamento carica le nuove risorse prima dell'indice e mantieni disponibili quelle usate dalle schede precedenti. L'applicazione non ha un backend, non invia i progetti al server e non dipende da CDN. Per usare tutto senza rete scegli il file completo o l'app desktop.

### App Mac e risorse

La build principale usa Swift, AppKit, WebKit di sistema e un processo C++ dedicato. Compila per l'architettura del Mac corrente con destinazione macOS 14 o superiore. Il collaudo è stato eseguito su Apple Silicon. Il pacchetto è firmato localmente ad hoc, senza certificato Developer ID, notarizzazione, installer o servizi esterni. Il sito e l'app usano gli stessi file.

**Incastro → Mostra risorse e progetti** apre la cartella `Incastro` in **Libreria → Application Support** dell'utente.

- `Risorse/<versione>-<impronta>/` contiene gli asset di questa compilazione, compresi legni, ferramenta, motore e dizionari. Ogni accesso controlla l'impronta e può ripristinare la copia dal pacchetto. Una nuova versione usa una cartella distinta.
- `Progetti/` contiene `Mobile.incastro.json`, `Cucina.cucina.incastro.json` e `Cronologia.json` dopo i relativi salvataggi. Le scritture vengono ordinate e confermate dal processo principale. La sostituzione è atomica. La copia precedente resta con suffisso `.precedente`. Il contenuto danneggiato viene conservato con suffisso `.danneggiato` quando è possibile leggerlo.
- `Cataloghi/` ospita le personalizzazioni di Shop e ferramenta e gli indicatori delle migrazioni. Il catalogo iniziale è già in `Risorse`. Le spunte delle schede e le preferenze restano nell'archivio locale del visualizzatore. La copia del fascicolo HTML conserva spunte e appunti quando la porti altrove.

L'app accetta solo identificatori in [slots.json](../desktop/slots.json). La pagina non sceglie i percorsi di scrittura automatica. L'utente sceglie esplicitamente la posizione delle esportazioni. Gli originali PDF e le scansioni restano temporanei. I progetti salvano le quote confermate. Non modificare i file di lavoro mentre l'app è aperta. Per una copia indipendente usa **Salva**, esporta anche i cataloghi modificati e conserva i file in un altro luogo.

### Progetti e recupero

Il formato storico del mobile e della cucina resta leggibile. L'apertura valida i dati e applica i valori predefiniti previsti dal dominio. Il comando **Progetto → Cronologia del mobile** o **Cronologia della cucina** elenca fino a otto revisioni per tipo e permette di esportarne una in un archivio JSON versione 2. Lo stesso comando **Apri** legge sia i documenti normali sia questi archivi. Un ripristino è annullabile. All'avvio la lettura prova l'ultima revisione valida se quella corrente è illeggibile.

Nell'HTML il salvataggio automatico dipende dallo spazio e dai permessi del browser. Spostare il file, cambiare host o profilo, cancellare la memoria del sito o usare la navigazione privata può rendere indisponibili i dati. Le schede che rilevano una modifica concorrente avvisano l'utente. I salvataggi non vengono sincronizzati tra browser e desktop. Esporta prima di passare da una versione all'altra. Se manca spazio viene privilegiato il documento attuale e la cronologia può essere più breve.

## Dove intervenire nel codice

| Responsabilità | Moduli principali |
| --- | --- |
| Mobile, cucina, lavorazioni e distinta | `src/mobile.js`, `src/cucina.js`, `src/ferramenta.js` |
| Modello tridimensionale, cache dei pezzi e superfici | `src/scena.js`, `src/engine/panels.js`, `src/superfici.js` |
| Collegamento C++ e WebAssembly | `src/engine/kernel.js`, `native/engine.cpp` e intestazioni in `native/` |
| Movimento, interferenze e flessione | `src/collisioni.js`, `src/engine/motion.js`, `src/engine/bending.js` |
| Studio, preparazione della scena e luce | `src/render/`, `native/tracer.hpp`, `native/light.hpp` |
| Avvio, risorse, documenti e cronologia | `src/runtime/`, `src/formato.js` |
| Fasi, comandi e rinvii del percorso | `src/percorso-unico.js`, `src/percorso-composizione.js`, `src/retro-ui.js` |
| Colore del foglio e verniciatura | `src/finiture.js`, `src/secchiello.js`, `src/zone-colore.js` |
| Importazione 3D e lettura delle schede | `src/import/`, `src/pdfimport.js`, `src/ocrlocale.js` |
| Composizione delle edizioni e controlli | `src/build.mjs` e `scripts/` |
| Dischi, protocolli e finestre desktop | `desktop/macos/` e adattatori `desktop/*.cjs` |

Le misure in millimetri, gli identificatori dei pezzi e i vincoli di progetto appartengono al modello parametrico. Le geometrie, le tavole di officina, i tagli, la distinta e lo studio derivano da quel modello. Cambiare l'illuminazione, l'apertura nello studio o l'inquadratura non aggiunge pezzi al piano di taglio.

1. **Ottimizzazione.** La cache distingue pezzi, operazioni, materiale e vicini. Riusa le geometrie invariate e rilascia quelle obsolete, insieme alle risorse grafiche alla chiusura. Le repliche identiche di ferramenta possono condividere la geometria.
2. **Motore.** Il C++17 genera solidi lavorati, contorni, coordinate delle superfici e verifiche geometriche. Il modulo WASM non importa funzioni di sistema. Se non è disponibile resta il percorso JavaScript per il progetto e le verifiche di base.
3. **Materiali.** La vista tecnica conserva le quote. L'anteprima usa Three.js, WebGL 2, superfici PBR, mappe di rilievo, venatura, rugosità, metallo e illuminazione ambientale. Le cinque texture sono sintetiche.
4. **Meccanica.** I movimenti verificano posizioni campionate e volumi orientati, con esecuzione in worker per i casi più costosi. Un contatto tra due campioni può sfuggire. L'analisi del ripiano stima la deformazione elastica di una trave semplicemente appoggiata, con carico proprio e carico distribuito o centrale. Le [tabelle di flessione dell'Università dell'Illinois](https://courses.grainger.illinois.edu/tam251/fa2016/BeamDeflectionTables.pdf#page=2) riportano le condizioni ideali. Il confronto con 3 mm di spessore in più è indicativo. Verifica supporti, fissaggi, carichi, materiale e schede del produttore prima della costruzione. Non costituisce una certificazione di portata.
5. **Rendering.** Lo studio usa la stessa inquadratura nell'anteprima e nell'esportazione, con prospettiva o proiezione ortogonale. Il pacchetto binario transitorio v2 contiene triangoli e texture. Il C++ costruisce una gerarchia di volumi, campiona luci estese e riflessioni, calcola fino a tre interazioni per raggio e filtra il rumore conservando i bordi. Il calcolo finale usa la CPU, in un worker WASM sul web e in un processo nativo con fino a otto thread sul desktop. La GPU gestisce l'anteprima. Il risultato è una simulazione visiva. Colori, ombre e finiture vanno confrontati con campioni fisici.

## Installare e verificare da sorgente

Servono Node.js 22.13 o successivo e npm. Per i test grafici serve Google Chrome. Per il Mac servono anche il compilatore Swift e il compilatore C++ degli strumenti Apple. Tutti i comandi seguenti vanno lanciati dalla cartella che contiene `Incastro.html` e `package.json`.

```sh
npm ci
npm run build:all
npm run verify
```

La build ordinaria usa il WASM incluso nel repository se l'impronta del sorgente, delle opzioni e del binario corrisponde. Per modificare il C++ condiviso usa Zig 0.15.2 nel PATH o indica l'eseguibile con `ZIG`. Per installarlo solo nella cartella di lavoro e forzare la ricompilazione puoi usare i comandi seguenti.

```sh
python3 -m pip install --no-deps --only-binary :all: --target .tools ziglang==0.15.2
npm run build:cpp
npm run test:cpp
```

| Comando | Verifiche |
| --- | --- |
| `npm run typecheck` | TypeScript rigoroso su archivio, storage, risorse e ciclo di vita delle finestre con JSDoc |
| `npm test` e `npm run test:cpp` | Casi di dominio e regressioni con il motore di base e con il WASM precaricato |
| `npm run test:percorso` | Percorso unico, salvataggi e riaperture, selezioni nel modello, giunti, pittura e schermate da 320 a 2560 px |
| `npm run test:browser` | Layout, tastiera, Laboratorio, Shop, strumenti, edizioni, import, cronologia, simulazioni, PNG e misure di prestazioni dopo la build |
| `npm run benchmark` | Tempi mediani di geometrie e contorni con e senza riuso, esclusa la GPU |
| `npm run test:native` e `npm run test:sanitize` | Confronto tra immagine nativa e WASM, pacchetti errati, annullamento, AddressSanitizer e UndefinedBehaviorSanitizer sui sistemi compatibili |
| `npm run check:build` | Ricompila in memoria e confronta i byte, intercettando anche file imprevisti nel sito |
| `npm run verify:mac` | Verifica completa, inclusi compilazione e firma locale Mac, prove in un profilo temporaneo e salvataggi su disco |
| `npm run verify:release:mac` | Ripete le prove Mac ed esegue il controllo privacy di artefatti e sorgenti locali |
| `npm run verify:release` | Come sopra per le sole edizioni HTML senza la parte Mac |

I rapporti JSON locali si trovano in `.build/reports/`. Le soglie danno un avviso per HTML oltre 25 MB, crescita oltre il 10% rispetto a [baseline.json](../scripts/baseline.json), apertura oltre un secondo, meno di 30 fotogrammi WebGL al secondo o crescita anomala della memoria dopo 100 variazioni. Il test conta gli invii WebGL durante la rotazione e il trascinamento di un ripiano. Per entrambi gli [esempi della guida](MODELLAZIONE-DIRETTA.md) registra in `prestazioni.json` le misure prima e dopo **Esc** e controlla che i programmi grafici vengano riutilizzati. Risoluzione, carico del sistema e hardware influiscono sulle misure. Aggiorna i riferimenti solo insieme a una nuova versione verificata.

### Variante Electron di sviluppo

Gli adattatori per Windows e Linux sono separati dall'app principale. Su macOS è possibile provarli localmente. Windows e Linux richiedono ancora collaudi sui rispettivi sistemi. Usa `npm ci --prefix desktop --ignore-scripts` e `node desktop/node_modules/electron/install.js`, quindi `npm run build:electron` e `npm run test:electron`. Su Windows la compilazione nativa usa Zig se non è specificato un compilatore compatibile in `CXX`. Il risultato di sviluppo resta in `.build/electron/`. Il controllo privacy del runtime Chromium ha rilevato risorse e corrispondenze da verificare. **La distribuzione di questa variante rimane bloccata.** Non inviarla a un servizio di firma.

## Dati e rilascio

- Le risorse iniziali provengono da `src/catalogo-base.json` e dagli otto cataloghi espliciti di [catalogues.mjs](../scripts/catalogues.mjs). I 214 articoli includono pannelli, ferramenta e apparecchi. Non sono necessari download aggiuntivi. Per aggiungere un catalogo controllane provenienza, identificatori e formato, aggiungilo all'elenco ed esegui i test di distribuzione. Le personalizzazioni della postazione sono separate.
- Il sito usa percorsi relativi e impronte SHA-256. La politica CSP limita gli script a quelli preparati dalla build e ai moduli locali temporanei. La versione desktop serve solo file dell'elenco tramite protocollo interno e blocca la navigazione esterna. Il modello 3D importato ha un limite di 32 MiB e 500.000 triangoli per l'anteprima. Il PDF ha limiti su dimensione, pagine, area raster e durata di lettura. Le prove generano in RAM una scheda sintetica con una quota da 35 mm.
- Prima di ogni invio, pubblicazione, firma esterna o distribuzione segui la procedura locale `~/.codex/publication-guard/README.md`. La verifica locale con `npm run privacy -- html web mac` esamina i byte finali, inclusi gli archivi annidati. `npm run privacy -- source` verifica la copia di lavoro inclusa da Git. La verifica della storia, dei nuovi oggetti Git raggiungibili, dei metadati e degli archivi effettivamente trasferiti resta distinta e obbligatoria.
- Usa il [registro dei media](media-verificati.sha256) solo dopo ispezione visiva, OCR dove utile, verifica dei metadati e provenienza. Se il verificatore manca, una parte è illeggibile o emergono dati personali, credenziali o PDF, ferma il trasferimento. Dopo ogni modifica ricompila e ripeti le verifiche sui byte effettivi. Questi comandi non caricano o pubblicano file.

## Cambiamenti della versione 2.1.0

Il [percorso unico](PERCORSO.md) sostituisce la finestra Progetto. Il modello aperto mantiene la cronologia locale del mobile o della composizione. La versione sul disco è scelta da `documentForSave`. Quando servono le nuove proprietà, un mobile usa `v: 2` e una composizione `version: 3`. In memoria restano i formati del motore. `documentForOpen` riconosce le regole precedenti per serraggi D8 e scassi del coprizoccolo all’apertura di un file o di una revisione.

Le zone di pittura sono memorizzate per vano e faccia. Il modello ricava i rettangoli in millimetri dalle luci attuali per il disegno, il conteggio della superficie e le note di finitura. Se una fusione cambierebbe i confini, la verifica segnala le zone da rivedere prima di procedere.

## Cambiamenti della versione 2.0.0

Questa versione separa le edizioni, integra il motore condiviso, aggiunge lo studio, estende le verifiche meccaniche e conserva le revisioni. Integra anche il lavoro sulla [cucina e sull'officina](../Guida%20cucina%20e%20officina.md). Le copie di sviluppo rimangono locali. La generazione degli esempi è indipendente dalla compilazione del programma.
