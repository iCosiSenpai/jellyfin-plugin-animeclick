# Changelog

## 1.9.0.0

Modalità senza AnimeClick: finché il sito blocca le richieste, il plugin completa le opere con TMDB, TheTVDB e AniList e traduce in italiano con l'AI. Fino a tre AI di riserva, provate in ordine quando il servizio principale rifiuta la chiave, esaurisce la quota o non risponde, ognuna con la sua pausa e con le traduzioni condivise. AniList porta trama e tag da tradurre e generi con nomi italiani fissi; paesi di produzione in italiano. Nuovo passo del setup «Senza AnimeClick».

- [Note complete](docs/releases/1.9.0.0.md)

## 1.8.0.0

AnimeClick blocca le richieste automatiche con una verifica anti-bot di Cloudflare (HTTP 403): il plugin la riconosce, sospende le richieste e riprova da solo, usa le schede, gli elenchi episodi e le ricerche già letti anche se scaduti, non segna più le trame come «senza fonte» durante il blocco e mostra lo stato di AnimeClick in Inizio e Fonti con una verifica manuale. Ricerca più precisa per sequel («Season 2», «3rd Season», «IV»), vocali lunghe giapponesi e titoli come «22/7»; niente più data di uscita fittizia al 1° gennaio. Meno richieste ad AnimeClick e meno letture della libreria; cache che si ripulisce da sola. Lo sblocco tocca solo l'elemento scelto: stagioni ed episodi bloccati a mano restano protetti. Correzioni per lo sblocco dei titoli, il cast parziale, TheTVDB, AniList, le traduzioni AI troncate e il dataset della comunità; rimossi endpoint, impostazioni, JavaScript e CSS inutilizzati.

- [Note complete](docs/releases/1.8.0.0.md)
- [Audit e verifiche](docs/AUDIT-1.8.md)

## 1.7.0.0

Anteprima della scheda AnimeClick prima di salvare un abbinamento, con l'avviso se è già usata nella libreria; stato della cache e rapporto diagnostico senza dati personali in Strumenti; sblocco mirato, che toglie il lucchetto solo agli elementi da riparare e lascia protette le correzioni fatte a mano; riparazione dei titoli di una serie lunga a tranche, senza più attese oltre il tempo massimo; trame di una serie accodate a gruppi. Audit completo di backend e frontend: errori di validazione accanto al campo, vetrina che si può fermare, messaggi chiudibili, bersagli più grandi sul touch, focus visibile in alto contrasto, sezione e filtri ricordati al ricaricamento.

- [Note complete](docs/releases/1.7.0.0.md)
- [Audit e verifiche](docs/AUDIT-1.7.md)

## 1.6.2.0

Azioni rapide senza uscire dalla pagina del plugin: sblocco e identificazione in un solo clic per le schede bloccate in Jellyfin, riparazione dei titoli e completamento/sblocco delle trame direttamente dal pannello di dettaglio della serie o sul singolo episodio, abbinamento diretto della stagione con scheda propria, navigazione «Precedente» / «Successivo» tra gli anime nel pannello laterale, ricerca automatica su AnimeClick all'apertura dalla Libreria, supporto del tasto Invio nei campi di ricerca, prova diretta delle fonti episodio con titolo AnimeClick e azzeramento delle soppressioni del registro di riparazione allo svuotamento della cache.

- [Note complete](docs/releases/1.6.2.0.md)
- [Audit e verifiche](docs/AUDIT-1.6.2.md)

## 1.6.1.0

Rifinitura completa del motore di ricerca e abbinamento, del backend e dell'interfaccia: guardia sull'anno nei sequel per stagione, conservazione dell'ID stagione e separazione della trama serie/stagione nei refresh, pulizia degli ID figli obsoleti e cache immediata quando si corregge un abbinamento, refresh post-traduzione AI anche per le serie, cache delle sottopagine personaggi/relazioni vuote, allineamento tra analisi singola e completa della libreria, protezione lato server della chiave AI al cambio di destinazione e miglioramenti di accessibilità e reattività nella pagina del plugin. README rinnovato.

- [Note complete](docs/releases/1.6.1.0.md)
- [Audit e verifiche](docs/AUDIT-1.6.1.md)

## 1.6.0.0

