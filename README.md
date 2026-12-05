# AnimeClick Metadata per Jellyfin

<p align="center">
  <img src="assets/logo.png" alt="Logo di AnimeClick Metadata Plugin, sviluppato da iCosiSenpai" width="150" />
</p>

<p align="center">
  <strong>Tutti i tuoi anime in italiano su Jellyfin.</strong><br />
  Titoli, trame, episodi, cast, generi e locandine ad alta definizione con un solo plugin, guidato da <strong>AnimeClick.it</strong>.
</p>

<p align="center">
  <a href="https://github.com/iCosiSenpai/jellyfin-plugin-animeclick/releases/latest"><img src="https://img.shields.io/github/v/release/iCosiSenpai/jellyfin-plugin-animeclick?label=release" alt="Release" /></a>
  <a href="https://github.com/iCosiSenpai/jellyfin-plugin-animeclick/actions/workflows/build.yml"><img src="https://img.shields.io/github/actions/workflow/status/iCosiSenpai/jellyfin-plugin-animeclick/build.yml?branch=main" alt="Build" /></a>
  <a href="#installazione"><img src="https://img.shields.io/badge/Jellyfin-12.0%2B-7b68ee" alt="Jellyfin 12.0+" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/iCosiSenpai/jellyfin-plugin-animeclick" alt="Licenza" /></a>
</p>

<p align="center">
  <a href="#-lettera-aperta-anche-litalia-del-self-hosting-merita-i-suoi-dati">Lettera aperta</a> ·
  <a href="#installazione">Installa in 1 minuto</a> ·
  <a href="#primo-avvio">Primo avvio</a> ·
  <a href="#il-pannello-di-controllo">Pannello di controllo</a> ·
  <a href="#come-lavorano-le-fonti">Fonti integrate</a> ·
  <a href="#comunit%C3%A0">Comunità</a> ·
  <a href="#domande-frequenti">Domande frequenti</a> ·
  <a href="https://github.com/iCosiSenpai/jellyfin-plugin-animeclick/issues">Segnala un problema</a>
</p>

---

## 📣 Lettera aperta: anche l'Italia del self-hosting merita i suoi dati

> **In breve:** da fine novembre 2026 AnimeClick.it blocca qualsiasi programma con una verifica anti-bot di Cloudflare, e il plugin non riesce più a leggere schede nuove. Non esiste un'API, nemmeno a pagamento. Ho chiesto una soluzione e aspetto risposta. Se vuoi aiutare, [qui sotto](#facciamoci-sentire) trovi come.

### Siamo tanti, e siamo rimasti indietro

In Italia siamo tantissimi a gestire in casa la nostra libreria: Jellyfin, Plex, Emby, Kodi, un NAS in salotto, un mini PC sotto la TV, un vecchio computer in cantina che non si spegne mai. Lo facciamo per passione, per conservare i DVD e i Blu-ray che abbiamo comprato, per avere tutto in un posto solo, per non dipendere da un abbonamento che domani può togliere la serie che stavamo guardando.

Eppure, appena cerchiamo metadati **in italiano**, sbattiamo sempre contro lo stesso muro: **non esiste un servizio ufficiale da interrogare.** Chi scrive un plugin, un'app o un sito negli Stati Uniti trova database aperti, API documentate e chiavi, gratuite o a pagamento. Lo stesso succede in Francia, in Germania, in Giappone, in Brasile. Da noi no. Siamo anni indietro, e non solo rispetto all'America: rispetto a quasi tutti.

Il risultato lo conosce chiunque abbia provato: titoli in inglese, trame mancanti, stagioni accorpate male, adattamenti italiani che esistono da vent'anni ma che nessun programma riesce a trovare. E ogni sviluppatore che prova a rimediare deve arrangiarsi da solo, rifacendo da capo lo stesso lavoro.

### AnimeClick: il patrimonio c'è, la porta no

