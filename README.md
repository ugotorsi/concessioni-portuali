# Concessioni Portuali

Piattaforma demo avanzata di supporto istruttorio per rapporti concessori demaniali/pubblici, con core comune e verticali normative progressive.

Posizionamento attuale:
- non prodotto solo portuale o solo art. 18;
- verticale portuale/AdSP attiva come primo perimetro operativo;
- estensione progressiva verso verticale marittima turistico-ricreativa in roadmap.

## Stack
- Next.js (App Router)
- TypeScript
- Prisma ORM
- PostgreSQL
- Docker Compose

## Avvio locale
1. Installa dipendenze:
   - `npm install`
2. Avvia PostgreSQL:
   - `docker compose up -d`
3. Genera client Prisma e sincronizza schema:
   - `npm run db:generate`
   - `npm run db:push`
4. (Opzionale) Carica dati demo **solo in un database locale temporaneo**:
   - imposta `ALLOW_DEMO_SEED=true` per il comando;
   - `npm run db:seed`
5. Avvia applicazione:
   - `npm run dev`

## Docker/PostgreSQL
- Servizio: `concessioni_portuali_db`
- Porta host: `5433`
- Immagine: `postgres:16`
- Credenziali demo: `concessioni/concessioni`

## Prisma
Comandi principali:
- `npm run db:generate`
- `npm run db:normalize:legal-status:dry-run`
- `npm run db:normalize:legal-status`
- `npm run db:push`
- `npm run db:seed`
- `npm run db:studio`

Normalizzazione enum legacy `LegalSourceStatus` (39C-3):
- mapping: `VIGENTE -> CURRENT_SUBJECT_TO_REVIEW`, `SUPERATA -> SUPERSEDED`, `BOZZA -> DRAFT_OR_ONGOING_PROCEDURE`;
- eseguire prima `db:normalize:legal-status:dry-run` e poi `db:normalize:legal-status` prima di `db:push` quando il DB contiene dati storici.

## Comandi principali progetto
- `npm run dev`
- `npm run build`
- `npm run lint`
- `npm run check`

Il collaudo guidato con scritture usa esclusivamente un PostgreSQL locale
disponibile e dedicato (`127.0.0.1:55432`, database `noetra_test_workflow`,
utente `noetra_test`) e una directory assoluta dedicata chiamata
`browser-test-storage`. Su un cluster temporaneo vuoto, configurare
`DATABASE_URL`, `DOCUMENT_STORAGE_ROOT`, `DOCUMENT_STORAGE_BACKEND=local`,
`NOETRA_DATASET_SCOPE=SYNTHETIC`,
`AI_REAL_DATA_ENABLED=false`, `ASYNC_PROVIDER_EXECUTION_ENABLED=false` e
`AUTOMATIC_RESEARCH_EXECUTION_ENABLED=false`, disabilitare il worker documentale
con `DOCUMENT_WORKER_ACTIVATION_MODE=DISABLED` e impostare
`NOETRA_GUIDED_E2E=1` e un identificativo nuovo `NOETRA_GUIDED_E2E_RUN_ID`
(lettere minuscole, cifre e trattini). Impostare anche un `E2E_MFA_SECRET`
Base32 sintetico di almeno 16 caratteri e mantenerlo identico durante seed e test.
Applicare lo schema e il seed demo
locale, impostando `ALLOW_DEMO_SEED=true` solo per il seed sul database
temporaneo verificato e vuoto; poi eseguire
`npx tsx tests/e2e/helpers/seed-guided-isolated.ts`.
Infine eseguire
`npm run test:e2e:guided-isolated`. Il server usa la porta 3119, non riusa
server esistenti e disabilita worker e provider. I documenti e la Knowledge del
collaudo sono sintetici e non dimostrano l'estrazione semantica automatica.
Per i canoni, la soglia di decadenza non è dedotta dalla sola menzione delle
rate: il confronto preliminare richiede una clausola del titolo e un conteggio
contabile datato e non contrastante. In assenza di questi elementi il risultato
resta da verificare; anche il confronto disponibile richiede la verifica
professionale del titolo, delle condizioni e dei pagamenti successivi.
Nel rapporto e nelle esportazioni, l'eventuale effetto strutturato di una
lacuna è presentato accanto alla lacuna e ai riferimenti documentali disponibili
come indicazione da verificare, non come conclusione accertata.
Una fonte di ricerca entra fra gli argomenti favorevoli o contrari solo se
supera i controlli documentali e temporali e se la sua classificazione è
motivata da un revisore autorizzato e attestata nell'audit. La verifica tecnica
non accerta da sola la pertinenza: il professionista deve confrontare fatti,
passaggio, questione e limiti temporali. Le classificazioni precedenti prive
di audit corrispondente richiedono una nuova valutazione. Le versioni storiche
del rapporto non vengono riscritte: se non attestano tali controlli, la
presentazione e le esportazioni sospendono le conclusioni fondate sulle fonti.
Il test di concorrenza PostgreSQL richiede invece un database locale separato e
vuoto, `noetra_test_concurrency`, sullo stesso indirizzo, porta e utente.
Configurare `NOETRA_ISOLATED_PG_URL` e `DATABASE_URL` con tale database, quindi
eseguire `npx vitest run --maxWorkers=1 tests/unit/fascicolo-operational-concurrency-postgres.test.ts`.

