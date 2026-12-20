# Incastro · linee guida e verifica delle correzioni

## Proposta di correzione globale

Adottare **Shop come riferimento misurabile** per ogni vista di lavoro e usare **un unico progetto calcolato** per modello, disegni, istruzioni e acquisti. L’errore più difficile da notare è una vista plausibile che racconta un progetto diverso da quello aperto.

La soluzione adottata condivide dimensioni, comandi di finestra, gestione di Invio, calcolo dei pannelli e identificatori delle operazioni. I controlli seguenti servono a verificare anche le aggiunte future.

## Contratto delle viste

| Controllo | Esito atteso | Come riprodurlo |
| --- | --- | --- |
| Titolo e spazio superiore | Stessa dimensione calcolata del titolo di Shop. Scarto verticale massimo di un pixel CSS, misurato dal bordo della vista | Passare da Shop alle altre sezioni senza cambiare zoom |
| Area utile | Intera larghezza disponibile fino a 1.680 px, centrata. Nel limite rientra l’eventuale barra laterale. Titolo e bordo destro usano il medesimo margine | Confrontare 320, 390, 768, 1.024, 1.280, 1.440, 1.920 e 2.560 px |
| Scorrimento | Il centro resta fisso quando il contenuto diventa più lungo. Le tabelle larghe possono scorrere nel proprio riquadro | Alternare Distinta e Tavole con la barra di scorrimento del sistema sempre visibile |
| Sezioni richiudibili | **−** indica che si può richiudere, **+** che si può espandere. Simbolo, visibilità e attributo `aria-expanded` cambiano insieme | Provare due clic consecutivi in ogni gruppo laterale e riaprire la vista |
| Finestre di lavoro | Rendering, montaggio, lavorazioni, verifiche e lista acquisti partono a finestra intera. Il pulsante accanto a Chiudi permette di ridurre e riespandere | Ridurre, espandere, chiudere e aprire un dialogo diverso. Verificare che non erediti le dimensioni precedenti |
| Comandi allineati | Nel Piano di lavorazione i centri verticali delle spunte e della scelta Postazione coincidono entro due pixel sulla stessa riga | Ridurre la larghezza. I controlli devono andare a capo prima di sovrapporsi |
| Tastiera | Invio convalida un campo ed esce dal campo valido. Nessun invio implicito della finestra. Spazio attiva il pulsante selezionato. Esc annulla il dialogo | Provare testo, numero, note, pulsante predefinito, tastierino numerico e Laboratorio incorporato |
| Navigazione | La categoria scelta dal logo determina le opzioni di creazione. Si può sempre aprire un file esistente | Provare le quattro categorie, la scelta singolo o composizione, il ritorno dagli utensili e la cronologia |

Il foglio [vista-base.css](../src/vista-base.css) è incluso anche nel Laboratorio. Le regole del contenitore e dei comandi di finestra sono in [uniforme.css](../src/uniforme.css). Una nuova sottosezione dovrebbe riusare la stessa intestazione e dichiarare se è una vista di lavoro o una breve conferma. Prima di creare un’altra finestra, verificare se i parametri possono essere collocati accanto ai risultati nella vista esistente.

## Contratto del progetto

