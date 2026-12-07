# NOETRA Concessioni Portuali — audit finale

**Stato del documento:** bozza tecnica sottoposta a revisione
**Data della verifica:** 7 dicembre 2026
**Perimetro:** codice, test, branch, issue/PR, evidenze GitHub e procedure di rilascio.
**Vincolo rispettato:** nessuna modifica a codice applicativo, database, configurazioni, domini o ambiente Production; nessun deploy, job operativo o provider a pagamento avviato.

## 1. Esito esecutivo

La piattaforma contiene implementazioni sostanziali per fascicoli, documenti, estrazione/OCR, analisi AI, ricerca giuridica assistita e rapporti versionati. Il codice e i test dimostrano i contratti e molti percorsi isolati; **non dimostrano che l’istanza attualmente pubblicata sia allineata al branch operativo né che il flusso completo sia oggi utilizzabile dal sito istituzionale**.

**Decisione:** nessun via libera alla pubblicazione, al pilot o alla produzione sulla base delle prove raccolte in questo audit. Prima di ogni decisione servono una riconciliazione read-only del deployment e un collaudo controllato in Preview. Un’ulteriore criticità concreta è l’advisory **critico** `cross-spawn` presente anche nell’albero delle dipendenze Production; non è stato corretto in questo incarico.

| Ambito | Valutazione al 7/12/2026 |
|---|---|
| Codice e architettura | Implementati; presenza verificata nel branch operativo. |
| Funzioni isolate | Evidenza positiva nei test locali selezionati e in precedenti collaudi sintetici documentati. |
| Flusso completo sulla piattaforma online | Non provato in questo audit. |
| Deployment Vercel / commit servito da `app.noetra.it` | Non riconciliato live; le evidenze GitHub non identificano l’alias Production. |
| Pilot | Non pronto per approvazione: manca smoke test live controllato e il gate sicurezza è aperto. |
| Produzione | **NO-GO**: deployment attuale non verificato, provider/worker non collaudati live in questo audit e dipendenza critica vulnerabile. |

“Non provato” non significa “non funzionante”; indica che manca una prova attuale e riferita all’ambiente richiesto.

## 2. Metodo, fonti e limiti

Sono state confrontate le sorgenti del checkout con `main` e `staging-operativo`, esaminati test, policy di provider e worker, procedure di rilascio, issue #84/#86, PR collegate, workflow e status GitHub. I test eseguiti localmente usano solo il repository e dipendenze locali; non hanno contattato provider, database o servizi esterni.

I domini `https://app.noetra.it` e `https://noetra.it` non sono stati risolti dal servizio di consultazione web disponibile in questo ambiente. Questo impedisce il controllo HTTP e **non costituisce prova che i siti siano offline**. Non erano disponibili evidenze di accesso Vercel sufficienti per interrogare deployment, variabili o binding del dominio. Non sono state eseguite operazioni sul sistema remoto.

La documentazione precedente, inclusi `/home/runner/work/concessioni-portuali/concessioni-portuali/docs/NOETRA_AUDIT_OPERATIVO_2026-11-16.md` e `/home/runner/work/concessioni-portuali/concessioni-portuali/docs/CLOUD_DEMO_DEPLOYMENT.md`, contiene verifiche storiche riferite a commit e date precedenti. È utile come contesto, ma non è stata trattata come stato live al 7 dicembre.

## 3. Branch, rilascio e issue

### Branch e artefatti

| Riferimento | SHA | Evidenza |
|---|---|---|
| `main` (default GitHub) | `ad399a103a878dfb703ca9f78201ac379f38a0dd` | Ultimo commit 24 luglio 2026. |
| `staging-operativo` | `0683b56c31ff422abf21d80a37fd913ee5078e90` | Merge della PR #107 del 24 novembre 2026. |
| Checkout di questo audit | `f9d51456b7a17e41712286fb35511a2f0e1b65e7` | Il contenuto applicativo coincide con lo snapshot `staging-operativo`; nessuna differenza di file rispetto al branch operativo. |