**AnimeClick.it** è da tanti anni il punto di riferimento per gli anime e i manga in italiano. È costruito dal lavoro enorme di una redazione e di una comunità di volontari, e questo plugin esiste proprio perché quel lavoro è prezioso: titoli italiani, trame, edizioni, doppiaggi, episodi.

Proprio per questo è frustrante che una realtà così grande non offra **nessun modo** di usare quei dati fuori dal sito. Niente API, niente accesso a pagamento, niente licenza per progetti personali, niente per chi vuole costruire un'app, un bot o un sito. Il patrimonio c'è, ma la porta è chiusa.

### Com'è andata

- **Aprile 2026.** Ho scritto ad AnimeClick chiedendo un accesso in sola lettura. Mi hanno risposto che non hanno API, ma che potevo leggere le schede in modo "etico", senza bombardare il sito e con una cache. Ho fatto esattamente così: una richiesta al secondo, cache di 48 ore, solo le pagine necessarie, attribuzione e link alla scheda di AnimeClick in ogni opera.
- **Fine novembre 2026.** Tutte le pagine del sito sono finite dietro la verifica anti-bot di Cloudflare, senza eccezioni per chi era stato autorizzato. Da quel giorno il plugin non riesce più a leggere schede nuove, e molti di voi mi hanno scritto su GitHub e Instagram per un "errore 403".
- **Dicembre 2026.** Ho proposto soluzioni concrete e a costo zero per loro: una regola Cloudflare per un solo servizio del progetto, con cache condivisa e limiti stretti, revocabile in qualsiasi momento, oppure un accesso ufficiale **anche a pagamento**. Ho sollecitato e sto ancora aspettando una risposta.

### Cosa chiedo

**Non aggirerò quel blocco.** I dati sono loro, e un progetto che vive di rispetto per le fonti non può comportarsi diversamente. Ma lo dico chiaramente: **un accesso ufficiale, anche a pagamento e anche limitato, lo pagherei volentieri**, e come me chiunque costruisca qualcosa per la comunità italiana.

Non serve niente di complicato:
- una API in sola lettura, anche con una chiave personale e un limite di richieste;
- oppure un abbonamento per sviluppatori, o una quota associativa che includa l'accesso;
- oppure, almeno, una lista consentita per i progetti che si sono presentati e rispettano le regole.

Ci guadagnerebbero tutti: chi fa self-hosting, chi sviluppa app e siti, e AnimeClick stesso, che vedrebbe i propri dati usati **con attribuzione e con un link al sito**, invece che copiati di nascosto da chi non chiede il permesso a nessuno.

### Facciamoci sentire

Una persona sola che scrive è un caso isolato. Cento persone che scrivono con educazione sono un segnale. Se il plugin ti è utile, o ti è stato utile:

