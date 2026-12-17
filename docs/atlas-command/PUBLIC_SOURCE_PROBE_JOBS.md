# Current contract — December 3

The active parser is `nws-cap-metadata-v3`, manifest `f222c53d766d4fc030ea83a234fa60bb24ed1e0a85669e54e102bbe13b3a4d8e`. The dated v1/v2 sections below describe retained history. Current dispatch and lineage require explicit `normalizationVersion: nws-cap-metadata-v3`; no version field is injected into old immutable results, including rejected results with null checkpoints. V1 manifest/hash and original v2 manifest/hash (`0552230cda9df7e30ff2cf0525aba996bad95fe8098085ccaf3438e75d7137c2`) remain readable only for historical validation/recovery.

Normalization, result uniqueness and direct ancestry now share the exact sender/identifier/full original sent text identity. Identifier alone does not establish duplication across issuers. Exact full-identity/hash repeats deduplicate; conflicting hashes for the same full identity reject that identity without removing another sender. Partial rejection withholds a new conditional checkpoint. Distinct timestamp text is not silently merged through JavaScript millisecond rounding. Source independence stays unassessed.

This version requires an independently supplied current manifest admission, guarded old-job retirement and due requeue. Retained v1/v2 bytes/hashes and cadence remain unchanged. No DDL, backfill, migration checksum change or historical receipt rewrite is required. Rollback disables dispatch/routes/UI and retains all three version decoders/history; a v2-only binary is unsafe after v3 receipts. Actual current endpoint/schema, source rights/admission, dispatcher/staging, operational health, browser and clinical acceptance remain gates. Synthetic fixture counts are not public imports. See the December3 engineering JSON and full-scope NO-GO.

# Public source metadata probe jobs

This is the BASE-01.public_adapter_job_baseline technical prerequisite under original INGEST-01/02/03/04, not full source or clinical acceptance. Existing fixture connector/worker and clinical event writers remain unchanged.

## Fixed adapter

`nws-alerts-tx-v1` requests only `https://api.weather.gov/alerts/active?area=TX`, using parser `nws-cap-metadata-v1`, a descriptive deployment-owner User-Agent, JSON/GeoJSON negotiation, no credentials, no redirects, a10second timeout,1MiB decoded-stream cap and250feature envelope cap. Metadata preserves CAP identifier, sent/effective/expiry, reported message type, declared UGC zones, Update/Cancel references and exact body/record hashes. It drops descriptions/instructions/headlines/geometry. No NLP entailment, county containment, patient exposure, independent-source count or disease absence is inferred. Snapshot omission is not a retraction. Partial rejection and schema drift never advance conditional validators.304requires a previously bound validator and immutable receipt/checkpoint; it creates no new records. No raw publisher narrative is retained.

Publisher API/use guidance and alert cadence were rechecked December1,2026:
- https://www.weather.gov/documentation/services-web-api
- https://www.weather.gov/documentation/services-web-alerts
- https://www.weather.gov/disclaimer

The public API describes open use; the alert documentation recommends no more frequent requests than30seconds. This adapter is more conservative at a minimum300seconds, respects longer Retry-After values and uses conditional requests. These pages are evidence candidates; implementation does not constitute an independent Atlas terms/rights decision or production authorization. Source versions and terms snapshots still need admission evidence.

## Admission and supported interface

Default `ATLAS_PUBLIC_SOURCE_PROBE_ENABLED` is unset/false. A deployment owner must separately supply `ATLAS_PUBLIC_SOURCE_ADMISSION_JSON` matching `publicAdmissionSchema`: exact adapter/manifest hash, tenant/organization, development environment, external decision/reviewer identifiers, terms snapshot hash, approval/expiry times, metadata-probe-only permission and public User-Agent. Do not copy a SYN test grant into a live deployment. No API/UI can create approval or change the endpoint. The application trusts this deployment configuration; it does not independently certify the referenced legal decision. Missing/invalid/expired/mismatched evidence denies dispatch before SQL/network.

