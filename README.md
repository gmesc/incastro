# Incastro · Studio di falegnameria

**Versione 2.1.0** · Apri [Incastro.html](Incastro.html) con Chrome per progettare offline.

**Progetta** apre lo stesso percorso per un mobile singolo o una composizione. Il modello resta visibile mentre scegli i vani, metti a punto i frontali e controlli i giunti. In [Progetto](docs/PERCORSO.md) trovi anche come ripristinare la prova, centrare la schiena e dipingere un solo vano.

Il file completo contiene il motore C++ in WebAssembly, il visualizzatore 3D, i cataloghi, il lettore PDF e l’OCR. Le viste con lavorazioni e materiali realistici richiedono WebGL 2. Quando il browser lo blocca puoi ruotare gli ingombri dei pannelli, cambiare vista, selezionare i pezzi, regolare lo zoom e premere **Riprova WebGL**. Non servono un account o un server.

Su macOS puoi [creare una bozza da foto con il server MCP locale](mcp/README.md) e aprirla in Incastro. Nel modello 3D seleziona un vano o un frontale per modificarlo. In **Componenti** puoi cercare e togliere anche le singole mensole e l’asta appendiabiti di un vano.

Puoi anche compilare il [sito statico, l’HTML Lite e l’app Mac](docs/ARCHITETTURA.md). Sono edizioni dello stesso progetto. Il sito scarica i componenti più pesanti su richiesta. L’app Mac funziona offline, conserva le risorse sul disco e usa il renderer C++ nativo.

