# Incastro · proposta «Percorso unico»

Demo sul ramo `demo/percorso-unico`. Il progetto in `Falegnameria` non è stato modificato.

## Diagnosi

1. **Due sistemi paralleli.** Le stesse decisioni vivono nella guida a tutto schermo («Progetta», 13–15 passi in sequenza obbligata) e negli strumenti del Modello (6 pannelli, più finestre e pagine di Officina).
2. **Doppioni veri.** Il frontale si sceglie in 4 posti. Zoccolo, schiena, vani, ripiani, posa, fuga e tasselli in 3 o 4.
3. **Nomi che cambiano da un posto all'altro.** «Copre i fianchi» e «A tutta larghezza» sono lo stesso valore. «Struttura» indica cinque cose diverse.
4. **Scelte fuori posto.** Il formato dei fogli arriva prima della scocca, il carico dei ripiani sta nelle misure esterne, le ruote mancano dalla guida.
5. **Un difetto del progetto originale.** Con le ruote montate, il passo «Zoccolo» della guida ne ignora la presenza: cambiando altezza nasce l'avviso «Fondo e gruppo ruota devono essere alla stessa quota».

## Il nuovo flusso

Un solo pannello accanto al 3D, con fasi raggiungibili in ogni ordine.

| Fase | Contenuto |
|---|---|
| 1 Tipologia | Tipo di mobile · schema: divisori passanti o ripiani passanti |
| 2 Ingombro | Misure esterne · appoggio a terra: zoccolo, fianchi a terra, ruote, sospeso, nessuno · fissaggio a parete |
| 3 Scocca | Materiale e spessore · colore e finitura · cielo e fondo · schiena e spazio dietro la schiena · telaio dello zoccolo |
| 4 Interni | Vani e divisori · ripiani · separatori dentro il vano · vani e ripiani sul retro · portata |
| 5 Frontali | Sistema, posa, spessore e fuga · frontale per uno o più spazi con cerniere e guide · cassetti · maniglie · apertura a pressione |
| 6 Giunti e accessori | Tasselli e serraggio, con il montaggio automatico · spigoli a 45° · giunti a vista e accessori |
| 7 Riepilogo | Avvisi da risolvere · interferenze · sintesi · distinta, tavole, taglio |

Regole: un solo campo per decisione · un solo Annulla per conferma · anteprima della quota nel 3D mentre si scrive · il modello risponde al clic secondo la fase · avvisi contati sulla fase che li risolve · in Interni i frontali si nascondono da soli · Officina e Verifiche leggono il progetto e rinviano alla fase.

## Composizioni e cucine

Stesso pannello e stesse sette fasi. In testa si sceglie il modulo; le sezioni con la scritta «tutti i moduli» valgono per l'intera composizione.

| Fase | Che cosa si aggiunge |
|---|---|
| 1 Tipologia | Elenco dei moduli: aggiungi, sposta, duplica, rimuovi, scambia con il mobile singolo · tipo del modulo |
| 2 Ingombro | Misure della cassa o dell'ingombro totale · posizione: spazio, fila, quota da terra, quota dei pensili, appoggio sopra un altro modulo |
| 3 Scocca | Incasso · coprizoccolo comune · piano di lavoro e isola · fori e scassi del piano · pannelli in comune e unione di due moduli |
| 5 Frontali | Colore e fughe del frontale scelto · posa e fuga dei frontali degli incassi |
| 6 Giunti | Serraggio di tutta la composizione · DOMINO su tutti i moduli |
| 7 Riepilogo | Avvisi di tutti i moduli: il pulsante porta al modulo e alla sezione giusti |