This first interface retains existing synthetic administrator identity/no-patient-scope restrictions and permits network only in **development** with separately admitted configuration. Staging/production and real identity/service-account admission remain separate required work. No admission or running server was configured in this checkpoint.

`GET /api/v1/command/public-source-jobs` reports admission, last attempt, durable version/due/lease/attempt metadata and immutable receipt counts/hashes. Responses are no-store. Unadmitted/failed/loading views hide prior results. `POST` takes only `{operation: "enqueue" | "run", expectedVersion, requestKey}`. Server scope and fixed manifest are authoritative; caller URLs, raw records, grants and transport choices are rejected. Queue followed by run is the supported development step. A future approved dispatcher must invoke these same durable operations; an in-process timer or scheduled assistant run is not an operational refresh guarantee. API/UI alone does not certify source cadence/availability.

Job request keys bind actor and expected version. SQL row/advisory locks serialize creation/claim, DB time enforces due/lease expiry, and fenced owners cannot commit after reclaim. Receipt and checkpoint update commit atomically. Transient/rejection failures retry with bounded attempts/backoff; three attempts dead-letter. Unknown/empty/rejected/schema drift/429/timeout remain distinct; public_records_imported stays0 because this path publishes no normalized source-world or clinical objects. Recorded injected responses carry `recorded_fixture`; production transport carries `public_network` only after real admission. Last-attempt success is not continuous freshness, lag, coverage or clinical certification.

## Retained gates and next implementation

A configured evidence assertion is not legal/source/clinical acceptance. Real source synchronization, publisher versions and observed health/lag are unverified until an authorized runtime performs the supported probe. Full retention/deletion rights, source independence, reviewed geographic support and publisher-to-Place/case correction propagation remain required. The new adapter preserves Update/Cancel references but does not publish them into existing world/Place/patient evidence. Regional and rare-case prerequisites remain connected under unchanged original dependencies.

Admission replacement during an active old job fails closed. A guarded operator retirement/admission-renewal recovery operation is still required before operational deployment; do not manually patch production rows or bypass the manifest/receipt pin. Adapter/parser upgrades similarly need a reviewed checkpoint transition. These are explicit next technical subtasks under original INGEST dependencies, not waived acceptance.

## Migration and rollback

Checked additive migration0010 creates scoped job/immutable receipt tables and indexes with forced tenant/organization/environment RLS. Jobs permit development/synthetic-validation storage only; actual network admission is development-only. The checked loader fails startup on migration errors. No existing rows/events are backfilled or rewritten. Packaging checks validate relocated CommonJS SQL/checksums/history/rollback.

Rollback disables dispatch/API/UI and retains tables, immutable receipts, version/manifest decoders and checksum history. No destructive down migration or history deletion. Retain all previous security dependency patches. No PHI, paid resource, production write, external message/export or clinical activation is authorized by this document.


## Restart cadence repair — December 2

AUDIT-20261201-CADENCE-01 reproduced a lost in-flight result permitting a31second reclaim before the declared300second interval. The claim now commits next_attempt_at before HTTP, reserving300/600/1200second minimum start budgets across attempts. Reclaim requires both an expired30second lease and a due dispatch budget. Finalization takes the maximum of the committed budget, parser/publisher Retry-After and retry backoff; receipt/checkpoint rollback cannot erase the already committed claim budget. Dead-letter/requeue and changed admission cannot shorten a future budget. API early requests return409 before transport.

The panel uses the server evaluated time to disable early queue/reclaim; reload after a deadline. Browser clock changes cannot enable an early request, and the server rechecks under row lock. UI eligibility is a snapshot, not a background dispatcher.

No DDL change is needed: checked0010's existing next_attempt_at column stores the budget. Its checksum and receipt history remain unchanged. Jobs claimed by older code before this fix have no trustworthy start budget; keep dispatch disabled, drain old workers and inspect/retire outstanding jobs through the future guarded recovery protocol before any live activation. Do not repair them by deleting receipts or manually shortening due times.