## Cloud demo (pilot preview, non-production)
Stato: previsto/preparato per deploy demo cloud, senza sostituire l ambiente locale Docker.

Perimetro:
- ambiente cloud dimostrativo per presentazioni istituzionali;
- dati demo non reali;
- no claim di produzione.

Checklist anti-figuraccia e procedura completa:
- `docs/CLOUD_DEMO_DEPLOYMENT.md`

Note operative:
- mantenere Docker locale come fallback;
- non usare `localhost` nelle env cloud;
- configurare `NEXTAUTH_URL` e `NEXTAUTH_SECRET` in modo esplicito in cloud.

## Project-wide assessment e passaggio da demo a piattaforma
Documenti chiave per la fase successiva alla cloud demo investitore:
- `docs/PROJECT_WIDE_ASSESSMENT_PLATFORM_DEVELOPMENT.md`
- `docs/EXTERNAL_AI_AUDIT_PLATFORM_DEVELOPMENT_REQUEST.md`
- `docs/PLATFORM_DEVELOPMENT_ROADMAP.md`

Obiettivo fase corrente:
- distinguere chiaramente moduli demo/scaffold da moduli platform-ready;
- consolidare il posizionamento "core concessorio + verticali";
- recepire cautele giuridiche Simpliciter e claim prudenti.

Prossima decisione strategica:
- avvio issue 32B (data model preparation) dopo completamento documentale 32A.

## Posizionamento dominio e quadro giuridico (Issue #34 / 32A)
Core comune:
- monitoraggio istruttorio di rapporti concessori demaniali/pubblici;
- fascicolo documentale, scadenze, canoni, obblighi, sopralluoghi, criticità, procedimenti, audit, report.

Verticale A - Portuale / AdSP:
- art. 18 L. 84/1994 come verticale speciale;
- art. 36 cod. nav. quando rilevante;
- art. 47 cod. nav. come regola trasversale di decadenza;
- aree/banchine, contesto AdSP, operazioni/servizi portuali.

Verticale B - Marittima turistico-ricreativa / Comuni costieri (roadmap):
- art. 36, 37, 47 cod. nav.;
- d.l. 400/1993;
- art. 12 direttiva 2006/123/CE (selezione trasparente/imparziale, no proroghe automatiche generalizzate).

Per l'art. 45-bis cod. nav. sono state confrontate le versioni ufficiali
[vigente nel 2000](https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:regio.decreto:1942-03-30;327:1~art45bis!vig=2000-10-10)
e [vigente al 3 novembre 2026](https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:regio.decreto:1942-03-30;327:1~art45bis!vig=2026-11-03):
dal 18 aprile 2001 il testo non richiede più, di per sé, casi eccezionali e
periodi determinati, ma mantiene la previa autorizzazione. La disciplina
speciale portuale e le fonti aggiornate vanno verificate per il caso concreto.

Presidio comunicativo:
- AI come supporto istruttorio, non decisore;
- nessuna decisione automatica su decadenza/revoca;
- nessun claim di compliance piena su firma/conservazione/PEC/protocollo.

