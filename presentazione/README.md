# Incastro · Dal disegno al mobile

La seconda bozza segue Selva 300 in 16 scene. La riproduzione dura 2 minuti e 22 secondi. Il selettore in basso regola il ritmo da 0,5× a 1,5× anche durante i movimenti dello showroom e le ripetizioni. A 0,5× lo stesso gesto di scorrimento percorre metà strada. Per leggere una tavola con calma scegli la fase o premi Pausa. Scorri la pagina, usa le frecce, trascina il cursore o scegli una scena dall’indice. La barra spaziatrice avvia e ferma la sequenza. Con la preferenza di movimento ridotto lo scorrimento si ferma sulle singole inquadrature. I fotogrammi locali consentono di esplorare il percorso anche senza WebGL 2.

## Prova locale

Apri `../Anteprime Incastro 2.0/Presentazione 02/Regia.html` per confrontare le aperture, cambiare il ritmo e annotare le modifiche. Le scelte sono locali al browser. Il comando per esportare gli appunti produce un file di testo. I quattro video mostrano la sequenza principale, il dettaglio della cerniera, le lavorazioni di F1 e lo showroom. Il filmato dello showroom dura 2 minuti e 15 secondi e mostra gli esplosi dal secondo 54. Ogni dettaglio resta fermo almeno tre secondi per leggere i richiami.

Per rigenerare il solo sito con le dipendenze del progetto installate, esegui `npm run test:presentazione` dalla radice del repository. Il comando genera e verifica `dist/presentazione-02`. Puoi aprire `index.html` da disco o tramite HTTP. La pagina contiene il modulo C++ in WebAssembly, Three.js, il carattere e i materiali. Tieni insieme la pagina, le viste, le icone, la guida e le licenze.

- L’apertura predefinita mostra la libreria quotata. Aggiungi `?apertura=casa` per iniziare dal soggiorno.
- `?passo=0#ferramenta`, `?passo=1#ferramenta` e `?passo=2#ferramenta` aprono il disegno quotato, il riporto dei fori e la cerniera montata. Il disegno dimostrativo nasce dalle coordinate del modello. La basetta ha quattro viti. Per la lavorazione verifica la dima del produttore.
- `?mobile=riva#showroom` apre l’isola. Con `&vista=1` o `&vista=2` prima del cancelletto passi al lavello o alle sedute.
- `?mobile=piega&vista=4#showroom` apre il dettaglio dello zoccolo. I valori da 0 a 3 mostrano l’insieme, l’anta A, l’anta B e i cassetti. Seleziona un mobile una seconda volta per tornare alla collezione.

## Dal piano di taglio al montaggio

Nelle scene 10 e 11 premi **Rivedi** per riprodurre solo la fase selezionata o fermarla durante la lavorazione. Il filmato locale di 41 secondi comprende anche l’inizio del montaggio. F1 è il fianco sinistro di Selva, in multistrato di betulla da 25 mm. Il piano di taglio e le tre tavole sono generati dal progetto con gli stessi strumenti della webapp.

- `?passo=0#taglio` mostra il primo foglio. Le posizioni da 1 a 3 mostrano la tavola di F1, la fresa in azione per S1 e gli otto prefori delle due basette.
- `?passo=0#pezzi` evidenzia G13, la fila per R1.1. Le posizioni 1 e 2 mostrano la DF 500 e il fianco completato.
- La scena riproduce tre affondi a 50, 200 e 350 mm dal fronte. Le altre nove mortase compaiono nella vista riepilogativa. La sezione animata e la macchina sono illustrazioni del progetto, con movimenti rallentati. Per la posa reale fanno fede la documentazione della macchina e la verifica sul pezzo di prova.

## Esplosi