- I moduli in appoggio seguono l'altezza della base nella stessa conferma. Non seguono gli spostamenti in pianta: il pannello lo segnala.
- Con i pannelli in comune, spessore, profondità, materiale e zoccolo si scrivono insieme su tutte le casse collegate.
- Sospendere un modulo, metterlo sopra un altro o cambiarne la fila non sposta gli altri. Se due moduli si scontrano, il cambio è rifiutato e il messaggio dice quali.
- Se una base si sposta sotto il piano, la verifica della dima va ripetuta.
- La guida a tutto schermo e la scheda laterale non compaiono più. «Distinta e tagli» serve solo alla produzione e rinvia alle fasi.
- All'avvio resta il solo pulsante «Progetta».

## Doppioni tolti

| Decisione | Prima | Ora |
|---|---|---|
| Zoccolo e appoggio | Guida, Struttura, Officina › Zoccolo | Ingombro (tipo e altezza), Scocca (telaio) |
| Ruote | Solo in Struttura | Ingombro › Appoggio a terra |
| Schiena e cava | Guida, Struttura, finestra DOMINO, Fresatura | Scocca › Schiena |
| Vani e divisori | Guida, Vani, finestra Larghezze | Interni › Vani e divisori |
| Ripiani e carichi | Guida, Ripiani, finestra Quote, Analisi | Interni › Ripiani e Portata |
| Frontale | Guida, pulsanti rapidi, due finestre | Frontali › Frontale per spazio |
| Posa, fuga, spessore | Guida (2 passi), Struttura, finestra | Frontali › Vale per tutto il mobile |
| Tasselli e serraggio | Guida, Officina, Giunti 3D | Giunti e accessori |
| Spigoli a 45° | Struttura, guida, Officina | Giunti e accessori |
| Fogli e sega | Guida, Piano di taglio, Ottimizza | Fuori dal percorso: Piano di taglio (Ottimizza è invariato) |

## Nomi

| Prima | Ora |
|---|---|
| Divisori verticali interi | Divisori passanti (verticali) |
| Struttura (strumento) | Scocca |
| Fianchi estesi | Fianchi a terra |
| Blocca altezza totale | Mantieni fissa: altezza totale / altezza cassa |
| Copre i fianchi, A tutta larghezza | Sopra i fianchi (cielo), Sotto i fianchi (fondo) |
| Smart · scegli i vani | Divisa per vani |
| Armadio misto | DOMINO in basso, leggera in alto |
| Unisci Z1 e Z2 al fondo | Fissa le traverse al fondo |
| Traversi corti e appoggi | Traversi di rinforzo |
| Interasse obiettivo | Interasse massimo |
| Bordo al centro | Primo centro dal bordo |
| Essenza | Legno del tassello |
| Coste a 45° | Spigoli a 45° |
| Giunti 3D | Serraggio per singolo giunto |
| Seleziona ante | Sposta le maniglie |
| Componenti | Elenco pezzi |
| Giunti DOMINO (Officina) | Tracciatura giunti |
| Tavole dei pannelli | Tavole dei singoli pezzi |
| Assistente | Confronta varianti |

## Unione dei moduli, zoccolo, conflitti e serraggio

- **Unire i moduli** sta in Tipologia. Una riga per coppia a contatto dice se «Fianco in comune» e «Una cassa sola» sono pronte, da uniformare o non ammesse, con il motivo e i valori. «Uniforma a M0x» adegua e unisce in un solo passaggio, con l'elenco «Che cosa cambia» prima della conferma. Per separare si usa Annulla.
- **Appoggio a terra.** Il passaggio fra Zoccolo e Fianchi a terra adegua da solo spigoli a 45°, traversi di rinforzo e traversa posteriore, e dice che cosa ha cambiato. Al ritorno ripristina ciò che aveva tolto, se vale ancora. Con il coprizoccolo il cambio vale per tutte le basi collegate. I nomi sono uno per cosa: «Fianchi a terra», «traverse», «traversi di rinforzo», «Coprizoccolo».
- **Conflitti dei tasselli.** In Riepilogo › Avvisi c'è una riga per conflitto, scritta senza sigle interne. «Mostra nel modello» isola i pezzi del nodo con la distanza che manca. «Risolvi» apre l'editor sul giunto con le proposte già provate sul progetto. Un tassello in legno si sposta a mano, con quota o trascinamento, entro i limiti del tratto utile.
- **Serraggio per livelli** con KV/MSV D8 ed eccentrici, ciascuno con numero di connettori, tasselli e costo prima della scelta: «Meccanici essenziali» (vedi sotto) e, nella sequenza manuale, «Solo spigoli», «Ogni divisorio», «Due per giunto» (nei file restano `min`, `mid`, `max`). I connettori stanno agli estremi, i tasselli in mezzo allineano. Lo zoccolo resta sui tasselli in legno dove il connettore non ha posto.

