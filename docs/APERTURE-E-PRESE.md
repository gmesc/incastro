# Aperture a pressione e prese per le dita

Se hai scaricato il progetto da GitHub, [compila i sorgenti](../README.md#sorgenti) per ottenere le funzioni descritte qui.

Apri [Incastro](../Incastro.html) e carica [Ante a pressione](../Esempi/Ante%20a%20pressione.incastro.json) con **Apri**. Il mobile di esempio ha due battenti e un ripiano fisso a metà altezza. Se hai un progetto in corso, salvalo prima di provare l’esempio.

## Scegliere l’inserto per un’anta

Seleziona un battente e premi **Apertura a pressione**. Puoi anche usare **⌘ K** o **Ctrl K** e scrivere una marca o un codice. In **Shop → Aperture a pressione** trovi le schede e il comando **Prova sull’anta**. Il codice sotto il nome distingue le varianti. I collegamenti servono a verificare disponibilità, colore, confezione e prezzo.

![Scelta degli inserti nello Shop, con IKEA UTRUSTA selezionato e il pulsante per provarlo su un’anta](immagini/aperture.png)

| Marca e riferimento | Montaggio previsto | Controllo da fare |
| --- | --- | --- |
| [Blum TIP-ON 956.1004 · corto](https://www.galaxus.ch/de/s4/product/blum-tip-on-956-zubehoer-moebelbeschlag-25466812) | Foro Ø10 × 50 mm oppure supporto diritto 956.1201 | Anta a sormonto fino a 1.300 mm, cerniere senza molla |
| [Blum TIP-ON 956A1004 · lungo](https://www.beschlaege-shop.ch/de/produkt/druckschnaepper-blum-tip-on-956a1004-langversion-10x76-mm-mit-magnet-seidenweiss) | Foro Ø10 × 76 mm oppure supporto diritto 956A1201 | Anta a filo o a sormonto da 1.300 mm, cerniere senza molla |
| [Hettich Push to open Magnet 9089631](https://shop.hettich.com/ch_EN/Hinges/Opening-systems/Push-to-open/Magnet%2C-for-drilling-in%2C-Short-travel%2C-anthracite/p/9089631) | Foro Ø10 × 50 mm | Sormonto totale, cerniere senza chiusura automatica |
| [Hettich Push to open Magnet 9089632](https://shop.hettich.com/it_EN/Hinges/Opening-systems/Push-to-open/Magnet%2C-for-drilling-in%2C-Long-travel%2C-anthracite/p/9089632) | Foro Ø10 × 70 mm | Come il modello corto, con corsa più lunga |
| [Salice Push magnetico DPMSNG](https://www.ebeschlaege.de/schnapper-salice-push-dpmsng-grau.html) | Foro Ø10 × 40 mm e controcricchetto adesivo DP38XX91 a parte | [Cerniere PUSH con molla di apertura](https://www.salice.com/ww/it/prodotti/cerniere/apertura-push-per-ante-senza-maniglie/push-serie-200-apertura-110-applicazione-standard) |
| [IKEA UTRUSTA 802.302.24](https://www.ikea.com/ch/it/p/utrusta-sistema-di-apertura-a-pressione-80230224/) | Posa interna con dima, confezione da due | Sistema per ante da cucina |
| [IKEA KOMPLEMENT 006.300.37](https://www.ikea.com/ch/de/p/komplement-druckoeffner-00630037/) | Posa interna con dima, confezione singola | Ante PAX da 50 cm, escluse le ante da 25 cm e gli angoli |

**Prima di forare**, controlla il codice esatto, la cerniera, la dima e l’anta reale. Le misure del foro indicano diametro e profondità. La **luce posteriore** è la distanza fra il retro dell’anta e il piano di battuta. La **corsa di azionamento** serve a far scattare il dispositivo. La **corsa di espulsione** è lo spostamento che aiuta ad afferrare l’anta.

- Per [Blum, pagine 10 e 11](https://d2.blum.com/services/BEC003/tip0001-ep-234_ep_dok_bau_%24sit-it_%24aof_%24v6.pdf#page=10) la prova usa la piastrina adesiva e una luce minima di 2,6 mm. La variante con vite richiede 3,1 mm. Lo scatto illustrato è indicativo, circa 17 mm per la versione corta e 38 mm per la lunga.
- Per [Hettich](https://catalog.hettich.com/General/TA_2025/de_DE/catalogs/TA_2025_de_DE/pdf/save/bk_125.pdf#page=1) gli 1,4 mm descrivono l’azionamento. Per Salice verifica [corpo e riscontro](https://www.salice.com/downloads/2853/2135/Salice-Magnetic-Push-release-devices-and-retaining-catches-ITA.pdf#page=1) e [posizione del foro](https://www.salice.com/downloads/2853/2142/Salice-Magnetic-Push-applications-ITA.pdf#page=1). Per i modelli privi di luce minima documentata Incastro propone 3 mm come valore di prova da verificare.
- La larghezza del frontale permette di stimare la classe da 50 cm di KOMPLEMENT. Controlla la compatibilità PAX nelle [istruzioni IKEA](https://www.ikea.com/ch/it/customer-service/knowledge/articles/188d58fg-3e04-46eg-9c3b-ge989gd6709d.html). La posa IKEA e i supporti esterni Blum sono indicativi. Incastro riporta la posizione e lascia i fori di fissaggio alla dima. La verifica della molla della cerniera resta a chi sceglie la ferramenta.

Se parti da una foto, puoi [chiedere alla chat il codice per ogni vano](../mcp/README.md#chiedere-le-aperture-già-nella-bozza). La posa resta modificabile dopo l’apertura del progetto.

## Regolare il punto di pressione

1. Nel progetto di esempio scegli **A1.1**, poi **Coppia di ante**. I due battenti misurano 497 × 946 mm. Per un solo battente lascia **Solo questa anta**.
2. Scegli **Blum TIP-ON 956 corto**, **Ripiano fisso** e **Foro in costa**. Trascina il punto blu o usa i tasti freccia. Sul ripiano regoli la distanza dal bordo libero, sul fianco l’altezza dal basso. L’altra coordinata segue il pannello che riceve il foro.
3. Prova **45 mm** dal bordo libero e **2,6 mm** di luce. Il centro del foro è a 473 mm dal basso del battente. Guarda prima il **Prospetto** e poi la **Sezione**. Con **Prova lo scatto** vedi il movimento indicativo del puntale Blum.

![Doppia anta, fori sul ripiano R1.1, quote di posa e sezione dell’inserto](immagini/posa.png)

Con **Automatico** Incastro cerca un appoggio compatibile e indica quello scelto. Se il foro urta una lavorazione, controlla il pezzo e la croce rossa. Trascina il punto o prova la quota suggerita, se presente. Nell’esempio seguente il primo giunto occupa la sede e passare da 45 a 49 mm libera il foro. La proposta dipende dalle lavorazioni del singolo mobile.

![Su un altro mobile il foro sul cielo incontra un giunto. La croce rossa localizza il conflitto e il comando propone 49 mm](immagini/foro-in-costa.png)

Controlla **Prima** e **Dopo**. Se una presa viene sostituita, il riepilogo la indica. Una presa condivisa richiede di selezionare la coppia. La luce posteriore resta comune ai battenti dello stesso vano per mantenere allineati i frontali. Verifica gli ingombri, soprattutto dietro le ante a filo.

Usa **Applica all’anta** o **Salva posa**. Seleziona un’anta nel modello. Tocca il punto blu o usa **Premi** e **Richiudi** per provare quel battente. Sugli schermi piccoli il pulsante resta nella scheda della quota. Per cambiare o togliere il meccanismo riapri la scheda, anche da **Componenti**. **Annulla** ripristina la configurazione precedente.

![Battente sinistro aperto nel modello con il punto di pressione che segue l’anta e il comando Richiudi](immagini/pressione.png)

Il conteggio considera un meccanismo per battente. In **Shop** controlla le confezioni, i supporti e i riscontri da acquistare a parte. Aggiungi i prezzi mancanti prima del preventivo. Per un inserto da incasso verifica il foro in costa nelle lavorazioni e nel CSV. Un simbolo di posa con dima non genera una foratura eseguibile.

## Progettare una presa che il dito possa agganciare

Apri **Presa fresata** da **Ripiani e frontali** o dalla ricerca. Scegli il tipo di frontale. Trascina il centro sul prospetto per posizionare la presa. In sezione trascina i punti blu per provare le misure disponibili. **Esc** durante il gesto ripristina la misura di partenza.

| Forma | Come funziona |
| --- | --- |
| Gola continua sul bordo | Il labbro corre lungo la costa. Controlla la fuga con i frontali vicini chiusi. |
| Asola o foro passante | L’apertura attraversa il frontale e, sul cassetto, anche il controfrontale corrispondente. |
| Asola o rettangolo con ritorno a 45° | Lo scavo si allarga dietro il labbro di 6 mm per consentire la presa. Il fondo può essere naturale o colorato. |

Nell’esempio il frontale è spesso 20 mm. La presa misura 36 × 151 mm, è profonda 13 mm e lascia un fondo di 7 mm con finitura **Bosco**. Per questa lavorazione Incastro richiede almeno 4 mm di fondo. Puoi usare **Rendi passante con le stesse misure** per mantenere la luce e togliere il fondo.

![Sezione del ritorno a 45 gradi con le frecce di modifica del profilo e del centro](immagini/presa.png)

Per una sagoma locale in **Dettagli** puoi scegliere un’apertura passante o un fondello colorato. Qui il foro circolare da 42 mm ha un ritorno da 6 mm e un fondello **Terracotta** di 2 mm in una battuta a filo del retro. Il fondello è un pezzo distinto. Nella presa fresata della figura precedente il colore è una finitura integrata sul fondo dello scavo.

![Dettaglio della presa circolare con il ritorno da 6 mm e il fondello a filo in terracotta](immagini/fondello.png)

Per spostare più maniglie insieme usa **Seleziona ante** o **Maiusc + clic**. Verifica le posizioni speculari sul modello prima di confermare. Pomoli e maniglie applicate restano disponibili. Riaprendo un progetto precedente verifica le prese fresate in sezione, perché i vecchi incavi sono ricalcolati con la nuova geometria.

Le quote descrivono il profilo finito. Controlla materiale residuo, accesso delle dita e compatibilità dell’utensile su un campione dello stesso spessore. La prova in 3D non misura il comfort della mano né la forza di apertura.

[Modificare le quote e rimuovere i componenti](MODELLAZIONE-DIRETTA.md)