Corretto il doppio caricamento dopo un aggiornamento (issue #2): lo ZIP contiene un `meta.json` con il nome del plugin, così Jellyfin tiene tutte le versioni sotto lo stesso nome e rimuove la vecchia, e all'avvio il plugin segna come superate le proprie copie più vecchie. Licenza AGPLv3 con termini aggiuntivi (attribuzione, versioni modificate riconoscibili, marchi e mascotte); attribuzione e link al codice sorgente nella pagina del plugin.

- [Note complete](docs/releases/1.6.0.0.md)
- [Audit e verifiche](docs/AUDIT-1.6.md)

## 1.5.0.0

AniList come fonte senza chiave insieme a TMDB: cast giapponese con i personaggi, studio di animazione, date, stato, voto, trailer, copertina e banner, solo nei campi vuoti. L'anno di una stagione senza date arriva dalla catena dei sequel di AniList, se gli episodi coincidono. Gli ID AniList che non corrispondono per tipo o anno vengono ignorati. Nuovo passo AniList nel setup.

- [Note complete](docs/releases/1.5.0.0.md)
- [Audit e verifiche](docs/AUDIT-1.5.md)

## 1.4.0.0

Comunità per tutti: dopo una correzione il plugin chiede se condividerla e la invia tramite il servizio della comunità, senza account; il token GitHub diventa facoltativo. Si condividono anche le stagioni con una scheda propria, applicate agli altri solo se numero di stagione ed episodi coincidono. Elenco approvato aggiornato ogni giorno, controlli automatici e approvazione con un'etichetta, tessera Comunità in Inizio, passo Comunità nel setup e scelta della stagione in «Correggi un abbinamento».

- [Note complete](docs/releases/1.4.0.0.md)
- [Audit e verifiche](docs/AUDIT-1.4.md)

## 1.3.0.0

Pagina del plugin rifatta da zero con l'identità di AnimeClick: setup guidato al primo avvio e solo i passi nuovi dopo gli aggiornamenti importanti, vetrina degli ultimi anime aggiornati, cruscotto della collezione, libreria a locandine con titoli e trame uniti per anime, attivazione delle librerie a un clic e ricerca della scheda su AnimeClick per correggere un abbinamento. Corretti i conteggi dell'analisi di una singola serie, lo stato della condivisione comunitaria appena attivata e «Da verificare», che ora coincide con quanto «Sistema tutti i titoli» ricontrolla.

- [Note complete](docs/releases/1.3.0.0.md)
- [Audit e verifiche](docs/AUDIT-1.3.md)

## 1.2.2.0

Scarta i titoli alternativi di un'altra stagione verificando il titolo inglese originale. Quando manca una fonte coerente, traduce il titolo inglese già valido; esclude i nomi dei file. Correzione trovata sul NAS in anteprima, senza salvare la proposta errata. Include le novità 1.2.1.

- [Note complete](docs/releases/1.2.2.0.md)
- [Audit e verifiche](docs/AUDIT-1.2.2.md)

## 1.2.1.0

«Sistema tutti i titoli» include i nomi inglesi con AnimeClick prioritario, fonti italiane e traduzione AI se necessaria. Protezione dei nomi italiani/incerti e dei blocchi; risultati ancora inglesi rifiutati. Icona cinema nella sidebar Jellyfin 12, collisione OpenAPI risolta e installazione da manifest ripristinata come metodo consigliato nel README.

- [Note complete](docs/releases/1.2.1.0.md)
- [Audit e verifiche](docs/AUDIT-1.2.1.md)

## 1.2.0.0

AnimeClick come unico provider remoto per le librerie anime: identificazione TMDB verificata, completamento dei metadati senza altri plugin e immagini integrate Fanart → TMDB → AnimeClick. Chiavi Fanart personale e di progetto nelle impostazioni, con link e verifica. Numerazione, campi bloccati e immagini esistenti conservati.

- [Note complete](docs/releases/1.2.0.0.md)
- [Audit e verifiche](docs/AUDIT-1.2.md)

## 1.1.2.0

AnimeClick primo campo per campo: i valori generici lasciano spazio alle fonti configurate. Recupero italiano e traduzione dall’inglese anche per serie, film, generi e tag, senza mescolare titolo e trama. Le immagini conservano la precedenza dei provider ad alta risoluzione; nessun aggiornamento immagini o riparazione viene avviato dall’installazione.

- [Note complete](docs/releases/1.1.2.0.md)
- [Audit e verifiche](docs/AUDIT-1.1.2.md)

## 1.1.1.0

Titoli episodio mancanti: ricerca su TheTVDB e TMDB configurati dopo AnimeClick, precedenza all’italiano e traduzione dei soli titoli inglesi con il profilo AI esistente. Verifica degli ID esterni, conservazione dei titoli compilati e indicazione della fonte nell’avanzamento.

- [Note complete](docs/releases/1.1.1.0.md)
- [Audit e verifiche](docs/AUDIT-1.1.1.md)

## 1.1.0.0

La tua libreria con analisi automatica, viste separate, avanzamento reale e interruzione dei lavori. Recupero dei soli titoli mancanti con protezione dei metadati esistenti. Abbinamenti della comunità e invio automatico delle correzioni su GitHub, entrambi facoltativi e disattivati di default.

- [Note complete](docs/releases/1.1.0.0.md)
- [Audit e verifiche](docs/AUDIT-1.1.md)

## 1.0.0.0

Major per Jellyfin 12 e .NET 10: frontend ridisegnato, identificazione automatica più conservativa, identificazione manuale integrata nel refresh Jellyfin e correzioni di cache, concorrenza, rete e traduzioni.

- [Note complete](docs/releases/1.0.0.0.md)
- [Audit e verifiche](docs/AUDIT-1.0.md)

Per la storia precedente consulta le [release 0.x](https://github.com/iCosiSenpai/jellyfin-plugin-animeclick/releases).