## Sprint 1 completato - Persistent cloud document dossier (#29 e #31)
Implementazione completata con storage adapter astratto:
- backend `local` (default dev/test);
- backend `s3` per provider S3-compatible (Cloudflare R2 consigliato).

Documentazione tecnica Sprint 1:
- `docs/DOCUMENT_DOSSIER_STORAGE.md`

Variabili env storage:
- `DOCUMENT_STORAGE_BACKEND`
- `DOCUMENT_STORAGE_ROOT`
- `S3_ENDPOINT`
- `S3_REGION`
- `S3_BUCKET`
- `S3_ACCESS_KEY_ID`
- `S3_SECRET_ACCESS_KEY`
- `S3_FORCE_PATH_STYLE`

Nota operativa:
- non committare chiavi/secret reali;
- se backend `s3` e variabili mancanti, il sistema restituisce errore esplicito di configurazione.

Roadmap madre di generalizzazione dominio:
- #32 issue madre (OPEN);
- #34 (32A) documentazione e domain repositioning;
- 32B data model preparation (prossima);
- 32C UI/demo verticals (dopo 32B).

## CI/CD baseline (Phase 2)
Pipeline GitHub Actions disponibile in `.github/workflows/ci.yml`.

Copertura CI su push e pull request verso main:
- install dipendenze con `npm ci`;
- generazione Prisma client;
- test unit (`npm run test`);
- build (`npm run build`);
- check (`npm run check`);
- E2E Playwright (`npm run test:e2e`) con servizio PostgreSQL dedicato in workflow.

In caso di failure E2E, la pipeline carica artifact:
- `playwright-report/`
- `test-results/`

Perimetro attuale:
- baseline CI presente;
- nessun deploy automatico staging/production in questa fase.

## Baseline test automatici (Issue #5)
Prerequisiti E2E:
- `docker compose up -d`
- `npm run db:push`
- `npm run db:seed`

Script test disponibili:
- `npm run test` esegue i test unit/integration Vitest in modalità run.
- `npm run test:watch` avvia Vitest in watch mode.
- `npm run test:coverage` esegue Vitest con coverage V8.
- `npm run test:e2e` esegue gli smoke test Playwright (Chromium).
- `npm run test:e2e:ui` avvia Playwright in UI mode.
- `npm run test:e2e:prepare` prepara DB demo (`db:push` + `db:seed`) senza reset forzati.
- `npm run test:all` esegue unit test + E2E in sequenza.

Baseline coperta:
- Unit: rate limiting, capability ruoli, hashing/sanitizzazione audit.
- E2E: login/redirect per ruoli, security headers baseline, accesso audit admin/viewer.

## Mapping art. 47 su Criticità (Issue #2)
- Estensione `Criticità` con campi strutturati: `rilevanzaArt47`, `letteraArt47`, `rischioDecadenza`, `motivazioneArt47`, `azioneIstruttoriaArt47`.
- Form nuova/modifica criticità con sezione dedicata e disclaimer di supporto istruttorio non vincolante.
- Filtri lista criticità per rilevanza, lettera art.47 e rischio decadenza.
- Dettaglio criticità con sezione esplicita di mapping art.47.
- Export CSV criticità esteso con colonne art.47.

## Regolarizzazione criticità (Issue #12)
- Estensione `Criticità` con campi: `regolarizzata`, `dataRegolarizzazione`, `descrizioneRegolarizzazione`, `esitoRegolarizzazione`, `verificataRegolarizzazione`, `dataVerificaRegolarizzazione`, `noteVerificaRegolarizzazione`.
- Filtri lista criticità su stato regolarizzazione ed esito regolarizzazione.
- Sezioni dedicate in form e dettaglio criticità con nota istruttoria: la regolarizzazione incide sull istruttoria ma non determina automatica esclusione della decadenza.
- Export CSV criticità esteso con colonne regolarizzazione.

## Checklist contraddittorio su Procedimento (Issue #7)
- Estensione `Procedimento` con campi checklist procedimentale: avvio, memorie, audizione, contestazione, controdeduzioni, motivazione e proposta esito istruttorio.
- Utility dominio in `src/lib/procedimento-checklist.ts` per stato item, completezza, missing item e livello warning.
- Form creazione procedimento con sezione â€œContraddittorio e garanzie procedimentaliâ€.
- Scheda dettaglio procedimento con:
   - badge checklist completa/incompleta;
   - warning su passaggi essenziali mancanti;
   - blocco aggiornamento checklist riservato a ruoli operativi.