Scelte di progetto da confermare in laboratorio, non dati del costruttore: due serraggi dai 200 mm di contatto, serraggio a metà fianco oltre 1200 mm di luce, limiti dello spostamento manuale del tassello, scasso del coprizoccolo alto quanto la fascia solo da 10 mm di luce da terra.

## Retro a vani, più vani insieme, giunti, materiale e colore

Sette interventi nati da un bancone su ruote con la schiena a metà profondità.

- **Vani sul retro.** Con la schiena «Interna con DOMINO» rientrata, Scocca › Schiena mostra «Spazio dietro la schiena · 425 mm · vuoto» con il comando «Usa come vani sul retro». Da lì lo spazio si divide in Interni › «Vani sul retro» e «Ripiani sul retro»: i pezzi nuovi (divisori DT, ripiani RT) entrano in distinta, piano di taglio, giunti, bordi e montaggio. «Torna vuoto» riporta il progetto identico a prima. Se la schiena scende sotto i 100 mm di spazio o cambia tipo, i vani escono nello stesso passaggio e il pannello dice che cosa ha tolto. «Guarda il retro» gira il modello.
- **Più vani in un passaggio.** Frontali › «Frontale per spazio» chiede prima «Dove» e poi «Che cosa». Dove: Questo vano, Spazi uguali a questo, Tutto il mobile, Scelgo sul disegno; nelle composizioni anche Tutto il modulo e Tutta la composizione. «Scelgo sul disegno» usa il prospetto con le spunte delle schiene miste; il clic su un vano nel modello lo aggiunge o lo toglie. «Applica a N spazi» vale un passaggio: dove il frontale non entra lo spazio resta com'era, con il motivo, e il riquadro d'esito offre «Annulla l'applicazione». Negli Interni tre comandi rapidi: «Stessi ripiani anche in…», «Un separatore in ogni spazio libero», «Stesse quote in tutti i vani con cassetti».
- **Sostituire i tasselli.** Nella finestra del giunto e in «Numero e posizione» la scelta è «Sostituisci il tassello» (predefinita) oppure «Aggiungi accanto ai tasselli». Ogni riga dice il prima e il dopo, per esempio «3 tasselli → 2 tasselli + 1 KV».
- **Montaggio automatico.** «Tasselli DOMINO e serraggio» pone tre domande: il mobile si smonta? con che cosa si serra? quanti connettori? «Meccanici essenziali» mette due connettori su ogni spigolo della scocca (uno sotto i 200 mm di contatto) e serra divisori e ripiani fissi solo dove la luce libera supera 1200 mm; zoccolo e schiena restano sui tasselli. Numeri, costo e giunti interessati compaiono prima della conferma. «Sequenza manuale» parte da una base e lascia scegliere più giunti insieme dai bollini del modello, dai gruppi o dall'elenco: «Applica a N giunti» e «Riporta alla regola» valgono un passaggio ciascuno. Nelle composizioni unite gli spigoli si leggono dalla geometria, montanti comuni compresi.
- **Betulla 18 mm.** Ogni mobile nuovo nasce in multistrato di betulla da 18 mm. In «Materiale e spessore» la riga «Spessori di listino» propone gli spessori in commercio e «Altro spessore» accetta una misura libera. Esempi documentati e file salvati restano com'erano.
- **Selezione nel 3D per fase.** Il modello risponde secondo ciò che si sta facendo: le superfici con le quote in Ingombro e Scocca, i vani in Interni e Frontali, i giunti in Giunti, la sola vista in Riepilogo. Una riga sotto il modello dice il modo in uso e permette di cambiarlo.
- **Colore.** Scocca › «Colore e finitura» separa due vie. «Dal foglio già finito» colora il pezzo intero e lo porta su un foglio a parte nel piano di taglio. «A mano · secchiello» dipinge una faccia, un pezzo intero o l'interno di un vano: il pezzo resta sul foglio grezzo e in distinta prende la nota «Da dipingere · …». Le pennellate sono una bozza fino ad «Applica colore», che vale un passaggio. L'elenco «Colorato in questo mobile» toglie i colori uno per uno o tutti insieme; «Colorare senza toccare il modello» fa lo stesso lavoro da tastiera.