Il confronto diretto degli snapshot `main` e `staging-operativo` rileva **1.225 percorsi diversi** (468.731 aggiunte e 11.422 rimozioni secondo `git diff --stat`). Il clone è shallow e non fornisce una base comune utilizzabile; il conteggio è quindi una differenza fra snapshot, non una misura affidabile del numero di commit divergenti. L’evidenza dimostra comunque che `main` non contiene lo stato applicativo presente su `staging-operativo`. Il branch predefinito del repository è `main`.

La PR #107 ha uno status GitHub Vercel “Deployment has completed” per il commit `002720498a0e5d45ea7a705810362ea7ff95c299`, con URL nel progetto `concessioni-portuali-demo`. Questo status non identifica il deployment servito da `app.noetra.it`, non prova il target Production e non dimostra che l’alias istituzionale punti al commit di `staging-operativo`. La PR riporta inoltre un check “Vercel Preview Comments” concluso con successo, non una prova end-to-end dell’applicazione.

Non risultano GitHub Releases pubblicate. La procedura Production descritta in `/home/runner/work/concessioni-portuali/concessioni-portuali/scripts/deploy/release-production.ts` e `/home/runner/work/concessioni-portuali/concessioni-portuali/docs/CLOUD_DEMO_DEPLOYMENT.md` richiede un rilascio esplicito con SHA atteso e controlli di progetto, dominio, deployment e alias; la procedura non è stata eseguita.

### Issue #84 e #86

| Issue | Stato GitHub | PR collegata | Valutazione |
|---|---|---|---|
| #84 — estrazione PDF e pipeline AI | Aperta | #85 merged il 18/11 verso `staging-operativo` | La PR interviene sul parser diretto (avvio/diagnostica), esternalizza `pdfjs-dist` per Next.js, aggiunge retry guidato limitato alla versione e feedback UI con test; l’issue non è chiusa. |
| #86 — retry terminali e `UNHANDLED_ERROR` | Aperta | #87 merged il 18/11 verso `staging-operativo` | Il codice della PR aggiunge diagnostica sanitizzata e recupero auditato; l’issue non è chiusa. |

Il repository GitHub indica `main` come branch predefinito mentre le PR #85 e #87 sono state unite a `staging-operativo`. È quindi coerente che i riferimenti di chiusura non abbiano chiuso automaticamente le issue. La loro apertura va riconciliata con gli esiti e, solo dopo conferma del titolare, aggiornata: non è una prova che i fix non siano stati integrati nel branch operativo.

La cronologia delle issue descrive un blocco reale: il 17/11 cinque estrazioni terminate con `DIRECT_PARSER_FAILURE`; il 18/11 i cinque retry hanno terminato con `UNHANDLED_ERROR` senza tentativi di estrazione persistiti. Questi sono eventi storici riportati nelle issue, non una riproduzione eseguita ora. La PR #85 include modifiche effettive a `pdfAdapter.ts`, tracing Next.js, azioni/UI di recupero e test di regressione; la PR #87 aggiunge diagnostica sanitizzata e recupero auditato/idempotente per job terminali. La PR #107 riporta successivamente, per un caso sintetico, **5/5 documenti attivi con estrazione riuscita**, hash coerenti, 24 elementi di conoscenza e 32 relazioni probatorie, con rapporto che conserva gap e documenti mancanti. Questa evidenza successiva è positiva ma proviene dalla descrizione della PR e non è stata ripetuta né verificata live durante l’audit.

## 4. Stato funzionale: implementato, provato, non provato e bloccato

