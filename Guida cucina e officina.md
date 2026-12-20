# Incastro · Cucina e officina

Apri [Incastro.html](Incastro.html) con un browser dotato di WebGL 2. Salva la composizione corrente prima di provare un esempio. **Officina → Composizione cucina** usa un progetto distinto dal mobile in **Modello**. Il logo in alto a sinistra apre i comandi del progetto attivo.

## Una prova dalla cucina al banco

1. Entra in **Composizione cucina** e premi il logo. Apri **Variante con interferenze**. In **Verifiche → Collisioni dinamiche** prova prima **Tutti insieme**, poi **Prova ciascuno con gli altri chiusi**. Premi una percentuale per vedere dove avviene il contatto. Osserva in particolare la coppia forno e frigo.
2. Con il logo apri **Esempio cucina con incassi**. Qui le ante delle basi lavello e cottura sono a filo, il frigo apre verso destra a 90° e la sua cassa ha 4 mm in più di altezza. Il pensile cappa è più profondo di 20 mm. Le cerniere sono profili di prova. Riesegui la simulazione con il gioco impostato a 1 mm.
3. Seleziona un modulo nella tabella e apri **Incasso**. Puoi cambiare articolo oppure impostare misure libere. Verifica le quote della nicchia, i giochi e il metodo di fissaggio sulla scheda della variante che installerai.
4. Nella sezione **Piani e apparecchi**, modifica **PT1**. Seleziona lo scasso, trascinalo e rifinisci i valori numericamente. Verifica sia i bordi residui sia i componenti sotto il piano. Una modifica alle quote richiede di riconfermare la dima.
5. In **Taglio congiunto** controlla formato, rifilo e sega. **Tagli HTML** conserva la disposizione sui fogli e l’ordine delle passate. **Tavole HTML** contiene invece le lavorazioni di ogni pannello. Nel modello dimostrativo trovi 49 pannelli su 7 fogli e 58 tavole. Un pannello può occupare più pagine.
6. Salva il progetto con il dischetto. Le impostazioni e le misure confermate restano nel file. Le spunte di avanzamento rimangono nel profilo locale, separate per revisione. Esporta i registri CSV per conservarne una copia.

[Apri il progetto modificabile](Esempi/Cucina%20con%20incassi.cucina.incastro.json) · [Variante con interferenze](Esempi/Cucina%20da%20verificare.cucina.incastro.json) · [Rilievo](Esempi/Cucina%20con%20incassi%20-%20Rilievo.html) · [Tagli](Esempi/Cucina%20con%20incassi%20-%20Tagli.html) · [Tavole](Esempi/Cucina%20con%20incassi%20-%20Tavole.html) · [Lavorazioni](Esempi/Cucina%20con%20incassi%20-%20Lavorazioni.html)

## Incassi, piani e quote

| Elemento | Cosa impostare | Cosa verificare |
| --- | --- | --- |
| Frigo | Frontale solidale o a traino, lato, angolo, corsa della slitta, uno o due frontali e asse della fuga | Porta solidale sostenuta dall’apparecchio oppure cerniere della cassa per il traino. Controlla portata, ripartizione e ventilazione |
| Lavastoviglie | Vano libero, quota inferiore, frontale solidale o scorrevole in ribalta | Appoggi laterali del piano, corsa sullo zoccolo e attacchi del modello |
| Forno | Base o colonna, altezza di nicchia e rialzo sopra il fondo | Piano d’appoggio, frontale sporgente, aerazione e scarico del calore |
| Base lavello o cottura | Larghezza e profondità delle traverse, articolo e piano di lavoro | Parti sotto il piano, vasca, fissaggi, sifone e passaggi tecnici |
| Pensile cappa | Ingombro, scasso nel fondo, raggio interno, lembo frontale, posizione e diametro del condotto nel cielo | Dima, distanze dalla cottura e fissaggi. Diametro zero omette l’uscita nel cielo |
| Piano di lavoro | Lunghezza, profondità, spessore, distacco dal muro, quota inferiore, sagome e fori | Misura ogni centro sulla faccia superiore, da sinistra e dal fronte dello stesso grezzo |

**Sistema di riferimento.** Nel rilievo, X parte da sinistra, Y dal pavimento e Z dalla parete posteriore. Nella pianta di uno scasso X e Y sono invece le coordinate locali del centro. La tabella riporta anche il raggio degli angoli e i lembi fino al taglio. I disegni quotati sono fuori scala. Usa i riscontri 1:1 solo dopo aver verificato le due barre di calibrazione.