Scelte di progetto da confermare in laboratorio: elenco degli spessori di listino (provvisorio: 4 · 6,5 · 9 · 12 · 15 · 18 · 21 · 24 · 27 · 30 mm), soglia di 100 mm per usare lo spazio dietro la schiena, soglia di 1200 mm di luce libera per serrare un divisorio o un ripiano, «Come ora» come scelta predefinita di guide e cerniere nei più vani.

## Limiti della demo

- «Fianco in comune» vale per tutti i contatti insieme: non esclude il solo modulo incompatibile. Dopo un'unione i moduli non si separano, se non con Annulla.
- «Uniforma a» può essere offerto su forme a gradino dove poi l'anteprima rifiuta l'unione, con il motivo e la conferma spenta.
- I livelli di serraggio non valgono con le viti M6 e le modalità miste. Il prezzo dell'MSV manca in catalogo: il costo di Equilibrato e Massimo è dichiarato incompleto.
- I bollini dei giunti nel 3D ci sono solo sul mobile singolo. Sui montanti in comune i tasselli restano automatici.
- I frontali non scendono a coprire lo zoccolo.
- Isola con posti a sedere, posizionamento dei fori trascinando, adattamento della cassa all'incasso e quote fini della ferramenta aprono le finestre esistenti, con parte dei vecchi nomi.
- Con i pannelli in comune il tipo di un modulo si cambia solo se il nuovo ha le stesse misure di contatto. Altrimenti il cambio è rifiutato, con il motivo.
- I fori del piano non seguono il modulo lavello quando si sposta: vanno ricentrati con «Centra su».
- Ruote, maniglie locali, separatori quotati, giunti e accessori aprono le finestre esistenti dalla fase giusta.
- Vani sul retro: solo divisori e ripiani fissi, con la schiena «Interna con DOMINO». «Una cassa sola» è rifiutata se un modulo li ha. Nelle composizioni si scelgono dai pulsanti, non dal modello.
- Più vani insieme: negli Interni ci sono i comandi rapidi, non il prospetto con le spunte. Colore e fughe del singolo frontale restano un vano alla volta.
- «Meccanici essenziali» vale nel percorso e nella finestra del giunto. Gli altri punti che scelgono il serraggio (programma, scheda, configuratore) mettono ancora un connettore per giunto.
- Secchiello: «Interno del vano» colora le facce intere dei pezzi che attraversano più vani. La verniciatura non entra nel preventivo e non compare nei disegni dei singoli pezzi.
- I file che usano i campi nuovi (vani sul retro, colore a mano o del foglio, serraggio «essenziali») non si aprono nell'app originale.
- Le prove di interfaccia che cercano i vecchi pulsanti vanno riscritte se la proposta viene adottata.

## Passi successivi

1. Standard di laboratorio: spessori, schiena, giunti e giochi salvati una volta e riusati.
2. Foratura per reggipiani: oggi i ripiani mobili non hanno fori.