[Modellazione diretta e guida illustrata](docs/MODELLAZIONE-DIRETTA.md) · [Aperture e prese](docs/APERTURE-E-PRESE.md) · [Progetto, schiene e interferenze](docs/PERCORSO.md) · [Nuovi progetti](#quattro-categorie-di-progetto) · [Linee guida e verifiche](docs/LINEE-GUIDA.md) · [Shop e materiali](#shop-e-materiali) · [Ante e cassetti](#ante-cassetti-e-forature) · [Generatore e composizioni](#cucina-e-mobili-su-misura) · [Tavole di officina](#tavole-di-officina-e-riscontri) · [Ispezione 3D](#ispezione-3d) · [Compilazione](#sorgenti)

![Incastro con la libreria di esempio](Anteprima.png)

## Prova la versione 2.1

Per provare una modifica dal modello apri la [madia con interni su misura](Esempi/Madia%20con%20interni%20su%20misura.incastro.json). Premi **Cerca** o **⌘ K** / **Ctrl K**, scrivi **R1.1** e premi Invio. Porta la profondità da 300 a 240 mm. Tieni premuto **Prima** per confrontare, poi premi la spunta o **Esc**. La [guida illustrata](docs/MODELLAZIONE-DIRETTA.md) spiega anche come inserire un separatore dietro le ante e come modificare le sponde di un solo cassetto.

Apri [Guardaroba componibile](Esempi/Guardaroba%20componibile.cucina.incastro.json) e cerca **asta vano 1**. Scegli **Seleziona altri interni** per aggiungere una mensola, poi **Prova rimozione**. Confronta **Prima** e **Dopo**. Se confermi puoi ripristinare tutto con **Annulla**. Con **Cosa cambia** controlli anche la distinta prima di applicare una modifica di gruppo.

In [Ante a pressione](Esempi/Ante%20a%20pressione.incastro.json) seleziona un battente e usa **Premi**. Apri **Apertura a pressione** per scegliere il meccanismo e trascinare il punto di posa. Consulta la [guida ai sette inserti e alle prese](docs/APERTURE-E-PRESE.md) per i modelli Blum, Hettich, Salice e IKEA, le dime e le sezioni dei frontali.

Per provare gli appoggi apri [Moduli in appoggio](Esempi/Moduli%20in%20appoggio.cucina.incastro.json). Con **Misure di → Cassa** porta lo zoccolo di M01 da 80 a 160 mm. M03 sale di 80 mm, M02 rimane a terra.

1. Premi il logo e in **Scegli mobile → Armadi e scaffali** cerca **Madia con ante e cassetti**. Prova **Apri** e premi **Progetta**.
2. In **Officina → Studio di rendering** ruota il modello, imposta l’apertura e scegli la luce, l’inquadratura e l’ambiente. Per una prima prova usa **640 × 480** e **Bozza**. Premi **Genera render**, quindi **Salva PNG**. Puoi fermare il calcolo e salvare un’anteprima già comparsa. La qualità alta usa 64 campioni per pixel e richiede più tempo e memoria.
3. In **Verifiche → Collisioni dinamiche** controlla l’apertura e aumenta il campionamento nei punti critici. Su un mobile con ripiani, **Verifiche → Analisi dei ripiani** mostra la curva di flessione e l’effetto di 3 mm di spessore in più. Sono simulazioni indicative. Prima della costruzione verifica carichi, ferramenta e condizioni reali.
4. In **Scegli mobile → File e cronologia** apri la cronologia del mobile o della cucina per esportare o ripristinare una revisione. Per conservare una copia indipendente del progetto corrente usa **Salva**. Il salvataggio automatico del browser dipende dalla posizione del file, dal profilo e dallo spazio disponibile. Nell’app Mac apri **Incastro → Mostra risorse e progetti** per trovare i file sul disco.

## Maniglie, giunti a vista e accessori

### Posizione delle maniglie

In **Struttura → Posiziona maniglie e prese** scegli una variante e poi i frontali. Nella composizione puoi usare lo stesso comando in **Vani e frontali**. Prova il [progetto con basi e pensili](Esempi/Maniglie%20su%20basi%20e%20pensili.cucina.incastro.json).

- Per muovere più maniglie insieme, chiudi i frontali e premi **Seleziona ante** nella vista 3D. Puoi anche iniziare con **Maiusc + clic**. Tocca le ante da includere, anche su moduli diversi. Toccale ancora per escluderle. Una presa condivisa seleziona la coppia. Se mancano tutte le maniglie, scegli **Aggiungi maniglia**.
- Trascina una maniglia su un’anta azzurra. Le altre si muovono nello stesso momento, mantenendo le distanze dai bordi e la simmetria rispetto alle cerniere. Le maniglie compatibili mantengono le proprie dimensioni. Sui frontali vuoti si aggiunge quella trascinata. Se una quota è impossibile, il messaggio indica il frontale da controllare e il gruppo resta invariato.
- Nel modello il rilascio conferma in una sola operazione. **Annulla** ripristina tutto il gruppo. **Esc** durante il gesto annulla la prova mantenendo la selezione. **Fine** o un secondo **Esc** chiudono la modalità. Nell’editor **Posiziona maniglie e prese → 3D** il movimento rimane in anteprima fino ad **Applica**.
- **Senza selezione multipla**, con i frontali chiusi, afferra la maniglia o l’incavo e trascinalo sul piano dell’anta. Le guide mostrano le distanze in millimetri. Vicino al centro la presa si allinea da sola. **Esc** annulla il gesto. Per ruotare il mobile trascina altrove.
- Al rilascio scegli **Solo** per il frontale spostato o **Gruppo attuale** per aggiornare il gruppo già salvato. Con **Applica a** aggiungi alla selezione altre ante. Per escludere un frontale, anche quello di partenza, fai clic su di esso. Controlla le quote e premi **Applica**. Per una maniglia nuova apri **Posiziona maniglie e prese → 3D** e trascina il modello scelto sulle ante azzurre prima di confermare. I profili seguono il bordo, i tagli diagonali cambiano angolo e le prese condivise restano a cavallo della fuga.
- Con **Copia → Solo posizione** puoi allineare maniglie diverse che hanno un centro X/Y. Le forme e le forature di ogni variante restano distinte. Sui frontali senza maniglia si aggiunge quella trascinata.
- **Applica a** seleziona ante alte o basse, ante a tutta altezza, cassetti, frontali di un vano o di un modulo. Fai clic sulle ante nel prospetto per aggiungerle o escluderle. Le prese condivise richiedono coppie complete nello stesso modulo.
- **Lato libero** misura il centro dalla costa opposta alle cerniere e specchia la posizione tra i battenti. Per i cassetti centra la maniglia. Per misurare dalla costa incernierata usa **Lato cerniere**. Puoi anche scegliere sinistra, destra o centro.
- **Automatico** usa la quota del centro del frontale per distinguere ante alte e basse. La maniglia si avvicina al bordo inferiore sui pensili e a quello superiore sulle basi. Imposta la quota di separazione in mm dal pavimento. Le ante oltre 1300 mm che superano questa quota di almeno 250 mm in entrambi i versi formano il gruppo a tutta altezza. Se il profilo lo consente, il centro della presa segue la quota di separazione.
- Con **Gruppi salvati** richiami una selezione dopo aver riaperto il progetto. **Applica** sostituisce le prese locali selezionate. **Ripristina presa generale** le toglie. I riferimenti si aggiornano con le dimensioni, le cerniere e la posizione del modulo. Per aggiungere nuove ante a un gruppo esistente, selezionale sul disegno e riapplica.

### Ruote industriali

In **Struttura → Ruote per mobili** puoi confrontare dieci modelli e scegliere quattro supporti fissi, quattro girevoli o due girevoli anteriori e due fissi posteriori. Puoi mantenere l’altezza della cassa o quella totale. Guarda la [madia su ruote](Esempi/Madia%20industriale%20su%20ruote.incastro.json) e le [tavole di officina](Esempi/Dettagli%20-%20Madia%20industriale%20su%20ruote.html).

Le quote di catalogo e le portate per singola ruota provengono dalle serie Blickle [ALTH in poliuretano](https://www.blickle.it/ruote-industriali/gamma-standard/ruote-in-poliuretano-extrathane/ruote-in-poliuretano-extrathane-alth-serie) e [ALEV-EL in gomma elastica](https://www.blickle.it/ruote-industriali/gamma-standard/ruote-antistatiche-ed-elettro-conduttive/ruote-antistatiche-alev-el-alev-sg-as-serie). Controlla [le condizioni d’impiego](https://www.blickle.it/guida/portata), la stabilità, i fissaggi e la resistenza del fondo prima di decidere il carico del mobile. Colori, forcelle, mozzi e freni sono rappresentazioni indicative. Per i dieci modelli, Incastro segna inizialmente solo i centri sul fondo B1. Scegli prefori o fori passanti dopo aver verificato dima, diametro e sistema di fissaggio.

### Dettagli singoli

Apri **Struttura → Dettagli**. Nel campo **Dettagli salvati** puoi modificare una scelta o rimuoverla. Ogni dettaglio si lega a un pezzo, a una coppia di ante, al contatto tra due pannelli o allo spazio di un vano. Se cambi la struttura e il riferimento non è più disponibile, correggi il dettaglio segnalato prima di produrre.

- [Madia con presa condivisa](Esempi/Madia%20con%20presa%20condivisa.incastro.json) mostra un cerchio decentrato sulle ante, un taglio diagonale sul cassetto superiore, denti diritti, divisori e un piano solidale. Cambia la posizione del centro o scegli **Taglio diagonale → Entrambi in alto, speculari**. La fuga del progetto resta libera. Ogni anta ha una tavola distinta.
- [Libreria su ruote con piano estraibile](Esempi/Libreria%20su%20ruote%20con%20piano%20estraibile.incastro.json) contiene anche un ripiano in cava, un passacavi, asole di ventilazione e uno scrittoio regolabile. Premi **Apri** per estrarre il piano. Le ruote sostituiscono lo zoccolo. Scegli se mantenere l’altezza della cassa o quella complessiva.

In **Officina → Fresatura** premi il codice del pezzo per aprire la relativa tavola. **CSV sagome** elenca i vertici dei profili chiusi in mm e la profondità lungo il terzo asse. L’origine è lo spigolo posteriore sinistro in basso del corpo iniziale, prima di eventuali maggiorazioni del grezzo. Le curve sono approssimate da segmenti. Le gole continue usano le schede delle prese fresate. Le nuove lavorazioni compaiono anche nelle tavole dei pezzi, nella sequenza e nel fascicolo di laboratorio.

Le quote descrivono le geometrie finite. Prima di lavorare verifica giochi, utensili e accoppiamento su un campione. Per le guide e le piastre delle ruote servono le dime e le portate del produttore scelto. Il CSV non contiene percorsi macchina.

## Scegli mobile e Progetto

Su Mac apri un progetto JSON con **File → Apri progetto…** (⌘O) oppure selezionalo nel Finder e scegli **Apri con → Incastro**. Apri un progetto alla volta. Il salvataggio automatico lavora su una copia locale. Il file di origine rimane intatto.

Alla prima apertura **Scegli mobile** occupa la finestra. Dal logo puoi riaprirla in ogni momento. A sinistra dai un nome al nuovo lavoro e scegli la famiglia. Al centro cerca un modello, un esempio o un design modulare. A destra ruota l’anteprima e prova **Fianchi a terra**, **Casuale** e **Apri** se disponibili. Con **Progetta** entri nel modello scelto.

Scegli una delle sette fasi per andare direttamente alle regolazioni che ti interessano. Le modifiche confermate aggiornano il progetto aperto. **Annulla** torna indietro di un’operazione, anche se hai agito su più vani. In **Tipologia** puoi usare **Ripristina inizio prova** per recuperare in un colpo solo il punto di partenza della sessione. In **Riepilogo** controlla le segnalazioni e segui i rimandi al pezzo interessato. Usa **Salva** per conservare una copia.

Segui la [guida al progetto](docs/PERCORSO.md). Fra gli esempi trovi la [madia con S1 interna](Esempi/Madia%20con%20S1%20interna.incastro.json), le [quattro schiene DOMINO](Esempi/Quattro%20schiene%20DOMINO.cucina.incastro.json) e la [madia con frontale alto](Esempi/Madia%20con%20frontale%20alto.incastro.json).

In **Piano di lavoro** puoi mantenere la quota finita del piano comune PT1. Se lo spessore del piano o l’altezza dello zoccolo cambiano, si aggiorna l’altezza utile delle casse sotto il piano. Le quote manuali che restano compatibili si conservano.

## Quattro categorie di progetto

Il nome scelto rimane mentre esplori la famiglia e provi combinazioni di frontali. **File e cronologia** raccoglie i comandi del progetto corrente, fra cui rinomina, salvataggio ed esportazione. Con **Progetto aperto** torni al lavoro che stavi facendo.

In **Armadi e scaffali** puoi partire dai divisori verticali interi e distribuire i ripiani per vano. Oppure scegli **Ripiani passanti**, indica il numero di ripiani orizzontali e suddividi ogni fila. L’[armadio con schiena mista](Esempi/Armadio%20con%20schiena%20mista.incastro.json) ha tre vani in basso, una luce centrale a tutta larghezza e due vani in alto. Al passo **Schiena** puoi gestire i pannelli per gruppi di vani.

La profondità esterna include schiena e frontali. **Pomolo**, **Maniglia a ponte** e **Profilo di presa** aggiungono un ingombro indicativo davanti al mobile. Modifica la scelta anche in **Struttura** o in **Frontali e posa**. La distinta, il CSV, il montaggio, il modello e gli OBJ assemblato ed esploso riportano le maniglie. Per l’interasse e i fori usa la dima del prodotto scelto.

| Categoria | Scelte principali | Esempio apribile da Incastro |
| --- | --- | --- |
| Volumi | Quattro pareti passanti, cinque facce con apertura sopra o sotto, sei facce con chiusura fissa o rimovibile | [Contenitore con coperchio](Esempi/Contenitore%20con%20coperchio.incastro.json) |
| Armadi e scaffali | Vani, ripiani, ante, zoccolo e sospensione | [Zoccolo con DOMINO](Esempi/Zoccolo%20con%20DOMINO.incastro.json) |
| Moduli cucina | Modulo singolo o composizione di più moduli | [Cucina lineare](Esempi/Cucina%20lineare.cucina.incastro.json) |
| Tavoli | Spalle piene, gambe a L o scatolari, cavalletti con pattini. Piano a pannello o in tavole di massello | [Tavolo in massello](Esempi/Tavolo%20in%20massello.incastro.json) |

**Coste e spigoli**. In **Struttura → Scegli i lati** seleziona gli spigoli da giuntare. Puoi anche attivare tutti i tagli a 45° e deselezionare quelli superflui. In una composizione usa **Schiena e giunti** sul modulo. Un vertice di tre pannelli può richiedere il terzo taglio. **Completa vertici** mostra quanti ne aggiungerà. Una costa libera di piano o coperchio viene smussata sul lato inferiore. Le dimensioni di taglio sono quelle delle punte lunghe. Apri **Officina → Tavole dei pannelli** per confrontarle con le punte corte e le sezioni A e B. I tagli inclinati hanno operazioni proprie. Le mortase DOMINO a squadra vengono escluse sugli spigoli inclinati. Per eventuali rinforzi consulta il [manuale DOMINO di Festool](https://www.festool.com/product-downloads/file?path=98901af5-7bcc-11e9-80fb-005056b31774.pdf#page=25) e controlla l'accoppiamento sul materiale reale.

In **Officina → Zoccolo** controlla la pianta, le quote di ogni elemento e i DOMINO. Premi il codice di un pezzo del mobile per aprire la sua tavola. Nei volumi la voce si chiama **Base**, nei tavoli **Piedi**. Nella composizione cucina scegli il modulo da verificare. In **Giunti DOMINO** puoi attivare le mortase dello zoccolo o aggiungere l’attacco di Z1 e Z2 sotto B1. I codici G rimandano alle coppie di pezzi in tavola, nel Laboratorio e nel montaggio guidato.

**Tavolo in massello**. Seleziona essenza, numero di tavole e unione delle coste. I riferimenti per allineare le tavole e i fissaggi del piano alle fasce hanno funzioni diverse. Nello Shop cerca **Tavoli** per trovare le quattro famiglie di articoli. Clip a Z, piastrine a otto e staffe asolate devono permettere lo spostamento trasversale. Inserisci stima di movimento e corsa utile sullo stesso riferimento, dopo aver verificato legno, umidità e scheda del fissaggio. Zero lascia il controllo aperto. Leggi anche [WOOD Magazine sul movimento del legno](https://www.woodmagazine.com/woodworking-how-to/wood-preparation/dealing-with-wood-movement). I componenti generici sono promemoria con quantità, privi di prezzo e di dime di foratura.

### Parco macchine, utensili e materiali di consumo

Apri **Officina → Ottimizza per macchina e utensili**.

1. In **Il mio parco macchine** scegli **Laboratorio**, **Cantiere** o **Noleggio**. Imposta gli attrezzi e le misure disponibili, premi **Memorizza**, poi **Salva impostazioni**. **Richiama** ripristina una dotazione nella bozza. I profili viaggiano con il progetto o con la cucina. La tariffa oraria, le quantità dei connettori e il formato dei fogli restano quelli del lavoro corrente.
2. In **Taglio** scegli la strategia. Per la [CSC SYS 50](https://www.festool.ch/produkte/saegen/tischkreissaegen/576820---csc-sys-50) la TSC esegue i rifili e la prima divisione. Il banco riceve solo sezioni compatibili. In **Utensili e accessori** scegli fra i [12 binari FS/2, KP e LR](https://www.festool.ch/zubehoer/fuehrungsschienensystem/fuehrungssysteme/fuehrungsschienen) e le [lame Festool](https://www.festool.ch/kampagnen/landingpage/kreissaegeblaetter) per TSC 55 K, CSC SYS 50, KS 60 e KS 120. La scelta del binario azzera la corsa utile da misurare. Il solco rilevato rimane distinto dal valore nominale della lama.
3. In **Giunzioni** scegli la DF 500 o la [DOMINO XL DF 700](https://www.festool.ch/produkte/domino-verbindungssystem/duebelfraesen/576430---df-700-eq-plus-ch). Le due macchine hanno frese e affondi separati. Prova la XL su una scocca da 42 mm. Con i criteri di Incastro un pannello da 20 mm è troppo sottile per la XL. In **Giunti DOMINO** controlla la coppia di mortase e il materiale residuo.
4. In **Materiali di consumo** scegli il legno dei tasselli e indica gli eventuali kit smontabili [KV e MSV D8](https://www.festool.ch/zubehoer/verbinden/zubehoer-fuer-verbinden/domino-verbinder/576797---kv-sys-d8) e [SV D14](https://www.festool.ch/zubehoer/verbinden/zubehoer-fuer-verbinden/domino-verbinder/576795---sv-sys-d14). Le quantità manuali prenotano le sedi dopo le scelte in **Giunti 3D** e prima del serraggio automatico. In **Forature connettori** trovi le coppie di pezzi e i centri calcolati, con le operazioni abbinate per codice K. Dopo **Salva impostazioni**, apri **Tavole → Connettori smontabili** o **Officina → Giunti DOMINO** per controllare e scaricare i risultati. Le aste da 750 mm riportano lo sviluppo netto, da maggiorare per tagli e scarti. Dopo il salvataggio anche **Distinta** e il CSV riportano i materiali.
5. **Foratura** propone [LR 32-SYS](https://www.festool.ch/zubehoer/fraesen/fraesschablonen-und-vorrichtungen/lochreihensystem/576799---lr-32-sys) con OF 1400 su file compatibili di fori Ø 5 già quotati. **Bordatura** calcola sviluppo e tempi della [KA 65](https://www.festool.ch/produkte/kantenanleimer/kantenanleimer/577838---ka-65-plus-ch) e il successivo rifilo con [MFK 700 KA](https://www.festool.ch/produkte/fraesen/kantenfraesen/578711---mfk-700-ka-eq-plus-ch) sulle coste dritte. La distinta e il piano di taglio sottraggono lo spessore dei bordi. Le quote del mobile e dei fori sono quelle finite.
6. Apri **Confronta macchine e configurazioni**. Ogni prova ricalcola tagli, scarti, recupero e tempi su una copia del progetto. Espandi la riga di dettaglio per verificare quante attività sono assegnate a ciascuna macchina. Il costo in CHF è la sola manodopera stimata con la tariffa esistente. Le prove con macchine aggiuntive simulano la disponibilità. Prezzi d'acquisto e canoni di noleggio sono esclusi. Un trattino al posto dei minuti e della manodopera indica un piano incompleto o incompatibile.

### Come leggere il grezzo e le forature dei connettori

- **Bordatura** riduce il grezzo su ogni costa selezionata. Un ripiano finito di 600 × 300 mm con bordo anteriore da 1 mm si taglia a 600 × 299 mm. Con il medesimo bordo sui quattro lati si taglia a 598 × 298 mm. L'altezza del nastro deve permettere il rifilo. Le coste speciali, le tavole in massello accostate e i bordi insufficienti sono segnalati per la verifica separata. Misura fori e cave sul pezzo finito dopo bordatura e rifilo.
- **Codici K**. K1.1, K1.2 e K1.3 appartengono allo stesso kit. Ogni tavola riporta lato, origine U/V, centro, diametro, apertura, orientamento dell'asola e profondità o arresto. Le sedi sono supplementari. Il calcolo conserva i tasselli incollati e cerca spazio sulle giunzioni a squadra rimaste libere. La distinta conserva tutti i kit richiesti. Se mancano posizioni, la stima della manodopera rimane incompleta.
- Per i [connettori D8](https://www.festoolusa.com/-/media/tts/fcp/festool-usa/downloads/manuals/707754_002_domino_kvmsv.pdf) il foro di serraggio va eseguito con la dima BS-KV D15. I divisori MSV richiedono ripiani fissi allineati. La variante LR 32 usa file a 37 mm dal bordo del fianco e verifica il passo verticale. Se un tassello incollato occupa la posizione, controlla il margine in Giunti DOMINO. Conferma l'arresto del foro cieco sul sistema reale.
- Per i [connettori D14](https://www.festool.it/-/media/tts/fcp/festool/knowledge/downloads-page/download-brochures/manual_domino/versions/festool-domino-manuale-aprile-2016-it-ch-it.pdf) si distinguono angoli e tavole contigue del piano in massello. Per ogni contatto in piano il calcolo richiede almeno due giunti e tiene conto degli ampliamenti SV-V. Controlla accesso al serraggio, materiale residuo e battute su un campione. Solo per interni e senza funzione portante.
- **Ispezione 3D**. In **Tavole → Connettori smontabili** apri **Pezzo 3D** o scegli un codice K sotto il disegno. Il selettore del pezzo permette di passare tra le lavorazioni. **Tavola** ritorna alla pagina della sede. Le sezioni attraversano i due scavi comunicanti e gli eventuali passanti.
- **Fondi ciechi D8**. In **Ottimizza per macchina → Materiali di consumo → Connettori D8** inserisci le profondità misurate sul provino per il serraggio Ø 15 e il foro LR 32 cieco Ø 5. Con zero o una misura incompatibile il fondo è indicativo nel modello e nel file OBJ. Il controllo di interferenza continua a riservare tutto lo spessore. Per la lavorazione fanno fede la battuta e le istruzioni della dima.
- Nel **Modello**, i kit K collocati dal piano di lavorazione occupano le proprie sedi. La vista esplosa separa perni, semigusci, fermi e viti. Le coperture e gli ampliamenti SV-V seguono la configurazione del kit. Usa **Sedi vuote** per vedere lo scavo libero. Il comando non cambia l’ordine o l’esportazione.
- Apri **Kit K** oppure seleziona un connettore in trasparenza o nella vista esplosa e premi **Vedi kit**. In **Tavole → Connettori smontabili** trovi anche il pulsante del singolo kit. Nel dettaglio ruota il modello, premi **Monta** o **Separa** oppure trascina il cursore. Clicca sul componente o sceglilo dall’elenco per leggere il nome e il codice della sede. Con il kit chiuso, gli altri corpi diventano trasparenti. **Torna al passaggio** riprende la sequenza.
- In **Officina → Montaggio guidato 3D**, il giunto smontabile compare in azzurro quando sono presenti tutti i pannelli interessati. Per i divisori MSV servono anche i due ripiani. **Esporta sequenza** include la procedura per ciascun kit. In **Officina → Laboratorio → DOMINO**, le schede K mostrano l’esploso numerato, le parti e gli accessi di serraggio anche offline. I passaggi di assemblaggio rimandano alla scheda del kit.
- Le sagome sono modelli semplificati per la prova visiva. Filettature, giochi e deformazioni elastiche sono indicativi. I modelli e il movimento non certificano la resistenza o la sequenza di montaggio. Per le lavorazioni usa le istruzioni Festool [D8](https://media.cdn.festool.io/productmedia/Images/attachment/542c4d5c-40da-11e9-80f9-005056b31774.pdf) e [D14](https://media.cdn.festool.io/productmedia/Images/attachment/109faa2b-5357-11f1-8a72-005056b3ad01.pdf) del connettore e della dima in uso.

#### Scambio 3D dei kit

Nel menu del progetto apri **Scambio 3D**. Con almeno un kit posizionato sono disponibili tre esportazioni lavorate.

| Formato | Contenuto |
| --- | --- |
| **OBJ con sedi vuote** | Pannelli con lavorazioni, comprese le sedi K libere. |
| **OBJ assemblato** | Pannelli, eventuali tasselli incollati e tutti i componenti dei kit in sede. |
| **OBJ esploso** | Gli stessi corpi separati come nella vista esplosa. Le distanze di separazione sono illustrative. |

Ogni pannello e ogni componente sono oggetti separati in millimetri. Per esempio, `DOMINO_K1_KV_D8_1_TIRANTE` identifica il tirante del primo kit. I commenti riportano le sedi e gli eventuali fondi indicativi. Il file contiene la geometria, senza materiali esterni. Riaprendo l’assemblato, il riconoscimento considera a parte i kit completi con nomi intatti e solidi nelle rispettive sedi. Nell’esploso i componenti sono staccati. Per modificare i kit conserva il progetto Incastro. Per la ricostruzione dei soli pannelli usa **OBJ senza mortase**.

| Esempio | Progetto | Assemblato | Esploso |
| --- | --- | --- | --- |
| 10 kit D8, angoli e divisori anche LR 32 | [D8](Esempi/Sedi%20DOMINO%20D8.incastro.json) | [D8 montato](Esempi/DOMINO%20D8%20assemblato.obj) | [D8 separato](Esempi/DOMINO%20D8%20esploso.obj) |
| 8 kit D14 angolari, con e senza SV-V | [D14](Esempi/Sedi%20DOMINO%20D14.incastro.json) | [D14 montato](Esempi/DOMINO%20D14%20assemblato.obj) | [D14 separato](Esempi/DOMINO%20D14%20esploso.obj) |

Nel [tavolo con D8 e D14](Esempi/Tavolo%20DOMINO%20D8%20e%20D14.incastro.json), apri **Kit K**. I kit K1–K4 collegano le parti delle gambe da 20 mm. I kit K5–K8 uniscono le tavole del piano da 36 mm. Le coperture sono bianche per D8 e marroni per D14.

Il [tavolo con quattro connettori D14](Esempi/Tavolo%20DOMINO%20D14.incastro.json) mostra i tiranti doppi fra tre tavole da 36 mm. I kit richiesti senza una posizione realizzabile sono segnalati e restano esclusi dai modelli.

- Le lavorazioni K sono utilizzabili dalle tavole quotate, dal piano di lavorazione e dai CSV. Restano escluse dai riscontri 1:1. I CSV sono schede di officina, senza istruzioni di comando CNC.

### Importazione utensili e troncatrici KAPEX

In **Officina → Ottimizza per macchina e utensili** apri l'attrezzo per nome. Con **Importa utensili** carica [il modello JSON](Esempi/Esempio%20utensili.json) o [il modello CSV](Esempi/Esempio%20utensili.csv). Usa UTF-8 e millimetri, massimo 100 schede e 128 KiB. Verifica l'anteprima e scegli **Aggiungi al progetto → Usa → Salva impostazioni**. Puoi esportare la raccolta per un altro progetto. I valori degli esempi servono a provare il formato.

Scegli KS 120 o [KS 60 E](https://www.festool.ch/produkte/saegen/kapp-zugsaegen/561694---ks-60-e-set-ch) in **Taglio → Troncatrici radiali**. La spunta **Proponi sui pezzi sezionati** abilita la verifica dei tagli. Indica larghezza, spessore utili e solco effettivo misurato. Il pulsante delle capacità nominali a 90° riporta i valori di riferimento della [Festool KS 120 REB](https://www.festool.it/prodotti/seghe/troncatrici-radiali/575302---ks-120-reb), 305 × 88 mm, o della KS 60, 305 × 60 mm. Verifica macchina, appoggi, serraggio e quote prima dell'uso. Il piano considera solo i tagli trasversali a 90° su pezzi già separati e con solco coincidente. Il riepilogo spiega le esclusioni e permette di filtrare i tagli assegnati. I tagli a 45° restano separati.

## Orientarsi in Spazio

- **Il logo in alto a sinistra** apre **Scegli mobile**. Premi il **nome** per riprendere **Progetto**. La cartella apre un file e il dischetto salva una copia.
- In **Modello** clicca su una quota per modificarla. I numeri sul mobile compaiono solo con **Vani** aperto. Clicca su un numero per passare a **Ripiani** nel vano scelto. La barra strumenti apre **Misure**, **Materiali**, **Struttura**, **Vani**, **Ripiani** e **Pannelli**. Trascina la presa a sei punti per spostare il pannello. Con la presa selezionata puoi usare le frecce. Premi Esc per chiudere.
- In **Ripiani** trovi i comandi del vano, la quota dei ripiani e il pulsante con i cursori per la ferramenta. In **Struttura** trovi lo zoccolo e la sospensione. Sul telefono il pulsante con tre punti in alto a destra raccoglie la sezione, la vista tecnica e i comandi di apertura dei frontali.
- **Distinta** elenca i pannelli. **Tavole** presenta il mobile completo. Scegli **Tavole dei pannelli** per stampare fori, mortase e scassi di ogni pezzo.
- **Officina** raccoglie il piano di taglio, la fresatura, i giunti DOMINO, il Laboratorio, le tavole dei pannelli, il montaggio guidato e gli utensili. In **Verifiche** trovi l’analisi dei ripiani e l’assistente costruttivo.

- **Shop** viene dopo **Officina**. Consulta le schede, assegna i materiali e crea le dime in **Editor ferramenta**.

### Portare il progetto in laboratorio

Apri **Officina → Laboratorio** o usa il collegamento nella barra inferiore. Le cinque fasi seguono taglio, pannelli, fresatura, DOMINO e assemblaggio. Nella fase **Pannelli** trovi anche la posa dei pensili quando prevista. Con l’icona di ingrandimento puoi esaminare i disegni. Le quote sono in millimetri e i disegni sono fuori scala.

Premi **Scarica HTML** per portare con te una copia autonoma che include le spunte e gli appunti. Puoi usarla offline e premere il dischetto **Salva copia** per portare le modifiche su un altro dispositivo. Per continuare a modificare il mobile salva a parte anche il progetto JSON.

## Shop e materiali

La [guida a cucina e officina](Guida%20cucina%20e%20officina.md) segue un progetto completo dal rilievo alle verifiche prima dell’incollaggio. I [cataloghi in JSON](Cataloghi) includono elettrodomestici, cappe, lavelli, rubinetti, viti per legno e metriche, connettori e inserti.

Per cercare una bussola scegli **Shop → Giunzioni e connettori → Inserti filettati per legno** e indica il filetto. **Confronta** calcola residuo teorico, costo e confezioni in base allo spessore e alla quantità. **Posiziona sul pannello** porta le sedi confermate in 3D, nelle tavole, nei riscontri e nel piano di lavorazione. [Esamina le schede dei fissaggi in CSV](Esempi/Fissaggi%20-%20Confronto%2018%20mm.csv).

### Editor ferramenta

Apri **Shop → Editor ferramenta** per creare una scheda o aggiornare le quote tecniche di un articolo. Registra nome del prodotto, produttore, codice, costo e unità di vendita. Le dime disponibili riguardano cerniere a tazza, guide laterali e a scomparsa, attaccaglie e binari per pensili.

In **Dima e ricalco** puoi scrivere le coordinate a mano o caricare un PDF, un PNG, un JPEG o un WebP. Calibra la vista su due punti di una quota nota, indica l’origine e verifica la scala con una seconda quota. Ricalca centri, tazza e scassi rettangolari passanti. Controlla le quote numeriche, in particolare le profondità. La [procedura illustrata con misure di prova](docs/PERCORSO.md#dalla-scheda-del-produttore-allo-shop) spiega come passare dal documento alla dima. PDF e riconoscimento ottico locale sono nell’edizione completa. Il documento di riferimento rimane temporaneo.

La scheda resta in bozza finché scegli **Quote verificate**. In **Progetto** seleziona la ferramenta e regola la posa. Alla conferma il progetto conserva una copia del profilo e registra le quantità dell’articolo scelto nello Shop. Le modifiche successive dell’inventario si trasferiscono solo se riselezioni il prodotto.

### Scegliere un articolo

Apri **Shop**, scrivi un nome, una caratteristica o un codice e scegli categoria e produttore. Puoi ordinare per nome o prezzo nei due sensi. Il prezzo è in CHF al m² per il legno e per unità di vendita per la ferramenta. Controlla se la quotazione riguarda un pezzo, una coppia, una barra o una confezione. I prezzi mancanti restano in fondo.

- **In uso** mostra gli articoli associati, le finiture generiche e i profili identificati per produttore e codice. Se più offerte condividono il codice, il nome completo deve permettere di distinguerle. Identificare un profilo nell’editor lascia invariata la lista acquisti finché non lo aggiungi.
- **Adatti** verifica la corrispondenza dimensionale con almeno un pezzo o vano del mobile. Per un pannello considera spessore, vena, formato, rifilo e solco. Per la ferramenta controlla i dati disponibili, tra cui la posa dell’anta, le dimensioni delle guide e il tipo di sospensione. Gli articoli con dati insufficienti restano consultabili togliendo il filtro. Verifica i limiti e gli abbinamenti sulla scheda originale.
- **Fori e montaggio** porta alle indicazioni del produttore. Quando i dati lo permettono compaiono lo schema della tazza con gli interassi oppure la posizione della prima vite. Le rappresentazioni 3D semplificate e gli schemi sono illustrativi e fuori scala.
- **Aggiungi al modello** registra l’unità di vendita e il numero di unità da acquistare. **Proponi la posa nel modello** apre una bozza per il vano o il pensile configurato. Controlla i valori ereditati dal profilo, il verso delle quote e gli scassi. Se è nota soltanto la prima vite, completa la serie in **Fori delle guide** prima di premere **Applica**. Un passo di sistema da solo non determina i centri effettivi.
- **In uso → Lista acquisti** raggruppa i fogli interi e le quantità assegnate. Il CSV e il subtotale usano i prezzi salvati nel progetto. Il totale esclude fogli generici e prezzi non disponibili. La stima dell’assistente è separata e considera anche tempi e lavorazioni.

### Ferramenta montata in 3D

1. Apri **Shop**, scegli un articolo e indica il vano. Con **Aggiungi al modello** registri l’acquisto. Se il progetto contiene le lavorazioni corrispondenti, la scheda mostra **Vedi sul mobile**. Per ritrovare gli articoli già associati usa **In uso**.
2. In **Modello**, **Apri** anima tutte le ante e i cassetti. Per muoverne uno solo, seleziona il suo pannello e usa **Apri** o il cursore **Apertura** in **Ripiani**. Un secondo clic inverte il movimento. Con il movimento ridotto del sistema si passa direttamente alla posizione richiesta.
3. Premi il simbolo della cerniera in alto a destra (su telefono è nei tre punti), oppure fai clic su un componente visibile associato allo Shop. In questa vista i pannelli diventano trasparenti. Scegli l’articolo e una posizione per isolare un montaggio. Il cursore indica gradi o millimetri. **Mobile intero** torna a tutte le posizioni dell’articolo. **Esc** chiude la vista.
4. Il punto azzurro indica il centro del foro sulla superficie del pannello. Premi il codice **H** per aprire la tavola corrispondente. Il menu **Tavole** elenca anche i fori che in una data proiezione si sovrappongono. Il righello nasconde e ripristina i riferimenti.

Tazze e fissaggi seguono l’anta, le basette restano sul fianco. Sulle guide laterali e a scomparsa lo stadio intermedio percorre metà corsa. La parte mobile, i ganci e le clip seguono il cassetto. Le attaccaglie e il binario di un pensile rimangono fissi. Per i tasselli DOMINO vengono usate le mortase con spessore e lunghezza corrispondenti.

La visualizzazione usa **le forature del progetto** e segnala alcune differenze note rispetto alla scheda. Il numero di confezioni serve alla lista acquisti. Per ogni sede prevale l’ultimo articolo associato, con la possibilità di vedere separatamente le alternative. I profili riconosciuti possono apparire anche senza un acquisto. I modelli e i cinematismi sono semplificati. Per controllare gli ingombri effettivi e prima della foratura verifica le istruzioni della variante acquistata.

Le voci **Solo in distinta** restano negli acquisti. Vale anche per reggipiani, ribalte e connettori senza sedi definite. In caso di forature sospese, correggi prima il progetto nell’editor. Le anteprime dello Shop e il movimento del mobile lasciano invariate le lavorazioni, le quantità e i piani di taglio.

### Assegnare una finitura

1. In **Distinta** premi il materiale della riga. In **Modello** puoi anche selezionare il pezzo e premere l’icona degli strati, oppure scegliere **Materiali → Per pannello**.
2. Applica una finitura a un pannello, ai pezzi dello stesso tipo o al mobile intero. Scegli **Usa materiale del mobile** per togliere l’assegnazione. Il materiale generale modifica i pezzi che lo ereditano.
3. Per un articolo commerciale usa **Scegli dallo Shop** oppure **Shop → Assegna**. Se confermi una variazione di spessore cambiano anche i pezzi collegati da quel parametro costruttivo. La schermata ti mostra i gruppi coinvolti e il piano ricalcolato. La scelta del materiale resta individuale. **Tutti i pannelli già compatibili** limita l’assegnazione ai pezzi con spessore e formato adatti.
4. Per il multistrato scegli il numero di strati sul bordo. Se lo lasci vuoto la trama è stimata dallo spessore. Per l’MDF puoi impostare il colore del pezzo o usare **Materiali → MDF → Colore MDF** come valore generale. Le tinte a schermo sono approssimazioni ispirate alla gamma Valchromat del [listino svizzero Steiner](https://www.holzsteiner.ch/file/233/Preislisten%20Uetendorf/Preislisten%20Holzwerkstoffe/preisliste-3.pdf#page=6). Verifica il campione e il prezzo della variante prima di ordinare.
5. Controlla gli spessori effettivi in **Officina → Piano di taglio**. Un articolo divenuto incompatibile compare tra i pezzi fuori formato. Aggiorna l’assegnazione in **Distinta**. In **Analisi** la densità della scheda, quando disponibile o derivabile dal peso, ha precedenza sul valore generale. Il modulo E resta comune.

### Conservare il catalogo

**Aggiungi** crea un articolo. **Importa JSON** legge anche più file insieme. Ogni file può contenere una scheda, un oggetto con `metadata` e `prodotti` oppure una lista di cataloghi. Conserva gli ID se vuoi aggiornare le schede. **Modifica scheda** permette di cambiare anche i campi aggiuntivi. Il menu **•••** esporta il catalogo e recupera gli articoli iniziali rimossi, lasciando intatte le altre modifiche.

La libreria modificata è conservata nel browser o nella cartella dei cataloghi dell’app desktop. Esporta il JSON per trasferirla. Il progetto conserva i dati essenziali di acquisto, le finiture e le lavorazioni confermate anche quando la scheda viene rimossa. Per aggiornare il prezzo di un articolo già assegnato riapplicalo al progetto. Le schede non vengono aggiornate in rete.

## Prove rapide

- Per la posa interna apri **Madia a filo**. Scegli il vano e vai in **Frontali e posa → Ante e cassetti** per cambiare posa e fughe. [Apri le tavole di esempio](Esempi/Tavole%20madia%20a%20filo.html).
- Per le guide nascoste apri **Guide a scomparsa**. In **Frontali e posa → Ante e cassetti → Fori delle guide** scegli il numero dei fori per binario. [Apri le tavole di esempio](Esempi/Tavole%20guide%20a%20scomparsa.html).
- Per le forature scegli **Ante e cassetti** nel menu del progetto. Seleziona il vano 1 per le guide o il 2 per le cerniere. [Leggi come configurare la ferramenta](#ante-cassetti-e-forature).
- Per i giunti scegli **Libreria DOMINO** nel menu del progetto. Vai al giunto **G13** e seleziona il centro a **190,4 mm**. [Apri la guida DOMINO](#mortase-e-tasselli-domino-in-3d).
- Per provare l’assistente apri [Ripiani lunghi](Esempi/Ripiani%20lunghi.incastro.json) con la cartella e scegli **Assistente → Valuta proposta**.
- Per il riconoscimento apri la [libreria OBJ](Esempi/Libreria%20con%20scanalature.obj) o il [giunto con asole](Esempi/Giunto%20con%20asole.obj). In **Giunzioni** seleziona la coppia e premi i tre strati per separarla. Puoi anche usare **Prova riconoscimento** nel menu del nome del progetto.

## Dal mobile al foglio

1. Premi il logo in alto a sinistra per rinominare il progetto o partire da libreria, madia, pensile, colonna o scaffale aperto. **Salva** scarica una copia in formato `.incastro.json`. Riaprila con la cartella. Quando il browser lo consente, conserva automaticamente l’ultimo progetto. Salva una copia prima di iniziarne un altro.
2. In **Modello → Misure** inserisci le dimensioni esterne e in **Materiali** lo spessore misurato. Invio controlla il valore ed esce dal campo. Per confermare una finestra premi il pulsante con un clic, un tocco o la barra spaziatrice. Il separatore decimale può essere il punto o la virgola. L’ingombro comprende la schiena, lo zoccolo e l’eventuale sporgenza dei frontali.
3. In **Struttura** scegli zoccolo, montaggio del fondo orizzontale B1 e del cielo C1, poi la schiena verticale S1. **Esterna con DOMINO** copre i quattro bordi posteriori della cassa. **Interna con DOMINO** entra fra i pannelli con rientro iniziale di 0 mm. Inserisci lo spessore reale a ogni nuova scelta. Le quattro file sono automatiche. Se i tasselli attraversano S1 e sporgono, scegli fra rifilo a filo e sporgenza. Considera la maggiore profondità e prevedi chiodini o viti per tenere aderente S1. Verifica le posizioni rispetto alle mortase. **Applicata** conserva la schiena senza DOMINO. **In scanalatura** usa le cave.
4. In **Vani** imposta il numero di vani. Per sceglierne uno premi il suo numero sul mobile. In **Fronte** trascina un ripiano o un divisorio. In 3D seleziona la costa e trascina la freccia. Puoi anche inserire misure al decimo con **Quote e spessori** e **Larghezze**, oppure selezionare il pezzo in **Tavole**. Nascondi le ante con l’icona delle due porte per accedere all’interno. Il righello mostra le quote esterne e i tre strati separano i pannelli.
5. Scegli la funzione di ciascun vano e controlla frontali, ferramenta e ingombri in apertura. In **Officina → Giunti DOMINO** controlla gli accoppiamenti e seleziona una riga per leggere i centri dal bordo indicato. Usa **Montaggio 3D** e **Prova a secco** per controllare l’ordine degli innesti.
6. Seleziona un pannello e premi **Nel foglio** per ritrovarlo sul piano. **Distinta** riporta ogni pezzo con il suo codice e consente di scaricare un CSV per il foglio di calcolo. La prima misura A è lungo la vena quando il vincolo è attivo.
7. In **Officina → Piano di taglio** indica formato lordo, rifilo per lato e perdita effettiva della sega. **Segui i tagli** evidenzia ogni passata. Il riquadro tratteggiato delimita la sezione corrente. Le coordinate X e Y partono dall’angolo superiore sinistro del foglio intero. La misura netta si prende invece dal bordo sinistro o superiore della sezione. Il solco è oltre la quota, a destra o in basso.
8. **Stampa progetto** produce un fascicolo A4 con prospetti, distinta, riferimenti e sequenze di taglio. Usa le quote scritte. Le tavole sono fuori scala.

## Fianchi a terra

In **Modello → Struttura → Costruzione** imposta l’altezza dello **Zoccolo** e attiva **Fianchi a terra**. In **Cucina → Dimensioni** l’interruttore si applica al singolo modulo a terra. Con lo zoccolo a 0 il comando è disattivato. I progetti precedenti si riaprono con lo zoccolo separato.

- F1 e F2 arrivano a pavimento per tutta la profondità del corpo. Sostituiscono Z3 e Z4. Il cielo può ancora essere interno oppure coprire i fianchi.
- La faccia inferiore del fondo B1 resta alla quota dello zoccolo. B1, il frontale Z1 e il retro Z2 entrano tra i fianchi. La loro larghezza è quella del mobile meno due spessori. I rientri iniziali di Z1 e Z2 sono 40 mm dal fronte e 20 mm dal retro. Puoi modificarli separatamente o scegliere la posa a filo.
- L’ingombro e le luci dei vani restano invariati. Disattivando l’opzione ripristini il montaggio del fondo scelto prima dell’estensione. **Analisi** e **Assistente** mantengono i fianchi a terra quando confrontano i montaggi del cielo.
- Sulle tavole dei fianchi, due linee tratteggiate indicano la posizione del fondo. Misura le quote verticali dal piede. Se hai una schiena in scanalatura, la cava passante dei fianchi prosegue fino al pavimento. La schiena termina nella cava del fondo. Controlla in Officina le giunzioni tra le fasce e i fianchi.

Apri la [madia con fianchi a terra](Esempi/Madia%20con%20fianchi%20a%20terra.incastro.json) o le [tavole di laboratorio](Esempi/Tavole%20madia%20con%20fianchi%20a%20terra.html). Con uno zoccolo da 80 mm e pannelli da 19 mm, il fondo occupa la fascia da 80 a 99 mm dal piede. I due fianchi sono alti 840 mm e i due elementi dello zoccolo misurano 1462 × 80 mm.

### Traversa centrale e rientro posteriore

In **Progetto → Zoccolo e appoggi** scegli **Numero di traverse → 1 centrale · H** per unire i due lati con la sola Z1 parallela al fronte. Nella [libreria con schiene alternate](Esempi/Libreria%20con%20schiene%20alternate.incastro.json) puoi osservare insieme lo zoccolo a H e i cinque vani chiusi sul retro. Se servono due o più fasce, regola **Rientro Z2 dal retro** dal bordo posteriore della cassa. Funziona anche con la posa a filo. In **Interferenze** controlla le mortase sul fondo e confronta le soluzioni disponibili.

## Supporti interni dello zoccolo

Nel modello iniziale o in **Officina → Zoccolo**, scegli se aggiungere lo zoccolo. Se lo vuoi **Rientrante**, indica le quattro distanze dal bordo della cassa, escluse ante e schiena applicata. **A filo** azzera i rientri effettivi. Se i fianchi arrivano a terra, fissano la posizione laterale delle fasce.

Le due fasce esterne Z1 e Z2 corrono per la larghezza del mobile. Aggiungi fino a quattro fasce interne ZL1–ZL4 a passo uniforme. I traversi corti collegano le fasce consecutive. Puoi distribuirli in tutte le file, solo davanti, solo dietro o alternarli da una fila alla successiva. In pianta i triangoli indicano gli assi dei divisori. Scegli la posizione dei traversi da sinistra.

- **Equidistanti** divide lo spazio in luci uguali. Scegli da 1 a 24 supporti.
- **Sotto i divisori** allinea ogni supporto all’asse di un divisorio. Se sposti i vani, le posizioni seguono le nuove larghezze. Senza divisori il programma non aggiunge pezzi.
- **Manuali** accetta le distanze crescenti dei centri in mm dal bordo esterno sinistro del mobile, per esempio `285,5 700 1210`. La pianta mostra gli assi dei divisori e i supporti effettivi.

L’altezza coincide con lo zoccolo. La lunghezza di ciascun traverso è lo spazio libero fra le due fasce che collega. Il primo numero identifica l’asse e il secondo la fila dal fronte, per esempio Z5.2. La tavola B1 e il riepilogo riportano le posizioni. **Analisi** calcola la luce libera massima, l’area nominale d’appoggio sotto B1 e l’allineamento ai divisori. Queste misure non determinano la portata del fondo o la resistenza dei fissaggi.

Nella [madia di esempio](Esempi/Madia%20con%20supporti%20interni.incastro.json) il centro di Z5 è a 558,5 mm da sinistra e il pezzo misura 432 × 80 × 19 mm. [Apri le tavole della madia](Esempi/Tavole%20Madia%20con%20supporti%20interni.html).

## Sospensione dei pensili

Apri **Modello → Struttura → Costruzione**, imposta **Zoccolo** a 0 e scegli **Sospensione**. In **Cucina** il comando si trova sotto **Sospensione** per i moduli senza zoccolo. Un modulo su misura con aggancio attivo passa nella fila dei pensili. Scegli **Nessuna** per togliere l’aggancio prima di reintrodurre lo zoccolo.

La sospensione richiede S1 in scanalatura e sostituisce l’eventuale montaggio precedente della schiena. L’aggancio trova posto dietro S1, all’interno della cassa. L’ingombro esterno resta invariato. Incastro usa il maggiore tra il lembo posteriore richiesto in **Fresatura** e l’ingombro dell’aggancio con il gioco impostato. Ricalcola la posizione della cava e della schiena, la profondità disponibile per i divisori, i ripiani e i cassetti, le posizioni DOMINO e il piano di taglio. Se il cassetto non entra più, verifica la profondità e il profilo della guida. Disattivando l’aggancio resta la schiena in cava e torna il lembo richiesto.

### French cleat in legno

L1 è il listello del pensile tra i fianchi, sotto il cielo. L2 va a parete e rientra alle due estremità della misura specificata. Le due sezioni hanno biselli complementari a 45°, secondo lo schema illustrato da [WOOD Magazine](https://www.woodmagazine.com/ideas/wood-shop-showcase/idea-shop-52). **Spessore listelli** a 0 segue la cassa. In modalità automatica i listelli usano il legno della cassa oppure il multistrato di betulla se il materiale della cassa è MDF o nobilitato. Puoi cambiare il legno. La distinta e il taglio riportano i due rettangoli grezzi, le tavole quotano i biselli e l’Assistente conteggia i due tagli inclinati. Il modello lascia da definire il fissaggio di L1 alla struttura portante.

[Progetto French cleat](Esempi/Pensile%20French%20cleat.incastro.json) · [Tavole dei listelli e della posa](Esempi/Tavole%20Pensile%20French%20cleat.html)

### Binario metallico

Il profilo generico comprende un binario per modulo e due attaccaglie sulle facce interne dei fianchi. Con **Zoccolo** a 0 apri **Modello → Struttura → Costruzione → Attaccaglie e binari** oppure **Frontali e posa → Pensili**. Scegli **Binario metallico** in **Sospensione del mobile**. Le stesse funzioni sono disponibili sul singolo modulo in **Cucina**. La sospensione si applica al mobile intero e richiede la schiena in scanalatura. L’editor calcola l’arretramento della schiena e la profondità utile.

- **Fori per attaccaglia** parte da due fori a interasse verticale. Trascina i centri o scrivi da 1 a 16 coppie per fianco, ad esempio `26/45 40/61 26/77`. X si misura dal retro verso il fronte e Y dal cielo esterno verso il basso. Diametro e profondità sono comuni alla serie. **Usa interasse** ripristina i due centri automatici. Le tavole F1 e F2, i riscontri 1:1 e il CSV riportano i centri nel riferimento del singolo pezzo.
- **Scassi passanti sulla schiena S1** genera due rettangoli speculari. Imposta larghezza, altezza e distanze dai bordi del grezzo, comprese le prese in scanalatura. Uno scarto a zero apre il rettangolo sul bordo. Azzera entrambe le dimensioni per eliminare gli scassi. Il piano di taglio conserva il rettangolo grezzo. Le asportazioni compaiono sulla tavola S1, nel CSV, nel modello 3D e negli OBJ con lavorazioni.
- **Binario e punti a muro** raccoglie altezza, sporgenza, distanza del bordo superiore dal cielo, diametro dei fori del profilo e fino a otto centri facoltativi. Il diametro si riferisce al metallo. I riferimenti di posa sono sulla tavola **Posa a parete**. L’ingombro di binario e attaccaglie compare nel 3D ed è escluso dal taglio del legno e dagli OBJ.
- **Catalogo → Aggiungi 2 profili pensili** inserisce due articoli generici. Salva separatamente l’attaccaglia con lo schema di S1 e il binario con i suoi centri. Puoi riutilizzare e scambiare i profili in JSON. In **Compatibilità** verifica lo spessore dei fianchi e la lunghezza disponibile per il binario rispetto ai limiti inseriti. Le portate dichiarate sono informative. L’Assistente somma il prezzo della coppia di attaccaglie e quello del binario in CHF. Se imposti un prezzo positivo per **Kit completo**, l’Assistente usa quell’importo.

#### Leggere la scheda del pensile

1. Nella scheda **Pensili** premi **Importa PDF** accanto all’articolo, oppure **Leggi scassi da PDF** su S1. Puoi anche aprire **Importa PDF** direttamente e verificare la destinazione rilevata. Il lettore cerca tabelle X/Y, diametro e profondità, serie di centri e misure degli scassi. Riconosce, ad esempio, `Fori fianco 26/45 26/77 Ø 5 mm profondità 11 mm` e `Scasso schiena 40 × 65 mm dal lato 12 mm dall’alto 18 mm`.
2. Per le viste grafiche scegli **Attaccaglia · fianco**, **Scassi schiena · pensile** o **Binario pensile · parete**. Isola un articolo e una serie di fori omogenei per volta. Verifica scala, origine e verso degli assi su una quota nota. Il lettore individua cerchi, gradini sui bordi e possibili aperture rettangolari interne. Sulle scansioni l’OCR è locale. Le misure ricavate dai contorni dipendono da risoluzione e spessore del tratto.
3. Controlla e seleziona le proposte, conferma le quote e premi **Trasferisci nell’editor**. Puoi completare i campi da altre pagine prima di premere **Applica** o **Applica e vai alla posa**. Il progetto e i profili salvati conservano i parametri. Il PDF e il testo estratto rimangono fuori dai salvataggi.

[Profili per pensili](Esempi/Profili%20pensili.ferramenta.json) · [Pensile con scassi S1](Esempi/Pensile%20con%20scassi%20S1.incastro.json) · [Tavole del pensile](Esempi/Tavole%20Pensile%20con%20scassi%20S1.html) · [Forature e scassi CSV](Esempi/Forature%20pensile.csv)

Confronta sempre il profilo con la scheda del prodotto scelto. Sistemi come [LIBRA H4 di Italiana Ferramenta](https://www.italianaferramenta.it/en/catalog/libra-h4-1204) hanno vincoli e schemi di fissaggio specifici. Le quote iniziali di Incastro sono esempi generici.

[Progetto con binario](Esempi/Pensile%20con%20binario%20metallico.incastro.json) · [Tavole dei fianchi e della posa](Esempi/Tavole%20Pensile%20con%20binario%20metallico.html)

### Riferimenti di posa

**Centri a muro X/Y** è facoltativo. Trascrivi fino a otto coppie di coordinate separate da spazi. Guardando la parete dalla stanza, misura X verso destra dall’estremità sinistra del binario o di L2 e Y verso il basso dal suo punto più alto. I due sistemi conservano elenchi distinti. Le croci in **Vista posteriore** sono riferimenti simbolici e appaiono specchiate rispetto alla vista della parete.

**Tavole → Posa a parete** riporta le coordinate rispetto allo spigolo esterno superiore sinistro del pensile. La pagina è inclusa nel fascicolo completo e si può stampare separatamente. Nel riepilogo di **Cucina**, le quote del binario o di L2 partono dal pavimento e dalla sinistra della composizione. Verifica anche lo spazio per il sollevamento. La geometria è indicativa. Ancoraggi, dimensioni delle viti, fissaggio alla struttura, antisgancio e portata complessiva richiedono una verifica sul sistema reale e sulla parete.

## Ante, cassetti e forature

### Caselle e ante contigue

Premi il nome del progetto e procedi fino a **Frontali e ferramenta**. Spunta le aperture fra i ripiani, anche sul prospetto. Con **Anta singola** puoi scegliere **Ante separate** oppure **Anta unica** per ogni gruppo contiguo. Con **Anta doppia** scegli tra coppie separate o una sola coppia. Per combinare più soluzioni nello stesso vano usa **Mantieni e scegli altri spazi**, poi **Avanti**. Dal modello trovi anche **Ripiani e frontali → Ante per ripiano e frontali alti**.

### Cassetti con frontale alto

Prova **Madia con frontale alto → Vano 2**. Scegli **Cassetti** e il numero di casse. Con **Frontale alto** indica il primo e l’ultimo cassetto consecutivo, contando dal basso. Il frontale si fissa alla cassa inferiore del gruppo. Ogni interno conserva il controfrontale e la propria coppia di guide. In **Ripiani e frontali → Prova l’apertura** estrai il portante e poi apri un interno. La [guida pratica](docs/PERCORSO.md#frontale-alto-fissato-al-cassetto-inferiore) riporta i codici dei pezzi, il gioco di progetto e i limiti della simulazione.

### Intervento rapido sul singolo spazio

1. In **Modello → Ripiani**, scegli lo spazio sul fondo o sopra un ripiano dal menu **Posizione del frontale**. Con il modello chiuso puoi anche fare clic nello spazio in 3D guardando il fronte. Il contorno azzurro identifica la zona. I ripiani si contano dal basso.
2. Premi **Aperto**, **Anta singola**, **Anta doppia** o **Cassetti**. La modifica di uno spazio coperto da un’anta continua separa i frontali alle sue estremità. Le parti sopra e sotto conservano il tipo di anta. Libera lo spazio sopra l’ultimo ripiano prima di eliminarlo.
3. Con il pulsante a cursori apri **Frontali e posa**. Puoi arrivarci anche dalla matita sul ripiano o sul frontale selezionato. Cambia vano e seleziona uno spazio dal menu o nel disegno. La quantità e le altezze dei cassetti sono indipendenti per spazio. I profili della ferramenta e la posa di ogni tipo di frontale sono comuni al vano. Le maniglie valgono per tutto il mobile.
4. **Applica** registra insieme le modifiche ai vari spazi. **Annulla** esce senza applicarle. I progetti esistenti conservano le ante senza forature finché non abiliti le cerniere.

**Invertire l’apertura.** Guarda il mobile di fronte. Il tratto blu nelle anteprime indica il lato delle cerniere. Impostalo per le ante singole quando scegli il modello. Poi, in **Modello → Ripiani**, premi **Cerniere a sinistra** o **Cerniere a destra** per cambiare il verso della sola anta interessata. Puoi anche selezionare l’anta nel modello e premere **Inverti apertura** nella bolla, oppure usare **Lato cerniere dal fronte** in **Frontali e posa**. Anche in modalità **Solo anta** il lato è memorizzato. L’inversione di un’anta continua riguarda tutto il battente. L’anta doppia conserva le cerniere sui fianchi esterni.

In **Maniglie e prese** trovi asola e foro passanti, asola e rettangolo con ritorno a 45° e gola continua sul bordo. Cerca **Presa fresata** per spostare il centro sul prospetto e regolare il profilo in sezione. Per il singolo frontale puoi scegliere anche una sagoma con fondello colorato a filo. Dopo aver invertito un’anta verifica il lato nella Distinta, nelle istruzioni di montaggio e nelle tavole di foratura.

Prova **Scegli mobile → Armadi e scaffali → Madia a spazi misti** oppure [apri il file del progetto](Esempi/Madia%20a%20spazi%20misti.incastro.json). Il primo vano ha un’anta in basso e due cassetti sopra il primo ripiano. Il secondo combina un’anta doppia, uno spazio aperto e un cassetto in alto. Il terzo ha un’anta continua. Controlla le indicazioni sulla posa a filo dei profili di esempio.

Prova la [madia modificabile](Esempi/Madia%20con%20cassetti%20e%20ante.incastro.json) di 1500 × 840 × 510 mm. Il vano sinistro ha tre cassetti, il destro due ante. L'esempio comprende 31 pannelli, 56 fori ferramenta, 48 mortase DOMINO e quattro scanalature per la schiena. Apri le [35 tavole](Esempi/Tavole%20madia.html), il [CSV dei centri](Esempi/Forature%20madia.csv), i [riscontri dell’anta destra](Esempi/Riscontri%20anta%20A2.2.html) o il [modello OBJ lavorato](Esempi/Madia%20con%20cassetti%20e%20ante.obj).

### Frontali sovrapposti o a filo

Prova la [madia a filo](Esempi/Madia%20a%20filo.incastro.json) di 1500 × 840 × 530 mm. Ha tre cassetti con guide a scomparsa e due ante interne. Le [tavole della madia](Esempi/Tavole%20madia%20a%20filo.html) riportano 31 pannelli, 56 fori di ferramenta e 6 scassi.

1. In **Frontali e posa → Ante e cassetti** abilita le ante, i cassetti o entrambi. Usa **Posa ante** e **Posa frontali cassetti** separatamente per ogni vano. I progetti precedenti mantengono la posa sovrapposta. In questa posa la faccia posteriore appoggia sul fronte del corpo. Nella posa **A filo** la faccia esterna termina sul fronte della struttura e l’intero spessore occupa spazio nel vano.
2. In **Spazi per la posa a filo** imposta le fughe sopra, sotto, tra i frontali, sul lato libero e sul lato cerniera. Una fuga a 0 eredita la fuga generale. Le ante doppie usano la fuga cerniera su entrambi i lati esterni. Per i cassetti la fuga laterale del frontale è distinta dal gioco della cassa richiesto dalle guide.
3. Il ripiano che divide cassetti e ante termina sul fronte del corpo. I ripiani dietro l’anta rientrano dello spessore del frontale più il gioco scelto, inizialmente 2 mm. Per i DOMINO usa il bordo anteriore di ciascun pezzo. Con un rientro di 21 mm, un centro a 50 mm sulla costa del ripiano corrisponde a 71 mm sulla faccia del montante. In **Giunti** e nella stampa leggi **C** per la costa e **F** per la faccia.
4. In **Catalogo → Aggiungi 3 profili a filo** trovi una cerniera per anta interna e due guide, laterale e a scomparsa. Puoi anche importare il [catalogo a filo](Esempi/Profili%20a%20filo.ferramenta.json). I profili sono esempi regolabili. Applicando un profilo con posa dichiarata imposti anche la posa del relativo frontale. Se la cambi e diventa incompatibile con il profilo, le forature e gli scassi sono sospesi. Un profilo generico richiede una verifica.
5. Per la cerniera imposta **Correzione basetta a filo** e **Ingombro verso l’anta**. La prima si somma alla posizione dell’asse, anche con segno negativo. Il secondo misura quanto sporgono basetta e braccio chiusi dall’asse verso l’anta. A 0 si usano 12 mm come esempio. Controlla anche l’ingombro verticale, la fuga minima e il movimento sulla scheda del produttore. Per la guida imposta la fuga minima del frontale e l’arretramento del binario.
6. Le quote delle guide e della basetta nell’editor partono dal **retro del frontale**. Per la posa a filo Incastro aggiunge lo spessore alle quote sul fianco. Con anta da 19 mm, asse a 37 mm e correzione nulla, la tavola del fianco indica 56 mm. Se il produttore fornisce già la distanza dal fronte della struttura, sottrai lo spessore prima di inserirla a correzione nulla. I centri sulle sponde restano locali al pezzo.
7. In **Modello** la profondità esterna resta fissa. Quando rimane un altro frontale sovrapposto, il corpo conserva la sua profondità e la cassa interna ha meno spazio. In **Cucina → Cassa** resta fissa la struttura. Verifica le lunghezze di cassa e guida impostate a mano se compare un avviso.

### Frontali e posa nel modello

- **Catalogo** filtra per produttore, famiglia, nome o codice. Con **Aggiungi 3 profili generici** carichi una guida laterale, una a scomparsa e una cerniera a tazza. Sono esempi modificabili. **Usa profilo** porta le misure nel vano attivo. Per personalizzarle apri **Ante e cassetti → Produttore, prezzo e limiti** e poi **Profili salvati**. Puoi aggiornare il profilo selezionato con conferma o salvare una copia con un altro nome.
- **Importa JSON**, **Esporta catalogo** e il comando **JSON** sul singolo articolo permettono di spostare le schede tra browser. Puoi provare il [catalogo di esempio](Esempi/Profili%20generici.ferramenta.json). Si importano fino a 500 voci, con verifica dei campi. I duplicati identici vengono ignorati, gli omonimi con dati diversi ricevono un suffisso. Ogni progetto conserva una copia delle sue quote. I successivi aggiornamenti del catalogo restano separati.
- In **Ante e cassetti** trascina i centri dei fori oppure scrivi le quote. Per gli scassi del retro trascina la sagoma per cambiare il rientro, il quadratino per larghezza e altezza e il cerchio per il gancio. I due lati si aggiornano insieme. Per cerniere e basette puoi muovere il centro o le singole viti. **Usa interasse** ripristina lo schema simmetrico. Gli schemi interattivi servono alla modifica. Usa le quote delle tavole per la tracciatura.
- **Compatibilità** confronta spessore di sponda o anta, larghezza, gioco o fuga e corsa o angolo con i limiti dell’articolo. Per la portata usa il peso del cassetto completo più pesante del vano o della singola anta, stimato dai pannelli e dalla densità del progetto. Aggiungi a mano il peso di ferramenta e contenuto. La portata delle cerniere si confronta solo a parità di numero dichiarato. Uno zero nei limiti indica un dato assente. Una verifica entro i limiti riguarda esclusivamente i parametri inseriti. Restano da verificare fissaggi, portata effettiva e ostacoli durante l’apertura.
- I prezzi sono in **CHF**, la manodopera in **CHF/h**. Il prezzo del profilo si applica alla coppia di guide o alla singola cerniera completa di basetta e prevale sulle tariffe dell’assistente. Con prezzo zero si usa la tariffa generale. I progetti precedenti mantengono gli importi numerici senza conversione monetaria. Controlla i vecchi prezzi prima di usare le stime.

### Importare una scheda PDF

1. Apri **Frontali e posa → Importa PDF → Apri PDF** o trascina il documento sulla scheda. L’analisi avviene in locale, una pagina alla volta, con un limite di 32 MB e 2.500 pagine. I PDF protetti richiedono una copia leggibile. Il PDF non viene salvato nel progetto o nel catalogo.
2. Scegli la pagina e controlla **Destinazione del disegno**. Il lettore cerca testo metrico, tabelle di centri, diametri, profondità, interassi e scassi. In alcune viste quotate può associare i numeri alle frecce e sommare due quote verticali. L’origine del valore compare accanto a ogni proposta. Verifica anche le quote minime e le varianti di articolo presenti nella pagina.
3. I cerchi verdi e gli scassi arancioni sono possibili lavorazioni. Premi un segno per includerlo o escluderlo. Le forme escluse hanno il contorno tratteggiato. Se la pagina contiene più versioni premi **Isola vista** e indica due angoli opposti del riquadro che include disegno e quote. **Vista completa** ripristina la pagina. Sulle scansioni l’OCR legge le cifre e il riconoscimento dei contorni cerca forme nette. Tratti spessi, simboli, prospettive, linee interrotte e quote sovrapposte possono dare risultati incompleti o errati.
4. Per ricavare millimetri dalla geometria verifica **Scala**. Per una vista 1 a 3 scrivi 3. In alternativa inserisci una **Quota nota in mm**, premi **Calibra**, poi indica gli estremi. Verifica una seconda misura. Usa le dimensioni scritte quando il disegno è fuori scala. **Indica origine** e le opzioni per invertire gli assi consentono di riferire i centri al pezzo. Sui binari dei cassetti V è lo scarto rispetto all’asse, per la clip indica la distanza dal fronte e per il gancio la quota dal basso del retro intero.
5. Seleziona le sole righe applicabili e correggile. Con più proposte per uno stesso campo scegli il valore da usare. Le quote non selezionate restano quelle dell’editor. Conferma di averle verificate e premi **Trasferisci nell’editor**. Puoi ripetere l’operazione per una seconda pagina o un’altra serie. Controlla i campi, gli avvisi e **Compatibilità**, poi premi **Applica** per aggiornare modello e tavole. Confronta sempre le quote con la scheda della ferramenta acquistata e fai una prova su scarto.

### OCR locale per PDF scansionati

Il lettore avvia l’OCR sulla pagina visualizzata se trova immagini prive di quote testuali riconoscibili. Per una pagina mista premi **Leggi con OCR**. Puoi interrompere la lettura e ripeterla. Il motore e i modelli linguistici sono inclusi in `Incastro.html` e funzionano offline anche al primo uso. Usa un browser recente con WebAssembly SIMD e decompressione gzip.

- Seleziona italiano e inglese insieme, italiano, inglese o tedesco. Scegli **Disegno e quote**, **Testo o tabella** oppure **Riga singola**. Per le scritte verticali scegli una rotazione e premi **Ripeti OCR**. La rotazione riguarda solo la lettura.
- Usa **Isola vista** per ingrandire i dettagli. Per ogni proposta OCR usa **Mostra riga** e confronta la scansione con il valore proposto. Verifica in particolare Ø, virgole, unità, scarti con segno e sequenze di fori. Le frecce sovrapposte o i numeri isolati possono rendere incerta l’associazione alla lavorazione.
- Apri **Quote isolate e testo OCR** per scegliere un numero, assegnarlo a un campo e correggerlo. Per le schede a filo il lettore riconosce anche alcune etichette esplicite per fuga minima, ingombro e correzione basetta. Imposta la posa del frontale prima di trasferire i relativi parametri.
- **Seleziona OCR** seleziona le proposte univoche. Scegli tra eventuali alternative, conferma il controllo, trasferisci nell’editor e premi **Applica**. PDF, immagini e testo OCR restano in memoria durante l’importazione. Il progetto e i profili conservano i parametri applicati.

### Cassetti e guide laterali

- **Tutto il vano** sostituisce ripiani e ante del vano selezionato. **Sotto il primo ripiano** usa la zona inferiore e consente ante sopra. Se manca un ripiano ne viene inserito uno centrale. Spostalo con **Quote ripiani**. Le altezze si ricalcolano a partire da quel livello.
- Scegli da 1 a 8 cassetti per spazio. Il massimo si riduce in base alla luce utile, alle fughe, alla cassa e alla guida. Per tre frontali puoi scrivere `290 240` per le due altezze dal basso. Il terzo riceve il resto, tolte le fughe. Lascia vuoto per ripartirle tutte. **Frontali di tutto il mobile** regola fuga e spessore comuni, con 0 per lo spessore del corpo.
- Ogni cassetto ha frontale **CF**, controfrontale **CI**, retro **CR**, due sponde **CS** e **CD** e fondo applicato **CB**. Le cifre indicano vano e posizione dal basso. La cassa è larga quanto la luce meno due giochi laterali. Controfrontale e retro sono tra le sponde. La profondità a 0 si adatta alla schiena e al gioco sul retro. L'altezza sponde a 0 usa la luce disponibile, tolti giochi e fondo. Gli spessori entrano nella distinta e nei fogli. I fissaggi dei sei pezzi tra loro restano da progettare.
- Imposta gioco per lato, altezza, lunghezza, arretramento e corsa della guida. L'asse si misura da sotto il fondo applicato. Per ogni serie scrivi i centri in mm dal **retro del frontale**, senza aggiungere l'arretramento. Ad esempio `37 165/-4 293` indica tre centri con il secondo 4 mm sotto l'asse. Sul mobile e sulla sponda puoi usare schemi, diametri e profondità differenti. Le due guide sono speculari.

### Spessori e assemblaggio

In **Tipo di frontali** indica lo spessore delle ante. Con almeno una pila di cassetti, **Costruzione dei cassetti** consente di specificare uno spessore comune per i frontali esterni e, per il vano scelto, quelli di sponde, controfrontale, retro e fondo. Il frontale esterno vuoto segue le ante. Retro e controfrontale vuoti seguono le sponde. Puoi applicare il fondo sotto la cassa oppure inserirlo fra le quattro pareti e regolarne il rialzo. Con le guide a scomparsa vale la posa del profilo.

Regola profondità, altezza e giochi in **Ingombri della cassa**. L’assemblaggio, da definire in laboratorio, a viti, a colla o a spine e colla, viene annotato nella documentazione. La scelta non genera forature per viti e spine.

### Regolazione della cassettiera

Apri **Modello → Ripiani → Frontali e posa → Ante e cassetti**. Scegli lo spazio e premi **Cassetti**. Se parti da **Vano intero** trovi anche **Tutto il vano** e **Sotto il primo ripiano**. Usa **Tipo di guida** per passare da **Laterale** ad **A scomparsa**. Puoi modificare i dati prima di applicarli.

1. In **Fori delle guide** imposta **Fori per binario · mobile** da 0 a 16. Un valore di 3 produce 6 fori sul mobile per cassetto, 3 a sinistra e 3 a destra. Il secondo selettore regola i fori sulla sponda per le guide laterali oppure quelli per ciascuna clip sotto il fondo per le guide a scomparsa. Con quantità o diametro a 0 la serie è esclusa.
2. Cambiando la quantità o premendo **Ripartisci** sostituisci le quote manuali con una distribuzione automatica. Sulle guide a scomparsa Incastro cerca di spostare i centri automatici sul mobile fino a 32 mm per evitare le mortase DOMINO su entrambi i lati di tutti i cassetti dello stesso vano. Il disegno segnala l’adattamento. Confronta le posizioni proposte con i fori effettivi dei binari.
3. Seleziona un cerchio numerato o scegli **Centro** per modificarne le due quote. Puoi anche scrivere l’elenco nel campo **Centri**. Il conteggio si aggiorna. Quando inserisci le quote di una scheda tecnica Incastro le conserva e segnala i conflitti. Il diametro e la profondità valgono per tutta la serie.
4. In **Profili salvati** assegna un nome a una guida o cerniera e scegli **Salva profilo**. Puoi caricarlo in un altro vano, in una composizione o in un altro progetto. Restano invariati il numero e le dimensioni impostate dei cassetti, la mano dell’anta e le posizioni delle cerniere. Giochi e rialzo della guida possono modificare i tagli. Verifica il risultato prima di **Applica**. La libreria è locale alla postazione ed è gestita separatamente dal progetto. Salva anche il JSON per conservare i valori applicati.

### Guide a scomparsa

Prova la [cassettiera da 600 mm](Esempi/Cassettiera%20con%20guide%20a%20scomparsa.incastro.json) con tre cassetti e apri le [8 tavole della ferramenta](Esempi/Tavole%20guide%20a%20scomparsa.html) o il [CSV con 36 fori e 6 scassi](Esempi/Ferramenta%20guide%20a%20scomparsa.csv).

- **Dimensioni delle guide** regola il gioco su ciascun lato, l’ingombro del binario, la lunghezza, l’arretramento e la corsa. La guida deve arrivare al retro del cassetto e rientrare nel mobile. Il rientro trasversale parte dal bordo esterno del fondo **CB**. La quota dell’asse dei fori sul mobile scende dalla faccia inferiore del fondo. Gli scarti positivi dei singoli centri salgono.
- **Fondo CB** rialzato tra sponde, controfrontale e retro. Larghezza e profondità della cassa si riducono ciascuna di due spessori delle sponde per ottenere il taglio del fondo. Il rialzo parte dal bordo inferiore della sponda e arriva sotto il fondo. La tavola delle sponde lo riporta. Con l’altezza automatica, la sponda recupera lo spessore del fondo prima applicato. Questo schema lascia da definire i fissaggi dei pezzi e il sostegno del fondo. Sono escluse le eventuali cave laterali per alloggiarlo.
- **Scassi e ganci sul retro CR** regola larghezza, altezza e rientro dalla costa più vicina per due scassi speculari aperti dal basso. Rientro 0 per asportare gli angoli. La profondità coincide con lo spessore del retro. Il piano di taglio mantiene il rettangolo intero. La tavola mostra il materiale da togliere, le coordinate dei due estremi e le quote dei fori ciechi per i ganci. Misura il centro del gancio dal basso e dalla costa più vicina prima di eseguire gli scassi. Ø 0 esclude i fori per i ganci.
- **Clip anteriori** sul lato inferiore di **CB**. Ogni coppia di numeri, ad esempio `44/14 64/14`, indica prima la distanza dal lato più vicino e poi quella dal fronte del fondo. Incastro specchia la seconda clip. Nelle tavole e nel CSV le misure dei due lati usano una sola origine, con U dal lato sinistro del cassetto visto dal davanti e V dal fronte del fondo. Nella vista da sotto il fronte è in basso, lo zero a destra.
- **Applica e vai agli scassi** porta al primo retro. Da **Abbinamenti** passa al fondo o ai montanti della guida. **Pezzo 3D** mostra i vuoti. **Fori 1:1** riporta lo scasso insieme al gancio se entra interamente nel riscontro. Il fascicolo quotato resta il riferimento per gli scassi anche senza fori dei ganci.

Le misure sono esempi generici regolabili. Le clip prevedono esclusivamente prefori perpendicolari al fondo. Alcuni dispositivi richiedono viti inclinate, come mostra la [preparazione del cassetto TANDEM, pagina 11](https://d2.blum.com/services/BEC003/tdmbmn_ep_dok_bus_%24sen-us_%24aof_%24v14.pdf#page=11). In quel caso escludi i fori clip e usa lo schema e la dima del produttore. Verifica il modello effettivo, i giochi e i fissaggi su un campione.

### Ante e cerniere a tazza

- Scegli anta singola con mano sinistra o destra, oppure doppia con mano speculare. La mano è indicata guardando il mobile dal davanti. Regola numero, angolo illustrativo e posizione delle cerniere. Imposta le distanze dei centri estremi dai bordi o indica le singole quote crescenti dal basso, ad esempio `100 250 620`.
- Il centro della tazza cade a metà diametro più il bordo libero dalla costa cerniere. Per i prefori regola interasse verticale e scarto orizzontale rispetto al centro tazza. Sulla basetta l’arretramento parte dal retro dell’anta e lo scarto verticale parte dal centro cerniera.
- Per schemi asimmetrici puoi sostituire gli interassi con coppie di scarti U/V. Sull'anta `9,5/-22,5 9,5/22,5` fa riferimento al centro tazza. Sulla basetta `0/-16 0/16 30/0` fa riferimento al centro della basetta. U cresce verso l'interno dell'anta o verso il retro del montante. V cresce verso l'alto. Ø 0 esclude i prefori del gruppo. Nell'impostazione a interasse, il valore 0 produce un unico foro.

### Controllo e stampa

1. Usa **Apri** nel 3D per vedere il movimento, oppure seleziona un pezzo dell'anta o del cassetto e regola **Apertura**. Angoli, corsa e volumi metallici sono indicativi. Il movimento attorno allo spigolo dell'anta non riproduce il cinematismo di un produttore. **Isola** mostra il pannello senza ferramenta. Scegli la lavorazione per esaminare lo scavo cieco. Gli OBJ lavorati contengono fori e scassi. Incastro riconosce gli intagli rettangolari passanti anche rileggendo il modello. Conserva il JSON per riaprire le impostazioni.
2. In **Tavole → Tavole dei pannelli** scegli il pannello e la pagina **Fori**, oppure **Solo forature ferramenta** o **Ferramenta · fori e scassi** per stampare il fascicolo dedicato. Controlla il lato prima di tracciare. Ogni tavola guarda la faccia da lavorare. Sulle ante guarda l'interno, con U dalla costa cerniere. Su montanti e sponde misura U dal fronte. Sul retro CR e sul fondo CB misura U dal lato sinistro del cassetto visto di fronte. V parte dal basso per i pezzi verticali e dal fronte per il fondo CB. Il codice gruppo collega i fori abbinati. **CSV fori** o **CSV ferramenta** esporta l'elenco completo.
3. **Fori 1:1** prepara riscontri A4 del singolo pezzo. Stampa al 100% senza adattamento e verifica entrambe le barre di 100 mm. Segna sul pannello l'origine U/V di ogni tratto e allinea il punto pieno e le linee forti. Controlla le misure sulla tavola quotata e rimuovi la carta. Se una barra non coincide, usa solo le quote scritte.
4. Un foro sul bordo, passante o in conflitto con un altro scavo sospende tutte le forature e gli scassi della ferramenta del mobile. Lo stesso vale per scassi troppo piccoli per i binari o per ganci che toccano uno scasso. Anche gli ingombri delle guide e l'altezza delle cerniere vengono confrontati con i pannelli. Correggi gli avvisi prima di lavorare. Il controllo fra assi ortogonali usa ingombri rettangolari prudenziali. Un residuo inferiore a 2 mm attiva un avviso di progetto. Le verifiche sono geometriche, senza calcolo di tenuta, portata o stabilità. Confronta sempre le quote generiche con la scheda del modello acquistato e verifica su scarto.
5. In **Assistente → Ante e cassetti** sostituisci i prezzi di esempio per cerniera completa e coppia di guide, i tempi per foro e per scasso e il costo dei fogli di altri spessori. La stima della massa usa la densità del progetto, senza ferramenta e carico.

## Cucina e mobili su misura

### Librerie con pannelli condivisi

Apri la composizione da **Scegli mobile → Apri file**. Nei progetti con **Pannelli condivisi** trovi in questa sezione i ripiani passanti (RP) e i montanti condivisi (MP). Il generatore li conta una sola volta nella vista 3D, nella distinta, nelle tavole e nel piano di taglio. Le dimensioni del modulo singolo comprendono anche i pannelli condivisi. Per tagliare usa la distinta dell'intera composizione.

In **Scocca → Colore e finitura → Interno del vano**, scegli **Solo il vano** e tocca l’interno che vuoi dipingere. Anche su un ripiano passante ogni zona segue il suo modulo. La distinta riporta il modulo, il vano e le quote della zona. Puoi usare la gomma su un vano senza cancellare la pittura dei vicini.

**Disponi volumi** usa come quota del modulo superiore la faccia inferiore del cielo sottostante. Con una base alta 320 mm e pannelli da 18 mm la seconda fila parte a 302 mm. A parità di quota, uno spazio sinistro di 0 mm condivide il fianco con il modulo precedente. Le nicchie alte restano aperte dove i ripiani si interrompono.

Queste bozze usano il formato di composizione 2 con `sharedPanels` e casse a cielo e fondo continui, senza zoccolo. Il campo `fullTop` estende il cielo unico alla larghezza massima del mobile. I pannelli da unire devono avere la stessa sezione e finitura. Incastro ricalcola mortase e giunti sui pezzi effettivi. Le schiene interne a DOMINO possono avere un rientro e le file sulle facce opposte vengono sfalsate. Restano escluse le cave e le lavorazioni locali incompatibili con la fusione. Le composizioni in formato 1 conservano le casse indipendenti.

### Serraggio a secco

Apri **Giunti 3D → Serraggio generale**. La stessa impostazione è disponibile in **Schiena e giunti → Serraggio** nella composizione e in **Giunzioni → Serraggio** nel mobile singolo. La scelta vale per tutti i punti che seguono la regola del progetto. I tasselli di legno allineano la scocca e le schiene interne. I kit bloccano i pannelli. Nei progetti esistenti senza questa impostazione rimangono le lavorazioni precedenti.

| Scelta | Campo `fastening` | Applicazione |
| --- | --- | --- |
| M6 + eccentrici Ø15 | `mixed` | Barilotti dove c’è accesso alla testa, eccentrici con tirante negli altri punti |
| M6 + KV/MSV D8 | `mixedD8` | Stessi barilotti, connettori Festool negli altri punti |
| Solo eccentrici Ø15 | `cam34` | Eccentrici con tirante sulle coppie di pannelli |
| Solo KV/MSV D8 | `d8` | KV sugli angoli e MSV fra due elementi allineati su lati opposti dello stesso pannello |
| Solo DOMINO | `domino` | Tasselli in legno a secco e ferramenta soltanto sui giunti scelti in 3D |
| Scelta manuale | `manual` | Quantità esplicite in **Ottimizza per macchina**, senza aggiunte automatiche |

#### Partire dai soli tasselli

In **Giunti 3D** imposta **Serraggio generale → Solo DOMINO**. La scelta attiva i tasselli sulle scocche e conserva le personalizzazioni dei singoli giunti. Seleziona un punto **D** e scegli la vite a barilotto, il tirante a eccentrico, il KV o l’MSV. Per togliere la ferramenta da quel punto premi **Usa regola del progetto**. Se il tassello non è disponibile, il punto mostra **!**.

In questa modalità le quantità supplementari in **Ottimizza per macchina** restano memorizzate e sono escluse dal calcolo dei kit, delle lavorazioni e della distinta. Si riattivano passando a un’altra modalità.

#### Scelta sul singolo giunto

1. Apri **Giunti 3D** sopra il modello singolo o la composizione. Sugli schermi stretti del mobile singolo apri il menu **…**. Puoi anche fare clic sul connettore visibile o usare **Serraggio 3D** nella scheda del giunto DOMINO.
2. Scegli un punto sul mobile o usa l’elenco. Incastro evidenzia i pannelli in azzurro. Le lettere indicano **M** per la vite a barilotto M6, **E** per il tirante a eccentrico, **K** per KV D8, **S** per MSV D8 e **D** per Solo DOMINO. Il segno **+** indica un punto libero e **!** una scelta da verificare. Le opzioni disabilitate indicano il motivo.
3. Scegli **Solo DOMINO** per conservare i tasselli in legno e le relative mortase senza aggiungere ferramenta in quel punto. La scheda mostra quantità e misura dei tasselli. Se il giunto ne è privo, attiva prima i DOMINO. La scelta resta valida anche se cambi la regola generale.
4. Per un MSV controlla anche il lato opposto, indicato dal cerchio tratteggiato. Il passante occupa entrambi i punti con un solo kit. Cambiando un lato di un MSV, l’altro torna alla regola del progetto.
5. Le modifiche aggiornano subito sedi, distinta e tavole. **Vedi kit** apre il montaggio. **Annulla modifica** ripristina lo stato precedente. **Usa regola del progetto** elimina la scelta locale. Premi **Fine** per tornare al progetto e **Salva** per esportare il JSON aggiornato.

Sulle schiene con DOMINO il serraggio aggiuntivo è facoltativo. Con il segno **+** puoi scegliere la ferramenta se lo spessore e lo spazio lo consentono. La regola automatica lascia i soli tasselli su questi contatti.

Le scelte locali hanno priorità. Nelle modalità diverse da **Solo DOMINO**, Incastro colloca poi le quantità supplementari di **Ottimizza per macchina** sui contatti liberi e applica la regola del progetto ai punti rimanenti. Se modifichi i pannelli, controlla eventuali segnalazioni prima della lavorazione. Puoi rimuovere i riferimenti rimasti senza un giunto nella finestra **Giunti 3D**.

Il JSON conserva le scelte in `fastenerOverrides`, con chiavi `costa|faccia` e valori `m6`, `cam34`, `kv`, `msv`, `domino`. Nelle composizioni `joinId` identifica il modulo anche dopo uno spostamento. I codici K vengono ricalcolati. Per i passanti si conservano i riferimenti dei pannelli condivisi. Le due scelte di un MSV si salvano insieme.

#### Numero e posizione

In **Giunti 3D** seleziona il punto di contatto e apri **Numero e posizione**.
Usa **+ Aggiungi** o **×** e scegli il tipo per ciascun fissaggio. Trascina
il numero sulla linea del modello o scrivi la distanza in mm dallo zero
indicato sul tratto di contatto (fronte, sinistra o basso secondo l'asse).
Il centro di un MSV è comune ai due lati. **Applica** registra la modifica
come un solo passaggio annullabile. Una quota incompatibile blocca la conferma.

Un campo vuoto lascia automatica la singola posizione. **Quote automatiche**
ridistribuisce tutti i fissaggi mantenendo numero e tipi. Per ripristinare
anche la scelta generale torna alla scheda del giunto e seleziona **Usa regola del progetto**.
Nel progetto la lista locale contiene coppie `{key, at}` con `at` in mm
o `null` per il calcolo automatico. I progetti con un solo tipo restano validi.

#### Schemi di serraggio

In **Numero e posizione → Disposizione** l'opzione automatica conserva
i tasselli. **Aggiungi accanto ai DOMINO** cerca posti liberi vicino alle
mortase. **Sostituisci i DOMINO più vicini** elimina una coppia di mortase
per fissaggio. Con quota automatica il serraggio usa il centro liberato.

Scegli D/S/D, S/D/S o S/D/D/S, oppure scrivi una sequenza personalizzata
di 2–32 elementi con D per DOMINO e S per serraggio. La sequenza parte
dallo zero del contatto e si distribuisce fra le quote esterne originali.
Le quote manuali dei serraggi devono rispettare l'ordine scelto.
Per gli MSV seleziona un solo lato. Con uno schema o una sostituzione,
ogni MSV sostituisce anche il tassello più vicino sul lato opposto.
Controlla il conteggio in anteprima. Con **Applica anche ad altri giunti**
si copiano i tipi e le quote esplicite, mentre i valori automatici vengono
ricalcolati per ogni contatto. La conferma è unica e annullabile.
La verifica delle interferenze non certifica la portata del mobile.

#### Schemi salvati e regola generale

Da **Giunti 3D → I miei schemi** inserisci un nome e una sequenza come
`D / S / D / S / D`. Puoi anche usare **Salva schema con nome** nel dettaglio
di un giunto. Il catalogo è locale al profilo. Contiene le sequenze D/S,
senza quote e tipi fissi. Le quote manuali rimangono nel singolo giunto.

Seleziona **Schema generale del mobile** per applicare la sequenza ai contatti
strutturali con tasselli e serraggio automatico. I passanti indipendenti
vengono sfalsati. Gli MSV rimangono condivisi. Le schiene restano a scelta
locale. Dove lo schema non entra, controlla il segno **!** che indica il
ritorno al calcolo automatico. **Solo DOMINO** e **Scelta manuale** sospendono
lo schema generale senza cancellarlo.

Il file conserva nome e sequenza anche se lo schema viene rimosso dal catalogo.
Le modifiche locali prevalgono sulla regola generale. **Usa regola del progetto**
annulla la singola eccezione. **Automatico · senza schema** disattiva lo schema
generale mantenendo le eccezioni.

#### Verifiche prima della lavorazione

- La dima per l’eccentrico prevede una sede Ø15 profonda 13,7 mm a 34 mm dalla costa (+0,5/−0,3). Il passaggio Ø8 ha l’asse a 9,5 mm dalla faccia di accesso. Il preforo del tirante è Ø5 profondo 11,5 mm.
- Per le viti la bozza assume M6 × 50, barilotto centrato Ø10 × 14, passaggio Ø6,6 e svasatura Ø12 a 90°. Verifica il prodotto effettivo e la faccia di accesso.
- I [KV D8](https://www.festool.it/accessori/sistema-di-giunzione/accessori-per-connettori/sistema-di-giunzione-domino/203166---kv-d850) e [MSV D8](https://www.festool.com/accessory/joining/accessories-for-joining/domino-connectors/203167---msv-d825) usano DF 500, fresa Ø8, dima BS-KV D15 e pannelli da 18 a 28 mm. Inserisci l’arresto misurato su scarto per aggiornare i fondi indicativi in 3D.

Il calcolo parte da un serraggio per contatto strutturale e ne condivide uno per due appoggi in caso di MSV. Assume il montaggio a banco, prima di ante e cassetti, con uno spazio di accesso di 130 mm per la vite M6 e 75 mm per la chiave. Verifica su provino battute, accessi e sequenza di montaggio. Dimensiona separatamente numero dei giunti, tenuta, portata e ancoraggi.

### Generatore

### Comporre un mobile da più volumi

In **Scegli mobile** i 22 design modulari sono suddivisi fra **Armadi e scaffali**, **Moduli cucina** e **Tavoli**. Con **Progetta** definisci la composizione e scegli il modulo da regolare. All’interno di una composizione puoi anche aprire il catalogo dei moduli. **Aggiungi modulo** preleva il singolo elemento indicato. **Aggiungi tutti i moduli** mantiene le impostazioni e i piani della composizione di destinazione.

- In **Disponi volumi** assegna fila, quota e distacchi. Le casse sul retro sono ruotate di 180°. **Fondi moduli** unisce due casse compatibili a contatto nella stessa fila. Controlla nell’anteprima i pezzi e le luci. Il fianco condiviso sostituisce due fianchi e la larghezza recuperata si divide tra i vani adiacenti. Puoi ripetere la fusione fino a sei vani. Mantieni separati gli incassi e applica eventuali scorrevoli alla cassa finita.
- **Fondi la struttura** nella vista **Modello** mantiene separati i parametri dei moduli. Le casse a contatto condividono i montanti MP e, se sovrapposte sulla stessa larghezza, il ripiano RP. Le larghezze dei moduli includono entrambe la sponda comune. Confronta le misure esterne nell’anteprima. Controlla le modifiche a frontali, schiene e giunti prima di premere **Condividi pannelli**. **Annulla** ripristina l’intera composizione.
- Quando un pensile è completamente appoggiato su un modulo della stessa profondità puoi usare **Integra … senza sospensione** per togliere il sistema a parete mantenendo la quota. La fusione integra anche il ripiano. Verifica fissaggi e stabilità del mobile.
- In **Zoccolo e coprizoccolo** scegli prima l’appoggio. **Usa lo stesso zoccolo per le basi a terra** regola le basi insieme. Poi scegli la fascia CZ. Con **A filo della cassa** il telaio rientra dello spessore della fascia. Rimuovendola recuperi le misure impostate sul telaio.
- Con le sponde a terra il rivestimento è solo frontale. Su una fila continua con la stessa altezza e una traversa anteriore, **Unico con scassi** incide le sponde interne. **Diviso tra le sponde** calcola una fascia per luce. Controlla la sezione e le quote in anteprima. Con le sponde sopra il telaio puoi includere risvolti e retro. Per gli elettrodomestici verifica la dima e gli spazi liberi.
- **Apri file** carica il JSON della composizione nella vista **Modello**. **Struttura** apre l’elenco dei moduli e i controlli del generatore. Premi **Modello** per tornare alla vista d’insieme. I file con la struttura integrata richiedono un’edizione che supporti `sharedPanels.joined`.
- **Isola e piano** collega PT1 alle basi a pavimento. Regola le quattro sporgenze oppure la lunghezza e la profondità finite. Puoi aggiungere un bordo o un bancone su due fianchi con traversa. Indica i **Posti desiderati** e premi **Adatta lo sbalzo alle gambe** per liberare la profondità necessaria. Se lo spazio è già sufficiente, il piano conserva le sue dimensioni. Le zone verdi sono rettangoli liberi a frontali chiusi. Verifica in opera accessi, sostegni, sbalzi e portata. **Modifica PT1** permette di posare gli scassi. Ricontrolla le dime dopo una modifica.
- In una cassa libera **Aggiungi scorrevoli** inserisce da una a tre ante con **Listelli applicati**, **Binari incassati** o **Piste nel legno**. Nel secondo e terzo caso le fresature del cielo e del fondo si controllano anche rispetto alle mortase dello zoccolo. La corsa e la luce libera vengono calcolate separatamente. **Presa fresata** mostra le quote delle aperture passanti, dei ritorni a 45° e della gola. Per controllare un profilo apri il modulo in **Modello**, scegli un lato e poi **Sezione → Presa**. Sulle ante sporgenti usa il lato oppure il retro. Le tavole mostrano il profilo finito. Prima di lavorare il pannello verifica utensile, ingombri e presa su uno scarto dello stesso spessore.
- In **Cucine → Linea con pensili** le cinque gole sulle basi hanno raggi 2,5 e 6 mm, profondità 16 e fuga di 22. I frontali da 20 lasciano 4 mm di materiale. Prova l’accesso a mano e la tenuta del labbro. Per i ritorni a 45° verifica anche lo spazio per il sottosquadro, l’imbocco e il materiale residuo.
- In **Officina → Fresatura** apri il codice di ciascun pezzo per vedere il profilo. Scegli **Presa 1:1** per il riscontro della sezione e della sagoma, se prevista. Stampa in orizzontale al 100% e misura le due barre da 100 mm. Nel **Laboratorio** segui i rimandi tra frontale e controfrontale. Nel **Piano di lavorazione** la presa occupa una voce per utensile e pezzo. Il tempo iniziale di 5 minuti è un esempio regolabile da sostituire con quello rilevato per tutte le passate. Le schede indicano le quote finite e le frese di riferimento. Il percorso dell’utensile va definito con la guida e il materiale reali.

### Partire da moduli singoli

Scegli **Logo Incastro → Moduli cucina → Composizione cucina**. Per un progetto singolo scegli **Modulo singolo** nella stessa categoria. Nella composizione puoi partire da una base, una cassettiera, un pensile, una colonna o da **Su misura**. Per provare una composizione già pronta apri il menu del nome in alto a sinistra e scegli **Esempio di 5 moduli**, oppure importa [Cucina lineare](Esempi/Cucina%20lineare.cucina.incastro.json).

| Modello iniziale | Larghezza | Altezza cassa | Profondità cassa | Zoccolo |
| --- | ---: | ---: | ---: | ---: |
| Base | 600 | 720 | 560 | 120 |
| Cassettiera | 600 | 720 | 560 | 120 |
| Pensile | 600 | 720 | 320 | 0 |
| Colonna | 600 | 2040 | 560 | 120 |
| Base H 800 | 600 | 800 | 600 | 80 |
| Pensile H 800 | 600 | 800 | 370 | 0 |
| Colonna H 2000 | 600 | 2000 | 600 | 80 |
| Colonna H 2200 | 600 | 2200 | 600 | 80 |
| Su misura | 900 | 900 | 400 | 0 |
| Base lavello o cottura | 800 | 720 | 560 | 120 |
| Base forno | 600 | 720 | 560 | 120 |
| Colonna forno | 600 | 2040 | 580 | 120 |
| Colonna frigo | 600 | 1811 | 580 | 120 |
| Vano lavastoviglie | 600 | 720 | 560 | 120 |
| Pensile cappa | 600 | 720 | 390 | 0 |

Con **Configura incasso** imposti articolo, ingombri e frontali. **Piano di lavoro** crea il grezzo e permette di trascinare le sagome o digitare le quote. La dima resta provvisoria finché la confermi. Apri dal logo **Esempio cucina con incassi** o **Variante con interferenze** per confrontare i movimenti.

[Progetto con incassi](Esempi/Cucina%20con%20incassi.cucina.incastro.json) · [Tagli](Esempi/Cucina%20con%20incassi%20-%20Tagli.html) · [Tavole](Esempi/Cucina%20con%20incassi%20-%20Tavole.html) · [Rilievo](Esempi/Cucina%20con%20incassi%20-%20Rilievo.html) · [Programma di lavoro](Esempi/Cucina%20con%20incassi%20-%20Lavorazioni.html)

[Vedi una composizione di cinque moduli](Cucina.png)

Le misure in mm sono riferimenti modificabili. Per la prima famiglia ho preso a riferimento le modularità e profondità illustrate da [Arredo3](https://pim.arredo3.it/allegati-email/arredo3/NL_prodotto_Arredo3_GENNAIO/Ante_maxi_Arredo3.pdf#page=2). La seconda riprende formati nominali di [basi](https://www.ikea.com/it/it/p/metod-mobile-base-bianco-50205626/), [pensili](https://www.ikea.com/it/it/p/metod-pensile-bianco-80205540/) e [colonne](https://www.ikea.com/it/it/p/metod-mobile-alto-bianco-60212565/) in commercio. I dettagli costruttivi, i valori iniziali per zoccoli, spessori e fughe e le larghezze rapide sono scelte di progetto di Incastro. Verifica sul posto le misure, le aperture e l’eventuale ferramenta. Non è prevista compatibilità automatica con sistemi di un produttore.

- Con **Cassa** la profondità comprende la schiena e termina sul fronte della struttura. L’altezza parte dalla sommità dello zoccolo. Per esempio, con una cassa alta 720 e profonda 560, uno zoccolo da 120 e un’anta da 18, l’ingombro è alto 840 e profondo 578 con anta sovrapposta o 560 con anta a filo.
- Con **Ingombro** le misure comprendono anche zoccolo e ante. Se cambi spessore o togli le ante, la cassa si adatta per conservare le quote esterne.
- Ogni fila procede da sinistra. La posizione dei dorsi dipende dal distacco impostato in **Disponi volumi**. **Spazio a sinistra** inserisce un vuoto prima del singolo modulo nella sua fila. **Base dei pensili** imposta la quota comune da terra. Se una colonna interferisce con un pensile, lascia il vuoto necessario nella fila alta. Il controllo confronta gli ingombri rettangolari ad ante chiuse. Le verifiche della parete, delle attaccaglie, delle aperture e degli impianti restano a carico del progettista.
- Seleziona il mobile nel 3D o nella tabella. Con **Apri M01 in Modello** trasferisci il modulo attivo all’editor. Finite le modifiche, torna in **Cucina** e scegli **Aggiorna da Modello**. **Aggiungi modulo** permette anche di inserire il singolo mobile già aperto. Le due aree mantengono salvataggi e cronologie distinti. Prima di sostituire un progetto usa **Salva** per conservarne una copia.
- In **Cucina** il comando **Salva** scrive un file `.cucina.incastro.json` con tutti i moduli. Aprilo con la cartella. Puoi creare fino a 24 moduli e modificare le misure di ogni cassa. Il file comprende i piani, i relativi scassi, i rialzi e il coprizoccolo eventualmente inseriti. Per gli incassi e gli agganci consulta le specifiche del prodotto reale.
- Nel **Taglio congiunto** scegli il formato standard e la sega. Per gli articoli Shop vale il formato della scheda. I pezzi con materiale, articolo, variante e spessore corrispondenti possono condividere i fogli. Il prefisso M01, M02 e così via distingue i pannelli. Le file G1, G2 ripartono per ogni modulo. **Stampa tagli** comprende la distinta e le passate. **Tavole HTML** crea il fascicolo per pannello. **OBJ** esporta l’intera composizione con le lavorazioni disponibili. Per proseguire la modellazione conserva il JSON.

La [cucina di esempio](Esempi/Cucina%20lineare.cucina.incastro.json) misura 2000 × 2160 × 578 mm. Con le impostazioni salvate ha 54 pannelli, 104 tasselli e [54 tavole](Esempi/Tavole%20cucina.html). Il piano usa 6 fogli da 18 mm e 2 da 6 mm nel formato 2500 × 1250. Pianificando ogni modulo separatamente servirebbero 13 fogli prima di riutilizzare i ritagli tra moduli.

## Tavole di officina e riscontri

![Tavola del fianco sinistro con riferimenti per DOMINO e OF 1400](Tavole.png)

Apri **Tavole → Tavole dei pannelli** oppure scegli **Tavola** dalla distinta o da un giunto. Stampa tutti i pannelli, soltanto quelli lavorati o il singolo pezzo. **Fascicolo HTML** conserva le pagine su disco. Puoi aprirlo e stamparlo su un altro computer senza Incastro. **SVG** salva solo il disegno visibile.

1. Controlla codice, faccia e numero di pagina. La vista principale dispone il lato A da sinistra verso destra. Il punto pieno marca lo zero. Il tratto forte indica il bordo da cui parte B. Sui pannelli lavorati B si misura sempre dal bordo anteriore del singolo pezzo.
2. Leggi **A** sulla faccia dal basso di un montante o dal bordo sinistro di un piano. Sulla costa **C** misura l’asse attraverso lo spessore, da sinistra sul montante e dal basso sul piano. Le quote si riferiscono al singolo pezzo con il mobile visto di fronte. I disegni delle coste mantengono il fronte a sinistra. I due versi di un divisorio sono su pagine distinte.
3. Ogni riga **G** corrisponde al giunto nella scheda Giunti. La colonna **Con** indica la controparte. I centri B sono misure assolute. In **Apertura** due valori indicano la lunghezza della prima mortasa e delle successive. Distingui la profondità effettiva dalla battuta della DF 500, soprattutto con la fresa corta da 4. Se il piano DOMINO è sospeso, risolvi l’avviso prima della tracciatura.
4. Il dettaglio della OF 1400 riporta larghezza e profondità della scanalatura passante, lembo dal retro, limiti dal fronte, lunghezza e materiale residuo. Le viste delle tavole ordinarie sono fuori scala. Usa i valori scritti e verifica su uno scarto.

In **Officina → Giunti DOMINO → Regolazioni e tracciatura** scegli la ripartizione degli affondi e i riferimenti disponibili. Per ogni fila la tavola indica come appoggiare la macchina, regolare il pianetto, scegliere la larghezza e posizionarsi sui centri. In costa la preselezione della DF 500 si legge come spessore equivalente, quella della DF 700 come distanza dal centro della fresa al pianetto. In faccia il regolo si quota dalla suola, a 10 mm dall’asse sulla DF 500 e a 15 mm sulla DF 700. Una battuta è indicata solo quando coincide con il centro già quotato. [Manuale Festool DOMINO, §§ 1.4 e 4.9](https://www.festool.it/-/media/tts/fcp/festool/knowledge/downloads-page/download-brochures/manual_domino/versions/festool-domino-manuale-aprile-2016-it-ch-it.pdf)

**Strisce 1:1** prepara riscontri per DOMINO e scanalature del pezzo selezionato. Per guide e cerniere usa [Fori 1:1](#controllo-e-stampa). Stampa in A4 orizzontale al 100%, senza intestazioni, piè di pagina o adattamento. Misura su carta la barra da 100 mm e il quadrato da 10 × 10 mm. Se la misura non coincide, usa le quote numeriche. Mantieni il fronte a sinistra, allinea i crocini di uguale quota B e riporta l’asse A o C dal bordo indicato. I tratti consecutivi si sovrappongono di 40 mm. Il grigio ripete segni del tratto vicino. Verifica le misure sul pannello e rimuovi la carta prima della lavorazione.

Per la [libreria DOMINO](Esempi/Libreria%20DOMINO.incastro.json) sono già pronti il [fascicolo di 19 pagine](Esempi/Tavole%20libreria.html) e le [strisce di F1](Esempi/Riscontri%20F1.html). I 17 pannelli richiedono due pagine supplementari per i versi dei divisori.

## Ispezione 3D

[Dettaglio di una mortasa](Mortasa.png) · [Sezione attraverso i tasselli](Sezione.png) · [Tasselli in trasparenza](Trasparenza.png)

In **Modello** seleziona un pannello e scegli **Isola**. In **Tavole → Tavole dei pannelli** usa **Pezzo 3D**. Le viste del diritto, del verso e delle due testate seguono il pannello. Seleziona una mortasa dal menu per inquadrarla e apri la tavola corrispondente. Usa la vista tecnica per togliere la texture.

Il clic destro su **Fronte**, **Lato sx** o **Alto** richiama rispettivamente **Retro**, **Lato dx** o **Basso**. Da tastiera usa **Maiusc + Spazio**. Un clic normale ripristina la vista principale.

**Sezione e profondità** prende come riferimento la vista attiva quando apri lo strumento. In vista libera parte dal fronte della cassa, dietro le eventuali ante sporgenti. Dalle altre viste la profondità si misura verso l’interno dal lato scelto. Trascina il cursore, inserisci una quota o scegli una lavorazione. Ruota il modello o richiama il 3D per osservare il taglio da un altro angolo. Il piano rimane ancorato al mobile. Per cambiare lato di partenza chiudi lo strumento e riaprilo dalla vista desiderata. Il motore usa Three.js e WebGL 2. Senza WebGL restano disponibili prospetti, tavole vettoriali, calcoli e piani di taglio.

## Mortase e tasselli DOMINO in 3D

Apri **Officina → Giunti DOMINO**. Per una prima prova premi il logo in alto a sinistra e poi **Libreria DOMINO**. Puoi anche aprire il [progetto di esempio](Esempi/Libreria%20DOMINO.incastro.json) per usare esattamente le impostazioni della prova. L’esempio nel menu conserva le frese selezionate e le preferenze del laboratorio.

1. In **Frese disponibili** lascia attivi solo i diametri che hai. All’avvio sono tutti attivi per simulare le alternative. Il programma non conosce il corredo della tua DF 500 Q-Plus.
2. Inserisci lo spessore reale del corpo, la densità e il carico utile generale. Con **Carichi singoli** assegna un valore a ciascun ripiano, numerato dal basso nel suo vano. Il campo vuoto eredita il valore generale. Con zero resta il solo peso proprio. **Analisi** e **Assistente** usano i medesimi dati. Dividendo un vano nell’assistente, ciascuna metà riceve il carico intero del ripiano originale.
3. Con **Automatica** la scelta segue ogni modifica. **Manuale** fissa formato e quantità dei giunti della scocca, da 2 a 12 per estremità. Le quattro file della schiena S1 con DOMINO restano automatiche. I progetti precedenti si aprono con la loro tracciatura manuale 5 × 30. Puoi confrontarla con il suggerimento e passare all’automatico. Il comando **Annulla** ripristina i dati precedenti.
4. Scegli il giunto nel menu o in **Tracciatura**, poi un centro. **Aperto** ruota i due campioni per mostrare gli imbocchi. **In asse** separa le parti lungo l’inserimento. **Unito** mostra la posizione in trasparenza. **Sezione** quota i due affondi e il fondo residuo ed è disponibile anche senza WebGL. Il dettaglio isola una singola coppia e orienta la costa a sinistra. Leggi il riferimento della fila sul disegno. Le file di S1 si misurano da sinistra o dal basso. Se i pannelli hanno origini diverse, usa la quota della costa o della faccia corrispondente.
5. In **Nel mobile 3D** il tassello scelto è arancione e gli altri sono verdi. Selezionane uno per tornare al relativo dettaglio. Nel modello puoi attivare la trasparenza con l’icona del giunto oppure separare i pannelli con l’icona degli strati.
6. **Mortase CSV** esporta una riga per ciascuna lavorazione con codice comune alle due metà, lato, asse, centro, apertura, profondità, tacca, materiale residuo e ipotesi di carico. **Stampa progetto** usa le stesse coordinate. Nei due file **OBJ con mortase** e **OBJ con tasselli** le cavità sono scavate nelle superfici dei pannelli. Il secondo include anche i tasselli come oggetti separati. Per modificare carichi e parametri salva il progetto JSON.

### Come leggere la proposta

I formati e gli affondi sono nominali in millimetri. La tabella mostra gli intervalli ammessi dalla regola di Incastro con asse centrato. Lo spessore minimo in tabella è una scelta di progetto. Non è una portata del sistema né una prescrizione universale del produttore.

| Tassello | Spessore da | Profondità in costa | Profondità in faccia | Apertura stretta |
| --- | ---: | ---: | ---: | ---: |
| 4 × 20 | 13 | 10 | 10 | 17 × 4 |
| 5 × 30 | 18 | 15 | 15 | 18 × 5 |
| 6 × 40 | 18 | 25 sotto 23, poi 20 | 15 sotto 23, poi 20 | 19 × 6 |
| 8 × 40 | 24 | 20 | 20 | 21 × 8 |
| 8 × 50 | 28 | 25 | 25 | 21 × 8 |
| 10 × 50 | 30 | 25 | 25 | 23 × 10 |

- **Misura**. Per le mortase cieche si sceglie il maggiore dei formati compatibili con le frese attive. Il diametro deve rientrare in un terzo dello spessore, con almeno un diametro di materiale per lato in costa e almeno 3 mm sotto la mortasa in faccia. Sotto mezza fascia di carico su un ripiano si scende di un formato se resta disponibile almeno un 5 × 30. Le sagome riproducono l’ingombro nominale dell’accoppiamento, senza nervature, smussi, compressione, tolleranze di produzione o colla.
- **Quantità**. Per i giunti della cassa si parte da due tasselli per fila. Sulle fasce strette dello zoccolo e sulle coste corte di tavoli e volumi il calcolo può proporre un unico centro, se rimane spazio per la mortasa. Verifica il fissaggio previsto. Si considera il maggiore tra il conteggio per interasse e quello per carico. L’interasse massimo iniziale è 260 mm. Vale una fascia iniziale di 30 kg per ripiano, incluso il peso del pannello. Oltre la prima fascia, ogni ulteriore fascia iniziata aggiunge un tassello su ciascuna estremità. Puoi cambiare questi due criteri in **Giunti**. Sono ipotesi di pianificazione interne all’app. Non assegnano una resistenza a un tassello.
- **Posizione**. Quote al decimo dal fronte, dal basso o da sinistra, secondo il verso di ciascuna fila. Il margine iniziale è 50 mm da ciascun limite utile. Il retro tiene conto della scanalatura e dell’eventuale distacco. Incastro protegge almeno due diametri netti tra le asole della fila e verso le estremità. L’interasse minimo è il maggiore fra 40 mm e la larghezza massima dell’asola aumentata di due diametri. Due file contrapposte sullo stesso divisorio vengono sfalsate quando il loro dislivello è inferiore al maggiore fra 15 mm e due volte e mezzo il diametro maggiore. Si usa il maggiore dei due conteggi. Le estremità destra e sinistra di un ripiano possono così avere riferimenti diversi.
- **Riferimento**. Con asse centrato si usa metà dello spessore. Con asse a 10 mm, il lato basso di un piano corrisponde al lato sinistro di un montante, il lato alto al destro. Le coordinate sono riferite al mobile visto di fronte. Sui pannelli riceventi le quote sono locali al singolo pezzo, dal basso sui montanti e da sinistra sui piani. Il [manuale supplementare della DF 500 Q, p. 17](https://www.festoolusa.com/-/media/tts/fcp/festool-usa/downloads/manuals/domino_df_500_supplemental.pdf#page=17) illustra il riferimento fisso di 10 mm. Verifica su entrambi i pezzi quale faccia appoggia, soprattutto fuori dallo spessore di 20 mm.
- **Gioco**. La prima mortasa è precisa. Puoi allungare le successive in faccia di 6 o 10 mm in totale. Le asole in costa restano precise. Il controllo di spazio comprende questo ingombro. Se una fila non entra, la tracciatura viene sospesa per l’intero mobile. Le eventuali correzioni proposte vengono prima ricalcolate sul progetto completo. Non cambiano carichi, frese attive o dimensioni del mobile.
- **Forze**. Sui soli ripiani fissi il calcolo del giunto usa metà di `(kg utili + kg del pannello) × 9,80665` per estremità. La media per tassello divide questa reazione per il numero di tasselli su quel lato. La distribuzione uniforme tra i fissaggi è un’ipotesi. La trave è semplicemente appoggiata e il carico esterno è uniforme o centrato, come in Analisi. Per i collegamenti di cielo, fondo, fianchi e divisori la proposta è geometrica. I ripiani mobili contribuiscono a freccia e reazioni sugli appoggi, senza mortase. Le ante sono escluse dalla tracciatura. Le file di S1 richiedono la scelta esplicita di una [schiena con DOMINO](docs/PERCORSO.md#nodo-posteriore). Lo zoccolo ha un’opzione separata. Le mortase passanti sono ammesse solo sulla schiena esterna con DOMINO.
- **Costi**. In **Assistente → Tasselli e frese DOMINO** è possibile inserire prezzi per formato. Zero eredita il prezzo generale. Un cambio fresa richiede inizialmente tre minuti ipotetici. Si raggruppano le lavorazioni per diametro e si contano due mortase per tassello. La fresatura non cambia il rettangolo da tagliare.

**Esempio verificato.** La [libreria da 19 mm](Esempi/Libreria%20DOMINO.incastro.json) con schiena in cava ha 17 pannelli e sei ripiani. Con i parametri salvati genera 24 giunti, 8 tasselli da 5 × 30 e 42 da 6 × 40, per 100 mortase, incluse le otto mortase dello zoccolo. Sul giunto G13, ripiano R2.1 e divisorio D1, i centri sono a 90, 190,4 e 290,7 mm dal fronte. La fila sul lato opposto è sfalsata. Il tassello centrale ha affondi di 25 e 15 mm, con 4 mm residui. [Dettaglio del giunto](DOMINO.png) · [Posizione nel mobile](Trasparenza.png) · [Assieme 3D](Esempi/Libreria%20DOMINO.obj) · [Tracciatura delle 92 mortase](Esempi/Tracciatura%20DOMINO.csv).

### Riscontri e limiti di lavorazione

Festool descrive la [gamma DOMINO DF 500](https://www.festool.it/prodotti/sistema-di-giunzioni-domino), le [larghezze di fresatura](https://www.festool.it/-/media/tts/fcp/festool/knowledge/downloads-page/download-brochures/manual_domino/versions/festool-domino-manuale-aprile-2016-it-ch-it.pdf#page=19) e il [caso del 6 × 40 su pannello da 19 mm](https://www.festool.it/conoscenza/esempi-di-applicazione/giunzioni-di-pannelli-in-legno). Per il **4 × 20** serve la [fresa speciale corta D 4-NL 11](https://www.festoolusa.com/-/media/tts/fcp/festool-usa/_archive/finalbook.pdf#page=19). La tacca 20 corrisponde a 10 mm di profondità effettiva con quella fresa. Le [indicazioni su spessore e distanze](https://www.festoolusa.com/-/media/tts/fcp/festool-usa/downloads/manuals/domino_df_500_supplemental.pdf#page=10) vanno adattate al materiale.

Prima della lavorazione controlla il manuale della tua versione, la fresa montata, le battute, lo spessore misurato e l’accessibilità. Prova su uno scarto dello stesso materiale e verifica il montaggio a secco. La regola automatica non certifica la portata. Non modella le proprietà di adesivo e supporto, flessione del giunto, cedimenti locali, strappo, urti, carichi eccentrici, durata, fissaggi a parete o ribaltamento.


## Schiene miste e giunte sugli appoggi

In **Progetto → Schiena** puoi coprire tutto il retro oppure scegliere **Smart · scegli i vani**. Lavora con ripiani fissi. Ogni casella appartiene al massimo a un gruppo. Le caselle senza gruppo rimangono aperte. **Armadio misto** assegna la fila bassa a un gruppo DOMINO e tutte le altre a un gruppo in scanalatura. Modifica ogni gruppo in modo indipendente. Il formato utile del foglio, la vena e i sostegni disponibili determinano le divisioni possibili. Se manca un appoggio la segnalazione resta aperta.

Prova l’[armadio con giunte sui ripiani](Esempi/Armadio%20con%20giunte%20sui%20ripiani.incastro.json). Nella [guida alle schiene miste](docs/PERCORSO.md#schiene-miste) trovi anche una prova di collisione con il confronto in sezione, le quote locali e i limiti della verifica.

## Schiena in scanalatura con la OF 1400

Per una prova immediata premi il logo e scegli **Libreria OF 1400**. Per modificare il tuo progetto vai direttamente in **Fresatura → Schiena → In scanalatura**. I progetti della prima versione mantengono il montaggio originale. Puoi anche scegliere una schiena applicata o nessuna schiena.

- **Lembo sul retro** misura dal retro del pannello al bordo più vicino della cava. Le quattro scanalature sono passanti sulle facce interne. Le estremità rimangono visibili sui bordi dei pannelli continui. La scheda di stampa indica quali sono.
- **Gioco spessore** si somma allo spessore reale della schiena e determina la larghezza della cava. **Ø taglio fresa** è il diametro di taglio effettivo, distinto dal gambo. Se la fresa supera la larghezza della cava il programma rifiuta la scelta. Puoi modificare questi parametri anche prima di attivare la lavorazione.
- **Profondità cava** indica quanto si entra nella faccia di ciascun pannello. Per la larghezza della schiena parti dalla luce interna del corpo, aggiungi due volte la profondità della cava e sottrai una volta il **gioco formato**. Ripeti per l’altezza. Il disegno mostra la schiena centrata.
- **Distacco ripiani** lascia spazio tra il bordo posteriore dei ripiani o divisori e il bordo anteriore della cava. Il programma ricalcola il corpo, i traversi dello zoccolo, la schiena, i ripiani, i divisori e i centri DOMINO. Per ogni giunto il margine posteriore viene riservato rispetto al limite utile, prima della cava.
- Controlla la sezione in **Fresatura**, osserva i pannelli separati con **Esploso 3D** e seleziona **Vedi taglio** per raggiungere S1. La distinta CSV riporta anche faccia e quote delle scanalature. La stampa comprende una scheda OF 1400. Le misure descrivono la lavorazione finita. Verifica il giunto su scarto e a secco prima di chiudere l’ultimo lato. Per la macchina segui il manuale della tua versione e la [guida Festool alle scanalature](https://www.festool.it/conoscenza/esempi-di-applicazione/fresatura-di-scanalature).

### Esempio in millimetri

Nella libreria OF 1400 da 1160 × 1040 × 306 con zoccolo da 60, fondo a tutta larghezza e cielo tra le spalle, lo spessore del corpo è 20. Con schiena da 6, cava da 6,3 × 8, lembo da 12, gioco formato di 1 e distacco di 1 si ottengono queste quote.

| Pezzo | Larghezza o altezza × profondità | Spessore |
|---|---:|---:|
| Fondo B1 | 1160 × 306 | 20 |
| Cielo C1 | 1120 × 306 | 20 |
| Fianchi F1 e F2 | 960 × 306 | 20 |
| Divisori D1 e D2 | 940 × 286,7 | 20 |
| Cinque ripiani fissi | 360 × 286,7 | 20 |

S1 misura **1135 × 955 × 6 mm**. I bordi della cava sono a 12 e 18,3 mm dal retro. La presa centrata è di 7,5 mm per lato. Questi sono valori dimostrativi, da adattare al pannello misurato.

## Analisi e montaggio

In **Analisi → Confronto dei montaggi** il fondo e il cielo si scelgono separatamente. Un piano **tra i fianchi** appoggia la propria costa sulla faccia interna delle spalle. Con il piano **a tutta larghezza** è la costa della spalla a incontrare la faccia del piano. Ogni riga mostra le dimensioni dei fianchi, i fogli necessari e i tagli esclusi i rifili. **Applica** aggiorna anche lo schema DOMINO. Le alternative possono richiedere lo stesso numero di tagli.

Per la **flessione dei ripiani** inserisci la massa utile su ciascun ripiano, la distribuzione, la densità del pannello e il modulo elastico a flessione nella direzione della luce. I valori iniziali di 20 kg, 650 kg/m³, 6000 MPa e l’obiettivo di 2 mm sono ipotesi modificabili. Non sono dati certificati della finitura scelta. Il confronto con 3 mm di spessore aggiuntivo è una simulazione separata, priva di effetti sulla distinta.

La stima usa il modello elastico lineare di una trave su due appoggi, anche per i ripiani fissi. La luce approssimata è la lunghezza del ripiano. Con sezione rettangolare di profondità B e spessore t, il momento d’inerzia è B·t³/12. Il peso proprio è sempre distribuito. Al contributo del peso proprio si aggiunge quello del carico scelto, uniforme o al centro. Vedi le [tabelle di flessione dell’Università dell’Illinois](https://courses.grainger.illinois.edu/tam251/fa2017/BeamDeflectionTables.pdf#page=2).

La stima non stabilisce la portata e non considera lo scorrimento nel tempo, la resistenza dei giunti o l’ancoraggio. Le note su appoggi, controventatura e materiale residuo aiutano a individuare aspetti da controllare. Per approfondire la deformazione dell’insieme valuta [FreeCAD FEM con CalculiX](https://www.freecad.org/news/getting-started-with-fem/), specificando materiali, vincoli, contatti e carichi. Verifica separatamente il [rischio di ribaltamento](https://www.cpsc.gov/s3fs-public/AnchorIt_TipCard_Pub250_05_2019en.pdf).

## Assistente costruttivo

Apri **Verifiche → Assistente**. Su uno schermo piccolo usa **Parametri** per la colonna di sinistra. Imposta la priorità, poi apri **Prezzi di laboratorio**, **Tempi di lavoro**, **Taglio e recupero** e **Carico e materiale**. I numeri iniziali servono per provare il calcolo. Sostituiscili con le tue tariffe, lo spessore misurato, la scheda del pannello e i tempi delle tue lavorazioni. Dati e preferenze restano nel JSON del progetto. Quando scegli un altro modello vengono mantenuti tariffe, tempi e dati delle seghe. Ricontrolla il prezzo del materiale se cambi spessore, finitura o formato.

Per ogni variante Incastro ricostruisce i pezzi, le luci dei vani, le cave, i giunti e il piano di taglio. Puoi confrontare quattro combinazioni di cielo e fondo, schiena applicata o in cava, due spessori e tre modi di usare le seghe. Se il corpo è aperto puoi valutare anche l’aggiunta di una schiena. La variante con **Divisorio aggiuntivo** divide il vano più largo che contiene ripiani, senza cassetti e con zero o due ante. Conserva i livelli e il numero totale di ante. Ciascuna metà riceve l’intero carico specificato per ripiano. L’ingombro esterno resta costante, mentre luce e profondità utili possono cambiare.

| Priorità | Come viene confrontata |
|---|---|
| Rigidezza | Minore freccia elastica iniziale del ripiano più deformato. I dettagli riportano anche le reazioni sui montanti, gli appoggi e i controlli costruttivi. |
| Costo | Fogli interi per spessore, tasselli, guide, cerniere, fissaggi della schiena applicata, extra e minuti alla tariffa oraria. A parità di spessore prevale il prezzo del foglio del corpo. |
| Meno sfrido | Somma di solchi, rifili e ritagli con almeno un lato sotto la soglia. Gli avanzi recuperabili sono riportati a parte e non scontati dal prezzo d’acquisto. |
| Facilità | Minuti per utensile, preparazioni e cambi di sega, quattro rifili per foglio quando attivi, tagli, due mortase per tassello, cave, fori, montaggio, posa e levigatura. Inserisci per ogni cava il tempo di tutte le passate necessarie. |
| Equilibrio | Media delle differenze rispetto al minimo per i soli criteri che variano. Costo, scarto e minuti sono divisi per il massimo osservato. Per la freccia il riferimento è il tuo obiettivo. |

Le priorità singole scelgono il minimo del relativo indicatore. In caso di parità contano equilibrio, costo, tempo, appoggio dei fianchi e numero di modifiche. **Più efficienti** conserva le soluzioni che nessun’altra migliora su un criterio senza peggiorarne un altro. A parità di dati possono esserci più montaggi equivalenti. In assenza di ripiani il confronto omette la freccia.

- **Esamina** mostra differenze dal mobile attuale, luci, appoggi, conto economico, avanzi e operazioni. Prima di scegliere, includi negli extra la ferramenta e le lavorazioni non conteggiate. Imposta a zero il tempo ETS se non prevedi levigatura.
- **Con avvisi** raccoglie le alternative da verificare e quelle escluse. Se nessuna supera i controlli l’assistente non propone un vincitore. Le quote geometricamente valide restano esplorabili con **Applica con avvisi**. Un pezzo fuori foglio o uno schema di mortase non calcolabile impediscono di confrontare costi parziali.
- **Applica soluzione** aggiorna il mobile e tutti i piani. Usa **⌘ Z** per annullare. Con lo spessore alternativo si scambiano anche i due prezzi. Il CSV riporta tutte le alternative, inclusi gli avvisi. L’icona di stampa confronta la proposta con la versione attuale. Nei dettagli stampa la variante selezionata.

### Un caso da provare

Apri [Ripiani lunghi.incastro.json](Esempi/Ripiani%20lunghi.incastro.json) con l’icona della cartella. In **Assistente** confronta il vano da 1140 mm con due vani da 560 mm separati da un divisorio di 20 mm. Con le ipotesi salvate, a 24 kg per ripiano la freccia massima stimata passa da 3,863 a 0,416 mm. Il costo indicativo sale da 269,28 a 289,84 CHF e il lavoro da 125 a 168,2 minuti. [Guarda il confronto](Assistente.png).

### Appoggi e limiti strutturali

In **Analisi** e nei dettagli di ciascuna variante, ogni ripiano trasferisce metà del peso proprio e del carico simmetrico a ciascuna estremità. Le forze in newton sommano i ripiani che insistono sullo stesso montante. Il calcolo segue l’equilibrio di una [trave semplicemente appoggiata](https://people.duke.edu/~hpgavin/egr201/CourseNotes/BeamAnalysisTables-AISC.pdf#page=5). Esclude i carichi del resto del mobile e qualsiasi ripartizione sulla schiena. Le aree in mm² sono le sovrapposizioni nominali delle superfici di appoggio, sottratte le aperture delle cave. Una superficie di contatto positiva non dimostra la tenuta. Senza zoccolo il supporto esterno resta da definire.

## Riconoscimento di pannelli e giunzioni

Per una prova immediata premi il logo e apri **Scambio 3D → Prova riconoscimento**. Incastro genera un OBJ del mobile corrente e lo rilegge in memoria. **OBJ senza mortase** salva i solidi in millimetri, con Y verticale e fronte verso +Z, incluse le scanalature modellate. Questo formato facilita la ricostruzione parametrica. **OBJ con mortase** e **OBJ con tasselli** includono anche le lavorazioni DOMINO. Nella scheda Giunti, **Verifica le asole** rilegge il modello lavorato in memoria. Per conservare il progetto con quote parametriche, lavorazioni previste, prezzi e impostazioni usa **Salva**.

1. Con la cartella apri un **GLB 2.0 autonomo e non compresso**, un **OBJ** con facce o uno **STL** binario o ASCII. Verifica l’unità, la verticale Y o Z e il fronte. **Raddrizza** compensa la rotazione comune delle pareti nel piano orizzontale quando emerge una direzione dominante. Usa **Scambia L e P** o **Inverti fronte** per completare l’orientamento. Le dimensioni comprendono anche accessori e superfici escluse.
2. In **Pannelli** seleziona una riga o un pezzo nella vista e premi **Isola**. A, B e spessore descrivono il rettangolo grezzo. Controlla ogni pezzo e assegna la vena su A, su B, libera o escludilo dal piano. La vena e il materiale sono ipotesi del progetto. I nomi esterni e le texture non vengono usati per identificare i pezzi.
3. In **Giunzioni** seleziona la coppia. Il primo pezzo è verde, il secondo ocra. Il pulsante con i tre strati separa i pezzi nella sola anteprima. La sezione riporta le quote degli scavi. Un accostamento costa–faccia può indicare un angolo o un innesto a T. Vengono distinti anche contatto fra facce o coste, giochi, battute e interferenze. I giochi vengono elencati fino alla soglia scelta, da 0 a 2 mm. Una sovrapposizione richiede uno scavo realmente compatibile.
4. Con **CSV pannelli** e **CSV giunzioni** salva anche le quote di riferimento. Nell’importazione l’origine comune è l’angolo inferiore sinistro posteriore dell’ingombro e Z aumenta verso il fronte. I centri degli scavi sono riferiti ai bordi locali di ciascun pezzo. I codici sono assegnati dalla geometria. P01, P02 e simili indicano grezzi privi di un ruolo parametrico certo.
5. La scheda **Taglio** calcola il piano dei soli grezzi inclusi, con materiale, formato, rifilo e sega del progetto attivo. Puoi scaricare il foglio SVG, la sequenza CSV o stampare distinta e tavole. La mappa dei pezzi è nel CSV pannelli. Prima di tagliare risolvi le interferenze e controlla tutti gli elementi rimasti fuori dall’analisi. In un modello parziale il fascicolo riguarda solo i pannelli riconosciuti e inclusi.
6. **Ricostruisci mobile** compare quando una scocca rigenerata da Incastro riproduce tutti i pannelli, le loro posizioni e le eventuali quattro cave. Il confronto usa una tolleranza numerica di 0,012 mm per dimensione e origine. Controlla il materiale e l’orientamento della vena. I ripiani a misura sono trattati come fissi, quelli con gioco di 1 mm per lato come mobili. La tracciatura DOMINO resta disattivata salvo scelta esplicita. **Applica le tre misure** trasferisce il solo ingombro al progetto corrente. Sono entrambe modifiche annullabili.

### Cosa è effettivamente osservabile

- [Libreria con scanalature.obj](Esempi/Libreria%20con%20scanalature.obj) contiene 16 solidi, quattro inserimenti in cava e 26 altri contatti. Il numero di contatti include anche zoccolo e appoggi e differisce dal numero di giunti strutturali proposti per la DF 500. [Guarda una sezione](Riconoscimento.png).
- [Giunto con asole.obj](Esempi/Giunto%20con%20asole.obj) contiene un ripiano e una spalla con due asole modellate e allineate. Le profondità dimostrative descrivono il file e non sono regolazioni della macchina. Il lettore cerca corrispondenze delle aperture e dei centri entro 0,02 mm. Rileva anche asole dello stesso diametro con un incremento longitudinale di 6 o 10 mm, indicando la differenza. La sola forma non identifica marca, tassello, adesivo o sistema di fissaggio. Una vite o una mortasa invisibile nella geometria resta indeterminata.
- [Libreria DOMINO.obj](Esempi/Libreria%20DOMINO.obj) ricostruisce visivamente 17 pannelli lavorati, 20 accoppiamenti con asole, quattro inserimenti in cava e 46 tasselli. Per individuare il tassello, il programma verifica un prisma oblungo chiuso, con sezione, posizione e lunghezza compatibili con entrambe le mortase. Non basta il nome del solido. Isolando e separando i due pannelli si vedono i tasselli tra le due file. Un modello commerciale con nervature o smussi può non superare questo controllo. La distinta dei grezzi non comprende i tasselli.

**Limiti**. L’anteprima legge fino a 32 MiB e 500.000 triangoli. Il riconoscimento gestisce fino a 120.000 triangoli e 300 pannelli. Cerca solidi rettangolari chiusi con assi comuni, spessore distinguibile da 0,5 a 100 mm e lavorazioni semplici a sezione costante. Quando possibile separa i pezzi anche da una singola mesh. Esporta un solido per pannello e mantieni le superfici di contatto. Una fusione booleana, una scansione aperta, pannelli inclinati fra loro, biselli, bordi curvi o scavi complessi possono impedire il riconoscimento. Gli scavi diversi dalle quattro cave standard possono essere esaminati ed esportati senza ricostruire la scocca. I file STEP, IGES, SKP e BLEND richiedono una conversione preliminare. Le risorse esterne di OBJ, comprese MTL e texture, non vengono aperte. Tutti i calcoli sono locali.

## Verifica con la libreria di esempio

Con le impostazioni iniziali il mobile misura 1160 × 1040 × 306 mm. I tre vani hanno una luce di 360 mm. Lo zoccolo è alto 60 mm. Sottratta la schiena da 6 mm, il corpo è profondo 300 mm. I cinque ripiani fissi misurano 360 × 300 × 20 mm.

Su formato 2500 × 1250 mm, con rifilo di 5 mm per lato e solco di 1,8 mm, entrano 15 pezzi nel foglio da 20 mm e la schiena in un foglio da 6 mm. Per il corpo sono indicati 18 accoppiamenti con due tasselli ciascuno. Queste misure sono un esempio di calcolo.

## Convenzioni di progetto

- Nel modello iniziale i fianchi sono continui, con cielo e fondo tra i fianchi. Cambia ciascun montaggio in **Analisi** o nelle proprietà del modello. I divisori sono tra cielo e fondo. Le luci personalizzate dei primi vani restano fisse e l’ultimo riceve la larghezza residua. Modificando il numero di vani si torna a luci uniformi. Le quote dei ripiani si misurano dalla faccia superiore del fondo al bordo inferiore del ripiano. Cambiando il numero di ripiani si ripristinano distanze uniformi nel vano.
- I ripiani mobili hanno 1 mm di gioco per lato. Per escludere schiena o zoccolo, inserisci 0 nel rispettivo campo. La schiena applicata copre il retro del corpo. La vena della schiena segue il lato maggiore in entrambe le modalità. Lo zoccolo separato rientra di 40 mm dal fronte del corpo, 20 mm dal retro e 20 mm dai lati. Con [Fianchi a terra](#fianchi-fino-a-terra) i fianchi chiudono i lati dello zoccolo.
- Ante e frontali dei cassetti possono essere sovrapposti o a filo. Se almeno un frontale è sovrapposto, il suo spessore viene detratto una sola volta dalla profondità esterna per ricavare la profondità della struttura. Il progetto non dimensiona reggipiani, bordature, battute, profili, fissaggi della schiena o dello zoccolo. Verifica giochi, ferramenta e accessibilità dei giunti prima di acquistare o tagliare. Restano da verificare portata, stabilità e ancoraggi.
- Nel mobile e nella composizione cucina le assegnazioni sono per pannello. Il piano separa articoli, tinte, formati e spessori e usa il foglio standard per le finiture generiche. L’ottimizzatore confronta più disposizioni con tagli rettilinei passanti e non garantisce il minimo assoluto di fogli. La resa è riferita al formato lordo. I pezzi fuori formato bloccano la stampa e sono segnalati nel CSV.

## Utensili e riscontri

- **TSC 55 KEB e DeWalt DWE7492** hanno solchi distinti. I valori iniziali di 1,8 e 2,8 mm sono esempi. Misura la perdita effettiva con la lama montata. In **Taglio → TSC + DWE** rifili e prima divisione sono assegnati alla TSC. Per il banco vengono considerate solo sezioni già separate entro il lato massimo scelto. Se il solco della DWE non entra nel residuo, il piano mantiene la TSC. La posizione del taglio successivo viene calcolata con il solco della sega assegnata. I tempi includono i cambi di macchina nell’ordine indicato.
- **Limiti separati**. La guida longitudinale del banco è confrontata con la quota dal bordo, fino a 825 mm. Le corse parallele all’asse Y del foglio o al lato corto della sezione sono trattate prudenzialmente come trasversali. La sigla DWE T richiede la verifica del riscontro dedicato. Con **Trasversale DWE** a 0, i tagli di quel tipo restano alla TSC nel piano misto e il piano solo banco viene segnalato. Imposta **TSC utile** in base alla corsa effettivamente disponibile. Con 0 la lunghezza del binario resta da verificare. Il piano è una sequenza geometrica. Verifica lame, guide appropriate, appoggio, ingombro, pezzi piccoli e fattibilità di ogni passata sul posto. Consulta le [lame Festool TSC 55 K](https://www.festool.it/blog/know-how/le-nuove-lame-di-festool), la [scheda DWE7492](https://www.dewalt.it/it-it/prodotto/dwe7492-qs/250mm-table-saw) e il [manuale DeWalt, sezione sui tagli trasversali](https://assets.dewalt.it/GLOBALBOM/QS/DWE7492/2/Instruction_Manual/EN/NA377612_DWE7492-T2-EANZ.pdf#page=84) della versione corrispondente alla macchina.
- **Officina → Ottimizza per macchina** consente di pianificare anche CSC SYS 50, KS 60 E, KS 120 REB, LR 32-SYS, KA 65, MFK 700 KA, PSC 420 EB, EHL 65 EQ ed ETS 125 REQ. Il programma considera l’ordine delle operazioni, le corse e i solchi impostati. Alcune fasi sono opzionali. Il progetto riguarda la lavorazione manuale e al banco.
- **DOMINO DF 500 Q-Plus** usa i [sei formati e i riferimenti di lavorazione](#mortase-e-tasselli-domino-in-3d) della scheda Giunti.
- La [OF 1400 EBQ-Plus](https://www.festool.it/prodotti/fresare/fresatrici-verticali/578940---of-1400-ebq-plus) è gestita nella scheda **Fresatura** per le scanalature passanti. Battute, cave interrotte e profili richiedono un progetto separato.

Altre schermate del laboratorio sono disponibili per [i giunti](DOMINO.png), [la fresatura](Scanalatura%20OF%201400.png), [l’assistente](Assistente.png) e [il riconoscimento](Riconoscimento.png).

## Presentazione web

[Presentazione](https://incastro.insegnai.ch/) · [Showroom](https://incastro.insegnai.ch/#showroom) · [Guida illustrata](https://incastro.insegnai.ch/guida/) · [Area riservata](https://incastro.insegnai.ch/app)

[Selva 300 e lo showroom](presentazione/README.md) usano il motore C++ in WebAssembly e Three.js. Il sito di presentazione e la guida si preparano con `npm run build:presentazione`. Le scene 10 e 11 seguono il fianco F1 dal piano di taglio alle tre tavole di laboratorio, con la fresatura della cava, i prefori e tre affondi della DF 500. Nello showroom puoi esplorare i cinque mobili montati, separare i pannelli e vedere in dettaglio DOMINO, cerniere e guide. I progetti sorgente restano locali.

### Favicon

Il telaio, il montante e i ripiani del marchio usano sempre Grey-800 (`#1F2937`). I quattro vani sono avorio e salvia sul [sito](src/marchio-sito.svg), bianco ghiaccio e azzurro nella [webapp](src/marchio.svg). Le favicon riprendono gli stessi colori su una griglia da 16 pixel. La presentazione, la guida e la tavola di regia usano file relativi. La webapp e le edizioni HTML incorporano le proprie icone.

`npm run build:favicon` rigenera i due marchi SVG in `src` e le icone in `src/favicon` nei formati SVG, ICO e PNG da 16, 32, 48 e 180 pixel. Le compilazioni ordinarie usano i file già verificati. Quando cambia la grafica ricontrolla gli asset, compresi i livelli delle icone ICO e le immagini incorporate nella webapp, prima della distribuzione.

## Sorgenti

Incastro usa [Three.js](https://github.com/mrdoob/three) per la visualizzazione, [Manifold](https://github.com/elalish/manifold) per le operazioni sui solidi e [PDF.js](https://github.com/mozilla/pdf.js) per la lettura locale delle schede. Il riconoscimento usa [Tesseract.js-core](https://github.com/naptha/tesseract.js-core) e i modelli italiano, inglese e tedesco incorporati nel file. I [riferimenti dell’OCR](src/ocr-notices.txt) accompagnano il codice. La grafica delle tavole e la disposizione delle etichette adattano [Panelizer](https://github.com/pelletier197/Panelizer) di Sunny Pelletier, con [licenza MIT e riferimenti ai file originali](Panelizer-LICENSE.txt). Le licenze sono incluse anche nell’HTML. Nessun servizio esterno partecipa ai calcoli.

Per compilare tutte le edizioni usa Node.js 22.13 o successivo con npm nella radice di questo repository. La [guida alle build e al motore C++](docs/ARCHITETTURA.md) descrive dipendenze, struttura dei dati, verifiche e limiti.

```sh
npm ci
npm run build:all
npm run typecheck
npm test
npm run test:cpp
```

Su Mac, con gli strumenti di sviluppo Apple, `npm run build:desktop` produce `dist/desktop/Incastro.app`. Per aggiornare i progetti dimostrativi usa `npm run examples` e `node src/esempi-cucina.mjs`.

La build ordinaria incorpora il catalogo di base e gli otto JSON in `Cataloghi/`. Per aggiungere le schede di `Dati locali/Shop.json` alla sola copia privata usa `npm run build:personal`. La cartella dei dati locali è esclusa da Git. Con `npm run build -- --senza-cataloghi` generi un HTML senza catalogo iniziale. Esegui i controlli di pubblicazione sui byte finali prima di qualunque distribuzione.

Per le prove facoltative nel browser servono Google Chrome e Playwright. Dopo la compilazione, con Chrome installato, esegui `npm run test:percorso` per le prove del percorso unico. `npm run test:browser` comprende anche i test delle altre viste e i casi storici adattati alle fasi attuali. Le prove usano profili temporanei ed esercitano il file locale con la rete disattivata e il sito su un server di prova locale. Puoi inoltre verificare un fascicolo già esportato con `node test/fascicolo.mjs "percorso del fascicolo.html"`.

Su Mac, dopo `npm run build:web`, esegui `npm run test:mac` per provare l’app in WebKit con un profilo temporaneo. Se lo schermo è bloccato, `INCASTRO_QA_BACKGROUND=1 npm run test:mac` usa il timer di Swift per avanzare i fotogrammi sospesi. La modalità è disponibile solo nella build di collaudo. Per valutare la fluidità usa il collaudo ordinario a schermo attivo.

Il carattere Atkinson Hyperlegible Next e la [licenza OFL](src/fonti/OFL-Atkinson.txt) sono inclusi nella distribuzione. Le texture sono sintetiche. Puoi rigenerarle con `node src/genera-materiali.mjs` se disponi di `cwebp`.

Il codice del progetto segue la licenza [GNU AGPL v3](LICENSE) del repository. Le librerie e i componenti di terzi conservano le rispettive licenze.
