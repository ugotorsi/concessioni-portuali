# Attivazione staging del percorso automatico del fascicolo

Data di preparazione: 28 settembre 2026. Questo documento non autorizza
operazioni remote.

> Questo runbook riguarda soltanto missioni create esplicitamente con
> `executionChannel=SERVER_AUTONOMOUS`. Non e il preflight Selvara ChatGPT-side.
> Le missioni `CHATGPT_CONNECTOR`, incluse quelle legacy prive del campo, sono escluse
> dal worker anche se tutti i gate autonomi fossero abilitati. Selvara non richiede
> credenziali provider backend ne storage OAuth del worker.

> Nota per il primo rilascio operativo: la ricerca giuridica automatica descritta in
> questo documento storico non fa parte del canary. Usare la procedura event-driven in
> `APPLICATION_ASYNC_WORKER.md`, con la sola analisi
> `FASCICOLO.AUTOMATIC_ANALYSIS_V1`; mantenere
> `AUTOMATIC_RESEARCH_EXECUTION_ENABLED=false` e non includere
> `LEGAL_RESEARCH.EXECUTE_V1` in alcuna operation allowlist.

## Stato e perimetro

Il percorso applicativo e completo nel checkout:

`upload -> AsyncJob -> estrazione/OCR -> analisi corpus -> ResearchMission -> executor -> bundle persistito -> vista fascicolo`

L'upload ammette il job `NEUTRAL_INTAKE_EXTRACTION_V1` nella stessa transazione
applicativa. Il processo separato `npm run worker:async` reclama il job dal
database e registra anche gli handler `FASCICOLO.AUTOMATIC_ANALYSIS_V1` e
`LEGAL_RESEARCH.EXECUTE_V1`. La richiesta HTTP e il browser possono terminare:
lo stato e nel database, le lease sono persistenti e il worker non dipende dal
processo web.

Vercel ospita il processo Next.js, ma `next start` non avvia il worker e non
esiste nel repository un cron o un manifest che lo mantenga in esecuzione.
Serve quindi un servizio Node persistente separato, con la stessa release,
comando `npm run worker:async`, restart policy, una sola istanza iniziale e log
JSON raccolti. Una funzione Vercel legata a una richiesta HTTP non e un host
valido per questo processo.

## Migrazioni

Lo staging osservato il 27 settembre aveva applicate le migrazioni fino a
`20260920_patch_g2_concessione_expiry_generation`; risultava pendente
`20260926_assisted_verification_persistence`. Prima della nuova release servono,
nell'ordine del registro Prisma:

1. `20260926_assisted_verification_persistence`
2. `20260928_automatic_fascicolo_report`

La prima aggiunge snapshot append-only di verifica assistita e l'indice univoco
`ResearchMissionRecord(id, tenantId)`. La seconda aggiunge rapporto automatico,
legami ai documenti del corpus e legami alle missioni. Entrambe sono additive,
usano foreign key `RESTRICT` e non contengono cancellazioni o aggiornamenti di
dati applicativi. La seconda presuppone le tabelle di estrazione, ricerca e
missioni gia presenti nella release staging.

La prova su clone della prima migrazione e gia disponibile. L'intera storia,
inclusa la seconda, e stata applicata soltanto al PostgreSQL sintetico locale.
Prima dello staging occorre una nuova prova su clone della sequenza completa e
un diff post-migrazione. Restano da riesaminare i tre drift nominali storici
registrati in `staging-preparation/README.md`; non applicare il file diagnostico
`remote-schema-diff.sql` come migrazione.

Rollback applicativo: arrestare il worker, disabilitare le policy e riportare
l'alias staging al deployment precedente verificato. Le nuove tabelle e righe
restano nel database. Non eseguire down migration, `DROP`, `DELETE`, reset o
ripristini automatici. Il vecchio codice e compatibile con strutture additive;
questa compatibilita va riconfermata sul clone con entrambe le migrazioni.

## Configurazione server

Gia documentate in `.env.example` prima di questa preparazione:

- database: `DATABASE_URL`;
- upload: `DOCUMENT_MAX_FILE_MB`;
- storage: `DOCUMENT_STORAGE_BACKEND`, `DOCUMENT_STORAGE_ROOT`, `S3_ENDPOINT`,
  `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`,
  `S3_FORCE_PATH_STYLE`;
- autenticazione MCP applicativa: `WORKOS_AUTHKIT_ISSUER`, `WORKOS_API_KEY`,
  `MCP_RESOURCE_URI`, `MCP_FASCICOLO_GRANT_SECRET`,
  `MCP_FASCICOLO_GRANT_TTL_SECONDS`.

