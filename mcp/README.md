# Da una foto a Incastro sul Mac

Allega l’immagine in Codex e indica le misure esterne che conosci. Puoi chiedere, per esempio,

> Ricostruisci questa libreria da foto. Chiedimi le quote mancanti e indica quelle stimate. Controlla i pannelli passanti, poi crea la bozza e aprila in Incastro sul Mac.

Codex interpreta l’immagine e prepara i parametri. Il server MCP locale riceve solo quote e scelte di progetto. Comunica con Codex tramite lo standard input e lo standard output del processo, senza porte in ascolto, richieste al sito, OAuth o accesso al Portachiavi. La foto e la conversazione restano soggette all’elaborazione di Codex.

## Modificare la bozza

I file sono in **Da foto a Incastro → Bozze locali**, accanto alla cartella di questo progetto. Il nome riporta finitura, larghezza, altezza e profondità in millimetri. Per riaprire un file usa **File → Apri progetto…** (⌘O) oppure **Apri con → Incastro** nel Finder.

1. Nel **Modello 3D** fai clic su un frontale o nello spazio vuoto di un vano. Puoi anche scegliere il modulo e il vano in **Vani e frontali**.
2. Scegli **Aperto**, **Anta**, **Due ante** o **Cassetti**. Il numero di cassetti disponibile dipende dallo spazio e dalle guide. Se un’anta copre più spazi, modificandone uno dividi il frontale continuo.
3. Regola il verso delle cerniere e il colore del vano selezionato. Per i frontali a filo apri **Fughe del vano** e regola ogni bordo in millimetri. Presa e spessore riguardano il modulo. Per le altre regolazioni apri **Posa e ferramenta**. Per modificare la disposizione dei moduli usa **Struttura**.
4. **Rimuovi tutte le ante** chiede conferma e conserva cassetti, ripiani e schiene. Agisce sulle ante a battente dei moduli modificabili. **Annulla** ripristina lo stato precedente. **Nascondi frontali** cambia solo la vista.

Per togliere un solo elemento apri **Componenti** o premi **⌘ K** e scrivi **asta vano 1**. Verifica il codice del modulo. Puoi attivare **Interni** e premere direttamente l’asta o la mensola, anche dietro due ante. Con **Seleziona altri interni** aggiungi altri elementi dello stesso vano. Scegli **Prova rimozione**, controlla **Prima** e **Dopo** e conferma con **Rimuovi**. I ripiani laterali rimasti conservano le proprie altezze. Per liberare il vano controlla la voce **Svuota gli interni**. **Annulla** ripristina la selezione rimossa in un solo passo.

Puoi provare il percorso nel [guardaroba di esempio](../Esempi/Guardaroba%20componibile.cucina.incastro.json). La [guida illustrata](../docs/MODELLAZIONE-DIRETTA.md) mostra le rimozioni, le forature e i confronti. Per un battente senza maniglia scegli [Apertura a pressione](../docs/APERTURE-E-PRESE.md).

Incastro conserva il lavoro nella cronologia locale. Usa **Salva** per esportare una copia con le modifiche. I file di partenza rimangono invariati. Prima di produrre i pezzi controlla le quote interne stimate, gli ingombri di apertura, le giunzioni e le lavorazioni.

## Chiedere le aperture già nella bozza

> Crea un mobile in betulla da 1.040 × 910 × 420 mm, spesso 18 mm, con due vani e un’anta a filo per vano. A sinistra lascia 490 mm netti e metti un Blum TIP-ON 956A1004. A destra usa un foro passante. Le cerniere vanno sui fianchi esterni. Verifica le posizioni prima di creare il file.

Il codice dell’inserto identifica la variante. Se manca un dato necessario per scegliere fra due prodotti, chiariscilo nella conversazione. Le ante a filo e a sormonto hanno requisiti diversi. Consulta [montaggio, dime e riferimenti](../docs/APERTURE-E-PRESE.md). In una bozza a filo il TIP-ON lungo può richiedere il supporto 956A1201. Incastro lo aggiunge al fabbisogno.

In `get_capabilities` il server locale indica i sette articoli. Con `validate_draft` controlla per ciascuna posa il battente, l’appoggio, la luce e l’eventuale accessorio. `bore` indica un foro in costa, `adapter` un supporto esterno e `template` un riferimento per la dima IKEA. I controlli di progetto non sostituiscono la verifica delle cerniere e della dima. Se la chat era già aperta prima dell’aggiornamento, può conservare lo schema precedente fino al riavvio del server MCP.

## Configurazione per Codex

Servono macOS, Node.js 22.13 o successivo, PHP CLI di Homebrew e l’app compilata in `dist/desktop/Incastro.app`. Dalla radice del progetto, con le dipendenze installate, esegui i comandi seguenti. La registrazione sostituisce un’eventuale configurazione Codex con lo stesso nome. Il servizio web rimane indipendente.

~~~sh
npm run build:desktop
codex mcp add incastro -- "$(command -v node)" "$PWD/mcp/stdio.mjs"
codex mcp get incastro
~~~

Verifica che il comando usi Node e `mcp/stdio.mjs`. Se una sessione già aperta mostra ancora i vecchi strumenti, riavvia Codex. Ripeti la registrazione se sposti il progetto o cambi il percorso di Node.

## Strumenti locali

Il [formato dei parametri v1](../hosting/MCP.md#specifica-v1) è condiviso con l’edizione web. Il validatore PHP viene eseguito localmente. Il motore di Incastro ricostruisce poi il progetto e ne controlla l’assemblaggio.

| Strumento | Risultato |
| --- | --- |
| `get_capabilities` | Schema, unità e indicatore `local` |
| `validate_draft` | Specifica normalizzata, riepilogo e avvisi senza creare file |
| `create_draft` | File nativo, identificatore `draftId` e percorso relativo |
| `update_draft` | Variante da `spec` e `patch`. Se cambi i moduli passa la lista completa |
| `open_incastro` | Apre il file identificato da `draftId` nell’app Mac |

A parità di contenuto il server riusa il file. Per l’apertura accetta solo un identificatore di bozza, verifica il contenuto e rifiuta percorsi arbitrari o file modificati. Per aprire una copia modificata usa il menu dell’app.

## Collaudo

~~~sh
node --test test/mcp-locale.test.js
node hosting/tests/codex-mcp.mjs --local
~~~

La seconda prova usa una sessione effimera di Codex e crea una bozza di esempio e una variante. Aggiungi `--open` per aprire il progetto di esempio e confrontarlo con la copia caricata da Incastro. Questa opzione cambia la composizione attiva. Salva il lavoro in corso prima della prova.
