# Da una foto a una bozza Incastro sul web

Questa guida riguarda il servizio remoto. Per generare e aprire file direttamente sul Mac segui la [guida al server MCP locale](../mcp/README.md). Le due configurazioni sono indipendenti.

In Codex, allega una foto frontale o di tre quarti e indica larghezza, altezza e profondità. Se conosci spessori, tipo di frontali o ferramenta, aggiungili. Puoi usare questa richiesta.

> Ricostruisci questa libreria usando Incastro. Leggi le misure esterne dalla foto, chiedimi quelle mancanti e distingui le quote stimate. Controlla i pannelli passanti, poi restituisci il link della bozza modificabile.

Codex interpreta l'immagine in chat. L'endpoint HTTPS accetta solo parametri di progetto. Il link apre il generatore di mobili dopo il normale login di Incastro. Ogni link identifica uno spazio di lavoro locale separato. Riaprendo lo stesso link nello stesso profilo del browser si ritrovano le modifiche locali. Un altro browser ricostruisce la versione iniziale. Con **Salva** scarichi il file completo per trasferire le modifiche o conservarle anche se cancelli i dati del browser.

Le luci lette da una prospettiva sono stime. Controlla quote interne, vincoli del supporto, aperture, schiene, ferramenta e lavorazioni in Incastro prima di produrre pezzi. Il server esegue controlli preliminari sugli ingombri. Il motore 3D esegue i controlli di assemblaggio all'apertura.

## Specifica v1

Tutte le quote sono millimetri interi. Ogni modulo è una cassa frontale e condivide con le casse adiacenti un solo spessore. Con due moduli alti 400 mm e pannelli da 18 mm, il secondo parte a 382 mm e l'altezza totale è 782 mm.

~~~json
{
  "width": 800, "height": 782, "depth": 320, "thickness": 18,
  "finish": "birch", "grip": "round", "fastening": "mixed",
  "modules": [
    {"x": 0, "y": 0, "w": 800, "h": 400, "fronts": "R"},
    {"x": 0, "y": 382, "w": 800, "h": 400, "clear": [340], "fronts": "--", "backs": [2]}
  ]
}
~~~

- Origine in basso a sinistra. Fino a 24 moduli, ciascuno con 1–6 vani. La profondità è comune. In assenza di moduli viene creata una sola cassa.
- Le luci nette in `clear` escludono l'ultima, ricavata per differenza. Le ante sono interne se non specifichi `doorFit`. L indica la cerniera a sinistra, R a destra e il trattino indica un vano aperto. Le schiene interne da 15 mm sono indicate per numero di vano a partire da 1.
- Finiture birch o black, prese round, lip o none. fullTop estende un cielo continuo. Le ante da 20 mm, le prese e gli altri dettagli restano modificabili in Incastro.
- Il serraggio mixed combina M6 ed eccentrici. mixedD8 combina M6 e KV/MSV. cam34, d8 e domino selezionano una famiglia. pattern può contenere D e S, per esempio DSD. Omettilo per la disposizione automatica. Il modello 3D mantiene gli interventi per singolo giunto.

### Ante a pressione

Nel singolo modulo, `doorFit` può essere `inset` (a filo) o `overlay` (a sormonto). Il campo facoltativo `openers` contiene una voce per vano, nello stesso ordine di `fronts`. Usa il codice articolo per un battente a pressione e `-` per un vano aperto o per mantenere la presa di progetto. Senza questi due campi la bozza conserva il comportamento precedente. Verifica su `get_capabilities` che il server in uso supporti la versione estesa.

~~~json
{
  "width": 1040, "height": 910, "depth": 420, "thickness": 18,
  "finish": "birch", "grip": "round", "fastening": "domino",
  "modules": [
    {"x": 0, "y": 0, "w": 1040, "h": 910, "clear": [490],
     "fronts": "LR", "doorFit": "inset", "openers": ["956A1004", "-"]}
  ]
}
~~~

Il primo battente usa il TIP-ON lungo, il secondo mantiene il foro passante. Confronta le [sette varianti di apertura](../docs/APERTURE-E-PRESE.md) con le cerniere e la dima disponibili. Il codice di un prodotto con supporto o con dima non autorizza fori di fissaggio stimati. Controlla la profondità di cassa e gli eventuali sormonti sulle giunzioni prima di confermare la composizione.

### Comandi

| Strumento | Funzione |
|---|---|
| get_capabilities | Indicazioni e schema aggiornato |
| validate_draft | Verifica preliminare e specifica normalizzata |
| create_draft | Specifica e link della bozza |
| update_draft | Variante a partire da spec e patch. Una nuova lista moduli sostituisce la precedente |
| open_incastro | Nuovo link da una specifica |

## Accesso riservato

Il server PHP usa Streamable HTTP su https://incastro.insegnai.ch/mcp. I client inviano JSON-RPC via POST. La modalità è senza stato, con risposta JSON e senza stream SSE persistente. Il client locale macOS parla stdio con Codex e inoltra le richieste a un solo dominio HTTPS tramite X-Incastro-Mcp. Rimuove i metadati del client e rifiuta i reindirizzamenti. La credenziale è nel Portachiavi, separata da quella del sito. La configurazione è per Codex su questo Mac. Collegare ChatGPT con un account riservato richiede un ulteriore flusso di accesso compatibile con ChatGPT.

Il file privato data/mcp.json sul server contiene l'impronta della credenziale e una chiave indipendente per i link. I dati della bozza sono cifrati con autenticazione nel frammento dell'indirizzo. La pagina invia il contenuto cifrato via POST a /bozza dopo il login. Il server non mantiene una raccolta delle bozze. Chi ha sia il link sia l'accesso al sito può ricostruire il progetto iniziale. I link non hanno scadenza individuale. Sostituire la chiave di cifratura li invalida tutti. Per revocare solo l'accesso del client sostituire l'impronta lasciando invariata la chiave.

## Collaudo e manutenzione

Per una nuova installazione, compila il client con `node hosting/macos/build-mcp.mjs`. Dopo la distribuzione verificata del sito, il comando `python3 -B hosting/deploy/provision_mcp.py --attiva` genera i segreti sull'hosting e inserisce la credenziale nel Portachiavi. Il comando si rifiuta di sovrascrivere una configurazione esistente. Conserva l'eseguibile firmato localmente al percorso registrato in Codex.

~~~sh
codex mcp add incastro -- "$PWD/dist/IncastroMCP"
node hosting/tests/codex-mcp.mjs
~~~

Il test apre una sessione effimera nel client Codex senza avviare un turno del modello. Prova i cinque strumenti e salva la risposta in una cartella privata sotto .build/mcp. Il test locale completo con login di prova è incluso in `node hosting/tests/local.mjs`. Per ripetere il confronto con le due librerie, rendi disponibili i parametri locali 01.json e 02.json sotto .build/mcp e usa INCASTRO_TEST_FOTO=1. Le fotografie, gli indirizzi delle bozze e le credenziali rimangono esclusi dalla distribuzione.