Aggiunte a `.env.example` per il percorso automatico:

- worker: `ASYNC_WORKER_ID`, `ASYNC_WORKER_IDLE_BACKOFF_MS`,
  `ASYNC_WORKER_ERROR_BACKOFF_MS`, `ASYNC_WORKER_RETRY_DELAY_MS`,
  `ASYNC_WORKER_OPERATION_ALLOWLIST`, `ASYNC_WORKER_PROCEDIMENTO_ALLOWLIST`;
- analisi AI: `AI_REAL_DATA_ENABLED` (solo diagnostica legacy),
  `AI_REAL_DATA_APPROVAL_ID`,
  `AI_PROVIDER_PROJECT_CLASS`, `AI_OPENAI_API_KEY`, `AI_OPENAI_REGION`,
  `AI_OPENAI_TIMEOUT_MS`, `AI_OPENAI_MAX_RAW_RESPONSE_BYTES`,
  `AI_OPENAI_MAX_OUTPUT_TOKENS`, `AI_OPENAI_MAX_INPUT_TOKENS`,
  `AI_MAX_INPUT_BYTES`;
- regione OpenAI: NOETRA usa esclusivamente `AI_OPENAI_REGION=GLOBAL`, con
  endpoint `https://api.openai.com/v1/responses`. Se la variabile non e
  definita il runtime applica `GLOBAL`; qualsiasi altro valore, incluso `EU`,
  viene rifiutato prima della costruzione del provider;
- accounting OpenAI: `AI_OPENAI_USD_TO_EUR_RATE` e
  `AI_OPENAI_USD_TO_EUR_RATE_DATE` (`YYYY-MM-DD`). Il tasso deve essere il
  cambio di riferimento BCE USD/EUR della data indicata. Il costo provider
  resta in USD; il settlement interno in EUR viene arrotondato per eccesso a
  sei decimali. Le tariffe modello sono versionate nel codice con fonte
  `https://developers.openai.com/api/docs/models/gpt-5.6-terra`;
- ricerca automatica: `AUTOMATIC_RESEARCH_EXECUTION_ENABLED` (fallback
  diagnostico legacy; il comando operativo è persistito e auditato),
  `AUTOMATIC_RESEARCH_TENANT_ALLOWLIST`,
  `AUTOMATIC_RESEARCH_PROCEDIMENTO_ALLOWLIST`,
  `AUTOMATIC_RESEARCH_ALLOWED_CAPABILITIES`, `AUTOMATIC_RESEARCH_MAX_CALLS`,
  `AUTOMATIC_RESEARCH_WORKER_ACTOR_ID`, `AUTOMATIC_RESEARCH_LEASE_MS`,
  `AUTOMATIC_RESEARCH_PROVIDER_TIMEOUT_MS`,
  che limita ogni richiesta sia degli adapter MCP sia di Legal Data Hunter,
  `AUTOMATIC_OFFICIAL_SOURCE_VERIFICATION_ENABLED` (abilita il pass bounded di
  verifica identity/full-text/temporal sulle fonti ufficiali dopo la discovery),
  `AUTOMATIC_OFFICIAL_SOURCE_MAX_ACQUISITIONS` (limite intero obbligatorio quando
  la verifica ufficiale e abilitata e incluso nel fingerprint della policy).
  Ogni risultato riceve in `candidateSnapshot.officialRelevance` una
  classificazione `PERTINENTE_VERIFICATA`, `NON_PERTINENTE` o `NON_VERIFICABILE`
  (testo Normattiva acquisito alla data di riferimento; URL Gazzetta Ufficiale
  ELI Serie Generale convertiti in Normattiva; atti regionali e serie speciali
  non verificabili). Le fonti pertinenti restano non utilizzabili finche il
  professionista non ne conferma l'orientamento nella verifica assistita;