In **Showroom** scegli Selva 300, Argilla, Isola Riva, Nido o Piega. **Esploso** separa i pannelli e mostra in arancione i tasselli fra le mortase. Le linee verdi collegano la ferramenta ai suoi supporti. Nella vista 3D puoi selezionare i richiami sul mobile per ingrandire cerniera e guida. **Cerniera** separa la basetta dalla cerniera a tazza e **Guida** mostra i tre profili sui mobili con cassetti. Seleziona un altro modello per confrontarne la struttura nella stessa vista. **DOMINO** avvicina la camera a un giunto del ripiano e indica la profondità delle due mortase. **Montato** ricompone il mobile. Nido ha anche la vista **Base a H** con una quota verticale di 30 mm.

- `?mobile=selva&esploso=1#showroom` mostra l’esploso. Puoi sostituire `selva` con `argilla`, `riva`, `nido` o `piega`.
- `?mobile=riva&esploso=2#showroom` mostra il giunto sul fianco del modulo a giorno. Il valore 2 vale per tutti e cinque i mobili.
- `?mobile=nido&esploso=3#showroom` isola la base a H.
- `?mobile=argilla&esploso=4#showroom` isola la cerniera. La vista è disponibile su tutti i modelli.
- `?mobile=riva&esploso=5#showroom` isola la guida. La vista è disponibile su Selva, Riva e Piega.

Le distanze di separazione sono illustrative. Pannelli, mortase, tasselli e conteggi derivano dai progetti di Incastro. La vista di Piega comprende entrambi i lati. Il sito e la guida pubblica non distribuiscono file di progetto, modelli OBJ o disegni di esercitazione. Il browser riceve i dati geometrici necessari per il disegno 3D.

## Progetti di esempio

Le dimensioni sono in millimetri nell’ordine larghezza × altezza × profondità. Scocche e schiene sono in multistrato di betulla. I frontali sono in MDF colorato.

| Mobile | Ingombro | Particolarità |
| --- | --- | --- |
| Selva 300 | 3.000 × 1.800 × 400 | Zoccolo a filo, asole, quattro ante e due cassetti |
| Argilla | 1.860 × 805 × 465 | Madia con vano centrale aperto |
| Isola Riva | 2.160 × 900 × 1.155 | Piano sporgente di 25 sul lato lavello e di 360 sul retro |
| Nido | 650 × 2.120 × 395 | Colonna con anta bassa e zoccolo a H alto 30 mm |
| Piega | 2.150 × 1.800 × 1.410 | Libreria a L ottenuta da due progetti accostati a 90° |

Riva usa il formato cucina modulare. Anche i quattro coprizoccoli sono in multistrato di betulla a vista. I due posti sono calcolati dal progetto. Nella vista posteriore lo sgabello a sinistra è sfilato di 105 mm e ruotato di 11°. Prima di costruire verifica appoggi, fissaggi, ferramenta e dimensionamento dello sbalzo.

Piega A misura 1.790 × 1.800 × 360 e Piega B misura 1.075 × 1.390 × 360. I fianchi si accostano per 25 mm e lasciano uno spazio cieco dietro l’angolo. Ogni modulo ha uno zoccolo proprio, alto 35 mm e rientrante di 20 mm sui quattro lati. Le due ante blu hanno le cerniere verso l’angolo e le asole verso l’esterno. Ciascuna arriva a 90°. Per evitare interferenze lo showroom richiude un’anta prima di aprire l’altra. Nell’esploso i 55 pannelli e gli 84 DOMINO si separano in due gruppi.

Selva 300 usa 44 pannelli, 130 DOMINO e sei fogli. Il taglio segue i sette pezzi del foglio 1. Il fianco F1 rimane evidenziato durante il montaggio. I valori indicativi di 12 ore e 11 minuti e 817,38 CHF derivano dai tempi, dai prezzi e dalla tariffa di esempio di 25 CHF all’ora. La sequenza illustra il progetto. Il preventivo e le verifiche in laboratorio dipendono dai dati reali.

## Modificare e verificare la regia