1. **Partire dai pezzi reali.** Ogni pannello ha un codice stabile, tre dimensioni, orientamento e materiale. Le opzioni visibili dipendono dai componenti presenti. Un tavolo senza ripiani richiede controlli della struttura e degli appoggi. Un volume con coperchio rimovibile deve consentire di toglierlo.
2. **Esplicitare i riferimenti.** Per ogni fila riportare la direzione dei centri, il lato, la distanza dall’origine e la profondità. X parte da sinistra, Y dal basso e la profondità dal fronte. Il riferimento sulla costa può differire da quello sulla faccia. Seguire la riga del singolo pezzo.
3. **Riconciliare DOMINO e montaggio.** Ogni tassello deve corrispondere a due mortase su pezzi distinti, con origine comune e versi opposti. Ogni giunto deve comparire nel primo passo in cui entrambi i pezzi sono presenti. Controllare anche Z1 e Z2, traversi, supporti intermedi e fianchi a terra. Il fissaggio del telaio indipendente al fondo è opzionale.
4. **Calcolare le due coste di uno spigolo.** Conservare gli ingombri esterni. Riportare punte lunghe, punte corte e verso del taglio. Le quote delle coste oblique devono concordare tra sezioni, modello 3D, OBJ, tavole e sequenza. Se due tagli lasciano un vertice incompleto, proporre il completamento e attendere la scelta esplicita.
5. **Verificare le interferenze prima di produrre istruzioni.** Provare mortase adiacenti, fondi ciechi, cave, smussi, fori e scassi. Se il piano è incompatibile, sospendere la lavorazione interessata e indicare pezzi e causa. Un bordo stretto può richiedere un altro fissaggio. La geometria accettata non certifica la portata. Per i giunti inclinati verificare dima e profondità sul pezzo reale con il [manuale Festool DOMINO](https://www.festool.com/product-downloads/file?path=98901af5-7bcc-11e9-80fb-005056b31774.pdf#page=25).
6. **Separare la struttura dal movimento del massello.** L’essenza e la vena delle tavole del piano restano indipendenti dal materiale delle gambe. Per il movimento trasversale confrontare escursione prevista e corsa utilizzabile dei fissaggi sullo stesso riferimento. Se manca un valore lasciare il controllo aperto. Verificare [gli esempi di fissaggio di WOOD Magazine](https://www.woodmagazine.com/woodworking-how-to/wood-preparation/dealing-with-wood-movement) e la scheda del componente scelto.
7. **Spiegare le assegnazioni delle macchine.** Una proposta attiva deve mostrare quante passate sono idonee, quante vengono assegnate e il motivo di eventuali esclusioni. Nessun solco va dedotto dal nome della lama. La [capacità nominale della KS 120 REB a 90°](https://www.festool.it/prodotti/seghe/troncatrici-radiali/575302---ks-120-reb) è un riferimento. Applicare le capacità reali, controllare gli appoggi e mantenere la sequenza dei tagli. Un parametro errato sospende l’esportazione della sequenza.
8. **Conservare i dati dell’utente.** Validare JSON e CSV prima dell’importazione. Mostrare nuove schede e sostituzioni. Provare un file corrotto, uno con campi estranei e uno con valori fuori limite. Controllare il salvataggio, la riapertura, Annulla e Ripeti. Una variazione delle quote deve invalidare le verifiche della revisione precedente.

## Ricerca dei difetti residui

| Sintomo | Prima verifica | Prova automatica |
| --- | --- | --- |
| Un pannello salta, cambia larghezza o nasconde un comando | Stili locali, canale della barra, scorrimento del contenitore e dell’iframe | [coerenza.mjs](../test/coerenza.mjs), [spazio.mjs](../test/spazio.mjs), [fascicolo.mjs](../test/fascicolo.mjs) |
| Una categoria mostra azioni o dati di un’altra | Categoria attiva, identificatori del modulo, cronologia, file riaperto | [progetti.mjs](../test/progetti.mjs), [verifiche-famiglie.test.js](../test/verifiche-famiglie.test.js) |
| Un giunto scompare o la sua dima è invertita | Origine e orientamento della fila, entrambe le mortase, sezione in tre direzioni, passo di montaggio | [evoluzione.test.js](../test/evoluzione.test.js), [sezioni-pannelli.test.js](../test/sezioni-pannelli.test.js) |
| Il conto dei pezzi o delle viti non torna | Distinta ricavata dalla geometria, quantità per confezione, prodotti già associati, costo sconosciuto | [famiglie.test.js](../test/famiglie.test.js), [tavoli.test.js](../test/tavoli.test.js) |
| Una spunta sembra inerte o rimane una vecchia sequenza | Parametri mancanti, filtri, esito della validazione, dipendenza dalla passata precedente | [utensili.test.js](../test/utensili.test.js), [coerenza.mjs](../test/coerenza.mjs), [postazione.mjs](../test/postazione.mjs) |

## Prima di consegnare una modifica

- Riprodurre il difetto con un progetto sintetico. Aggiungere una prova che lo intercetti. Per una nuova voce di menu aggiungere il relativo caso al confronto tra viste.
- Eseguire `npm run examples` per riallineare progetti, disegni, CSV e modelli. Verificare il risultato con `npm run verify`, oppure `npm run verify:mac` su macOS. La seconda procedura include il confronto tra risorse compilate e installate nell’app.
- Per la versione protetta seguire [il collaudo del sito](../hosting/README.md). Prima di qualsiasi pubblicazione ricostruire e controllare i byte finali, compresi gli archivi annidati e i media. Una verifica mancante interrompe il trasferimento.
- Prima della lavorazione fisica controllare su scarto il verso dei pezzi, le quote delle punte, le dime dei produttori, le battute e il serraggio. Il controllo software usa valori nominali.

## Passo successivo proposto

Il collaudo ricava già l’elenco delle viste dal menu compilato. Propongo di collegare a ogni voce anche l’elenco dei tipi di progetto compatibili e dei relativi controlli di officina. Questo permette di segnalare una funzione inappropriata già al momento in cui si aggiunge una categoria. Conservare il confronto visivo su un progetto realmente usato in officina come ultima verifica locale, senza inserirlo nella distribuzione.