- guardia database: `EXPECTED_DATABASE_HOST_PREFIX` (facoltativa) fa rifiutare
  l'avvio di Prisma se l'host di `DATABASE_URL` non inizia con il prefisso atteso
  (es. l'endpoint Neon del branch Preview), evitando l'uso di un database errato;
- estrazione PDF: `PDF_DIRECT_TEXT_SUBPROCESS=true` sui worker che girano con
  `tsx` esegue pdf.js in un processo Node separato (circa 90 MB invece di circa
  450 MB), evitando che le istanze da 512 MB vengano terminate senza log durante
  l'estrazione dei documenti caricati;
- provider: `LEGAL_DATA_HUNTER_API_KEY` e
  `RESEARCH_PROVIDER_CREDENTIAL_KEY`. Le credenziali OAuth Moonlit e Simpliciter
  sono cifrate nel database tramite lo script di grant dedicato; non usare file
  token locali sul worker.

Prima di abilitare la ricerca automatica, eseguire sul worker persistente
`npm run runtime:verify-automatic-research-connectors`. Il controllo non effettua
chiamate provider e non stampa credenziali; verifica nel database la presenza
di credenziali OAuth rinnovabili per Moonlit e Simpliciter, oltre alla presenza
della credenziale Legal Data Hunter.

OCR e parsing PDF usano le dipendenze incluse nella release (`tesseract.js`,
dati italiani e `pdfjs-dist`): non leggono credenziali o variabili OCR.
`DIRECT_URL` e utile agli strumenti operativi gia preparati, ma Prisma in questo
checkout legge `DATABASE_URL`; non e una dipendenza del runtime applicativo.

La presenza remota delle variabili sensitive non ne prova il valore o lo scope.
Sono da verificare live: database effettivamente staging, bucket isolato,
permessi S3, chiave AI e progetto approvato, entitlement provider, log del
worker e stato delle credenziali OAuth cifrate. Il login OAuth iniziale avviene
interattivamente sulla workstation dell'operatore; il worker usa esclusivamente
il grant persistito e puo rinnovarlo senza avviare login interattivi.
Il grant dedicato si registra con
`tsx scripts/legal-research/grant-provider-oauth-credential.ts --provider <MOONLIT|SIMPLICITER> --expected-db-host <prefisso-host-preview>`.

## Canary su un solo fascicolo

### Preflight senza chiamate a pagamento

1. Verificare che web e worker dichiarino lo stesso SHA della release candidate.
2. Dalla pagina amministrativa `/admin/runtime`, verificare identita database,
   migrazioni, `AI_CREDENTIAL_VERIFIED`, `R2_BUCKET_REACHABLE`, stato Render e
   readiness di Moonlit, Simpliciter e Legal Data Hunter. La diagnostica OpenAI
   usa soltanto `GET /v1/models` e non genera contenuti.
3. Configurare la stessa `AI_PROVIDER_OUTPUT_RECOVERY_KEY` Base64 di 32 byte nel
   runtime web e nel worker, senza stamparla o copiarla nei log. Non ruotarla
   finche esistono artefatti di recovery non finalizzati.
4. Eseguire `npm run worker:readiness` con provider disabilitati e richiedere
   database compatibile, budget completi, zero lease scaduti e heartbeat del
   worker atteso.

### Prima analisi reale: un solo job

1. Creare e identificare un nuovo procedimento sintetico vuoto nello staging.
   Non riusare un procedimento o una missione esistente.
2. Distribuire il web con `AUTOMATIC_RESEARCH_EXECUTION_ENABLED=false` e senza
   avviare il worker. Verificare release, schema, database e storage.
3. Ammettere un solo job `FASCICOLO.AUTOMATIC_ANALYSIS_V1`, annotandone job ID,
   tenant ID e budget approvato.
4. Configurare una sola istanza worker con:
   `ASYNC_WORKER_DEDICATED_MODE=true`,
   `ASYNC_WORKER_OPERATION_ALLOWLIST=FASCICOLO.AUTOMATIC_ANALYSIS_V1`,
   `ASYNC_WORKER_PROCEDIMENTO_ALLOWLIST=<procedimento sintetico>`,
   `ASYNC_WORKER_TARGET_JOB_ID=<job autorizzato>`,
   `ASYNC_WORKER_TARGET_TENANT_ID=<tenant sintetico>`,
   `ASYNC_WORKER_CONCURRENCY=1`, `ASYNC_WORKER_MAX_PROCESSED_JOBS=1` e
   `ASYNC_WORKER_EXIT_ON_IDLE=true`.
5. Imporre un hard cap monetario autorizzato sia nelle policy NOETRA sia nel
   progetto OpenAI. Avviare il worker una sola volta e verificarne l'arresto
   dopo il job o al primo stato idle.
6. Verificare recovery cifrato, usage, settlement, revisione Knowledge e
   rapporto persistente. Non riavviare il job in caso di esito provider incerto.

### Prima ricerca reale: una sola missione

Mantenere `AUTOMATIC_RESEARCH_EXECUTION_ENABLED=false`. Solo dopo il successo
dell'analisi e di `npm run runtime:verify-automatic-research-connectors`,
autorizzare separatamente una sola missione manuale sul medesimo fascicolo,
con capability, provider, numero di chiamate e budget espliciti. Eseguirla con
il runner one-shot, che prende un solo mission ID e termina:

`npx tsx scripts/legal-research/execute-trusted-mission.ts --execute --mission-id <MISSION_ID> --staging-origin <ORIGIN_RC> --lease-duration-ms <DURATA_APPROVATA>`

Verificare acquisizione ufficiale, valutazione temporale, revisione
professionale e inclusione nel rapporto. Non abilitare ancora la ricerca
automatica generale.

Ogni job di ricerca ha `maxAttempts=1`. Timeout, risposta persa o esito incerto
non provocano una seconda chiamata o un secondo submit; lo stato diventa
terminale e richiede riconciliazione manuale. Non riavviare alla cieca.

Disattivazione ordinaria: inviare `SIGTERM` al worker, attendere la conclusione
dell'iterazione attiva, lasciare il servizio a zero istanze e mantenere
`AUTOMATIC_RESEARCH_EXECUTION_ENABLED=false`. Per impedire anche nuove analisi,
mantenere `AI_REAL_DATA_ENABLED=false`. Le variabili modificate richiedono un
nuovo processo per diventare effettive. Non cancellare job, rapporti, missioni o
bundle gia persistiti.

## Valutazione isolata TEST-LEGAL-001

`FASCICOLO.AUTOMATIC_ANALYSIS_EVALUATION_V1` e un percorso di collaudo
separato. Non e registrato nel worker applicativo generico e puo essere
reclamato soltanto per ID tramite `runFascicoloAnalysisEvaluationJobById`.

L'autorizzazione deve essere emessa da
`authorizeFascicoloAnalysisEvaluation` per un amministratore autenticato e
persistita in `FascicoloAnalysisEvaluationPermit`. Il permit e vincolato a
`evaluationId`, tenant, procedimento, fingerprint, operazione, test case,
scadenza e limite fisso di 0,50 EUR. `admitFascicoloAnalysisEvaluation` lo
consuma per un solo job; lo stesso permit non puo autorizzare un secondo
`evaluationId` o job. Il runner verifica nuovamente permit, consumo, tenant,
procedimento, fingerprint, stato `READY` e presenza degli otto documenti prima
di inviare il corpus V5 al provider. Ricerca automatica, knowledge revision,
missioni e snapshot non sono richiamati.

L'output validato e il confronto post-generazione sono conservati in
`FascicoloAnalysisEvaluationArtifact`, insieme a fingerprint di input/output e
provenienza documento/pagina. L'artefatto e append-only e idempotente per
`evaluationId` e job. La migrazione
`20261020_fascicolo_analysis_evaluation` deve essere applicata soltanto al
database di collaudo autorizzato prima della prova.

La preparazione non autorizza l'esecuzione. Prima del singolo one-off occorre
verificare il budget per una nuova prenotazione da 0,50 EUR, emettere un nuovo
permit persistito con `authorizeFascicoloAnalysisEvaluation`, ammettere un solo job con
`admitFascicoloAnalysisEvaluation` ed eseguirne l'ID con i gate AI abilitati
soltanto nel processo one-off. `AUTOMATIC_RESEARCH_EXECUTION_ENABLED` deve
rimanere `false`.

## Prova di accettazione successiva

La prova live, da autorizzare separatamente, deve usare soltanto documenti e
identita sintetici:

1. Acquisire nei log del servizio persistente l'evento
   `ASYNC_WORKER_STARTED`, il suo `ASYNC_WORKER_ID` e l'identita della release.
2. Caricare dal runtime staging almeno due documenti sintetici nel procedimento
   autorizzato, senza inserire un quesito manuale.
3. Osservare nel database staging, senza mutazioni diagnostiche, la successione
   dei tre job ammessi e completati e l'assenza di claim fuori allowlist.
4. Verificare il corpus aggiornato, il rapporto, i quesiti generati, una sola
   esecuzione per missione, la contabilizzazione delle chiamate e i bundle.
5. Aprire il fascicolo sul deployment staging e verificare fonti, date, stato
   executor e requisiti professionali ancora aperti.
6. Arrestare il worker e provare che un ulteriore upload resta accodato; quindi
   riavviare il solo servizio hosting e provare la ripresa dal database. Nessun
   runner locale deve essere attivo durante la prova.

## Operazioni live da autorizzare

- creare un recovery point corrente e un clone del solo branch staging;
- provare sul clone entrambe le migrazioni e la compatibilita col vecchio client;
- verificare senza esporre segreti database, bucket, file OAuth e hard cap costi;
- applicare le due migrazioni allo staging;
- distribuire web e servizio worker dalla stessa release;
- creare il procedimento sintetico e configurare le allowlist esatte;
- avviare una sola istanza worker ed eseguire la prova di accettazione;
- in caso di esito positivo, mantenere il canary oppure autorizzare separatamente
  qualsiasi ampliamento. Nessuna allowlist va rimossa implicitamente.