- `modelli.mjs` crea i mobili con le funzioni dell’app. `piega.mjs` verifica le aperture reciproche. `regia.js` gestisce testi, tempi e inquadrature.
- `pezzi.js` collega i pannelli al piano di taglio. `fogli.js`, `segni.js` e `raggi.js` visualizzano tagli, quote e giunti. `cerniera.js` e `riporto.js` condividono i riferimenti della ferramenta.
- `schede.js` proietta i disegni sul legno. `banco.js`, `lavorazione.js` e `df500.js` guidano la geometria del fianco, la battuta e la fresa a ogni posa.
- `esploso.js` separa i mobili e traccia gli assi delle mortase. `ferramenta-esplosa.js` e `guida-esplosa.js` collegano cerniere, viti e profili ai rispettivi pannelli. `verifica-esplosi.mjs` controlla gli ingombri in 40 passi e la corrispondenza tra tasselli e sedi.
- `palco.js` gestisce camera e luci. `legno.js` costruisce i solidi con il motore C++. `ambiente.js`, `interni.js`, `arredi.js` e `lavello.js` compongono soggiorno e showroom.
- `guida/` contiene le tavole illustrate. Puoi scegliere un’altra guida senza allegati con `INCASTRO_GUIDA` durante la build.
- `tavola.html` e `appunti.js` compongono la tavola di revisione locale.

Le riprese richiedono Chrome, Playwright, FFmpeg e cwebp. Per riprodurre la bozza completa, esegui i comandi seguenti dalla radice del repository. I quattro video H.264 sono a 1.728 × 1.080 e 30 fotogrammi al secondo.

```sh
node presentazione/build.mjs --prove
node presentazione/verifica-volumi.mjs
node presentazione/riprese.mjs
node presentazione/riprese.mjs --film
node presentazione/riprese.mjs --laboratorio
node presentazione/riprese.mjs --cerniera
node presentazione/riprese.mjs --showroom
npm run test:presentazione
node presentazione/bozze.mjs
node presentazione/verifica.mjs
```

Le prove finiscono in `.build/regia`. `verifica-volumi.mjs` misura le profondità sulla geometria di F1 mentre si scorre nei due sensi e confronta la ferramenta visibile con gli articoli previsti su ogni scocca. Il controllo nel browser verifica la tavola, le azioni, i link agli esplosi, l’assenza di download dei disegni, cinque dimensioni di schermo e la modalità senza WebGL. I due render C++ in `risorse/` si ricalcolano con `npm run build:native`, la build di prova, `node presentazione/render.mjs materiali 1960 96` e `node presentazione/render.mjs selva 2952 96`. I file RGBA a 8 bit hanno dimensioni 1.960 × 1.540 e 2.952 × 1.968. Converti in WebP senza metadati e verifica le immagini modificate prima di ricompilare.

## Pacchetto per il server

La [pagina iniziale](https://incastro.insegnai.ch/) e la [guida](https://incastro.insegnai.ch/guida/) sono pubbliche. Il pulsante **Area riservata** porta a [Incastro](https://incastro.insegnai.ch/app). La distribuzione del dominio segue la [procedura di hosting](../hosting/README.md) e compila il sito e l’app in una sola versione. La cartella pubblica resta separata dai file dell’app.

Dopo la revisione dei media prevista dalla procedura privacy del progetto, `python3 presentazione/pacchetto.py` prepara e controlla due archivi. `dist/Incastro-presentazione-02.zip` contiene una copia statica autonoma nella cartella `presentazione/`. `dist/Incastro-favicon.zip` raccoglie i marchi SVG e le favicon nelle due cartelle `sito/` e `webapp/`. I video, le note, la tavola di revisione e i comandi di prova restano locali. Dopo ogni modifica rigenera il sito, ricontrolla i media modificati e ripeti la scansione dei byte finali prima di qualsiasi trasferimento.