- Lista procedimenti con colonna checklist/warning e filtri opzionali su checklist incompleta e memorie in scadenza.
- Export CSV procedimenti esteso con campi checklist.

## Procedimento d'ufficio vs istanza di parte (Issue #13)
- Estensione Procedimento con tracciamento origine (`origineProcedimento`, `procedimentoUfficio`) e campi istruttori preavviso rigetto ex art. 10-bis L. 241/1990.
- Checklist contraddittorio raffinata con percorso differenziato tra procedimenti d'ufficio e a istanza di parte.
- Preavviso di rigetto trattato come tracking istruttorio: applicabilità da valutare caso per caso, senza automatismi decisori.
- Lista, dettaglio, export CSV e PDF report allineati ai nuovi campi.

Limiti e perimetro giuridico:
- La checklist ha funzione di supporto istruttorio e non costituisce provvedimento.
- Non sostituisce la valutazione del responsabile del procedimento.
- Non garantisce da sola la legittimita dell atto finale.
- Serve valutazione giuridica caso per caso.

## Auth demo e ruoli
L'accesso demo avviene da `/login` con autenticazione reale via email/password e sessione applicativa.
Ruoli principali:
- `ADMIN`
- `OPERATORE_SOCIETA`
- `GIURIDICO`
- `TECNICO`
- `ECONOMICO`
- `VIEWER_ADSP`

Credenziali demo principali:
- `admin@demo.local` / `admin123`
- `giuridico@demo.local` / `giuridico123`
- `tecnico@demo.local` / `tecnico123`
- `economico@demo.local` / `economico123`
- `adsp@demo.local` / `adsp123`

Nota transitoria: in sviluppo e mantenuto anche un fallback legacy ruolo/cookie per compatibilita demo locale.

## Auth hardening baseline (Issue #15)
- Baseline account lockout su tentativi falliti (soglia e finestra configurabili via env).
- Messaggistica di login uniformata e generica per ridurre leakage informativo.
- Campi utente predisposti per MFA (flag/secret/recovery codes), senza enforcement MFA end-to-end in questa fase.
- Password policy utility disponibile per flussi di cambio/impostazione password successivi, senza bloccare retroattivamente le credenziali demo seed esistenti.
- Variabili env introdotte:
   - `AUTH_MAX_FAILED_ATTEMPTS`
   - `AUTH_LOCKOUT_MINUTES`
   - `AUTH_PASSWORD_MIN_LENGTH`

`VIEWER_ADSP` e consultivo: accesso a viste read-only e restrizioni su aree operative (AI e creazione nuove pratiche).

## AI, normativa, export
- Modulo AI assistivo (non sostituisce validazione umana)
- Modulo normativa con impatti sui flussi
- Export CSV sui moduli operativi
- PDF report istituzionale server-side (PDFKit) su route dedicate con layout professionale, sezioni standard e metadata documento

## Legal sources taxonomy and orchestration (39C-3)
- Nuovo sottosistema tecnico per tassonomia fonti legali e orchestrazione regole applicabili.
- Modelli dedicati: Authority, Port, PortArea, LegalSource, LegalRule, SourceRelation, DocumentGap, ImportRun.
- Import pack idempotente da manifest locale:
   - `npm run legal:import:adsp-mtc`
   - manifest: `data/legal-rule-packs/adsp-mtc/manifest.json`
- API protette:
   - `GET /api/legal-sources`
   - `POST /api/legal-rules/resolve`
- UI dedicata:
   - `/normativa/orchestrazione`
- Presidio obbligatorio:
   - output assistivo, non decisorio;
   - `humanReviewRequired=true` in ogni risposta orchestratore;
   - disclaimer legale sempre presente.

Documentazione tecnica estesa:
- `docs/LEGAL_SOURCES_TAXONOMY_ORCHESTRATION.md`

## Scenari demo istituzionali (Issue #17)
- Nuova pagina dedicata: `/demo-scenari`.
- Finalità: raccontare casi istruttori realistici in contesto PA/AdSP senza automatismi decisori.
- Scenari disponibili:
   - DEMO-01 - Morosità art. 47
   - DEMO-02 - Occupazione difforme
   - DEMO-03 - Regolarizzazione pre-provvedimentale
   - DEMO-04 - Contraddittorio incompleto
   - DEMO-05 - Istanza di parte e art. 10-bis