The controlled-clock regression tests31/299.999second denial,300second reclaim and old-owner fencing. Disposable PostgreSQL/API tests cover persistent budget before a failed receipt commit, expired-lease early denial, retry/deadletter/new-admission denial and2day publisher Retry-After. Synthetic test-only clock/row adjustments do not represent real publisher runs. Live admission, approved runtime/service dispatcher and independent review remain required.


## Guarded admission recovery — December 2

The existing administration GET/POST interface supports `retire` with exact `expectedVersion`, a fresh `public-probe-*` request key and reason `admission_changed` or `recover_failed_job`. No caller grant, URL, body or arbitrary reason is accepted. Missing/expired/mismatched external admission fails before SQL. Current authorized development administrators can inspect a metadata-only `recovery` object when admission differs; old receipt counts/content are withheld.

Retire requires the current version and no active lease. `admission_changed` requires a different configured admission hash. `recover_failed_job` requires the same admission and a dead-letter or expired leased job. The transaction appends an immutable operator control, increments version/fence, marks the job retired, clears conditional checkpoint/last source receipt pointers and keeps the deadline. Expired claims additionally preserve at least one300second interval after their lease expiry. It never dispatches HTTP or approves rights. Identical actor/version/reason/admission retries replay the original control without rewinding current state; key reuse across enqueue/run/retire conflicts.

Requeue after retirement requires a new key, the retired current version and a due budget. Existing same-admission completed/dead-letter due enqueue remains compatible. Changed-admission jobs must retire first even if already due. The first new request has no obsolete conditional checkpoint. Old probe receipts and controls remain immutable; source corrections and downstream Place/case invalidation remain separate work. The fixed parser/manifest is unchanged; a future parser upgrade still requires reviewed manifest/admission and decoder compatibility.

Checked additive migration0011 creates `public_source_probe_controls`, a forced tenant/organization/environment RLS immutable journal, and adds a scoped control FK/retired state to0010 jobs. Existing jobs/receipts are preserved;0010 checksum is unchanged. Startup fails on recovery migration errors, including development. Checked apply/repeat, incompatible-table transactional rollback and relocated package/fatal-startup tests are required.

Rollback disables recovery/dispatch routes/UI while retaining0011, control/probe receipts, retired-state decoding and cadence/security guards. Deploying the old decoder after retired rows exist is unsupported. No destructive down migration, backfill or production activation is authorized. No source/legal approval, real IdP, service dispatcher, running development/staging or clinical acceptance is supplied by this implementation.


Admission can change again while already retired. A valid new admission exposes only recovery metadata and permits another `admission_changed` retirement, linking the prior control receipt and preserving the deadline. The same admission cannot generate redundant retirement controls with new keys; identical requests replay. ENG-20261202-RECOVERY-RENEWAL-01 corrected the initial retired-state recovery gap before final acceptance. No migration/checksum change was needed.

## December 2 parser-version transition

The current manifest uses `nws-cap-metadata-v2`. It retains source sender and structured CAP message references (sender, identifier, sent). References must precede or equal the message publication time, cannot repeat the same identity tuple or refer to that same message tuple, and must align with the retained identifier list. Update/Cancel references describe lineage only; no world/Place/patient correction is applied. Additional source reference metadata is discarded. Missing required lineage rejects the record without advancing conditional validators.

The exact original v1 manifest/hash (`1e66320af9f04dd3d7310dca9090efe88b77d8dd101d75190523106605865df5`) and identifiers-only immutable DTO remain supported for historical receipt/checkpoint decoding. Unknown or mixed manifest/parser pairs fail closed. Current dispatch requires the v2 manifest and an independently supplied renewed admission; old admission denies before SQL. Under a current grant, an old job exposes recovery metadata only. Retirement records prior/target parser and manifest metadata, clears old conditional validators, preserves deadlines/fences/history, and permits a fresh v2 request only when due. A changed grant with the same parser remains a current parser checkpoint, not mislabeled legacy. Older controls without these optional metadata fields retain their original hashes.

