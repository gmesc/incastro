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
| 3 Scocca | Materiale e spessore · cielo e fondo · schiena · telaio dello zoccolo |
| 4 Interni | Vani e divisori · ripiani · separatori dentro il vano · portata |
| 5 Frontali | Sistema, posa, spessore e fuga · frontale per spazio con cerniere e guide · cassetti · maniglie · apertura a pressione |
| 6 Giunti e accessori | Tasselli e serraggio · spigoli a 45° · giunti a vista e accessori |
| 7 Riepilogo | Avvisi da risolvere · interferenze · sintesi · distinta, tavole, taglio |

Regole: un solo campo per decisione · un solo Annulla per conferma · anteprima della quota nel 3D mentre si scrive · avvisi contati sulla fase che li risolve · in Interni i frontali si nascondono da soli · Officina e Verifiche leggono il progetto e rinviano alla fase.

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

## Limiti della demo

- Copre il mobile singolo. Composizioni e cucine usano ancora la guida e i pannelli attuali, con parte dei vecchi nomi.
- Ruote, maniglie locali, separatori quotati, giunti e accessori aprono le finestre esistenti dalla fase giusta.
- Le prove di interfaccia che cercano i vecchi pulsanti vanno riscritte se la proposta viene adottata.

## Passi successivi

1. Portare le composizioni nello stesso percorso, con un selettore del modulo in testa.
2. Standard di laboratorio: spessori, schiena, giunti e giochi salvati una volta e riusati.
3. Foratura per reggipiani: oggi i ripiani mobili non hanno fori.