**Acquisti.** In **Shop**, scegli un apparecchio e premi **Usa in cucina**. Puoi usare una cassa esistente, aggiungere un modulo o passare al piano se il prodotto richiede uno scasso. Le [schede degli elettrodomestici](Cataloghi/elettrodomestici.json), [cappe](Cataloghi/cappe.json), [lavelli](Cataloghi/lavelli.json) e [rubinetti](Cataloghi/rubinetteria.json) includono i riferimenti commerciali. Fra le fonti compaiono [IKEA Svizzera](https://www.ikea.com/ch/en/p/fyndig-single-bowl-inset-sink-stainless-steel-90202126/), [BAUHAUS Svizzera](https://www.bauhaus.ch/de/flachschirmhauben/respekta-flachschirmhaube-tessa-ch4138ixc/p/27625749) e [Galaxus](https://www.galaxus.ch/de/s2/product/bosch-hausgeraete-bosc-einbau-kuehlschrank-310-l-einbaukuehlschrank-37193917).

**Adatti** considera anche le nicchie e gli scassi della composizione. Per i prodotti inseriti nel piano controlla l’ingombro già verificato e le quote disponibili. Prova un nuovo ingombro nell’editor del piano.

Il CSV degli apparecchi elenca le posizioni, i codici e i prezzi associati al progetto. **Shop → In uso → Lista acquisti → Mostra la cucina** raggruppa anche i fogli con offerta e la ferramenta assegnata. La stessa referenza della base e del suo scasso viene contata una volta. Il totale CHF esclude voci senza prezzo e fogli generici. I prezzi sono quelli salvati nel progetto e vanno ricontrollati prima dell’ordine.

## Scegliere un connettore

Nella prima apertura le nuove schede vengono aggiunte allo Shop locale. Le schede già presenti con lo stesso ID vengono conservate. Per ricaricare un catalogo specifico esporta prima lo Shop e usa **Importa JSON** con il file scelto.

In **Shop → Giunzioni e connettori** seleziona famiglia, filetto, produttore e ordine. Con **Confronta** scegli un pannello oppure immetti spessore e quantità. Puoi ordinare il confronto per costo delle confezioni intere, residuo massimo o lunghezza. Premi il codice per aprire la scheda, oppure esporta solo le righe filtrate.

| Per unire | Famiglie da confrontare |
| --- | --- |
| Due moduli affiancati | Bussole interparete, viti di giunzione, kit vite e bussola |
| Pannelli smontabili | Eccentrici, tiranti semplici e doppi, barilotti, giunti trapezoidali, DOMINO smontabili |
| Piedi, staffe e componenti riavvitabili | Inserti filettati, prigionieri, dadi a griffa, bussole a espansione, piastre per gambe |
| Piani e telai | Tiranti per piani, chiusure, ganci, squadre, piastre e giunti a mitra |

[Connettori](Cataloghi/connettori.json) · [Inserti e dadi](Cataloghi/inserti-metrici.json) · [Viti metriche](Cataloghi/viti-metriche.json) · [Viti per legno](Cataloghi/viti-legno.json) · [Confronto CSV a 18 mm, un pezzo o kit](Esempi/Fissaggi%20-%20Confronto%2018%20mm.csv)

**Esempio di acquisto.** Cerca `420615001`. È un [inserto RAMPA SKD330](https://www.rampa.com/eu/de/rampadownloads/590efcb720b449d1bfc293fc5f8e4524) M6 con corpo Ø 12 × 15 mm. Nella [confezione svizzera da dieci](https://www.werchzueglade.ch/gewindemuffen/57445-rampa-rampa-muffe-typ-skd330-m6-15mm-10-stk-ra-skd330-615x10-4251441311637.html) servono due confezioni per undici sedi. Il riferimento di prezzo è CHF 10.40 per confezione. Su un pannello da 18 mm la [profondità minima dichiarata](https://www.rampa.com/media/70/d8/be/1693466806/RAMPA_Verarbeitungshinweise-Typ%20SKD30%20SKD330%20SK330.pdf) di 17 mm lascia al massimo 1 mm teorico. La forma della punta può ridurre ancora quel margine. Questa indicazione non autorizza la foratura.

- **Confronta abbinamenti** elenca le controparti con filetto nominale compatibile ed esclude i passi diversi quando entrambi sono dichiarati. Per una vite metrica controlla il riferimento della testa, il pacco attraversato e le rondelle. La penetrazione teorica è la lunghezza meno gli spessori attraversati. Verifica sempre passo, filetto utile e ingaggio minimo. La lunghezza del corpo non certifica la presa.
- **Acquisti del modulo** assegna una quantità alla cassa scelta. Per aggiungere sia inserto sia vite scegli la destinazione in **Confronta abbinamenti**. Il calcolo usa confezioni intere. Verifica se hai già ordinato le stesse parti.
- **Posiziona sul pannello** apre l’editor delle sedi degli inserti. Seleziona mobile o modulo, pezzo e faccia. Clicca nella figura, poi inserisci U e V dai riferimenti indicati. **Ripeti in linea** comprende il primo centro e accetta un interasse con segno. Il diametro esterno e il filetto da soli non bastano a scegliere la punta.
- Verifica diametro, profondità e fondo effettivo. Per le serie [Ensat-SH e SHI](https://www.kerbkonus.de/proddb/pdf/de.ds.30.pdf#page=20) controlla supporto e svasatura. Sui pannelli compositi usa valori confermati dal produttore e da una prova. I codici **IT** collegano modello, tavola, riscontro e lavorazione. Se la sede incontra un altro scavo, correggi la posizione o la scelta del fissaggio.
- Con **Confronta → Prove del produttore** puoi limitarti al materiale e allo spessore documentati. I dati RAMPA per [MDF](https://www.rampa.com/media/f0/bc/b0/1699524052/RAMPA_Produktdatenblatt_MDF.pdf), [betulla multistrato](https://www.rampa.com/media/5c/2b/12/1671200726/RAMPA_Produktdatenblatt_Multiplex_Birke_2021.pdf), [OSB](https://www.rampa.com/media/f6/2a/29/1699524315/RAMPA_Produktdatenblatt_OSB.pdf) e [truciolare](https://www.rampa.com/media/be/d5/3b/1699524352/RAMPA_Produktdatenblatt_Spanplatte.pdf) restano separati dalle quote generali. Una prova può riguardare condizioni differenti o un foro privo di fondo sufficiente. Le prove non vengono trasferite automaticamente al pannello.

I fissaggi senza schema verificabile restano in distinta e nell’anteprima dello Shop. Una voce metallica nel catalogo non implica che il suo montaggio sia eseguibile con la sola DF 500. Per i sistemi che richiedono dime, punte, accessori o attuatori dedicati, consulta la scheda del codice scelto.

## Le verifiche prima di lavorare

**Verifiche** usa il mobile aperto. Se sei in **Composizione cucina** prende in esame l’insieme delle casse.

| Comando | Uso in laboratorio |
| --- | --- |
| Rilievo del locale | Inserisci pareti, scarti laterali, soffitto, posizione e volumi da lasciare liberi. Porte e finestre occupano il volume che riservi alla loro apertura. Controlla pianta e prospetto, salva il rilievo o esporta la scheda |
| Collisioni dinamiche | Prova tutti gli elementi insieme, ciascuno separatamente e il singolo frontale. Ferma l’animazione al primo urto o scegli il punto di massima interferenza. Esporta le coppie critiche in CSV |
| Tolleranze | Inserisci gli scarti misurati di sega, solco, foratura, fresatura, spessore, bordo, finitura e squadra. Controlla nominale, perdita e residuo rispetto all’obiettivo |
| Sostituisci ferramenta | Scegli destinazione e priorità. Confronta nuovi fori, fori da eliminare, pezzi da modificare e costo. Esamina esclusioni e dati ereditati dal profilo prima di applicare |
| Prima dell’incollaggio | Prova a secco, misura le due diagonali di ogni cassa, verifica morsetti disponibili e tempo utile reale. Ripeti le prove dopo una modifica. Esporta l’elenco con le misure e le conferme |

Il simulatore controlla ingombri semplificati e piani del locale a intervalli discreti, fino a 720 posizioni. Può perdere un contatto breve o dovuto ad aperture sfasate. Maniglie, cavi, geometrie interne, deformazioni e cinematismi proprietari richiedono una prova reale. Le verifiche dimensionali non certificano ancoraggi, portata o stabilità.

## Dal foglio al montaggio

| In Officina | Impostazioni e risultato |
| --- | --- |
| Venatura continua | Seleziona tutti i frontali, un gruppo per vano o pezzi scelti. Imposta il verso della fibra. Il gruppo occupa una zona continua dello stesso foglio e comprende le perdite di lama. Se fallisce, riduci il gruppo, modifica il verso o cambia formato |
| Ottimizza per macchina | Confronta le sequenze per pezzo e per macchina, il numero di cambi e i tempi stimati. Prova TSC, DWE e sequenza mista impostando i solchi misurati. Imposta le corse utili del binario e dei riscontri |
| Piano di lavorazione | Filtra per macchina, attività aperte o avvisi. Ogni riga ha un ID e indica quali operazioni devono precederla. HTML e CSV conservano la sequenza completa |
| Montaggio guidato 3D | Avanza fra i passaggi, guarda il gruppo che entra nel modello e spunta le prove. Puoi tornare indietro ed esportare il percorso |

Il piano considera Festool TSC 55 KEB e DeWalt DWE 7492 per il taglio. La KS 120 REB è opzionale su pezzi già separati, nei limiti configurati e con solco corrispondente. Le altre fasi comprendono DF 500, OF 1400, PSC 420, ETS 125 e, se abilitato su coste idonee con sovrametallo, EHL 65. Le forature manuali sono una fase distinta. Per le quote usa sempre anche il piano dei fogli e le tavole.

Le sequenze sono proposte per la lavorazione manuale e al banco. Conferma lame, frese, dime, appoggi e corse sulla tua configurazione. Non sono previsti percorsi CNC.