- Ogni scenario espone collegamenti reali a concessione, criticità, procedimento e report/PDF.
- Presidio comunicativo: "elemento da valutare", "profilo istruttorio", "supporto al responsabile del procedimento".

## Demo guidata AI-led (Issue #20)
- Nuova pagina dedicata: `/demo-guidata`.
- Presentazione interattiva a slide con storytelling istituzionale e speaker notes AI.
- Narrazione vocale browser-based con Web Speech API (Issue #21), controlli play/pausa/riprendi/ferma e toggle narrazione automatica slide-by-slide.
- Narrazione migliorata in modalità relatore AI (Issue #22): la voce usa copioni discorsivi dedicati (`narrationScript`) e non una lettura meccanica di titolo, bullet e note.
- Visita contestuale con pausa/ripresa (Issue #23): da slide con azione è disponibile "Apri e sospendi demo" per aprire fascicolo, scenari, mappa o report senza perdere contesto.
- Ripresa intelligente su `/demo-guidata`: box "Demo sospesa" con azioni "Riprendi spiegazione", "Continua senza voce" e "Ricomincia demo".
- Banner "Torna alla demo guidata" nei moduli visitati durante il tour, con link a `/demo-guidata?resume=1`.
- Legal assistant narrativo (Issue #24): nuovo blocco slide su supporto legale-amministrativo per predisposizione assistita di atti, diffide, richieste documentali, comunicazioni di avvio, preavvisi ex art. 10-bis, contestazioni, note istruttorie, schemi di motivazione, bozze di determine, bandi e risposte a istanze/accessi agli atti.
- Controllo di coerenza dell atto: verifica guidata di evidenze, allegati, contraddittorio, memorie e riferimenti normativi prima della firma.
- Business plan strutturato (Issue #24): perimetro nazionale prudenziale, costi/tempi/ricavi per breve-medio-lungo periodo, scenari prudente/intermedio/esteso e leve ricavo modulari.
- Investment breakdown (Issue #25): nuova sezione "Investimento richiesto" con fasi pilot/produzione/scalabilità e range indicativi 35.000/70.000 €, 120.000/250.000 €, 300.000/700.000 €.
- Voci dell investimento esplicitate: sviluppo software, sicurezza/compliance, infrastruttura, supporto legale-amministrativo, integrazioni, migrazione dati, formazione, manutenzione evolutiva, AI/automazione e commercializzazione.
- Modello ricavi esteso: ricavi iniziali, ricavi ricorrenti e servizi professionali con logica break-even prudente/intermedia/estesa.
- Posizionamento esplicito: non è un gestionale, è una piattaforma intelligente di governo istruttorio.
- Link diretti a scenari demo, fascicolo documentale, procedimenti, mappa e report.
- Focus su automazione del procedimento, non della decisione.
- Sezione business plan con modello di adozione graduale e roadmap 30/60/90 giorni.

Perimetro e limiti:
- l AI agisce come copilota istruttorio e non adotta provvedimenti;
- nessun automatismo decisionale su decadenza/revoca o altri esiti amministrativi;
- la demo guidata ha finalità illustrativa istituzionale e di supporto al pilot.
- nessuna API key audio e nessun servizio esterno TTS richiesto;
- fallback testuale garantito quando il browser non supporta `speechSynthesis`.
- stato demo salvato solo lato browser in `sessionStorage` per finalità di esperienza utente (slide corrente, stato auto-narrazione, ultimo modulo visitato, timestamp);
- nessun dato sensibile o decisionale salvato in persistenza server/database per il meccanismo di ripresa demo.
- perimetro mercato demo comunicato in forma prudenziale: "Il perimetro nazionale può essere stimato, in via prudenziale e da aggiornare prima di ogni presentazione ufficiale, in 16 Autorità di Sistema Portuale e 62 porti di rilievo nazionale.".
- nota obbligatoria nei contenuti business: "Dati di contesto da verificare e aggiornare prima della presentazione commerciale o istituzionale.".
- nessuna generazione automatica di provvedimenti finali: il sistema propone bozze/schemi e supporto di coerenza, con responsabilità decisionale sempre umana.
- i numeri economici della demo sono ipotesi di lavoro non vincolanti, da validare in sede di pilot e confronto budgetario con l ente.
- il break-even puntuale va calcolato dopo definizione costi industriali e pricing effettivo di setup/canoni/moduli.

Evoluzione possibile:
- integrazione futura di voice AI server-side o TTS professionale, mantenendo il perimetro istruttorio e i presidi di legalità.
- generazione dinamica dello speech su profilo interlocutore (tecnico, giuridico, economico) mantenendo responsabilità umana e tracciabilità.
- estensione verso relatore virtuale/avatar istituzionale per demo guidate avanzate.
- introduzione di un tour engine con overlay guidati contestuali e coach vocale professionale.

## Mappa demo territoriale baseline (Issue #10)
- Nuova pagina dedicata: `/mappa`.
- Vista geografica placeholder GIS-ready senza provider esterni/API key obbligatorie.
- Marker territoriali su concessioni, criticità e sopralluoghi con fallback coordinate da concessione.
- Layout demo con pannello lista marker, canvas territoriale e link rapidi a dettaglio entità.
- Estensione schema con metadati territoriali opzionali: `areaDescrizione`, `zonaPortuale`, `riferimentoCatastale`, `localizzazioneDescrizione`.

Perimetro e limiti mappa:
- nessun PostGIS in questa fase;
- nessuna cartografia ufficiale o rilievo tecnico certificato;
- nessun layer demaniale reale;
- nessuna integrazione SIT/geoportale in questa baseline.

## Fascicolo documentale baseline (Issue #18)
- Nuovo registro documentale centrale: `/documenti`.
- Upload file locale con metadati e collegamento a una o più entità tra concessione, criticità, procedimento, sopralluogo, pagamento, report.
- Download protetto server-side da route dedicata: `/documenti/[id]/download`.
- Archivazione documento con stato esplicito (`ATTIVO`/`ARCHIVIATO`) e restrizione consultiva per `VIEWER_ADSP` su documenti archiviati.
- Audit eventi documentali: upload, download, update metadati, archiviazione e dinieghi autorizzativi.
- Storage demo locale file-system configurabile via env:
   - `DOCUMENT_STORAGE_ROOT`
   - `DOCUMENT_MAX_FILE_MB`
- Seed demo aggiornato: file reali locali in `.local-storage/documents` e metadati documentali estesi in DB.
- Integrazione UI documenti nei dettagli entità principali e sezione "Documenti collegati" nel PDF istituzionale.

Perimetro e limiti:
- baseline documentale orientata a demo e fascicolo operativo interno;
- nessun blob binario su database;
- nessuna conservazione sostitutiva/firma/protocollazione a norma in questa fase.

## Protocollo e metadati PEC baseline (Issue #19)
- Estensione metadata documento con campi istruttori: direzione, canale, numero/data protocollo, mittente/destinatario, Message-ID PEC e riferimenti ricevute.
- Warning operativo automatico su documenti canale `PEC` con ricevute incomplete.
- Filtri e colonne dedicate nel registro documentale e pannelli documenti collegati.
- Sintesi protocollo/PEC inclusa nel PDF report istituzionale come supporto istruttorio.

Perimetro e limiti:
- metadato registrato a fini istruttori;
- nessuna integrazione con provider PEC reali;
- nessuna protocollazione legale automatica o conservazione a norma in questa baseline.

### Institutional PDF polish (Issue #16)
- Template PDF istituzionale raffinato con frontespizio, sommario sezioni e layout più formale.
- Header ricorrente con riferimenti applicativi/data generazione.
- Footer ricorrente con numerazione pagina, ID report e dicitura "Uso interno / istruttorio".
- Sezioni dedicate a criticità, procedimenti, pagamenti, scadenze e sopralluoghi con box riepilogativi.
- Evidenza esplicita di art. 47, regolarizzazione, checklist contraddittorio e tracciamento art. 10-bis.
- Disclaimer rafforzati: supporto istruttorio, assenza di automatismi decisori e necessita di valutazione dell autorità competente.

## Security hardening (Phase 1)
- Middleware centralizzato in `middleware.ts` per primo filtro accessi/redirect.
- Redirect utenti non autenticati verso `/login` su rotte protette.
- Policy ruolo `VIEWER_ADSP` con blocco rotte operative (nuove/modifica) e redirect a `/adsp`.
- Redirect ruoli back-office da `/adsp` verso `/dashboard`.
- Security headers baseline configurati in `next.config.ts`.
- Rate limiting centralizzato con adapter configurabile (`memory` / `upstash`) su route sensibili (`/api/auth/callback/credentials`, `/export/*`).

### Rate limit backend (Issue #14)
- Configurazione via env:
   - `RATE_LIMIT_BACKEND=memory|upstash`
   - `UPSTASH_REDIS_REST_URL`
   - `UPSTASH_REDIS_REST_TOKEN`
- Default locale/CI: `memory` (nessun Redis richiesto).
- Se `RATE_LIMIT_BACKEND=upstash` senza credenziali:
   - in `development`/`test` fallback automatico a memory;
   - in `production` errore esplicito di configurazione.
- Risposta 429 centralizzata con header `Retry-After` e metadati rate-limit.

## Audit trail baseline (Issue #4)
- Baseline audit centralizzata con utility server in `src/server/audit/auditLog.ts`.
- Eventi principali tracciati con contesto utente reale (id, email, ruolo), entità, azione, esito e timestamp.
- Hash chaining tamper-evident: ogni `ActivityLog` salva `previousHash` e `currentHash` SHA-256.
- Raccolta context request (`ipAddress`, `userAgent`) tramite helper `src/server/audit/requestContext.ts`.
- Eventi coperti nelle server actions operative:
   - `CRITICITA_CREATE`
   - `CRITICITA_UPDATE`
   - `PAGAMENTO_UPDATE`
   - `SOPRALLUOGO_CREATE`
   - `PROCEDIMENTO_CREATE`
   - `REPORT_VALIDATE`
   - `REPORT_UNVALIDATE`
   - `REPORT_PDF_DOWNLOAD`
   - `AUTHZ_DENIED` (quando praticabile)
- Vista interna audit (`/audit`) disponibile solo per ruolo `ADMIN`.

   ## Privacy, GDPR and DPIA draft (Issue #8)
   Documentazione preliminare privacy/compliance disponibile in `docs/privacy/`:
   - `docs/privacy/GDPR_REGISTER_DRAFT.md`
   - `docs/privacy/DPIA_DRAFT.md`
   - `docs/privacy/DATA_RETENTION_POLICY_DRAFT.md`
   - `docs/privacy/SECURITY_MEASURES_DRAFT.md`
   - `docs/privacy/PRIVACY_GAPS_AND_NEXT_STEPS.md`

   Perimetro e limiti:
   - i documenti sono bozze operative e non rappresentano conformità GDPR definitiva;
   - la DPIA non e formalmente approvata;
   - prima della produzione e necessaria validazione con DPO/RPD e ente concedente.

## Audit esterno post-Phase 1
- Documento di audit esterno post completamento Phase 1: `docs/EXTERNAL_AI_REVIEW_PHASE_1_COMPLETED.md`
- Il documento supporta la prioritizzazione roadmap, ma non costituisce certificazione di conformità o readiness produzione.

## Limiti noti
- Senza Docker/PostgreSQL attivi, le pagine dati dinamiche possono rispondere con errore.
- I guard server-side restano necessari anche con middleware, come difesa ulteriore.
- Rate limiting in-memory adatto a demo/singola istanza; per produzione serve soluzione distribuita (es. Redis/Upstash).
- Il backend `memory` resta solo fallback dev/demo e non sostituisce controlli edge (WAF/API gateway) in produzione.
- CSP completa e tuning avanzato (WAF, policy enterprise) restano step successivi.
- Questa fase non include ancora SSO/SAML/OIDC enterprise ne MFA end-to-end (previsti nelle fasi successive).
- `.env.example` può essere ignorato da `.gitignore` se e presente la regola `.env*`.
- L'audit trail attuale non e una conservazione legale/fisicamente immutabile (non sostituisce SIEM/WORM).
- Per produzione sono necessari: policy DB append-only, retention/backup, firma e conservazione a norma.
- La baseline test attuale e orientata a smoke/regressioni principali, non sostituisce una suite completa di integrazione e carico.