| Funzione | Implementazione presente | Prova disponibile | Stato live / limite |
|---|---|---|---|
| Autenticazione, ruoli, MFA, tenant e workspace dati | Guardie server, autorizzazioni e separazione workspace persistente. | Suite di test dedicate nel repository; la PR #107 descrive prove di isolamento e riconciliazione sintetica. | Accesso live e permessi effettivi non verificati in questa sessione. |
| Upload, versioni e archivio documentale | Azioni di upload, storage, versionamento, lettura autorizzata e audit. | Test unitari per upload, versioni, storage ed estrazione. | Persistenza/storage dell’istanza attuale non verificati live. |
| Estrazione PDF e OCR | Worker asincrono, parser PDF diretto/isolate, limiti, OCR e retry autorizzato/auditato. Il retry ammesso è definito in `/home/runner/work/concessioni-portuali/concessioni-portuali/src/server/documents/documentExtractionRetryability.ts`. | 2 test file locali rilevanti superati; evidenza storica della PR #107 riporta 5/5 estrazioni del caso sintetico. | Il caso live e lo stato delle code attuali non sono verificati. Non affermare che tutti i PDF reali siano estratti. |
| Fascicolo intelligente / analisi AI | Snapshot, corpus, revisioni di conoscenza, riferimenti probatori, revisione umana e job di analisi. | Test unitari selezionati; audit del 16/11 documenta un percorso simulato end-to-end, non chiamate live a provider. | Analisi live con provider autorizzato e rapporto conseguente non verificati ora. |
| Provider AI e controllo costi | Catalogo e readiness richiedono approvazione tecnica, autorizzazione dati, credenziali verificate, modello, prezzo/budget e controlli globali. `/home/runner/work/concessioni-portuali/concessioni-portuali/src/server/ai/providerCatalog.ts` marca OpenAI approvato dal codice; Anthropic e DeepSeek non approvati per dati reali e senza prezzo collegato. | Test di readiness locale superato. Qualificazione multi-AI documentata usa trasporti sintetici/iniettati e dichiara non testata la generazione reale. | La configurazione e la disponibilità delle credenziali runtime non sono state lette; non si deduce che il provider sia pronto in Production dal solo catalogo. |
| Ricerca giuridica | Missioni persistenti, connettori/MCP, verifica assistita delle fonti e controlli di identità/versione. | Test MCP e verifica assistita locali superati; il codice richiede evidenze e attestazione di revisione per qualificare una fonte ufficiale. | Round-trip attuale con connettori reali, autorità e fonti correnti non provato in questo audit. |
| Rapporti | Rapporto fascicolo strutturato, storico/versioni ed export. | Test del report strutturato superato; precedente collaudo sintetico documentato nel report del 16/11. | Non è stato aperto né verificato un rapporto nell’applicazione pubblicata. Completezza giuridica e leggibilità per l’utente restano da accettare su caso pilot. |
| Sito istituzionale | La pagina di login contiene un collegamento “Torna a Noetra” a `https://noetra.it` in `/home/runner/work/concessioni-portuali/concessioni-portuali/src/app/login/page.tsx`. | Presenza del link verificata nel codice. | Non verificati sito, navigazione effettiva, integrazione/app-link completa, autenticazione federata o pagine di destinazione. |

### AI e ricerca: cosa è e cosa non è dimostrato

La presenza di un’astrazione multi-provider non significa che tutti i provider siano ammessi a dati reali. Lo stato di approvazione è verificato nel codice; l’operatività dipende da configurazione corrente, decisioni dell’amministratore, limiti di costo e validazione del provider. Non è stato effettuato alcun test generativo live, né è stato autorizzato alcun invio di documenti a un servizio esterno.

La ricerca giuridica implementata è un flusso assistito e governato, non una garanzia automatica di esaustività o correttezza legale. Il codice lega la verifica alla fonte/autorità/versione e al testo verificato; resta necessaria la revisione professionale delle fonti e del rapporto.

## 5. Verifiche svolte e CI

### Test locali di questo audit

Eseguito `npm ci` senza modifiche al lockfile, poi:

```text
npm run test:ci -- \
  tests/unit/document-extraction-worker.test.ts \
  tests/unit/pdf-isolated-direct-text.test.ts \
  tests/unit/provider-readiness.test.ts \
  tests/unit/structured-fascicolo-report.test.ts \
  tests/unit/research-assisted-verification.test.ts \
  tests/unit/legal-research-mcp.test.ts

Esito: 6 file superati, 110 test superati, 0 falliti.
```

