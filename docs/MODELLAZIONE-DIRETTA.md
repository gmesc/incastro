# Modificare le quote in Incastro

Se hai scaricato il progetto da GitHub, [compila i sorgenti](../README.md#sorgenti) per ottenere le funzioni descritte qui.

Apri [Incastro](../Incastro.html). Prima di caricare un esempio, usa **Salva** per conservare una copia del lavoro aperto. Le prove qui sotto usano progetti di esempio e misure in millimetri.

| Per provare | File da caricare con **Apri** |
| --- | --- |
| Ripiani, separatore e cassetti | [Madia con interni su misura](../Esempi/Madia%20con%20interni%20su%20misura.incastro.json) |
| Zoccolo e moduli sovrapposti | [Moduli in appoggio](../Esempi/Moduli%20in%20appoggio.cucina.incastro.json) |
| Togliere una mensola e un’asta | [Guardaroba componibile](../Esempi/Guardaroba%20componibile.cucina.incastro.json) |
| Meccanismi a pressione | [Ante a pressione](../Esempi/Ante%20a%20pressione.incastro.json) |

## Dalla costa alla misura

1. **Scegli il pezzo.** Premi la costa nel modello, selezionalo in **Ripiani e frontali** o usa **Cerca**. Su telefono trovi i componenti coperti in **Interni**. La freccia indica la direzione disponibile. Se guardi l’asse di punta, compare una piccola sezione.
2. **Scegli la quota.** Trascina la freccia per provare una misura e rilasciala per applicarla. Tieni premuto **Maiusc** per passi di 10 mm o **Alt** per 0,1 mm. In alternativa premi il numero e scrivi la misura, anche con la virgola.
3. **Controlla l’effetto.** La scheda mostra il valore di partenza e quello proposto. Quando vedi **Prima**, tienilo premuto per ritrovare il pezzo originale nella stessa vista. Rilascia per tornare alla bozza. Puoi ruotare il mobile durante una prova numerica.
4. **Decidi.** Per una misura scritta usa **Invio** o la spunta. **Esc** scarta la prova. Una quota incompatibile blocca la conferma. Se il rilascio lascia aperto un avviso, leggilo e scegli se confermare. Dopo la conferma usa **Annulla** e **Ripeti**.

La freccia circolare nella scheda propone il valore automatico per quella quota. Controlla l’anteprima e conferma. Un valore esplicito resta una misura fissa al variare della cassa. Se perde lo spazio necessario, Incastro chiede di ridurlo o ripristinare l’automatismo.

### Accorciare un ripiano

Nella madia cerca **R1.1** e porta **Profondità** da 300 a **240**. Il retro rimane in battuta. Il vano ha 394 mm utili e la costa anteriore arretra di **154 mm** rispetto alla cassa. Il ripiano sopra resta a 350 mm. Per modificarli insieme seleziona **Tutti i ripiani del vano 1** prima di applicare.

![Ripiano inferiore della madia in anteprima a 240 mm, con il rientro e la freccia sul pezzo](immagini/ripiano.png)

**Dal fondo** misura lo spazio tra la faccia superiore del fondo della cassa e la faccia inferiore del ripiano. **Spessore** riguarda il solo pannello selezionato. In **Ripiani e frontali → Quote e spessori** puoi controllare più ripiani sulla stessa sezione. In **Vani → Larghezze** trovi la pianta dei divisori e la larghezza residua dell’ultimo vano.

### Dividere lo spazio dietro due ante

Cerca **SV2.1**. Le ante si nascondono per mostrare il separatore. Porta **Profondità** da 310 a **270** e verifica il rientro di 124 mm. Con **A sinistra** regoli la luce netta dal fianco interno. Il comando **Centra** la ricalcola. Il pulsante con le ante permette di controllare il mobile chiuso durante la prova.

![Separatore del vano centrale arretrato a 270 mm con l’anta doppia ancora assegnata](immagini/separatore.png)

Per crearne uno apri **Ripiani e frontali**, scegli un vano e uno spazio libero tra due piani. Premi **+ Separatore verticale** o **+ Separatore**. La posizione iniziale è centrata e la profondità segue lo spazio disponibile, con un arretramento previsto di 20 mm dietro la battuta e il limite dei ripiani adiacenti.

È un elemento interno. I due battenti continuano a coprire lo stesso vano. Per avere vani autonomi con frontali distinti usa **Vani**. È disponibile un separatore per spazio, incompatibile con una pila di cassetti nello stesso spazio. Le quote interne personalizzate richiedono una cassa senza incasso. Controlla il fissaggio nella sequenza di montaggio, soprattutto se i ripiani sono mobili.

### Alzare le sponde

Cerca **CD3.1** o scegli il primo cassetto del vano 3. Con la vista 3D completa Incastro estrae il cassetto. Imposta **Altezza sponde** da 160 a **190**. Le due sponde, il retro e il controfrontale si adeguano. La facciata mantiene l’altezza iniziale.

![Cassetto inferiore aperto con i quattro elementi interni evidenziati e la quota delle sponde a 190 mm](immagini/sponda.png)

**Tutti i cassetti del vano** sostituisce le altezze individuali del vano. **Profondità** nella scheda del cassetto agisce sull’intero gruppo. Il limite dipende dall’ingombro della cassa e dalla ferramenta scelta.

### Alzare uno zoccolo o un modulo

Apri **Moduli in appoggio**. Lascia attivo **M01**. In **Struttura → Misure di** scegli **Cassa** e porta **Altezza zoccolo** da 80 a **160**. La cassa resta alta 700 mm. La base di M03 sale da 780 a **860 mm**. M02, a fianco, resta sul pavimento. L’altezza della composizione passa da 1.480 a **1.560 mm**.

![M01 con zoccolo a 160 mm, M03 tratteggiato e indicazione di uno spostamento di 80 mm](immagini/appoggi.png)

| Se vuoi | Scegli |
| --- | --- |
| Conservare lo spazio interno mentre alzi il mobile | Nel mobile singolo lascia disattivato **Blocca altezza totale**. Nella composizione usa **Cassa**. |
| Rispettare una nicchia di altezza fissa | Attiva **Blocca altezza totale** o scegli **Ingombro totale**. La luce interna cambia. |
| Alzare una cassa libera senza zoccolo | Seleziona un fianco o il fondo del modulo e usa **Da terra**. Per regolare la disposizione di più moduli cerca **Disponi volumi**. |
| Mantenere il piano di lavoro alla quota di progetto | Imposta l’altezza finita di **PT1**. Il vincolo ha precedenza per le basi interessate. |

Si spostano i moduli già in appoggio, anche su più livelli. Un elemento a ponte segue l’appoggio che rimane più alto. I pensili e gli elementi separati da un distacco mantengono il proprio riferimento. Verifica gli appoggi reali e i fissaggi in fase di montaggio.

## Rimuovere gli interni di un vano

Anche una bozza generata via MCP si può modificare. Apri **Componenti** e scegli il modulo nell’elenco. Attiva **Interni** per vedere dietro le ante. In alternativa premi **⌘ K** o **Ctrl K** e scrivi **asta vano 1**. Se più moduli hanno un vano 1, controlla il codice del modulo prima di scegliere il risultato.

1. Nel **Guardaroba componibile** scegli **Ripiano laterale 2**. La selezione mostra il ripiano e le staffe che lo sostengono.
2. Premi **Seleziona altri interni** e aggiungi l’asta. Puoi usare l’elenco o toccare i pezzi nel modello. In azzurro vedi la selezione del vano.

![Ripiano centrale e asta selezionati insieme, con le altre due mensole ancora visibili](immagini/interni.png)

3. Premi **Prova rimozione**. Con **Prima** controlli gli elementi in rosso. Con **Dopo** resta il contorno tratteggiato. Il riepilogo include i pannelli sui quali cambiano le lavorazioni.
4. Conferma con **Rimuovi**. I due ripiani superstiti restano alle quote di 355 e 1.025 mm. Le staffe del ripiano centrale, l’asta e i suoi fissaggi spariscono insieme. **Annulla** ripristina tutto in una sola volta.

![Confronto dopo la rimozione, con i due ripiani alle quote originali e l’elenco delle modifiche](immagini/rimozione.png)

Per togliere un solo accessorio, salta il secondo passaggio. Anche il tasto **Canc** su una selezione del modello apre la prova. Per liberare il vano usa **Svuota gli interni** e verifica l’elenco. I pezzi strutturali hanno regole proprie. Se un divisorio separa due vani compatibili, **Prova unione** mostra cosa accade anche ai frontali. Se un elemento sostiene altri pezzi, il messaggio indica la dipendenza da risolvere.

## Leggere il costo di una modifica

Nel mobile di partenza seleziona **R1.1**, attiva **Tutti i ripiani del vano 1** e porta la profondità da 300 a 270 mm. Puoi anche selezionare un fianco per provare un nuovo **Spessore cassa**. Al termine del trascinamento o dopo una breve pausa nella digitazione, apri **Cosa cambia** con un clic o **Alt I**. Confronta la distinta prima di confermare.

![Due ripiani accorciati a 270 mm, quattro pannelli coinvolti, otto lavorazioni e confronto della stima](immagini/impatto.png)

Nell’esempio cambiano i due ripiani e le mortase su altri due pannelli. Il piano di un foglio cambia, ma il totale resta di due fogli. I pannelli costano ancora 120 CHF e la stima complessiva aumenta di 0,83 CHF. Il conteggio dei fori comprende le sedi tonde dei giunti. Il dettaglio le separa dai fori della ferramenta e dalle asole di serraggio. Le cifre dipendono dai prezzi impostati. **Pannelli** indica solo la spesa per il materiale. Nelle composizioni si usano il taglio comune e i prezzi dei pannelli del primo modulo. Se il taglio è incompleto, la cifra può mancare.

## Correggere una foratura dal modello

Apri il richiamo di **Forature sospese**. Il punto rosso identifica la zona, la scheda mostra i due pezzi e la misura da provare. Per esempio, una tazza profonda 22 mm attraversa un’anta da 20 mm di 2 mm. Imposta 12 mm per lasciare 8 mm di materiale. La quota effettiva dipende dalla cerniera. Verifica la sua scheda prima di confermare con **Applica**. Una foratura sospesa resta esclusa dalle lavorazioni eseguibili.

![A1.1 e F1 selezionati con il foro segnalato e lo spessore mancante in sezione](immagini/correzione.png)

In **Giunti 3D** seleziona un punto rosso per leggere le distanze fra i tagli. Qui un’interferenza di 5 mm e un margine richiesto di 2 mm portano a 7 mm mancanti. Con **Prova una coppia diversa** confronti inserto e tirante. Prima di applicare controlla se la scelta riguarda il **Giunto selezionato** o l’**Intero progetto**.

![Eccentrico dello zoccolo con la coppia di pannelli, i centri e la distanza mancante](immagini/giunti.png)

## Cercare una quota nella scheda della ferramenta

Apri una cerniera nello **Shop** oppure **Posa e ferramenta**. Usa la ricerca della finestra, **⌘ K** o **Ctrl K** e scrivi **distanza dal bordo**. La quota **K** va dal bordo dell’anta all’orlo del foro. Con una tazza da 35 mm e K di 6 mm, l’asse si trova a 23,5 mm dal bordo. Trascina la freccia in sezione oppure scrivi la quota. **Prima** riporta il disegno al valore iniziale.

![Sezione di una tazza da 35 mm, confronto fra K di 4 e 6 mm e comando Riporta nel campo](immagini/sezione.png)

Nella scheda di progetto, **Riporta nel campo** aggiorna la bozza. Confermala nella finestra di origine. Nello Shop, **Torna all’articolo** chiude il confronto senza modificare il catalogo o il mobile. **Esc** lascia la prova. Per le aperture senza pomolo consulta [Prese e aperture a pressione](APERTURE-E-PRESE.md).

## Controllare l’effetto nelle altre viste

| Dove sei | Che cosa puoi fare |
| --- | --- |
| **Cerca** nella testata, **⌘ K** o **Ctrl K** | Cerca per codice, nome o funzione. Prova **mensola**, **altezza sponde**, **carico utile**, **costo lavoro** e **M03-A1.1**. Le frecce cambiano risultato, Invio lo apre. La ricerca è locale e tiene conto del progetto attivo. |
| **Progetto** e **Modello** | Entra in una misura per vedere il pezzo interessato. Nei passaggi guidati il disegno segue la bozza. Le dimensioni di cassa e l’ingombro totale hanno riferimenti distinti. |
| **Tavole** | Premi un pannello, una quota attiva o scegli un codice dall’elenco. Fronte, fianco e pianta seguono la selezione. Conferma prima di cambiare pezzo o aprire una tavola di lavorazione. |
| **Distinta** e **Tavole dei pannelli** | Usa **Nel modello** per ritrovare il pezzo. Gli interni restano raggiungibili anche se coperti da un frontale. |
| **Officina → Zoccolo** | Premi un elemento della pianta per trovare la regolazione. L’altezza si legge nella sezione verticale. |
| **Piano di taglio**, **Fresatura** e **Giunti DOMINO** | Prova a modificare il rifilo, la profondità di una cava o il margine del primo centro. Un riquadro mostra rispettivamente il foglio, l’accoppiamento della schiena o la distribuzione delle mortase. |
| **Verifiche** e **Assistente** | Cambia il carico per confrontare la flessione stimata con l’obiettivo, o il prezzo di un foglio per vedere l’effetto sul preventivo. La deformazione disegnata è amplificata. |

![Tavole della madia. R1.1 si riconosce in azzurro sul fronte, sul fianco e in pianta. La sezione laterale quota 240 mm.](immagini/tavole.png)

Durante il trascinamento il modello aggiorna geometria e vincoli. Per le modifiche di gruppo il confronto del taglio parte al rilascio, prima della conferma. Stampa, esportazione e cronologia usano il progetto confermato. Nella vista semplificata senza WebGL le quote restano accessibili sugli ingombri dei pannelli.

## Valutazione del flusso

Queste osservazioni derivano dall’ispezione dell’interfaccia e dalle prove con progetti campione. Manca ancora una prova d’uso con falegnami e progettisti. Il riferimento per freccia, direzione e immissione numerica è il [controllo direzionale di Shapr3D](https://support.shapr3d.com/hc/en-us/articles/7383914603548-Move-and-copy-items-using-the-gizmo). Incastro espone le modifiche previste dal modello parametrico di falegnameria.

**H1 · Visibilità dello stato**
- In precedenza una quota interna poteva cambiare dietro le ante. Ora il pezzo si può scoprire dal suo codice e la vista indica il valore in prova.
- Il confronto **Prima** rende leggibili anche le differenze piccole. Su schermi molto compatti resta il confronto numerico.

**H2 e H4 · Linguaggio di officina e coerenza**
- “Altezza” può indicare il frontale, la sponda o il modulo. Il nome della quota e il piano da cui si misura devono comparire insieme.
- La scheda su modello e tavole usa le stesse misure. Una misura a mano libera passa per i medesimi controlli geometrici del campo numerico.

**H3 e H5 · Controllo e prevenzione degli errori**
- La prova rimane separata dai dati confermati. È esplicita la scelta tra un solo pezzo e tutti quelli del vano.
- Alzando uno zoccolo il progetto segue gli appoggi. L’altezza totale può essere bloccata. Le incompatibilità segnalano il limite disponibile.

**H6 e H7 · Riconoscimento e scorciatoie**
- Chi conosce il codice può raggiungere il pezzo con la tastiera. Chi parte dal disegno può selezionarlo direttamente.
- La ricerca si adatta alla vista aperta. Nelle schede tecniche lascia in memoria l’articolo, la selezione e le misure in prova.