No new DDL/backfill: migrations0010/0011 already store versioned JSON. Their checksums remain unchanged. Rollback disables dispatch/routes/UI and retains both decoders, immutable receipts and cadence controls; a v1-only binary cannot safely read new v2 records. No destructive down migration.

Primary CAP reference definition: https://docs.oasis-open.org/emergency/cap/v1.2/CAP-v1.2-os.html (sender,identifier,sent). Parser tests use synthetic NWS-shaped fixtures, not captured publisher responses. Official openapi.json documentation lookup was unavailable this session; actual current endpoint schema, source decision/terms, authorized runtime, operational freshness and downstream intended-use remain external gates. No real publisher feed request, import or clinical activation is represented by these fixtures.

## Current-admission message lineage (December2evening)
The supported admin GET now returns a bounded, read-only `public_message_lineage_v1` view. It reads only current-admission scoped receipts in the same repeatable-read transaction and rechecks admission before returning. Successful v2 data receipts provide sender/identifier/sent message identities; exact repeats share one canonical receipt pin, while conflicting record hashes remain conflicts. Update/Cancel direct references resolve to an exact prior source-message identity, or are marked missing, conflicting, source-conflicting or non-earlier. A resolved direct identity is not recursive chain validation, independent corroboration, a current warning or an applied clinical correction. Empty/304/partial envelopes never invent cancellation. Changed admission withholds this graph.

More than100receipts,1000unique message versions or1000edges returns `history_limit`, with no partial graph or fabricated zero ancestry. API carries all bounded edges; UI shows first50 with a truncation label, source/target transport, immutable receipt/hash pins and unresolved states. Historical expiry is not a retraction. Poisoned hashes, future receipt/source publication or unsupported parser history fail closed. All records remain reports with unassessed independence; source-world/Place/patient/case publication remains gated.

No physical migration/backfill: read-only view over checked0010/0011 immutable receipts, with original v1/v2 decoding and cadence untouched. Rollback disables the view, retaining immutable history and decoders; no destructive down migration. Tests use disposable synthetic receipts only. Live rights/runtime/schema/operational health and browser gates remain separate.

Precision policy: reference identity preserves the original full sent timestamp text. JavaScript millisecond Date parsing must not merge distinct sub-millisecond identities. Different timestamp representations remain unresolved, even when they might denote the same instant. Exact identity resolution remains separate from validation of a full chain/current warning/clinical correction. ENG-20261202-LINEAGE-PRECISION-01 regression verified in unit and realSQL on731485d.


## December3 noon: complete metadata revision preview

The current-admission repeatable-read GET snapshot includes optional revisionPreview (public_revision_preview_v1). It complements direct edges with complete connected components and exact immutable root/member/terminal sender/identifier/original-sent/hash/receipt/transport pins. Receipt permutations/repeats keep canonical pins; late original ancestry can resolve incomplete components.

Missing/conflicting/non-earlier ancestry, unsupported references, cycles, post-Cancel revisions and competing terminal branches withhold the affected component. Parent-plus-ancestor references are not a fork when they have one terminal. Independent components remain inspectable. Null means no available admitted job; history overflow returns no partial components. Bounds:100receipts/1000unique versions/1000references. UI shows first50components/members with truncation; busy/error hides cached metadata.

An update_chain/cancel_chain is historical reported metadata, not current warning status, publisher validation, source independence, legal withdrawal or applied World/Place/patient correction. Expiry/omission is not cancellation. No rights granted. No DDL/backfill/parser/manifest/checksum change; derive on read and retain immutable history/decoders/cadence. Rollback disables field/UI. Actual rights/runtime/schema/health and integration/clinical/browser/release gates remain separate.