Il comando verifica logica isolata e non prova deployment, autenticazione remota, accesso storage, esecuzione worker, disponibilità provider o correttezza semantica di un modello reale. Non sono stati eseguiti build, lint o test e2e; la modifica di questo task è solo documentale.

### Workflow GitHub

- Il workflow Staging Release Gate #97 è concluso con successo per il commit `72b05fa7…` del 23/11; non è il commit HEAD staging del 24/11.
- Per la PR #107, GitHub espone status Vercel sul commit `002720498…` e check Vercel Preview Comments concluso; non è stato restituito un check di test/build collegato al commit esatto HEAD `0683b56…`.
- La PR #87 espone un check Vercel Preview Comments concluso; non espone un check OCR Staging Gate nei check recuperati. Le run CI #48/#49 sul branch `copilot/fix-unhandled-error-retry-valdoria` risultano `failure` nei metadati Actions, ma l’API jobs restituisce zero job e zero log; causa ed eventuale retry di CI non sono verificabili dai dati recuperati.
- Il gate OCR #92 risulta `success` per il branch separato `fix/worker-fatal-diagnostics`, commit `1c20ab9…`; non è una prova dei check della PR #87 né dello SHA corrente di `staging-operativo`.

Questi risultati non consentono di dichiarare verde la CI del commit staging corrente. I dettagli delle run vanno verificati in GitHub Actions sullo SHA candidato al rilascio.

### Dipendenze

L’audit del lockfile con `npm audit` ha rilevato:

- **critica:** `cross-spawn@7.0.6`, nel range vulnerabile `7.0.0–7.1.0`; advisory di command/argument injection su Windows; fix disponibile. `npm audit --omit=dev` la rileva anche nell’albero Production, e `npm explain` la collega anche alla dipendenza runtime `@modelcontextprotocol/sdk`;
- **bassa:** `minimatch` `11.0.6–11.0.9`; non compare nell’audit `--omit=dev`, quindi la prova disponibile la colloca fuori dall’albero Production.

La presenza della dipendenza vulnerabile non prova da sola una via di exploit nell’applicazione; la vulnerabilità critica nel grafo runtime è comunque un gate di sicurezza aperto, da aggiornare e riverificare prima della pubblicazione. In questo audit non è stata modificata alcuna dipendenza.

## 6. Checklist di collaudo richiesta prima di riaprire i gate

- [ ] Verificare in sola lettura progetto Vercel, commit, stato `READY`, target e binding corrente di `app.noetra.it`; registrare gli identificativi senza cambiare alias.
- [ ] Verificare la corrispondenza tra SHA servito, `staging-operativo`, progetto e variabili di ambiente, senza mostrare o esportare segreti.
- [ ] Ottenere un gate CI verde sullo SHA candidato (typecheck, test mirati, build); archiviare log e identificare tutte le run con stato failure.
- [ ] Aggiornare `cross-spawn` a release corretta tramite dipendenza compatibile e ottenere `npm audit --omit=dev` senza criticità; valutare anche la correzione di `minimatch`.
- [ ] In Preview isolata, con tenant e corpus sintetici, verificare upload → versione → estrazione/OCR → testo/pagine → corpus pronto → analisi ammessa → ricerca autorizzata → verifica fonti → rapporto persistito e visibile.
- [ ] Per il canary documentale, selezionare solo i documenti/procedimento sintetici autorizzati; verificare 5/5 estrazioni riuscite per i cinque documenti del caso di collaudo, nessun job storico estraneo preso in carico e audit/retry coerenti.
- [ ] Verificare i percorsi negativi: PDF non valido, storage assente, provider non disponibile, budget non valido, permesso/tenant errato, fonte non verificata e rapporto incompleto; gli errori devono essere comprensibili e fail-closed.
- [ ] Solo dopo approvazioni distinte, testare un provider reale con dataset sintetico, budget massimo esplicito e consenso alla trasmissione; verificare costo, identità provider/modello, fonti, revisioni e report. Nessuna chiamata a pagamento è parte di questo audit.
- [ ] Testare `noetra.it` → app e ritorno, login, ruoli, navigazione e link sul dominio finale; non confondere un collegamento nel codice con integrazione collaudata.
- [ ] Eseguire il collaudo utente pilot con referente professionale, revisione di evidenze/fonti, backup/rollback verificati e osservabilità; conservare verbale e SHA.