1. **Lascia una ⭐ al progetto.** È il modo più semplice per far vedere quanti siamo.
2. **Racconta la tua esperienza nelle [issue del progetto](https://github.com/iCosiSenpai/jellyfin-plugin-animeclick/issues)**: che server usi, quanti anime hai in libreria, cosa ti manca. Sono i numeri che posso portare ad AnimeClick.
3. **Scrivi ad AnimeClick, una volta e con gentilezza**, dal modulo di contatto di [AnimeClick.it](https://www.animeclick.it) o nella sezione social del sito. Racconta che usi il plugin per Jellyfin e che vorresti un modo ufficiale, anche a pagamento, per usare i loro dati in casa tua.
4. **Se sei socio o sostenitore di AnimeClick, dillo.** Chi contribuisce al sito ha più voce di chiunque altro.
5. **Condividi questa pagina** con chi fa self-hosting, sviluppa app o gestisce una comunità anime italiana.

**Per favore, con rispetto.** Dall'altra parte ci sono volontari che tengono in piedi il sito da anni. Niente spam, niente insulti, niente messaggi a raffica: farebbero solo chiudere la porta per sempre. Un messaggio educato, firmato, che spieghi chi sei e cosa ti serve vale più di cento proteste.

Un esempio, da adattare con parole tue:

> *Ciao, uso AnimeClick e il plugin per Jellyfin che legge le vostre schede per avere la mia libreria anime in italiano. Da fine novembre il plugin non funziona più per via della verifica Cloudflare. Vi chiederei di valutare un accesso ufficiale per questi progetti, anche a pagamento: lo userei volentieri, con attribuzione e link al vostro sito. Grazie per il lavoro che fate.*

### Nel frattempo

Il plugin non si ferma: usa le schede già lette (anche se scadute) e completa ciò che manca con le altre fonti integrate, TMDB, TheTVDB e AniList. Dalla 1.9 traduce in italiano con l’AI quello che queste fonti hanno solo in inglese, con fino a tre AI di riserva. Con una chiave TMDB gratuita i titoli e le trame in italiano arrivano comunque per gran parte delle serie. I dettagli sono in [Come lavorano le fonti](#come-lavorano-le-fonti).

Appena AnimeClick risponderà, aggiornerò questa pagina, qualunque sia la risposta.

— Alessio (iCosiSenpai)

---

## Perché usare AnimeClick Metadata

Organizzare una libreria anime in italiano su Jellyfin richiede spesso di combinare più plugin diversi, ritrovandosi comunque con titoli in inglese, trame mancanti o stagioni accorpate male. **AnimeClick Metadata** risolve il problema alla radice:

- **L'enciclopedia italiana degli anime come prima fonte:** importa titoli italiani, trame, generi, tag, sigle (opening ed ending) e titoli degli episodi direttamente da **AnimeClick.it**, senza bisogno di chiavi o registrazioni.
- **Un solo plugin per tutta la libreria anime:** integra già al suo interno **AniList**, **TMDB**, **TheTVDB** e **Fanart.tv**. Non devi installare altri plugin separati per avere il cast giapponese, lo studio d'animazione, i trailer, i loghi o gli sfondi in 4K.
- **Traduzione AI automatica quando manca l'italiano (opzionale):** se un episodio appena uscito ha il titolo o la trama solo in inglese, il plugin può tradurlo automaticamente in italiano tramite il servizio AI che preferisci (in cloud o in locale sul tuo server).
- **Sicuro e rispettoso della tua collezione:** non inventa mai titoli o trame quando un dato manca, rispetta sempre i campi che hai bloccato manualmente in Jellyfin e verifica che tipo di opera, anno e numero di episodi coincidano prima di collegare una scheda o una stagione.

---

## Installazione

> [!IMPORTANT]
> **Requisiti:** il plugin funziona esclusivamente con **Jellyfin 12.0 o successivo** (.NET 10), verificato su Jellyfin 12.0 e 12.1. Le vecchie versioni `0.x` per Jellyfin 10.x sono obsolete e non più supportate: se usi ancora Jellyfin 10, aggiorna prima il server alla versione 12 e poi installa il plugin dal catalogo.

### Dal catalogo Jellyfin (consigliata)

È il metodo più semplice: Jellyfin scarica il plugin da solo e ti avvisa a ogni nuovo aggiornamento.

1. Apri Jellyfin e vai in **Dashboard → Plugin → Repository**, quindi premi il pulsante **Aggiungi** (`+`).
2. Compila i due campi così:
   - **Nome repository:** `iCosiSenpai Plugins`
   - **URL repository:**
     ```text
     https://raw.githubusercontent.com/iCosiSenpai/iCosiSenpai-Plugins/main/manifest.json
     ```
3. Premi **Salva**, apri la scheda **Catalogo** in alto e cerca **AnimeClick Metadata**.
4. Premi **Installa**, **riavvia Jellyfin** e apri le impostazioni del plugin dalla Dashboard.

<details>
<summary><strong>Installazione manuale da file ZIP (alternativa senza catalogo)</strong></summary>

Se preferisci installare manualmente una versione specifica:

1. Scarica il pacchetto `AnimeClick.Plugin.zip` dall'[ultima release ufficiale](https://github.com/iCosiSenpai/jellyfin-plugin-animeclick/releases/latest).
2. Ferma Jellyfin e conserva una copia di sicurezza della tua configurazione.
3. Se avevi installato versioni precedenti a mano, sposta le vecchie cartelle di AnimeClick **fuori dalla cartella `plugins`**. Estrai il contenuto dello ZIP in un'unica sottocartella dentro `plugins` (usa sempre lo ZIP ufficiale, che include `AnimeClick.Plugin.dll`, `HtmlAgilityPack.dll`, `meta.json`, `LICENSE` e `NOTICE`).
4. Riavvia Jellyfin e apri le impostazioni del plugin dalla Dashboard.

</details>

---

## Primo avvio

La prima volta che apri la pagina del plugin troverai una **configurazione guidata** di un paio di minuti, in sei passaggi:

1. **Benvenuto:** cosa porta il plugin e cosa resta facoltativo.
2. **Fonti:** inserisci la chiave gratuita **TMDB** (consigliata per riconoscere subito le opere e scaricare le immagini originali) e, se vuoi, la chiave personale **Fanart.tv**; puoi verificarle all'istante con un clic. Qui scegli anche se usare **AniList**, che non chiede chiavi. **TheTVDB** e la **Traduzione AI** si configurano dopo, nella scheda **Fonti**.
3. **Preferenze:** le opzioni consigliate per avere la libreria in italiano sono già selezionate. Puoi disattivare liberamente ciò che non ti interessa; **Salva e continua** salva fonti e preferenze.
4. **Librerie:** spunta le librerie che contengono i tuoi anime e premi **Attiva nelle librerie scelte**. AnimeClick diventerà il primo fornitore di metadati per serie, stagioni, episodi e film in quelle librerie, lasciando intatte le altre cartelle del tuo server.
5. **Comunità:** scegli se ricevere gli abbinamenti approvati dalla comunità e se condividere le tue correzioni (chiedendo ogni volta, sempre o mai).
6. **Fatto:** il riepilogo di ciò che è attivo, con i collegamenti alla vetrina e alla libreria.

> [!TIP]
> **Nessuna sorpresa dopo gli aggiornamenti:** l'installazione non modifica né avvia scansioni automatiche sulla tua libreria senza il tuo permesso. Inoltre, quando una nuova versione introduce una funzione che richiede una tua scelta, il setup guidato ti mostrerà **solo il singolo passo nuovo**, senza farti rifare la configurazione da capo.

---

## Il pannello di controllo

Una volta completato il primo avvio, la pagina del plugin si divide in sei schede — **Inizio**, **Libreria**, **Preferenze**, **Fonti**, **Strumenti** e **Comunità** — pensate per gestire la collezione in modo visivo e immediato. Ecco cosa trovi nelle principali (la Comunità ha una [sezione tutta sua](#comunità)):

### 1. Inizio (Vetrina e Cruscotto)
Mostra in primo piano la **vetrina degli ultimi anime aggiornati** con locandina, trama e generi, affiancata dal **cruscotto della collezione**: vedi subito la percentuale della tua libreria già in italiano, lo stato delle fonti collegate, le librerie attive e le eventuali attività in corso.

### 2. Libreria e «Sistema tutti i titoli»
Esplora tutti gli anime della tua collezione in una **griglia di locandine** che indica chiaramente dove mancano titoli o trame in italiano. Cliccando su un anime puoi ispezionare stagione per stagione lo stato di ogni episodio.
- **L'analisi è in sola lettura:** controllare la libreria non modifica alcun dato finché non sei tu a chiederlo.
- **Sistema tutti i titoli:** con un clic il plugin passa in rassegna gli episodi con nomi vuoti, generici (come *"Episodio 12"* o il nome del file) oppure rimasti in inglese. Cerca prima il titolo italiano su AnimeClick e nelle fonti collegate; se trova solo il titolo inglese coerente con quell'episodio e hai attivato l'AI, lo traduce in italiano. Scrive **esclusivamente il titolo**, senza toccare trame, immagini, numerazione o campi bloccati, e puoi seguire o interrompere il lavoro dal riquadro **Attività**.

### 3. Correggi un abbinamento
Se un film o una serie ha un titolo ambiguo e non è stato abbinato alla scheda giusta, apri **Strumenti → Correggi un abbinamento** (oppure premi **Correggi abbinamento** direttamente dalla scheda dell'anime in *Libreria*):
- Scegli l'opera dalla tua libreria e cerca il nome su AnimeClick, oppure incolla direttamente l'indirizzo della scheda di AnimeClick.it.
- **Anteprima prima di salvare:** scegliendo un risultato (o premendo **Anteprima**) vedi titolo, anno, tipo, numero di episodi e trama della scheda, e un avviso se è già abbinata a un altro titolo della libreria. L'anteprima non scrive nulla: a salvare è **Identifica e aggiorna**.
- **Anche per singola stagione:** se una stagione ha una scheda tutta sua su AnimeClick (come accade spesso per i sequel o gli archi finali), seleziona la stagione nel menu **Cosa correggere**: la serie principale terrà la sua scheda e quella stagione userà la scheda dedicata.

Nella stessa sezione, **Cache e manutenzione** mostra quanto il plugin tiene in cache (schede, traduzioni, identità delle altre fonti) prima di svuotarla e prepara il **rapporto diagnostico** da allegare a una segnalazione: versioni, impostazioni senza chiavi, stato di librerie e cache. Non contiene titoli, percorsi, indirizzi o token.

### 4. Preferenze e Fonti
Tutte le impostazioni sono raccolte in schede ordinate (**Preferenze** e **Fonti**), dove puoi accendere o spegnere ogni singolo elemento (titoli, trame, generi, cast, sigle, collezioni), scegliere il modello di traduzione AI con il pulsante **Elenca modelli** e salvare con la barra in fondo alla pagina. Se vuoi usare AnimeClick come **unico** provider remoto per le librerie anime, ti basta disattivare gli altri provider remoti dalle impostazioni della libreria di Jellyfin (lasciando attivi lettori NFO o immagini locali se li usi).

---

## Come lavorano le fonti

Il plugin unisce il meglio di più servizi **campo per campo**, dando sempre la precedenza ad AnimeClick per la lingua italiana:

| Fonte | Cosa porta nella tua libreria | Richiede una chiave? |
|---|---|---|
| **AnimeClick.it** | Titoli italiani, trame, generi, tag, sigle, relazioni e titoli degli episodi | **No** *(sempre attiva, finché il sito non blocca le richieste: vedi sotto)* |
| **AniList** | Cast giapponese con personaggi, studio d'animazione, date, voti, trailer, copertine, banner e collegamento automatico delle stagioni sequel | **No** *(si attiva in Fonti / Setup)* |
| **TMDB** | Riconoscimento preciso delle opere, completamento di trame/titoli e locandine o sfondi a risoluzione originale | Sì ([Chiave gratuita TMDB](https://developer.themoviedb.org/docs/getting-started)) |
| **Fanart.tv** | Sfondi fino al 4K, loghi trasparenti (ClearLogo), banner e artwork dedicati per le stagioni | Sì ([Chiave personale gratuita Fanart](https://fanart.tv/get-an-api-key/)) |
| **TheTVDB** | Fonte aggiuntiva per titoli e trame degli episodi in italiano o in inglese | Sì ([Chiave API TheTVDB](https://thetvdb.com/dashboard), opzionale) |
| **Traduzione AI** | Traduzione automatica in italiano delle trame e dei titoli disponibili solo in inglese | Credenziali del servizio scelto (o gratis in locale con Ollama) |

> **Se AnimeClick risponde 403.** Da novembre 2026 AnimeClick può rispondere alle richieste automatiche con una verifica anti-bot di Cloudflare. Il plugin non la aggira: la riconosce, sospende le richieste al sito e riprova da solo (dopo 15 minuti, poi a intervalli crescenti fino a sei ore). Nel frattempo usa le schede già lette, anche se scadute, e le altre fonti configurate completano ciò che manca; **Inizio** e **Fonti** mostrano lo stato, con **Verifica AnimeClick** per controllare subito. Per far tornare il plugin a leggere le schede, AnimeClick dovrebbe consentire il suo User-Agent (`AnimeClick-Jellyfin-Plugin/…`). Dalla 1.9, con un servizio in **Fonti → Traduzione AI** il plugin lavora anche senza AnimeClick: prende trame, generi e tag da TMDB, TheTVDB e AniList e li traduce in italiano, con fino a tre **AI di riserva** provate in ordine se il servizio principale si ferma.

**Ordine di priorità automatico:**
- **Testi (titoli, trame, generi):** `AnimeClick` → altre fonti in italiano (`TheTVDB` / `TMDB`) → traduzione AI dei testi inglesi (`TMDB` / `TheTVDB`). I nomi propri, gli ID e i numeri non vengono mai alterati.
- **Informazioni sull'opera (cast, studio, date, voto, trailer):** `AnimeClick` → `AniList` → `TMDB` (solo nei campi ancora vuoti).
- **Immagini e locandine:** `Fanart.tv` → `TMDB` → `AniList` → locandina `AnimeClick` (con filtro automatico sulle locandine a bassa risoluzione).

---

## Comunità

Quando correggi l'abbinamento di un anime o di una stagione, il tuo intervento può aiutare tutti gli altri utenti del plugin — **senza creare account e senza inviare titoli, file o dati del tuo server**.

- **Ricevere gli abbinamenti approvati:** attivando **Usa gli abbinamenti della comunità**, il plugin scarica una volta al giorno la lista curata degli abbinamenti. Viene usata **solo** per gli anime o le stagioni che non hanno ancora un ID AnimeClick e non sovrascrive mai le tue scelte. Per le stagioni, l'abbinamento viene applicato solo se sia il numero di stagione sia il numero di episodi nella tua libreria coincidono esattamente con quelli registrati.
- **Condividere una correzione:** dopo aver corretto un abbinamento, il plugin ti mostra in trasparenza i soli codici numerici che verrebbero inviati e ti lascia scegliere tra **Condividi**, **Non ora** o **Non chiedere più** (puoi cambiare la preferenza in ogni momento nella scheda **Comunità**).
- **Privacy garantita:** partono **solo ID pubblici** (tipo dell'opera, ID AnimeClick e ID TMDB, TheTVDB o AniList, più numero di stagione e conteggio episodi), la versione del plugin e un **codice casuale dell'installazione**, che serve solo a limitare gli abusi e non viene pubblicato. Non vengono mai inviati titoli, nomi di file, cartelle, l'indirizzo del server, utenti, trame o immagini. Come per ogni servizio web, chi riceve la proposta vede l'indirizzo IP da cui arriva: il servizio non lo salva e non tiene registri delle richieste. Ogni proposta supera verifiche automatiche e la revisione del curatore prima di entrare nella lista comune. Per tutti i dettagli tecnici consulta [community/README.md](community/README.md).

---

## Domande frequenti

| Situazione | Come risolvere |
|---|---|
| **Un anime non viene riconosciuto o ha la scheda sbagliata** | Verifica in **Inizio → Librerie** che AnimeClick sia attivo per quella libreria, poi apri **Strumenti → Correggi un abbinamento** e seleziona la scheda corretta. |
| **Mancano i titoli o le trame di alcuni episodi** | Apri la scheda **Libreria** per vedere cosa manca e avvia **Sistema tutti i titoli**. Se su AnimeClick l'episodio non ha ancora una trama, verifica in **Fonti** di aver inserito la chiave TMDB e, per gli episodi disponibili solo in inglese, di aver configurato la **Traduzione AI**. |
| **Un titolo o una trama non cambia anche aggiornando i metadati** | Controlla che il campo non abbia il lucchetto attivo (**Bloccato**): dal pannello di dettaglio in *Libreria* puoi usare **Sblocca e sistema titoli** o **Sblocca e completa trame**, che tolgono il lucchetto solo agli elementi da riparare e lasciano protette le correzioni fatte a mano. Ricorda inoltre che *Sistema tutti i titoli* conserva per prudenza i titoli già in italiano o dalla lingua incerta. |
| **La pagina del plugin resta bianca dopo un aggiornamento** | Riavvia il server Jellyfin e ricarica la pagina del browser svuotando la cache (`Ctrl+F5` o `Cmd+Shift+R`). Se avevi installato vecchie versioni manualmente, assicurati che non ci siano cartelle duplicate dentro `plugins`. |
| **Dove vengono salvate le chiavi e cosa viene inviato all'AI?** | Le chiavi API restano salvate nella configurazione amministrativa del tuo server Jellyfin e non lasciano il server, salvo verso il rispettivo servizio. La traduzione AI invia al fornitore scelto esclusivamente il testo inglese da tradurre (eventuali costi dipendono dal fornitore scelto). |

Hai trovato un bug o un caso particolare? **[Apri una segnalazione su GitHub](https://github.com/iCosiSenpai/jellyfin-plugin-animeclick/issues)** allegando il rapporto di **Strumenti → Cache e manutenzione → Rapporto diagnostico** (contiene già le versioni e le impostazioni, senza chiavi) e indicando il link della scheda AnimeClick, come sono numerati gli episodi e il risultato che ti aspettavi *(se incolli anche dei log, rimuovi prima chiavi API, token e percorsi personali)*.

---

## Documentazione tecnica

[Novità delle versioni (Changelog)](CHANGELOG.md) · [Audit e verifiche 1.7](docs/AUDIT-1.7.md) · [Procedura di rilascio](docs/RELEASING.md) · [Pipeline di test e CI](.github/workflows/build.yml)

---

## Copyright, fonti e licenze

### Plugin e identità del progetto

**Copyright (C) 2026 Alessio Cosi (iCosiSenpai).** Dalla versione 1.6.0.0 il codice è distribuito sotto **[GNU AGPL v3](LICENSE)**, con i termini aggiuntivi descritti in **[NOTICE](NOTICE)**; le versioni fino alla 1.5.0.0 restano sotto GPLv3. Il plugin usa le librerie Jellyfin GPL-3.0-only, che la sezione 13 delle due licenze permette di combinare con l'AGPL. Chi modifica e distribuisce il codice deve rispettare la stessa licenza e renderne disponibili i sorgenti; con l'AGPL questo vale anche per chi fa usare una versione modificata attraverso la rete, per esempio da un server Jellyfin condiviso.

Termini aggiuntivi (sezione 7 dell'AGPLv3), in sintesi:

- **Attribuzione:** una versione modificata deve mantenere nella pagina del plugin la dicitura «Basato su AnimeClick Metadata Plugin di Alessio Cosi (iCosiSenpai)» con il collegamento a questo repository.
- **Versioni modificate riconoscibili:** nome, GUID del plugin e User-Agent devono essere propri, così le richieste di un fork verso AnimeClick.it e le altre fonti non si confondono con quelle di questo progetto; le proposte inviate al servizio della comunità non possono presentarsi come provenienti da questo plugin.
- **Marchi:** nome, logo, banner, **mascotte**, servizio della comunità e identità **iCosiSenpai** identificano questo progetto e non possono essere usati per presentare un fork come l'originale o come approvato dall'autore. I file restano ridistribuibili con il programma; un fork deve avere nome, identità visiva e mascotte propri.

### AnimeClick e autorizzazione allo scraping

<a href="https://www.animeclick.it/"><img src="assets/providers/animeclick.png" alt="Logo ufficiale AnimeClick.it" width="170" /></a>

I metadati italiani provengono da **[AnimeClick.it](https://www.animeclick.it/)**, gestito dall'associazione culturale senza fini di lucro **[Associazione NewType Media](https://www.antme.it/)**. Il marchio, il logo e i contenuti appartengono ai rispettivi titolari; il plugin non rivendica diritti su di essi e non è affiliato con AnimeClick.

Salvo diversa indicazione, i contenuti redazionali su cui l'associazione possiede i diritti sono distribuiti sotto **[CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/)**. Questa licenza non si estende automaticamente a immagini, video, marchi o materiali di terzi: valgono i [termini di AnimeClick](https://www.animeclick.it/termini-di-servizio).

Lo staff AnimeClick ha autorizzato **questo progetto** allo scraping per uso non commerciale. L'autorizzazione è personale e **non trasferibile**: un fork non eredita il consenso e deve ottenere il proprio. Il plugin limita le richieste, usa la cache e non importa i commenti degli utenti come sinossi. Mantieni queste protezioni e non usarlo per raccolte massive o finalità commerciali. I dettagli dell'autorizzazione sono in **[NOTICE](NOTICE)**.

### Provider integrati e piattaforma

I loghi ufficiali sono riportati per identificare le fonti. Marchi, dati e immagini restano soggetti ai diritti dei rispettivi titolari e alle condizioni dei servizi; la licenza del plugin non li rende contenuti GPL.

| Fonte | Attribuzione e condizioni |
|---|---|
| <a href="https://www.themoviedb.org/"><img src="assets/providers/tmdb.svg" alt="Logo ufficiale TMDB" width="130" /></a> | **TMDB / The Movie Database.** This product uses the TMDB API but is not endorsed or certified by TMDB. [Attribuzione e marchio](https://developer.themoviedb.org/docs/faq) · [Termini API](https://www.themoviedb.org/api-terms-of-use) |
| <a href="https://thetvdb.com/"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/providers/thetvdb-dark.png" /><img src="assets/providers/thetvdb.png" alt="Logo ufficiale TheTVDB" width="90" /></picture></a> | **© 2026 TheTVDB.com®, A Whip Media Company. All rights reserved.** Metadata provided by TheTVDB. Please consider adding missing information or [subscribing](https://thetvdb.com/subscribe). [Attribuzione e condizioni API](https://www.thetvdb.com/api-information) |
| <a href="https://fanart.tv/"><img src="assets/providers/fanart.png" alt="Logo ufficiale Fanart.tv" width="48" /></a> | **Fanart.tv.** Artwork provided by Fanart.tv. I diritti sulle immagini restano ai rispettivi titolari. [Condizioni d'uso](https://fanart.tv/terms-and-conditions/) |
| [Jellyfin](https://jellyfin.org/) | **Copyright Jellyfin Contributors.** Piattaforma e librerie `Jellyfin.Controller` / `Jellyfin.Model`, sotto GPL-3.0-only. |

La traduzione AI, se attivata, usa il servizio scelto dall'utente ed è soggetta ai suoi termini. **HtmlAgilityPack** è di **ZZZ Projects Inc.**, sotto licenza MIT; **Microsoft.Extensions.*** usa licenze MIT. Le attribuzioni e il testo MIT della DLL inclusa sono conservati in **[NOTICE](NOTICE)**, distribuito anche nello ZIP del plugin.

Origine dei loghi e condizioni d'uso: **[assets/README.md](assets/README.md)**.

[Buy Me a Coffee](https://buymeacoffee.com/iCosiSenpai) · [PayPal](https://www.paypal.com/donate/?hosted_button_id=5A4E26XC45GLQ)