## 7. Piano prioritario e criteri di accettazione

| Priorità | Intervento residuo dimostrato | Criterio di accettazione |
|---|---|---|
| **P0 — Sicurezza** | Correggere la dipendenza `cross-spawn` nel grafo Production e riverificare le dipendenze bloccate. | `npm audit --omit=dev` senza finding critici; test/build verdi sullo SHA che sarà valutato. |
| **P0 — Riconciliazione rilascio** | Acquisire una fotografia read-only Vercel/alias/commit di `app.noetra.it`; confrontarla con `main`, `staging-operativo` e progetto previsto. La procedura documentata offre `--verify-only`, ma richiede SHA e accesso autorizzato. | Evidenza datata con project ID, deployment ID, target, `READY`, Git SHA, alias e risposta `/login`; nessun deploy o cambio alias durante il controllo. |
| **P0 — Candidato e Preview** | Validare lo SHA operativo corrente con CI e deployment Preview isolato, senza collegarlo al dominio Production. | CI/build verdi sul medesimo SHA; smoke test UI e permessi; dati esclusivamente sintetici; rollback documentato. |
| **P1 — Estrazione controllata** | Ripetere il canary documentale dopo il fix e i recuperi già merged. | 5/5 documenti del caso sintetico con estrazioni persistite, testo/pagine leggibili, corpus pronto e zero job estranei; retry auditato e ripetibile. |
| **P1 — AI e ricerca** | Verificare readiness runtime e approvazioni prima di abilitare analisi o ricerca reale. | Provider/modello autorizzati, costo massimo e budget approvati, evidenze/citazioni verificabili, fonti ufficiali controllate e rapporto current leggibile; caso negativo fail-closed. |
| **P1 — Allineamento amministrativo** | Riconciliare lo stato aperto delle issue #84/#86 con le PR #85/#87 merged su staging. | Il titolare conferma gli esiti sullo SHA rilasciato e aggiorna/chiude le issue secondo il processo di progetto; nessuna chiusura basata solo sul merge. |
| **P2 — Pilot/pubblicazione** | Dopo i gate precedenti, provare il percorso utente e il collegamento istituzionale su un ambiente autorizzato; Production richiede un’autorizzazione separata. | Verbale di accettazione firmato, supporto/monitoraggio e ripristino provati; rilascio esclusivamente con la procedura e lo SHA approvati. |

## 8. Valutazione finale

Il codice contiene già le funzionalità principali e numerosi test specifici; **non si raccomanda di ricostruire moduli già presenti**. Il residuo provato in questa verifica è soprattutto di rilascio e accettazione: branch predefinito non allineato al branch operativo, deployment Production non riconciliato, assenza di prova live attuale, stato amministrativo delle issue non aggiornato e advisory critica nel grafo dipendenze Production.

| Gate | Esito |
|---|---|
| **Pubblicazione su `app.noetra.it`** | **NO-GO ora** — commit/alias non verificati e finding critico Production non risolto. |
| **Pilot con utenti** | **NON APPROVATO ora** — mancano smoke test live, prova completa sullo SHA candidato e accettazione professionale del report/fonti. |
| **Produzione** | **NO-GO** — nessuna verifica live attuale di readiness AI, worker, code, storage, dominio e rollback è stata effettuata in questo audit. |

La relazione non autorizza deploy, migrazioni, attivazione di worker/provider o spostamenti di dominio. Ogni azione documentale o di rilascio resta subordinata a revisione e approvazione del titolare.
