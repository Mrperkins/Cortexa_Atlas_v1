# Atlas Command Gap Ledger

**Historical specification baseline:** `main@ca187bf239b2373133fdce4b87bf5c352f7d5217`  
**Current source rebaseline (2026-11-24):** `main@9642dbbeb7831a04f685e253a9df99e001485f42`; PR #7 resumes at `51110d2044efb97a243d90a281b57439fcfe1acb`  
**Active Wave 2 base:** `main@a09ffb68188cccbc99e822d9a654f413fffe10d8`  
**Active Wave 3 base:** `main@5e76cae1049d656ff4fb4ce60122626860371e07`  
**Purpose:** Evidence-backed source of truth for scope, preservation, implementation status, and release gates.

## November 24 derived synthetic outcome expertise

**TRUST-06, BASE-03/04, EXP-002/003, OUT-001 and PRES-009/012.** Reviewed synthetic contributions now support a read-only, investigation-scoped expertise calculation in the administration panel. The existing six-point outcome-case weight is counted once per clinician/outcome, with immutable review/contribution/outcome/link references. Replays and multiple contributions to the same outcome cannot increase it. Correction, withdrawal, source change and revoked link remove eligibility; malformed latest ledgers make the calculation unavailable. This does not write expertise rows/counters or alter real reputation/routing. Current trust characterization and 54-capability preservation proofs are rechecked; original roadmap rows are not mass-promoted. Exact commands, database CI, limitations and rollback are recorded in the [November 24 checkpoint](runs/2026-11-24-engineering-synthetic-expertise.md). Historical reconciliation, real identity/credentials, confirming-evidence entitlement, source/Place/rare integration and review/release gates remain open.

## November 23 independent contribution usefulness

**TRUST-06, BASE-03/04, EXP-002, OUT-001 and PRES-009/012.** A versioned synthetic usefulness review now links an independent reviewer to the recorded canonical outcome stream and attributed contribution source. Useful/not-useful/uncertain/withdrawn judgments are append-only, with existing event/outbox idempotency and stream versions. Query-time prerequisites recheck source versions, confirmed certainty and active synthetic actor link; changed/missing sources, revoked links or withdrawn reviews cannot retain a positive prerequisite state. No score, real credential, causal impact or clinical-use permission is granted. The investigation panel preserves source/time/version and failure states. Implementation head d5799b0b31fea0a418af6cfb32c507ebfc845c6f passed all five jobs in run 45199302137, including real event-writer/outbox usefulness replay, scope, certainty, source-change, correction and withdrawal fixtures. See the [November 23 checkpoint](runs/2026-11-23-engineering-contribution-usefulness.md). Wider expertise admission, confirming evidence, historical reconciliation and clinical/release gates remain open.

## November 22 synthetic actor-link admission

**TRUST-06, BASE-03/04, EXP-002 and PRES-012.** Administration now has a synthetic-only, versioned contributor-actor-to-clinician link and revocation workflow backed by contribution author/source evidence. Server-bound reviewer, tenant/environment/purpose guards, optimistic stream version and existing event-writer idempotency preserve lineage. Revocation survives removal of the original contribution; malformed latest records cannot resurrect older mappings. The identity ledger never becomes a clinical projection, real credential assertion, expertise award or routing permission. No physical schema migration is needed; event data stays append-only. Implementation head 1e153b4d9589654ebe8498b998474819797a8f19 passed all five jobs in run 45036243107, including actual event-writer/outbox/replay/version/scope/revocation PostgreSQL and source/time/revoked-state SSR fixtures. See the [November 22 checkpoint](runs/2026-11-22-engineering-clinician-actor-links.md). Full TRUST-06 and real identity/usefulness/correction/reconciliation gates remain open.

## November 21 reviewed contribution attribution

**TRUST-06, BASE-03/04, OUT-001 and PRES-009/012.** Before a synthetic outcome is written, selected decisive contributions now resolve to scoped investigation records and immutable author/source events, with event-time and controlled-reveal checks. Duplicate, unavailable, wrong-scope or mismatched references uniformly fail before outcome writes. A versioned server-derived review snapshot is retained in the outcome event and read back through the scoped workspace API. Reviewer selection and source-linked attribution display are implemented; older absent attribution remains unknown. This records reviewed attribution, not clinical usefulness, credentials, causation, training eligibility or reputation credit. Exact execution/CI and rollback evidence belongs in the [November 21 checkpoint](runs/2026-11-21-engineering-outcome-contribution-attribution.md). TRUST-06 and OUT-001 retain their wider admission, clinical and reconciliation gates; production remains off.

## 0. November 7 delivery checkpoint — source presence is not activation

The historical Wave 1–3 branch-evidence notes below describe code now present in the current main baseline. They are not proof of live connectors, clinical validation or production activation. Original IDs/statuses remain until their full acceptance evidence is rechecked; this checkpoint does not mass-promote them to VERIFIED.

- Existing baseline/PR CI is green, including typecheck/build and Wave 2/3 database jobs. The old INTEGRATION_TODO TypeScript-failure note is historical and contradicted by later successful CI and the current local typecheck; live Copilot/EHR TODOs still need independent verification.
- TRUST-01: both DDx callbacks now explicitly request query embeddings; corpus batches explicitly request document embeddings. Database-free fake-transport tests and execution of the actual callback AST cover generation, trajectory context, streaming, input rejection and vector-not-ready text search. These are not HTTP/auth/RLS E2E tests.
- The existing model ID and stored-vector space remain unchanged and unverified for live provider availability. Token-aware chunking, query eligibility, index migration and calibrated retrieval remain open.
- New source risk TRUST-09: server/db.ts contains automatic embedding column/index drops on a dimension mismatch; verify metadata semantics and replace this with an additive/recoverable migration before production.
- Traceability: `ATLAS_DELIVERY_BACKLOG.json` and `runs/2026-11-07-engineering-trust01.md`. BASE-05 is the bounded caller-characterization prerequisite for TRUST-01; it does not pretend that the broader BASE-03 route inventory is complete.

## November 8 safety repair checkpoint

PR #7 now includes a non-destructive embedding schema guard and independent text fallback after vector/provider failure. TRUST-09 checks the actual pgvector type/dimension without subtracting four, preserves compatible data/indexes, and transactionally rejects incompatible schemas with an actionable migration-required error. No automatic embedding-column/index deletion remains in startup. A new disposable real-pgvector CI job tests data/index preservation, absent columns, mismatch/type rejection and rollback; exact code head `7f87d1a2300b05d0901199f503cc63ac6f8a17be` passed the new embedding-postgres job and the full five-job CI matrix in run 42489375595. This is engineering evidence, not production activation.

Verification finding V-02 is tracked as TRUST-10: both DDx handlers now attempt text retrieval independently, deduplicate results and expose case-retrieval state through JSON/SSE. The DDx screen displays degraded/unavailable/no-match case grounding, and valid SSE error frames propagate to its visible error state rather than being swallowed as malformed JSON. This is not diagnostic confidence and does not establish clinical source eligibility or rare-disease accuracy. Historical November 7 reproductions are retained, updated to execute the extracted guard/status function, and promoted into CI; both pass locally now.

BASE-06 is a bounded pgvector test prerequisite, not closure of the broader BASE-02 runtime/identity/browser requirements. Original roadmap/PRES/OWN rows retain their existing open acceptance gates. Traceability: `runs/2026-11-08-engineering-preservation-fallback.md` and the delivery backlog. No source feed, patient forecasting, clinical data access or production activation was enabled.

## November 9 packaged startup and stream completion checkpoint

The November 8 audit findings V-03 and V-04 map to REL-09 and TRUST-11. The packaged CommonJS server resolves the existing Wave 2 and Wave 3 migration files beside its entry point. The relocated-bundle regression covers missing and changed files, existing and conflicting migration history, and transaction rollback. The original Wave 2 and 3 database isolation and release gates remain open where full acceptance evidence is still missing.

PRES-003 now has a behavioral check for explicit DDx stream completion. The quick DDx screen clears the preview and offers a retry if the connection ends early, the terminal response is invalid, or the stream reports an error. Completed streams preserve the existing result and case-grounding surfaces. Browser, authenticated API and rare-case clinical validation remain open.

BASE-03 now traces the legacy alert generator, feed and notification consumers, signal cache, and specialist refresh. TRUST-03–07 retain their current gates. See the [November 9 run evidence](runs/2026-11-09-engineering-packaging-stream.md) for source paths, reproductions and the next characterization steps.

## November 10 trust repair checkpoint

The November 9 independent reproductions V-05 through V-07 were confirmed at the starting integration head. This checkpoint adds separate regression coverage while preserving the broader original roadmap gates.

- **TRUST-12, V-05.** Rare-disease search preserves a fully covered empty response and exposes publisher failure as unavailable. A new cache namespace bypasses previously cached false negatives. This is a repair to the legacy catalog lookup. Verified phenotype mapping, release provenance and evidence entailment remain in RARE-02/06.
- **TRUST-13, V-06 and PRES-011.** Legacy review emits confirmation only when one scoped row changes. Missing, out-of-scope and already-confirmed rows share an unavailable response. The notification card shows failed confirmation. The authenticated RLS, purpose, synthetic segregation and reviewed-event migration acceptance remain in TRUST-07.
- **TRUST-14, V-07 and PRES-003.** Quick DDx and refinement validate the result structure before rendering. Missing or invalid scores stay unknown, legitimate zero survives, and supplied scores are labeled uncalibrated. Stream-completion and existing case-grounding tests remain in CI. Clinical evidence validation stays in RARE-06.

BASE-03 now has regression coverage for these legacy callbacks and their available UI surfaces. Alert ranking, timestamps and generator reconciliation remain next. The [November 10 run evidence](runs/2026-11-10-engineering-audited-trust.md) records exact test boundaries and open activation gates.

## November 11 generated alerts

**TRUST-03/04 and PRES-011.** Indexed and fallback matches retain their computed similarity without the legacy boost. The ticker no longer uses similarity as urgency. Generated alerts display unknown event time and a reviewed state. The API preserves legacy fields and adds an explicit similarity score for generated matches.

Regeneration reconciles the active set in one scoped transaction. An alert keeps the same identity across reordering, retirement and reactivation. The transaction preserves review state. Migration 0006 adds the active-state column and keeps prior rows intact. Positional SYN-A alerts stay archived outside active display and review because their IDs and times cannot verify the original pair. The release evidence and outstanding verification are in the [November 11 checkpoint](runs/2026-11-11-engineering-generated-alerts.md).

## November 12 alert evidence and index publication

V-12 and V-13 extend the TRUST-04 and TRUST-07 acceptance evidence. A generated pair keeps its ID, and its review refers to the hypothesis and alert type at the time of review. Material changes open a fresh revision and preserve the prior reviewed hypothesis in history. The browser submits the revision it displayed. Reviews from unversioned generated rows are held as historical because the reviewed evidence cannot be reconstructed.

Similarity index writers replace scoped rows transactionally. An empty or unavailable index query uses the scoped case fallback before reconciling alerts. Failed replacement or unavailable fallback preserves prior state. The [November 12 checkpoint](runs/2026-11-12-engineering-alert-evidence.md) records the migration, test boundaries and open release gates.

## November 13 alert orientation

The V-14 repair under BASE-03, TRUST-04/07 and PRES-011 gives indexed and fallback matching the same case direction, hypothesis and alert kind. An unresolved case comes first when paired with a resolved case. Case ID breaks other ties. The pair ID and review remain stable when retrieval order changes. A genuine change to the displayed hypothesis or kind still requires review. See the [November 13 checkpoint](runs/2026-11-13-engineering-alert-orientation.md).

## November 14 generated alert review evidence

BASE-03, TRUST-04/07 and PRES-011 track verification finding V-15. A generated alert now requires another review when the unresolved subject, matched case, displayed hypothesis, alert kind, or matched location attribution changes. Score-only changes retain the review. The earlier reviewed roles and location are recorded in the existing history JSON when a reviewed revision is superseded. Existing history entries remain readable. Reviews already carried forward by the prior implementation lack the original evidence needed for a reliable retrospective repair.

The PostgreSQL regression exercises a role swap with identical display fields, correction of location alone, and replay. This checkpoint leaves authenticated browser, full scoped review assurance, and operational activation open. See the [November 14 checkpoint](runs/2026-11-14-engineering-alert-review-subject.md).

## November 15 DDx archive status

**BASE-03, TRUST-10 and PRES-003.** The V-16 audit found that both DDx routes received an empty array when the SQL transport failed. The archive methods now let failures reach the existing per-method handlers. JSON and SSE distinguish healthy-empty, degraded and unavailable states. The existing DDx notice shows the corresponding message. The regression executes the storage methods with a fake SQL transport and executes both actual route callbacks. The full authenticated route, browser and rare-evidence release gates remain open.

See the [November 15 checkpoint](runs/2026-11-15-engineering-ddx-archive-status.md) and the [independent audit](https://chatgpt.com/library?file_id=libfile_bf8127a1bb188191bcfe320f8fc44596&account_id=personal).

## November 16 DDx trajectory history

**BASE-03, PRES-003, RARE-06 and PT-01.** V-17 replaces unvalidated step-count slicing with recorded actions whose alignment is marked not assessed. The compatibility next-actions array remains empty. Copilot's gated panel reads that legacy array and hides the actions block when it is empty. Copilot source was untouched. The new regression covers ordinary, matching and unrelated sequences. Historical patient case evidence is preserved without prospective claims. Research alignment and clinical verification remain open. See the [November 16 checkpoint](runs/2026-11-16-engineering-ddx-trajectory-history.md).

## November 17 specialist availability

**BASE-03 and TRUST-05.** The legacy startup, interval and ingestion hooks no longer write simulated specialist availability, response time or reputation. Unverified legacy availability and response time are withheld from the directory. The profile goal remains editable and separate from measured response time. The demo seed and legacy rows are preserved. TRUST-06 retains the event-based reputation and historical reconciliation requirements. See the [November 17 checkpoint](runs/2026-11-17-engineering-specialist-availability.md).

## November 18 responder leaderboard

**BASE-03, TRUST-05/06 and PRES-012.** V-18 showed the responder leaderboard and profile rank still used unverified response times. The API now withholds that ranking and the responder tab reports unavailable while hiding cached rows. Regression fixtures exercise the real profile and leaderboard methods plus rendered tabs. Existing rows are preserved. TRUST-06 retains the event-based reputation and historical score reconciliation requirements. See the [November 18 checkpoint](runs/2026-11-18-engineering-responder-evidence.md).

## November 19 evidence reputation projection

**TRUST-06, BASE-03 and PRES-012.** Canonical synthetic clinician matches now include reputation calculated from verified outcome/pivot evidence, source event IDs and existing weights. The projection recomputes from its current snapshot, counts duplicate source events once, and drops withdrawn, expired or invalid evidence. The Command workspace exposes the evidence references. Legacy unverified scores return unknown while stored totals are preserved for later reconciliation. TRUST-06 remains in progress for real identity/contribution admission and historical data reconciliation. See the [November 19 checkpoint](runs/2026-11-19-engineering-reputation-projection.md).

## November 20 reputation timestamp repair

The pinned Drizzle raw-query adapter returns timestamp strings; V-19-01 was reproduced with plain-pg Date rows, not an authenticated live endpoint. The repair supports both representations, and the database regression now exercises actual Drizzle as well as plain pg. No production failure is inferred from the earlier fixture.

**TRUST-06, BASE-03/04 and PRES-012.** Independent audit V-19-01 exposed millisecond loss when PostgreSQL Date objects passed through String(Date). The clinician-match API now preserves occurrence and expiry milliseconds in its matching and reputation inputs. Evidence remains valid before its actual expiry and becomes unknown at expiry. A new actual-function regression covers pg Date, ISO and offset-string values, repeat reads and no-expiry evidence; the existing disposable PostgreSQL test adds occurrence/expiry boundary cases. Local behavior/typecheck/safety/build checks passed; exact-head database/CI evidence is recorded in the [November 20 checkpoint](runs/2026-11-20-engineering-reputation-time-precision.md). No schema/data migration or activation was introduced. The original roadmap rows and TRUST-06 retain full review, identity/contribution admission and historical reconciliation gates.

## 1. Ledger rules

Status values:

- `PRESERVE` — capability exists and needs a compatibility/parity guard.
- `PARTIAL` — useful implementation exists but does not meet the target contract.
- `NOT_STARTED` — no credible implementation found at the baseline.
- `IN_PROGRESS` — implementation exists on the active wave branch but is not merged.
- `BLOCKED_OWNER` — requires a legal, clinical, infrastructure, licensing, or product decision.
- `VERIFIED` — implementation and required evidence are merged and rechecked.
- `DEFERRED` — explicitly moved with a documented reason; never means silently omitted.

Ledger update rules:

1. Update status and evidence in the same PR as the implementation.
2. `VERIFIED` requires tests/evaluation, not code presence alone.
3. Preserve baseline paths/functions in evidence until their migration is complete.
4. Add newly discovered gaps rather than expanding an existing row until it becomes untestable.
5. Do not close a row by relabeling or hiding the unsafe behavior.

## 2. Current preservation inventory

| ID | Capability to preserve | Baseline evidence | Required migration/parity guard |
|---|---|---|---|
| PRES-001 | Case archive and pagination | `client/src/pages/archive.tsx`; `GET /api/cases`; `getCasesPaginated` | Legacy route contract test plus canonical Case projection |
| PRES-002 | Case detail/submission | `case-detail.tsx`, `case-submission.tsx`; `GET/POST /api/cases` | Adapter from legacy Case DTO to canonical Case/Patient/Encounter objects |
| PRES-003 | DDx generation/refinement/stream | `ddx.tsx`; `/api/ddx/generate`, `/refine`, `/stream` | Safety/provenance envelope; legacy response compatibility tests |
| PRES-004 | Specialist panel | `/api/ddx/panel-review`; DDx panel UI | Structured contribution/huddle adapter with independent-opinion behavior retained |
| PRES-005 | Similar-case retrieval | `similarity_index`, pgvector/HNSW, text search, `/similar` | Tenant/environment-scoped vector/text retrieval and quality evaluation |
| PRES-006 | Literature sourcing | `case-sourcer.tsx`; sourcer search/extract/import endpoints | Metadata-only path; license/provenance/review enforcement |
| PRES-007 | Ontology enrichment | `CaseOntology`; ontology routes/stats | Migrate into normalized concepts/assertions without losing original JSON |
| PRES-008 | Consult rooms | `consult-room.tsx`; `/api/consult/message` | Authenticated investigation contribution/huddle projection |
| PRES-009 | Outcome loop | `outcome-loop.tsx`; `/api/outcomes` | OutcomeConfirmation event, certainty/evidence, and cold-case reanalysis |
| PRES-010 | Case studies | `case-study-library.tsx`; `case_studies` | KnowledgeRecord/TeachingRecord projection and license/permission state |
| PRES-011 | Alerts and notifications | `alerts`; `notifications.tsx`; SSE/CDC | Generalized Signal/Subscription notifications with legacy adapter |
| PRES-012 | Profiles/leaderboards | `specialists`; `profile.tsx`; `leaderboard.tsx` | Verified identity/expertise evidence; prevent popularity-as-competence |
| PRES-013 | Current map/surveillance UI | `outbreaks.tsx`; `/api/outbreaks`; `/api/cases/map` | Truth-corrected Signal/Command Map replacement; no unsupported metrics |
| PRES-014 | Copilot trajectory loop | `trajectory_steps`, `session_ref`, `/api/federate/*` | Preserve no-op degradation, pseudonymization, tenancy, consent, idempotency |
| PRES-015 | Denial-prevention engine | `shared/denial.ts`; `server/denial/*`; `/api/denial/*` | Preserve pure engine; govern payer data, persistence, auth, outcomes, UI |
| PRES-016 | Synthetic seed/local smoke | `server/seed`; `seed-demo.mjs`; `e2e-smoke.mjs` | Environment isolation and production hard-disable |
| PRES-017 | Multi-instance real-time updates | `server/sse.ts`; PostgreSQL `LISTEN/NOTIFY` triggers | Authenticated tenant/environment channels with replay/gap handling |
| PRES-018 | Machine-enforced capability inventory | `docs/atlas-command/ATLAS_CAPABILITY_CONTRACT.json` | Required source tokens for all legacy and new Wave 1 capabilities run in CI |

## 3. P0 — Truth, privacy, security, and assurance

| ID | Gap and baseline evidence | Acceptance evidence | Wave | Status |
|---|---|---|---|---|
| TRUTH-001 | No `data_environment` on current tables/objects in `shared/schema.ts` | Environment on every canonical object/event/audit/export/evaluation; hard-isolation tests. Branch evidence: server-owned runtime contract, environment on Signal/literature DTOs, environment columns on legacy and new foundation tables, signed-token environment binding, and secure-startup legacy-row block; full query/projection isolation suite remains. | 1 | IN_PROGRESS |
| TRUTH-002 | `outbreaks.tsx` falls back to `OUTBREAK_ALERTS` when API is empty | Production returns honest empty state; demo banner and hard-separated demo store. Branch evidence: fallback requires server-confirmed explicit demo mode; production/development/staging return empty. | 1 | IN_PROGRESS |
| TRUTH-003 | Seed alerts in `outbreak-data.ts` contain dated 2025 events presented as alerts | Seed records labeled synthetic at record and screen level; excluded from production/export/federation/evaluation. Branch evidence: fixture-level and screen-level labels, production import rejection, client export block, and hard federation/export rejection in demo/synthetic-validation environments. | 1 | IN_PROGRESS |
| TRUTH-004 | `getOutbreakClusters()` treats archive tag counts as outbreaks | Legacy outbreak endpoint disabled/compatibility-labeled; generalized Signal model used. Branch evidence: canonical `getSignalPatterns()` emits `archive_pattern`; legacy route carries warning/resource headers. | 1 | IN_PROGRESS |
| TRUTH-005 | `getOutbreakClusters()` invents current date, coordinates, severity, novelty, and deaths | No unsupported field emitted; explicit missingness; regression tests for every prohibited fabrication. Branch evidence: fields are explicit `null`/`unknown`; truth-safety proof rejects regression. | 1 | IN_PROGRESS |
| TRUTH-006 | Country cluster deaths use `floor(unresolved * .15)`; tag deaths use `floor(cases * .02)` | Formulas removed; verified mortality source required. Branch evidence: formulas removed and forbidden by `verify.truth.ts`. | 1 | IN_PROGRESS |
| TRUTH-007 | “Outbreak Intelligence” and live-count copy overstate derived case clusters | All product copy matches recorded source/method/review state. Branch evidence: Signals/Home/Map copy identifies archive patterns, missingness, and non-outbreak status. | 1 | IN_PROGRESS |
| TRUTH-008 | Source screen says feeds are connected and “pull now” from constants | ConnectorHealth-backed status only; unconfigured sources displayed honestly. Branch evidence: catalog defaults to `unconfigured` with explicit null health fields; persistent backend records remain. | 1 | IN_PROGRESS |
| TRUTH-009 | Static literature/outbreak study items can appear current | Knowledge records carry source/retrieved time/license/review/environment; static demo clearly labeled. Branch evidence: fixtures hidden outside explicit demo and labeled synthetic in demo; canonical KnowledgeRecord remains. | 1 | IN_PROGRESS |
| PRIV-001 | Multer `diskStorage` writes upload to `uploads/` before any de-identification | Quarantine-first streamed workflow with isolated access. Branch evidence: bounded memory receipt, pre-persistence inspection/scan, private tenant-hashed quarantine, and no public original route. | 1 | IN_PROGRESS |
| PRIV-002 | Upload validation trusts client MIME/extension and allows octet-stream | Signature/container validation, sandboxed extraction, fail-closed policy. Branch evidence: magic-signature/MIME agreement, UTF-8 validation, bounded inputs, active-PDF rejection, and unsupported-signature denial; hardened container sandbox tests remain. | 1 | IN_PROGRESS |
| PRIV-003 | No malware/active-content scan | Tested scanning service/adapter with quarantine state transitions. Branch evidence: pre-persistence ClamAV INSTREAM adapter required in staging/production plus EICAR and active-PDF proofs; live scanner contract CI remains. | 1 | IN_PROGRESS |
| PRIV-004 | No media-specific PHI extraction/redaction | Document/image/DICOM/waveform policies and detectors with synthetic leak tests. Branch evidence: deterministic text PHI screening, image metadata stripping/first-frame candidate, explicit manual-derivative policy for PDF/Word/DICOM, and synthetic leak proof; media-complete detectors remain. | 1 | IN_PROGRESS |
| PRIV-005 | Uploaded original is served by filename from local disk | Identified bytes never exposed by generic route; authorized derivative access only. Branch evidence: metadata/preview/published-derivative routes are tenant-authorized and never return the original or filesystem path. | 1 | IN_PROGRESS |
| PRIV-006 | No redaction preview/human publication approval | Review artifact and approval event required before network visibility. Branch evidence: separate preview, replacement-derivative, justified review, and publish transitions; only `published` is network-eligible. | 1 | IN_PROGRESS |
| PRIV-007 | No original/quarantine retention/deletion evidence | Policy-driven deletion job, result event, audit, recovery/error tests. Branch evidence: event-atomic scheduled transitions, derivative integrity verification, explicit publishing/deleting/recovering/error states, compare-and-set idempotent recovery worker, publication/rejection/retention deletion events, and retention audit; database/filesystem fault-injection tests remain. | 1 | IN_PROGRESS |
| PRIV-008 | Logs include raw paths/errors and lack PHI-safe structured policy | Redaction-safe structured logger and log leak tests | 1 | NOT_STARTED |
| PRIV-009 | Existing Copilot de-id remains heuristic per `INTEGRATION_TODO.md` | Formal Safe Harbor/Expert Determination decision and evaluated boundary | 1 | BLOCKED_OWNER |
| PRIV-010 | External model/embedding PHI terms and BAAs undecided | Approved vendor/self-host path, DPA/BAA, allowed-field contract | 1 | BLOCKED_OWNER |
| AUTH-001 | `ATLAS_REQUIRE_AUTH` defaults off | Production fail-closed auth; startup refuses unsafe production config. Branch evidence: anonymous/shared-key guard removed; staging/production require JWT, HTTPS JWKS, tenant, audit key, scanner, and private roots before migration/listen. | 1 | IN_PROGRESS |
| AUTH-002 | Shared federation key is used as optional human/read guard | Human OIDC/session auth and separate service identities. Branch evidence: RS256/JWKS bearer verifier supports human/service claims and federation now requires service permission; owner IdP/login provisioning remains. | 1 | IN_PROGRESS |
| AUTH-003 | Most routes, SSE, uploads, cases, alerts, sourcer, ontology, and federation are unguarded | Route inventory has authenticated policy and negative tests. Branch evidence: `/api` has trusted context/rate guard and domain routes have explicit permission/purpose middleware; full route-negative integration matrix remains. | 1 | IN_PROGRESS |
| AUTH-004 | No Organization/Tenant/User/Role/Policy objects | Canonical identity/tenant schema and trusted request context. Branch evidence: Organization, Tenant, Principal, Membership, role/permission registry, and request context added. | 1 | IN_PROGRESS |
| AUTH-005 | No row/query/vector/cache tenant isolation | Database constraints/RLS or equivalent plus cross-tenant tests. Branch evidence: validated connection scope plus forced PostgreSQL RLS on every current table, organization/tenant special policies, production rejection of superuser/BYPASSRLS roles, scoped SSE, and one-tenant-per-process activation; multi-tenant-process/in-memory isolation and exhaustive negative integration tests remain. | 1 | IN_PROGRESS |
| AUTH-006 | No ABAC purpose-of-use or resource-scope enforcement | Versioned policy decisions for patient/facility/investigation/region/source. Branch evidence: purpose, tenant, facility, region, patient, and investigation policy core plus audited decisions; resource links and full route wiring remain. | 1 | IN_PROGRESS |
| AUTH-007 | No consent/data-use enforcement | Consent grants/directives evaluated at read, action, export, training. Branch evidence: current patient-scoped directives are resolved by validity/status/purpose/use, explicit consent is required for research/patient access/federation, every decision is audited, and an administration API records directives; first-class Patient links and complete cohort/export/training enforcement remain. | 1 | IN_PROGRESS |
| AUTH-008 | No break-glass workflow | Justification, time box, notification, audit, post-review, tests. Branch evidence: signed justified expiry, durable use record, immutable event/audit, role-targeted outbox notification with delivery state, self-review prohibition, and independent review API/proof; external escalation chains and operational drills remain. | 1 | IN_PROGRESS |
| AUTH-009 | No credential rotation/revocation/session lifecycle | Expiring/revocable keys/tokens and rotation runbook/tests. Branch evidence: required expiry/max lifetime, `jti`, bounded JWKS rotation, token/principal revocation records and administration API, and authentication-time revocation enforcement; IdP logout/session invalidation and rotation drills remain. | 1 | IN_PROGRESS |
| AUTH-010 | No rate limits/abuse controls | Actor/tenant/IP/route budgets, backoff, observability, load tests. Branch evidence: global and upload-specific per-minute budgets keyed by tenant/actor/hashed address; distributed budgets/load tests remain. | 1 | IN_PROGRESS |
| AUTH-011 | No suspicious-access detection | Alert rules for enumeration, unusual volume, cross-scope attempts. Branch evidence: sanitized authentication-denial telemetry and audited policy denials exist; durable detection/alert rules remain. | 1 | IN_PROGRESS |
| AUDIT-001 | No first-class immutable clinical/security audit store | Append-only audit events with integrity and retention policy. Branch evidence: tenant/environment-scoped HMAC integrity records plus database update/delete rejection triggers; retention/export verification remains. | 1 | IN_PROGRESS |
| AUDIT-002 | SSE/CDC payloads lack tenant/environment context and authorization | Scoped channels, authorization, sequence/replay, disconnect tests. Branch evidence: authenticated subscription policy, tenant/environment/role audience scopes, immutable sequence, transactional outbox delivery with retry and stale-claim recovery; client replay/gap and disconnect integration tests remain. | 1 | IN_PROGRESS |
| LIT-001 | Sourcer prompt explicitly says infer from title when abstract absent | Insufficient content creates `metadata_only`; patient matching excluded. Branch evidence: interactive extraction returns an ineligible metadata record and background ingestion skips insufficient content before model invocation; the canonical reviewed Knowledge record remains open. | 1 | IN_PROGRESS |
| LIT-002 | Client explicitly logs “will infer from title” | UI blocks clinical extraction or routes to metadata-only review. Branch evidence: safe metadata-only UI, eligible-only import, synthetic export block. | 1 | IN_PROGRESS |
| LIT-003 | Extraction provenance/review/license is incomplete at assertion level | Source snapshot, extraction method/version, reviewer, permitted uses | 1 | NOT_STARTED |
| LIT-004 | Retraction/correction handling absent | Source retraction/correction events and downstream invalidation | 3 | NOT_STARTED |
| ENG-001 | CI intentionally omits full `npm run check` | Typecheck backlog fixed; typecheck and production build required on PR/main. Branch evidence: ES2022 target, npm 10.9.4 lockfile, dependency-backed contract proof, blocking full typecheck/build jobs, and an exact-head full-checkout pass; merge-to-main recheck remains. | 1 | IN_PROGRESS |
| ENG-002 | Package scripts have no unit/integration/e2e test entry points | Layered test scripts and required CI matrix. Branch evidence: `test:truth`, `test:security`, `test:governance`, `test:uploads`, dependency-free `test:command`, dependency-backed `test:command:contracts`, and aggregate `test:safety` entry points; database/API/browser layers remain open. | 1 | IN_PROGRESS |
| ENG-003 | Existing offline proofs cover only seed/denial slices | Preserve proofs and add full application test coverage. Branch evidence: truth, signed-token/policy, consent, safe connection scope, forced-RLS/migration parity, idempotency/outbox, upload recovery, concept ambiguity/hierarchy, synthetic production guards, projection replay, explicit signal missingness, signature, PHI-redaction, and malware regression proofs run in CI; database/API/browser/fault-injection matrix remains. | 1 | IN_PROGRESS |
| ENG-004 | No PostgreSQL/pgvector integration CI | Ephemeral Postgres+pgvector job with migrations and API tests | 1 | NOT_STARTED |
| ENG-005 | PostGIS not installed or tested | PostGIS extension/migrations/spatial integration tests. Wave 2 branch evidence: checked additive PostGIS migration, reviewed Location/Region geometry, GiST indexes, and a real PostGIS CI job proving idempotency and forced-RLS cross-tenant denial; combined production pgvector/PostGIS upgrade/restore rehearsal remains. | 1–2 | IN_PROGRESS |
| ENG-006 | No browser accessibility/security/multi-tenant/load/DR suites | Required suites defined in master directive and running in CI/release | 1–3 | NOT_STARTED |
| ENG-007 | Startup migrations catch errors and continue after logging | Migration failure fails startup; versioned migration history and checksums. Branch evidence: versioned additive foundation SQL plus idempotent startup equivalent; staging/production migration failure rethrows, while complete migration ledger/checksum/up-down rehearsal remains. | 1 | IN_PROGRESS |
| ENG-008 | Inline migration can drop embedding column on dimension mismatch | Non-destructive versioned migration/backfill/swap/rollback | 1 | NOT_STARTED |
| ENG-009 | No secrets scanning or explicit secret lifecycle | CI secret/dependency scans, secret manager contract, rotation runbook | 1 | NOT_STARTED |
| ENG-010 | Route request logs have no PHI/privacy classification | Safe structured logging and test fixture proving no payload/identifier leakage | 1 | NOT_STARTED |
| OPS-001 | No production readiness/config validation | Environment schema; production startup hard-stops on unsafe settings. Branch evidence: runtime-mode/demo validation plus JWT/JWKS/tenant/audit/quarantine/scanner configuration assertions and legacy-record activation block; complete readiness/secret/observability validator remains. | 1 | IN_PROGRESS |
| OPS-002 | No backup/restore/disaster recovery evidence | RPO/RTO, encrypted backups, restore drills, replay verification | 3 | NOT_STARTED |
| OPS-003 | No SLOs/health/readiness for domains/connectors/projections | Health/readiness, metrics, alerts, runbooks, synthetic probes | 1–3 | NOT_STARTED |

## 4. Canonical ontology and event foundation

| ID | Gap and baseline evidence | Acceptance evidence | Wave | Status |
|---|---|---|---|---|
| ONT-001 | Schema centers on eight tables; clinical truth is primarily `cases` + JSON | First-class target objects from ontology spec exist with tenant/environment/provenance. Branch evidence: additive identity/governance objects plus DiseaseConcept, PhenotypeConcept, Facility, Patient, Encounter, Observation, DiagnosisAssertion, canonical Case, Signal, Investigation, link/hypothesis, Action, SavedView, and Subscription projections; the remaining clinical/expertise/knowledge graph and legacy adapters remain open. | 1 | IN_PROGRESS |
| ONT-002 | No Patient object | Patient identity boundary, pseudonym/linkage policy, consent, authorized projection. Branch evidence: opaque/pseudonymous Patient projection, scoped permission/consent route, synthetic-only command event, production database guard; approved real identity-link service and integration tests remain. | 1 | IN_PROGRESS |
| ONT-003 | No Encounter object | Encounter type/status/times/facility/source relationships. Branch evidence: first-class event-projected Encounter with explicit start/end, class, status, facility/source references, synthetic ID and period validation; connector mapping/dedup remains. | 1 | IN_PROGRESS |
| ONT-004 | No typed Observation/Lab/Exam/Symptom objects | Source-preserving typed observations with units, code, quality, time. Branch evidence: event-projected Observation preserves original wording, normalized phenotype/code, canonical value, unit, interpretation, method, status, time, verification, quality, and provenance; specialized Lab/Exam/Image/Waveform projections remain. | 1 | IN_PROGRESS |
| ONT-005 | Diagnosis is `dx` plus ontology JSON; excluded/entered-error semantics weak | DiagnosisAssertion with state, certainty, evidence, author, corrections. Branch evidence: event-projected DiagnosisAssertion supports the full assertion-state vocabulary, certainty/method/asserter/effective/abatement/supersession, blocks model-inferred confirmed assertions, and separates excluded/entered-error; evidence links and legacy adapter remain. | 1 | IN_PROGRESS |
| ONT-006 | Disease categories/tags are strings | Versioned DiseaseConcept registry with hierarchy/synonyms/codes. Branch evidence: roadmap-derived 2026.1 starter registry contains the requested hierarchy, synonyms/abbreviations, parent/child resolution, phenotype registry, ambiguity handling, `draft` concept status, and deliberately empty external code mappings; clinical definitions/review and licensed mappings remain activation gates. | 1 | IN_PROGRESS |
| ONT-007 | No Organization/Facility/Location objects | First-class network/geospatial entities and precision. Wave 2 branch evidence: Organization/Tenant, event-projected Facility, PostGIS Location/Region, precision/source/review state, geocoding review queue and connector population exist; real geocoder remains. | 1–2 | IN_PROGRESS |
| ONT-008 | No DataSource/Connector/License/PermittedUse model | Source and connector governance objects with health records. Wave 2 branch evidence: DataSource provenance plus connector definition/instance/sync/inbox, truthful health, license, permitted uses, quality and coverage; production enforcement adapters remain. | 1–3 | IN_PROGRESS |
| ONT-009 | No Signal/Cluster/Investigation/Action first-class records | Objects and state machines implemented per ontology. Branch evidence: explicit Signal missingness, Investigation/link/hypothesis, and Action projection schemas plus synthetic command events/transitions and audited permissions; Cluster, full state-transition policies, evidence/decision graph, and production validation remain. | 1–2 | IN_PROGRESS |
| ONT-010 | Specialist row lacks identity/license/evidence model | Clinician + Credential + ExpertiseEvidence + Availability | 1–2 | NOT_STARTED |
| ONT-011 | No Consent/DataUseGrant object | Consent/purpose/legal-basis model and policy hooks. Branch evidence: ConsentDirective storage, governed recording API, patient-subject resolution, validity/status/purpose/use evaluation, and audit metadata exist; Patient object links, legal-basis policy objects, cohorts/exports/training, and complete enforcement remain open. | 1 | IN_PROGRESS |
| ONT-012 | No generic relationship/evidence assertion model | Typed relationships with provenance, validity, and correction | 1 | NOT_STARTED |
| ONT-013 | No common data-quality/missingness vocabulary | Enums and validators from ontology spec. Branch evidence: shared verification, provenance, and data-quality shapes distinguish missing/unknown/derived states; complete enum coverage and validators remain open. | 1 | IN_PROGRESS |
| ONT-014 | No field/assertion-level provenance | Provenance references on every imported/derived assertion. Branch evidence: domain events and quarantine lifecycle records capture actor, source, method, version, verification, confidence, and correlation; assertion-level coverage across legacy data remains open. | 1 | IN_PROGRESS |
| ONT-015 | No normalized event envelope/store | Append-only event store with idempotency/version/correlation. Wave 2 branch evidence: immutable scoped events/outbox/checkpoint plus connector inbox, canonical projectors, replay generation and checked migration; production event-bus scaling remains open. | 1–3 | IN_PROGRESS |
| ONT-016 | Current state mutates Case rows directly | Projectors/reducers create reproducible read models. Branch evidence: canonical commands append immutable events and return `202`; a versioned transactional projector builds core read models and advances its checkpoint atomically while legacy Case behavior remains untouched. | 1 | IN_PROGRESS |
| ONT-017 | Correction/retraction uses ordinary update semantics | Supersede/retract/entered-error/correction events; original retained. Branch evidence: immutable events can reference parent and superseded events without overwriting history; governed correction/retraction workflows remain open. | 1 | IN_PROGRESS |
| ONT-018 | Time semantics are strings/inconsistent | Occurred/observed/recorded/imported/effective/corrected time model. Branch evidence: the event envelope separates occurred, recorded, and imported times; observation/effective/corrected semantics across canonical objects remain open. | 1 | IN_PROGRESS |
| ONT-019 | No terminology mapping record | Original/normalized values, map version, confidence, reviewer | 1 | NOT_STARTED |
| ONT-020 | No unit normalization semantics | UCUM canonical values, original units, conversion/version/validation | 1 | NOT_STARTED |
| ONT-021 | No replay/migration parity harness | Replay determinism, projector versioning, legacy parity reports. Wave 2 branch evidence: deterministic reducer, database-backed parallel generation rows/checksum/count parity, current-head guarded alias activation and stale invalidation; content-level legacy DTO parity and rollback rehearsal remain. | 1–3 | IN_PROGRESS |
| ONT-022 | Legacy clients depend on current Case DTO/routes | Versioned compatibility API/projections and deprecation telemetry | 1 | NOT_STARTED |

## 5. Disease and Signal Explorer

| ID | Gap and baseline evidence | Acceptance evidence | Wave | Status |
|---|---|---|---|---|
| FILT-001 | Archive supports text, region, open/resolved | Shared query language/API powers archive and canonical stores. Branch evidence: strict v1 query contract and `/api/v1/explorer` validate/preview/query APIs execute supported canonical disease-burden and symptom-activity aggregates; legacy archive integration remains. | 1–2 | IN_PROGRESS |
| FILT-002 | Outbreak page uses region/class/severity/search hard-coded arrays | Explorer uses concepts/facets from registries. Branch evidence: server registry discovery/resolution replaces hard-coded disease/symptom choices for new Explorer consumers; existing outbreak UI migration remains. | 2 | IN_PROGRESS |
| FILT-003 | Disease classes limited to viral/bacterial/parasitic/prion/rare/unknown | Full disease hierarchy seeded/versioned per filter spec. Branch evidence: 2026.1 starter hierarchy covers cardiovascular, cerebrovascular, neuroimmune/demyelinating, neurodegenerative/cognitive, and all required top-level domains. | 1 | IN_PROGRESS |
| FILT-004 | No symptom/phenotype concept search | Normalized phenotype search preserving original wording. Branch evidence: phenotype hierarchy and resolver preserve synonyms such as “water pouring diarrhea”; Observation stores original wording beside normalized concept. | 1–2 | IN_PROGRESS |
| FILT-005 | No diagnosis-state facet beyond resolved/open | Full assertion-state filter and explicit excluded/entered-error separation. Branch evidence: strict query/state contract and aggregate predicate maintain separate suspected/working/confirmed/historical/resolved/excluded/entered-error states. | 1–2 | IN_PROGRESS |
| FILT-006 | No signal-mode facets | Modes from burden through specialist availability. Branch evidence: all required modes are versioned in the query contract; only total/new-diagnosis burden and symptom activity execute, with unsupported modes explicitly unavailable. | 2 | IN_PROGRESS |
| FILT-007 | Population filters absent | Authorized age/sex/pregnancy/comorbidity/exposure/etc. facets. Branch evidence: strict normalized facets and validation exist; execution returns `unavailable` rather than ignoring unimplemented population joins. | 2 | IN_PROGRESS |
| FILT-008 | Geography/time comparisons/custom polygons absent | PostGIS boundaries, periods, prior/seasonal comparison. Branch evidence: time/geography/comparison contract exists and supported time windows execute; geography/baselines explicitly report unavailable pending PostGIS and baseline services. | 2 | IN_PROGRESS |
| FILT-009 | Data-quality/provenance/source filters absent | Full data-quality facet set and source independence. Branch evidence: versioned quality facet validates verification/completeness/source/update/inference/confidence/precision; supported verification/confidence rules execute and unsupported source joins fail honestly. | 2 | IN_PROGRESS |
| FILT-010 | No readable query summary | Deterministic natural-language query rendering and API preview. Branch evidence: deterministic renderer and preview plan include hidden authorization limit wording, warnings, unsupported facets, registry, and privacy state without model interpretation. | 2 | IN_PROGRESS |
| FILT-011 | No saved views/pins/sharing/cohort comparison | Governed saved query objects and comparison UX. Branch evidence: tenant-scoped event-projected SavedView supports normalized query, presentation, owner/team sharing, and fingerprint; pin/compare UI and cohort execution remain. | 2 | IN_PROGRESS |
| FILT-012 | No subscriptions from filter query | Subscription conditions reuse identical query semantics. Branch evidence: event-projected Subscription reuses the normalized query and supports cadence/confidence/source/quiet-hours/escalation; evaluator/delivery remains. | 2 | IN_PROGRESS |
| FILT-013 | No privacy-budget/differencing protection | Query planner enforces minimum cells, scope, and anti-differencing. Branch evidence: aggregate-only planner never returns membership, enforces configurable small-cell suppression, and refuses patient/restricted-scope/uncompiled joins; longitudinal differencing budget remains. | 2 | IN_PROGRESS |
| FILT-014 | No query versioning/reproducibility | Versioned normalized query, terminology snapshot, as-of time, hash. Branch evidence: strict query/registry versions, stable normalized fingerprint, authorization-scope fingerprint, projection name, and as-of response are recorded; durable result provenance remains. | 2 | IN_PROGRESS |

## 6. Command, map, investigations, actions, and notifications

| ID | Gap and baseline evidence | Acceptance evidence | Wave | Status |
|---|---|---|---|---|
| CMD-001 | App has mixed routing and a 480px shell for many views | One role-aware responsive Command shell; mobile case views preserved. Wave 2 branch evidence: desktop-first responsive `/command` shell is additive and existing narrow case/consult/outcome routes remain unchanged; full role-specific composition remains. | 2 | IN_PROGRESS |
| CMD-002 | Primary navigation does not match Command domains | Nine-domain navigation with authorization-driven visibility. Wave 2 branch evidence: all nine domains exist in one shell; permission-driven hiding remains open. | 2 | IN_PROGRESS |
| CMD-003 | No command queue | Prioritized, explainable queues for signals/patients/cases/tasks/data quality. Wave 2 branch evidence: tenant-scoped signal, investigation, action, and connector-quality queue with priority reasons; longitudinal patient/case queue expansion remains. | 2–3 | IN_PROGRESS |
| CMD-004 | No unified intelligence panel | Selection panel shows why/evidence/confidence/sources/limits/actions. Wave 2 branch evidence: selected queue/signal/map cell shows observed/expected, sources, facilities, confidence missingness, limitations, and investigation action. | 2 | IN_PROGRESS |
| CMD-005 | No cross-domain live event timeline | Authorized canonical event timeline with sequence/replay. Wave 2 branch evidence: tenant/environment-scoped metadata-only Command timeline and investigation timeline expose event type/time/actor/verification without clinical payloads. | 2 | IN_PROGRESS |
| MAP-001 | `/api/cases/map` returns limited Case fields, max 5,000 | Server-aggregated map query/tiles with normalized time/disease/source/quality. Wave 2 branch evidence: PostGIS disease/symptom aggregate endpoints use normalized concepts, assertion states, time, source and scope; production tiles remain. | 2 | IN_PROGRESS |
| MAP-002 | Country coordinates are hard-coded and jittered | PostGIS locations/geocoding review/precision/source. Wave 2 branch evidence: synthetic facilities use reviewed PostGIS points, source, precision, region, and review state; real geocoding service remains owner-gated. | 2 | IN_PROGRESS |
| MAP-003 | No aggregation/small-cell/obfuscation rules | Policy-driven cells/tiles/zoom/obfuscation and privacy tests. Wave 2 branch evidence: minimum cell policy suppresses both count and centroid and returns no patient locations; zoom/anti-differencing/production obfuscation remain. | 2–3 | IN_PROGRESS |
| MAP-004 | No burden/syndromic/risk/delay/expertise/capacity modes | All required map modes implemented with authorized data. Wave 2 branch evidence: initial disease-burden and symptom-activity modes plus clinician network view; risk/delay/capacity modes move with Wave 3 data. | 2–3 | IN_PROGRESS |
| MAP-005 | No region/custom polygon/time animation | PostGIS regions, saved polygons, time windows/animation. Wave 2 branch evidence: reviewed Region geometry and bounded time windows exist; custom polygon, tiling, and animation remain. | 2–3 | IN_PROGRESS |
| INV-001 | “Open cases” are not first-class investigations | Investigation object/types/lifecycle/owner/permissions. Branch evidence: first-class event-projected Investigation with all roadmap types, owner/priority/scope/permissions/outcome, scoped routes, and lifecycle transition events; production remains off. | 1–2 | IN_PROGRESS |
| INV-002 | No evidence board/hypothesis evidence graph | Supporting/contradicting/missing evidence with provenance. Wave 2 branch evidence: normalized/free-text hypotheses project separate supporting, contradicting, and missing evidence plus consensus state into the workspace; richer Evidence objects remain. | 2 | IN_PROGRESS |
| INV-003 | No investigation task/decision/action timeline | Typed events and projections for tasks, decisions, actions. Wave 2 branch evidence: structured Contribution, controlled reveal, Decision, Action, Outcome, and immutable investigation timeline are implemented; external-effect executors remain disabled. | 2 | IN_PROGRESS |
| INV-004 | No merge/split/close/after-action workflow | Authorized transitions, lineage, outcomes, audit. Branch evidence: justified lifecycle transitions can resolve/close/inconclusive with outcome while immutable events/audit remain; merge/split/AAR policy remains. | 2 | IN_PROGRESS |
| ACT-001 | No general workflow/action engine | Assign/request/escalate/cohort/summary/handoff/reanalysis actions. Branch evidence: synthetic-only action command accepts the roadmap action types and emits event/outbox metadata with no external side effect; executors remain disabled. | 2 | IN_PROGRESS |
| ACT-002 | Actions lack common actor/reason/target/due/status/evidence result | Canonical Action schema/state machine and tests. Branch evidence: Action projection includes authorized actor, assignee, reason, target, due time, status, evidence, completion result, verification/provenance and guarded completion validation. | 2 | IN_PROGRESS |
| ACT-003 | No human-approved external write-back workflow | Preview/approve/commit/confirm/reconcile; synthetic sandbox first | 3 | NOT_STARTED |
| SUB-001 | Notifications are static/general rather than query subscriptions | Disease/syndrome/geography/facility/cohort/case/investigation/device/expert subscriptions. Wave 2 branch evidence: canonical Subscription persists the validated Explorer query and synthetic signal evaluation matches normalized concepts; non-signal target evaluators remain. | 2–3 | IN_PROGRESS |
| SUB-002 | No digest/threshold/quiet-hours/escalation settings | Full delivery controls and “why received” explanation. Wave 2 branch evidence: source/confidence thresholds, critical-only gating, hourly/daily scheduling, quiet-hour holds, deduplication, and reason copy execute for synthetic signal subscriptions; assigned/escalation delivery workers remain. | 2–3 | IN_PROGRESS |
| SUB-003 | No durable delivery/idempotency/escalation audit | Notification delivery state, retry, dedup, receipt, audit. Wave 2 branch evidence: durable deduplicated synthetic in-app deliveries record trigger, reason, cadence, status, next attempt and error fields; delivery worker/retry/escalation adapters remain disabled. | 2–3 | IN_PROGRESS |

## 7. Mystery cases, collaboration, and expertise

| ID | Gap and baseline evidence | Acceptance evidence | Wave | Status |
|---|---|---|---|---|
| CASE-001 | Existing case detail is not a canonical case capsule | Generated/reviewable capsule with required fields and provenance | 2 | PARTIAL |
| CASE-002 | Consult message is freeform | Structured contribution types plus safe free text. Wave 2 branch evidence: nine governed contribution types, evidence links, author/event provenance, and preserved body text exist in the investigation workspace; legacy consult adapter remains. | 2 | IN_PROGRESS |
| CASE-003 | No hypothesis-specific evidence/consensus/minority state | Evidence board and contribution-to-hypothesis relationships. Wave 2 branch evidence: hypothesis link, supporting/contradicting/missing evidence, confidence and consensus/minority state project canonically. | 2 | IN_PROGRESS |
| CASE-004 | Panel calls exist but controlled reveal/documented disagreement is absent | Independent opinions, controlled reveal, synthesis, minority preservation. Wave 2 branch evidence: independent-initial flag, reveal groups, hidden non-author content, explicit reveal event, dissent IDs and synthesis decision; legacy panel adapter remains. | 2 | IN_PROGRESS |
| CASE-005 | Outcome loop lacks complete causal learning fields | Diagnosis certainty/evidence/crack/treatment/response/helpful/misleading/time/permission. Wave 2 branch evidence: explanation, certainty, normalized concepts, confirming/decisive/misleading links, intervention, response, confirmer/time and teaching permission; legacy Outcome adapter remains. | 2 | IN_PROGRESS |
| CASE-006 | No automatic governed cold-case sweep | Outcome event triggers scoped reanalysis with notification and audit. Wave 2 branch evidence: human-confirmed Outcome atomically queues normalized-link candidates with explicit no-diagnosis limitation; review completion/notification expansion remains. | 2 | IN_PROGRESS |
| EXP-001 | Specialists have name/specialty/tier/points but no verified identity/license | Credential verification and institutional relationships | 2 | PARTIAL |
| EXP-002 | Expertise depends on profile/points, not evidence graph | Weighted, explainable ExpertiseEvidence model. Wave 2 source models verified evidence types, concepts/settings, outcome links, dates and provenance. November 22 adds versioned synthetic contributor links; November 24 adds source-derived synthetic outcome points with review/contribution/outcome/link lineage and correction/withdrawal/revocation invalidation. Evening adds a verified bounded historical reconciliation dry-run report; missing historic lineage/mappings, real identity/credentials, confirming-evidence entitlement and clinical admission remain open. | 2 | IN_PROGRESS |
| EXP-003 | Ranking can reward volume/popularity | Outcome-confirmed usefulness metrics with bias/gaming controls. Verified outcome cases/pivots outweigh publications/endorsements. November 24 synthetic calculation counts a clinician/outcome once across multiple contribution reviews and replay. This bounded deduplication is not complete bias, collusion, identity or gaming validation. | 2–3 | IN_PROGRESS |
| EXP-004 | No explainable clinician matching | Matching reason cites similar confirmed cases, pivots, setting, availability. Wave 2 branch evidence: deterministic match score returns evidence IDs/reasons and excludes conflict/unavailability; geography and real response history remain. | 2 | IN_PROGRESS |
| EXP-005 | No secure cross-institution consult lifecycle | Async/live request, response expectation, escalation, translation, audit | 2 | PARTIAL |
| EXP-006 | Conflicts of interest/availability/preferences absent or weak | Profile controls and matching policy. Wave 2 branch evidence: first-class availability, preferences and conflict arrays affect eligibility; real profile controls and verification workflow remain. | 2–3 | IN_PROGRESS |

## 8. Real signal intelligence

| ID | Gap and baseline evidence | Acceptance evidence | Wave | Status |
|---|---|---|---|---|
| SIG-001 | Tag/country fixed thresholds substitute for surveillance | Versioned signal pipeline over normalized events. Wave 2 branch evidence: synthetic Observation/Encounter events feed an independent provisional-signal pipeline; legacy archive tags are not used. | 2 | IN_PROGRESS |
| SIG-002 | Inputs do not cover chief complaints/labs/meds/procedures/EMS/admissions/etc. | Capability-based event mappings and source-quality rules | 2–3 | NOT_STARTED |
| SIG-003 | No encounter/report deduplication | Patient/encounter/source-aware idempotency and dedup evidence. Wave 2 branch evidence: connector source-event uniqueness, strong payload fingerprints, duplicate/conflict classification, canonical aggregate sequence and batch idempotency; approved cross-source identity reconciliation remains. | 1–3 | IN_PROGRESS |
| SIG-004 | No expected baseline by geography/facility/hour/day/season | Versioned baseline service with missingness and backfill tests. Wave 2 branch evidence: synthetic region/facility/hour/day comparable-window Baseline with 21 samples and explicit unavailable result below seven samples; production backfill/service remains. | 2–3 | IN_PROGRESS |
| SIG-005 | No anomaly method/evaluation harness | At least one deterministic/statistical method with calibration/eval. Wave 2 branch evidence: `atlas-seasonal-standardized-deviation@1.0`, threshold/source guards and deterministic proof; it is explicitly uncalibrated and production evaluation remains. | 2–3 | IN_PROGRESS |
| SIG-006 | No independent-source triangulation | Source lineage/dependence graph and minimum-source policy. Wave 2 branch evidence: independent source count, source IDs, minimum policy, source-dependence note and connector provenance; real organizational/dependency graph remains. | 2–3 | IN_PROGRESS |
| SIG-007 | No feed/coding/facility-change confounder checks | Confounder records and reviewer explanation. Wave 2 branch evidence: connector state/conflict/rejection checks populate reviewable confounders; automated coding/facility-change detectors remain. | 2–3 | IN_PROGRESS |
| SIG-008 | No temporal/geographic/exposure/trajectory grouping | Cluster candidates with explicit method/version. Wave 2 branch evidence: time-window, region, facility and phenotype grouping creates a provisional symptom signal; exposure/trajectory grouping remains. | 2–3 | IN_PROGRESS |
| SIG-009 | No human-review lifecycle | Full Signal lifecycle transitions and queue. Wave 2 branch evidence: complete state matrix, authenticated reviewer binding, queue, investigation opening, and outcome-driven legal transitions; production review policy remains. | 2 | IN_PROGRESS |
| SIG-010 | No merge/split/downgrade/close explanation | Lineage and reviewer reasons preserved | 2 | NOT_STARTED |
| SIG-011 | Required observed/expected/window/source/facility/method fields absent | Signal detail contract complete or explicitly unavailable. Wave 2 branch evidence: observed/expected/difference, window, geography/precision, facilities/sources, earliest/latest, growth, unknown severity, dependence, method/version, confidence missingness, limits, confounders, reviewer and investigation are projected and visible. | 2 | IN_PROGRESS |
| SIG-012 | Public-health escalation workflow absent | Authorized, human-approved, jurisdiction-aware action | 2–3 | NOT_STARTED |
| SIG-013 | Environmental/One Health/wastewater/poison/capacity inputs absent | Governed connector capabilities; not falsely shown live | 3 | NOT_STARTED |
| SIG-014 | False-alert/missed-event metrics absent | Outcome-confirmed evaluation and monitoring | 2–3 | NOT_STARTED |

## 9. Longitudinal patient intelligence

| ID | Gap and baseline evidence | Acceptance evidence | Wave | Status |
|---|---|---|---|---|
| PAT-001 | No first-class patient/encounter timeline | Authorized longitudinal projection from canonical events. Branch evidence: scoped/consent-checked pseudonymous Patient plus Encounter, Observation, and DiagnosisAssertion event projections form the initial timeline substrate; timeline API/UI, real identity linkage, baselines, and connector validation remain. | 1–3 | IN_PROGRESS |
| PAT-002 | No personalized baseline model | Versioned baseline definitions for vitals/labs/function/etc. Wave 3 branch evidence: eligible verified/complete samples, minimum count, lookback/as-of, unit identity, median/MAD, source count, explicit unavailable state, limitations, deterministic fingerprint, immutable event and forced-RLS projection; real observations and clinical validation remain. | 3 | IN_PROGRESS |
| PAT-003 | No abrupt/drift/variability/repeat/return-to-baseline detection | Evaluated change detectors with explainable outputs. Wave 3 branch evidence: deterministic synthetic abrupt, drift, variability, repeat, and failure-to-return evidence with observation IDs, windows, robust deviation, explanations, and limitations; retrospective calibration and clinical thresholds remain. | 3 | IN_PROGRESS |
| PAT-004 | No treatment-associated or cross-biomarker relationship detection | Versioned, reviewed methods and contradiction evidence | 3 | NOT_STARTED |
| PAT-005 | No utilization/known-trajectory resemblance signal | Tenant-scoped temporal matching and evaluation | 3 | NOT_STARTED |
| PAT-006 | No standard PatientReviewSignal explanation | Required baseline/window/evidence/limits/urgency fields. Wave 3 branch evidence: review-only signal includes what changed, baseline, window, supporting observations, possible explanations, contradictions, data-quality limits, priority, confidence missingness, review question, and production-ineligible clinical-governance state. | 3 | IN_PROGRESS |
| PAT-007 | Heart failure module absent | Weight/edema/BNP/HR/BP/renal/dyspnea/activity/admission-risk module. Wave 3 branch evidence: input/review definition, weight-change synthetic scenario, explanation UI, and human disposition; thresholds, multivariable method, admission-risk evaluation, and clinical approval remain. | 3 | IN_PROGRESS |
| PAT-008 | Stroke module absent | Focal symptoms/BP/AF/anticoagulation/TIA/vascular/function module. Wave 3 branch evidence: input/review definition, blood-pressure synthetic scenario, explanation UI, and human disposition; clinical methods/evaluation remain. | 3 | IN_PROGRESS |
| PAT-009 | MS/demyelinating module absent | Relapse/imaging/adherence/infection/disability/fatigue/mobility module. Wave 3 branch evidence: input/review definition, mobility synthetic scenario, explanation UI, and human disposition; clinical methods/evaluation remain. | 3 | IN_PROGRESS |
| PAT-010 | Dementia/cognitive module absent | Cognition/function/med/falls/delirium/sleep/behavior/caregiver/reversible module. Wave 3 branch evidence: input/review definition, cognitive-score synthetic scenario, explanation UI, and human disposition; clinical methods/evaluation remain. | 3 | IN_PROGRESS |
| PAT-011 | No clinician review/acknowledgment/override calibration loop | Reviewed signal state, reason, action/outcome, calibration. Wave 3 branch evidence: guarded acknowledge/review/action/dismiss/resolve lifecycle, mandatory reason, actor/time, action/outcome links, immutable review event/history, and UI; outcome calibration remains. | 3 | IN_PROGRESS |
| PAT-012 | No patient experience/consent view | Understandable verified progress, requests, contacts, consent; no speculative list. Wave 3 branch evidence: scoped/consent-checked verified-summary projection explicitly returns no unreviewed signals, hypotheses, or speculative diagnoses; complete consent controls, requests, contacts, and production patient UI remain. | 3 | IN_PROGRESS |

## 10. Connector, federation, role, research, and enterprise scope

| ID | Gap and baseline evidence | Acceptance evidence | Wave | Status |
|---|---|---|---|---|
| CONN-001 | No generic connector manifest/instance framework | Manifest, capability discovery, version negotiation, service identity. Wave 2 branch evidence: strict v1 manifest, capabilities, synthetic service identity, version range, permitted uses/license and truthful instance health; real authentication adapters remain. | 1–3 | IN_PROGRESS |
| CONN-002 | No standard mapping/sync/idempotency/retry/revocation contract | Contract SDK/test kit and connector state machine. Wave 2 evidence: batch contract, incremental cursor, sync runs, source mapping, immutable inbox, dedup/conflict/rejection state and health updates. Wave 3 branch adds bounded retry schedule, recovery projection/UI, and no-network proof; crash recovery execution and real revocation remain. | 1–3 | IN_PROGRESS |
| CONN-003 | FHIR/SMART work is external/incomplete per `INTEGRATION_TODO.md` | Synthetic sandbox connector and live owner validation decision | 3 | BLOCKED_OWNER |
| CONN-004 | HL7 v2/NEMSIS/ePCR/lab/radiology/pharmacy/claims/registry adapters absent in Atlas | Prioritized synthetic connector implementations/contracts. Wave 3 branch adds explicitly `contract_only_no_transport` sandboxes for SMART/FHIR, HL7 v2, NEMSIS, lab, monitoring, radiology metadata, pharmacy, claims/registry, CAD, public health, poison/environment, One Health, and external knowledge; executable and real adapters remain. | 3 | IN_PROGRESS |
| CONN-005 | External population source connectors are mostly names/search helpers | Real connector instances with license/health/coverage evidence | 3 | NOT_STARTED |
| CONN-006 | Legacy opt-in import bypass repaired; verified source rights and full use enforcement remain incomplete | Production fail-closed permitted-use policy on ingest/query/export/train | 1 | PARTIAL |
| FED-001 | Federation uses shared key and case export | Tenant/service auth, policy, environment, consent, provenance, revocation | 3 | PARTIAL |
| FED-002 | No privacy-preserving regional/federated analytics | Approved aggregate query protocol, minimum cells, audit, evaluation. Wave 3 branch adds a local privacy preview with minimum-cell and minimum-independent-organization suppression plus governed peer/receipt tables; no peer transport, query protocol validation, or federation evaluation is activated. | 3 | IN_PROGRESS |
| FED-003 | No multi-facility capacity/transfer intelligence | Facility capabilities, capacity events, transfer relationships, map/ops. Wave 3 branch adds verified synthetic capacity snapshots, transfer episodes, indexes, immutable events, projection, and Operations UI; real feeds, map layers, actions, and outcomes remain. | 3 | IN_PROGRESS |
| ROLE-001 | No explicit role-specific shells/queues | Clinician/specialist/public-health/command/researcher/patient experiences. Wave 3 branch derives navigation from authenticated roles, hides unauthorized domains, guards deep links, and adds Patient/Operations/Administration views; complete per-role queues and production usability evidence remain. | 2–3 | IN_PROGRESS |
| RES-001 | No governed de-identified cohort workflow | Approval, reproducible query, provenance, permitted use, export controls. Wave 3 branch adds versioned query/registry/projection/as-of metadata, purpose/license/expiry/minimum-cell controls, privacy-review-required state, and export-ineligible preview; review implementation/materialization remain. | 3 | IN_PROGRESS |
| RES-002 | No research export review/expiration/revocation | Dataset artifact lifecycle and audit. Wave 3 branch adds dataset artifact, retention, revocation, suppression, fingerprint, provenance, and export-eligibility schema; export remains disabled pending owner governance. | 3 | IN_PROGRESS |
| WB-001 | No approved EHR write-back transaction | Preview/approve/commit/confirm/reconcile/idempotency/rollback. Wave 3 branch implements the guarded lifecycle and immutable projection through an in-process synthetic no-network adapter; real connector-specific approval, separation of duty, rollback, and external receipts remain owner-blocked. | 3 | IN_PROGRESS |
| WB-002 | No external notification/public-health jurisdiction policy | Human approval, recipient verification, jurisdiction/purpose, audit | 3 | NOT_STARTED |

## 11. Outcomes, evaluation, and learning

| ID | Gap and baseline evidence | Acceptance evidence | Wave | Status |
|---|---|---|---|---|
| OUT-001 | Outcome loop captures a limited case result | Canonical outcome, certainty, evidence, interventions, response, attribution. November 21 adds scoped contribution source/author review; November 23 adds independent synthetic usefulness review/withdrawal/current-source prerequisites; November 24 consumes them in a derived synthetic expertise view. Real evidence entitlement, full clinical outcome admission and general retraction propagation remain open. | 2 | PARTIAL |
| OUT-002 | Accuracy metric is simple platform hit rate | Defined denominators, calibration, uncertainty, subgroup/source quality | 2–3 | PARTIAL |
| OUT-003 | No signal-to-review/review-to-action operational metrics | Event-derived metrics with SLO dashboards | 2 | NOT_STARTED |
| OUT-004 | No confirmation/false-alert/missed-event signal metrics | Outcome-confirmed surveillance evaluation | 2–3 | NOT_STARTED |
| OUT-005 | No governed intervention acceptance/outcome attribution | Decision/action/outcome lineage and cautious supported claims | 2–3 | NOT_STARTED |
| ML-001 | No governed training/evaluation dataset object | Dataset version, lineage, consent/license/environment/outcome gates. Wave 3 branch adds research artifact/evaluation schema with provenance, retention, revocation, environment and export gates; real governed datasets and consent/license enforcement evidence remain. | 3 | IN_PROGRESS |
| ML-002 | No model registry/evaluation/promotion/rollback | Model/prompt/workflow versions, thresholds, eval, approval, monitoring. Wave 3 branch adds model/workflow versions, intended/prohibited uses, lifecycle stages, evaluation/subgroup/calibration fields, approval and rollback states, production gate, and UI; promotion service and monitoring remain. | 1–3 | IN_PROGRESS |
| ML-003 | No protection from feedback loops/model-authored labels | Confirmed human/source outcomes only; leakage and circularity tests. Wave 3 branch makes `outcome_confirmed_labels_only=true` a schema/database invariant and rejects synthetic production evaluation; leakage/circularity evaluation remains. | 3 | IN_PROGRESS |
| ML-004 | Similar-case quality lacks production evaluation | Curated/licensed synthetic/de-identified benchmark and retrieval metrics | 1–3 | PARTIAL |
| ML-005 | No drift/calibration/subgroup monitoring | Monitors, thresholds, rollback/disable and incident process | 3 | NOT_STARTED |

## 12. UX and maintainability

| ID | Gap and baseline evidence | Acceptance evidence | Wave | Status |
|---|---|---|---|---|
| UX-001 | `dashboard.tsx`, `ddx.tsx`, `profile.tsx`, `case-sourcer.tsx`, and `outbreaks.tsx` are large and inline-styled | Incremental domain components and design tokens with parity tests | 2 | PARTIAL |
| UX-002 | Routing is conditional outside a unified route tree | Role-aware route configuration and guarded deep links. Wave 3 branch derives shell domains from server-authenticated roles and renders an explicit deep-link boundary; a centralized route policy remains. | 2 | IN_PROGRESS |
| UX-003 | Mixed desktop/mobile containers | Desktop-first Command plus responsive mobile case workflows. Wave 2/3 evidence: responsive desktop-first Command/investigation grids and additive longitudinal/enterprise views; browser matrix remains. | 2 | IN_PROGRESS |
| UX-004 | No shared provenance/confidence/data-quality visual language | Reusable badges/panels with accessible explanations. Wave 2/3 evidence: shared environment, provenance/confidence/limitations, signal, baseline, connector-health, and activation-gate visual patterns; component consolidation and accessibility evidence remain. | 2 | IN_PROGRESS |
| UX-005 | Accessibility test coverage absent | WCAG 2.2 AA target, automated and manual evidence | 2 | NOT_STARTED |
| UX-006 | No shared global filter drawer/evidence board/action/audit components | Component set from master directive | 2 | NOT_STARTED |
| UX-007 | Empty/loading/error/degraded/demo states are inconsistent | Standard truthful states and degraded-mode behavior | 1–2 | NOT_STARTED |

## 13. Owner decisions and external prerequisites

| ID | Decision/prerequisite | Why it blocks activation | Needed by |
|---|---|---|---|
| OWN-001 | Identity provider and organization provisioning model | Human auth, tenant membership, SSO/session lifecycle | Wave 1 production activation |
| OWN-002 | PostgreSQL deployment, PostGIS/pgvector versions, backup target | Integration, geospatial, migration, DR tests | Wave 1 |
| OWN-003 | PHI de-identification standard: Safe Harbor vs Expert Determination | Upload and cross-tenant/network publication | Wave 1 activation |
| OWN-004 | Malware scanning and document/image extraction services | Quarantine pipeline production implementation | Wave 1 activation |
| OWN-005 | Voyage/Anthropic BAA or self-hosted embedding/model path | PHI-adjacent AI and vector processing | Before real PHI |
| OWN-006 | Consent/purpose-of-use policy and legal bases | Patient/cohort/network/research access | Wave 1–3 |
| OWN-007 | Licensed terminology and payer-policy sources | Clinical coding/filtering/denial claims | Wave 1–3 |
| OWN-008 | Public-health escalation partners/jurisdictions | External alerts/actions | Wave 2–3 |
| OWN-009 | Clinician credential verification provider/process | Verified expertise network | Wave 2 activation |
| OWN-010 | EHR/ePCR connector access and write-back governance | Live connector/write-back validation | Wave 3 |
| OWN-011 | Outcome capture at EMS handoff vs receiving-facility confirmation | Learning-label quality and Copilot UX | Wave 2 |
| OWN-012 | Research governance/IRB/data-access committee process | Cohort export/model learning | Wave 3 |

## 14. Release-level completion

### Wave 1 merge boundary is complete only when

- every P0 unsafe behavior is removed, disabled, or truthfully isolated;
- auth/tenant/environment/consent/provenance/event foundations exist;
- current and newly added capabilities pass the machine-enforced preservation contract;
- full typecheck, production build, and foundational CI gates are required and green;
- canonical writes remain default-off, synthetic-only, and production-blocked.

Migration/RLS integration, replay/backfill/rollback, connector inbox, PostGIS, production
identity, approved PHI processing, and the broader assurance matrix remain explicit
cross-wave activation gates. They are not waived by merging the inactive foundation.

### Wave 2 is complete only when

- the minimum credible Atlas Command continuous workflow passes end to end;
- Disease and Signal Explorer powers the shared query surfaces;
- map output is aggregated and privacy-enforced;
- signal lifecycle, investigations, actions, clinician matching, outcome loop, saved views, and subscriptions work on canonical data;
- existing case/DDx/collaboration capabilities remain available.

### Wave 3 is complete only when

- longitudinal modules and enterprise/federation/research/write-back capabilities meet their governance gates;
- backup/restore/DR, load, security, model governance, and rollout evidence is complete;
- every ledger row is `VERIFIED`, or explicitly `DEFERRED` with owner, reason, non-impact proof, and future acceptance criteria.

November 20 exact implementation-head evidence: `21fe12559603d0981c7ca60d2b584960ae520c81` passed all five CI jobs in [run 44757335055](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/44757335055), including fractional timestamp boundaries through actual Drizzle text and plain-pg Date paths. This closes the bounded precision safeguard and qualifies V-19-01; it does not close full TRUST-06/PRES-012 or clinical activation.

November 21 exact implementation evidence: `9bda2e3cc12fc1590036ba51398a693d501db2fb` passed all five jobs in [run 44914664111](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/44914664111), including real-Drizzle outcome contribution lineage/scope/time/reveal/readback tests and actual service/UI callback/SSR checks. This verifies the bounded attribution slice; full TRUST-06, OUT-001, PRES-009/012 and release gates remain open.

November 22 exact implementation evidence: `1e153b4d9589654ebe8498b998474819797a8f19` passed all five jobs in [run 45036243107](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45036243107). Synthetic actor-link and revocation lineage is verified through actual event storage and metadata outbox; this does not verify real credentials, useful clinical contributions, expertise credit, full TRUST-06/PRES-012 or production activation. Writer lease released in the evidence checkpoint.

November 23 exact implementation evidence: `d5799b0b31fea0a418af6cfb32c507ebfc845c6f` passed all five jobs in [run 45199302137](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45199302137). This verifies synthetic usefulness review and current-source prerequisites; TRUST-06, EXP-002, OUT-001, PRES-009/012 and release/clinical gates remain open. Writer lease released in the documentation completion checkpoint.

November 24 exact implementation evidence: `8ac1c5b2d17d5a54d5696d33ba6b44096f046ff6` passed all five jobs in [run 45419303671](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45419303671). The extended actual writer/outbox fixture verifies source-derived synthetic points, replay, correction/restoration, withdrawal with current sources, independent actor-link revocation and withdrawal after source loss. This verifies the bounded synthetic calculation, not real expertise credit, historical reconciliation, full TRUST-06/EXP-002/003/OUT-001/PRES-009/012 or production readiness. Writer lease released in the documentation completion checkpoint.

## November 24 full-scope execution planning checkpoint

The owner retained the entire regional, rare/difficult-case, pattern/collaboration, industrial/environmental, forecast, enterprise and trajectory scope and set December 3 as the desired launch. `ATLAS_FULL_SCOPE_EXECUTION_PLAN_2026-11-24.md` maps all 86 delivery IDs, actual dependencies, implementation surfaces and acceptance into 12 packages. A full-scope launch by December 3 is not feasible under current demonstrated capacity and unclosed gates; no replacement date or scope reduction is asserted. Existing tasks are being updated for multiple spaced single-writer sessions and separate verification. No application capability, backlog status, original-row acceptance or production authorization changes in this planning-only checkpoint. Last exact-head application verification remains 1490a1f (run 45419901183).

## November 24 evening — bounded historical reputation dry run

TRUST-06 / EXP-002 / PRES-012 now have an administration-only synthetic read endpoint/panel separating scoped stored legacy totals from current source-backed synthetic evidence. Legacy totals remain unverified and unchanged; equal IDs do not establish identity, replacement scores remain unknown, and no clinical credit/routing is enabled. Local behavior/handler/SSR/typecheck/safety/source fixtures/loader build pass; exact-head database CI passed as recorded in the [evening checkpoint](runs/2026-11-24-evening-engineering-reputation-reconciliation.md). No schema/backfill or activation. This implements a reconciliation report, not reconstructible missing history or real credential/evidence admission. Original rows remain open; next ready item is TRUST-02 rather than more synthetic reputation layers. BASE-02 current browser failure is missing executable/exit 127, distinct from the earlier socket EPERM.

Evening exact implementation evidence: `26a96909f3806277f021e1cb2ae98f2814d3db34` passed all five jobs/every step in [run 45531465045](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45531465045). The real-Drizzle dry run proves scoped legacy and canonical reads, preserved zero/totals, identical-ID nonmapping, repeat/no-write behavior and current-evidence invalidation. This closes the bounded report implementation/proof, not unresolved historic lineage or real credential/evidence/clinical acceptance. TRUST-06 remains in progress; next_item advances to ready TRUST-02 with no dependency removed. Writer lease released in the documentation completion checkpoint.


## November 25 morning retrieval rebaseline

Fresh main remains `9642dbbeb7831a04f685e253a9df99e001485f42`; integration began at `4fc8e1adfe180bd0f2005c8053819c5e6989a390` with five successful exact-head jobs (45531847700). Current Copilot main is `3742cb862f636a8818e386775de4bd58c581447d`; no Copilot changes. The newest independent audit at `449ed9a48d646c617459568789d1445e8e754430` reproduced V-24N-01 silent UTF-16 truncation.

TRUST-02 / PRES-003 now have a bounded full-input transport repair: query and corpus document inputs retain complete content; provider truncation is disabled; invalid Unicode, application payload overflow and ambiguous/partial provider responses fail explicitly. Both actual JSON/SSE callbacks retain text retrieval on provider rejection. Corpus fixtures verify zero writes for rejected/invalid provider batches. No model, dimensions, persisted schema/index, clinical state or API response contract changed. Existing UI degradation notices remain covered by SSR, not browser E2E.

Full TRUST-02 remains IN_PROGRESS: no verified model-specific tokenizer/context limit, section/source-offset chunk index or repair of historical prefix embeddings is claimed. No original preservation row or dependency is closed. BASE-02 still needs runnable authenticated staging/browser/DB; Chromium's binary is missing (127), shell auth fails (128), local launcher build fails IPC EPERM while loader build passes. See [current checkpoint](runs/2026-11-25-am-engineering-full-input-embeddings.md) for actual tests, exact-head CI and rollback. No public imports, provider calls, re-embedding or clinical activation.

November25 exact implementation evidence: `40882333e025fb3beb1a38c80a5cb48acc7c34dc` passed all five jobs/every step in [run45632170639](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45632170639). The complete-input/Unicode/rejection/alignment/text-fallback slice is verified; full TRUST-02 remains IN_PROGRESS. No model/index migration or activation. Lease released in the documentation completion checkpoint; capability counter2/5, not2 completed parent tasks.


## November 25 noon world-contract checkpoint

Fresh integration baseline `82bc9b234bbfa647ae83ef69d97275444e2887a3` passed all five jobs/every step in CI45632642372; main remains `9642dbbeb7831a04f685e253a9df99e001485f42`. Copilot remains `3742cb862f636a8818e386775de4bd58c581447d`, untouched. Newest independent audit is `449ed9a48d646c617459568789d1445e8e754430`; its V-24N-01 input-loss repair was already verified this morning and is preserved, not counted as a new noon capability.

ONT-001/008/012 and WORLD-01 gain ten strict draft world-object contracts plus a shared structural/time/region/use/case preflight, a read-only synthetic-only administration endpoint and a matching UI. Tests cover missing coverage vs zero, units, invalid/future periods, forecast/verification separation, permits vs releases/dose, habitat vs pathogen detection, source rights withdrawal, as-of/geographic/case mismatches, unresolved-reference exclusion, denied role/purpose/environment, deterministic repeats, actual registered callback and failed/empty SSR. No parent gap row is closed: persisted world objects, typed graph/actions, resolved clinical evidence, RLS, source workers and Place-to-case integration remain unverified/unimplemented.

BASE-01.world_contract_baseline is an explicit tested technical split under the existing broad parent, not a removal of WORLD-01's dependency or acceptance. WORLD-02 still depends on WORLD-01/TRUST-07. Source rights, runtime/browser, identity/clinical/partner gates remain with owner/operator/reviewer roles. Model-specific tokenizer/limit admission remains TRUST-02/TRUST-08/RARE-04, not guessed or replaced here.

See [noon evidence](runs/2026-11-25-noon-engineering-world-evidence-preflight.md) for exact commands/CI and rollback. No schema/backfill or data/index migration, public imports, provider calls, production writes, merge or activation. Existing preservation rows/statuses are retained.

Noon exact implementation evidence: `6cf698a33316a0b20bcefeca9b4628bbc5d35842` passed five jobs/every step in [run45672882380](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45672882380). This verifies the bounded draft-contract/synthetic-preflight/API-callback/SSR capability only. BASE-01/WORLD-01 and original ONT rows remain open; no storage/RLS/ingestion/clinical acceptance inferred. Lease released and capability counter3/5 recorded in the documentation checkpoint.


## November 25 afternoon source-policy rebaseline

Fresh baselinee2cb54ff34849b282ad0a17d065e24bbde0274f8 passed all five exact-head jobs in CI45673391935. The CONN-006 legacy opt-in path was actually reproduced: UNKNOWN license with ATLAS_STRICT_LICENSE=false caused one fake case write. It now fails before lookup/write regardless of that flag. Existing license labels are unchanged and remain declarations, not verified source/record rights.

BASE-01.source_policy_baseline characterizes/repairs the bounded legacy import path. PRES-006 source extraction cannot grant its own license; API/UI show accepted/duplicate/conflict/metadata/license/malformed/environment results accurately. Atomic insert results prevent false new-case/case-study side effects on conflicts. Migration0008 widens legacy case/index keys while preserving all original source IDs, including four demo IDs longer than20 characters; no source IDs are truncated/replaced. Packaged SQL and real-DB migration/writer tests accompany the change.

CONN-006 remains PARTIAL; full verified rights and use enforcement on ingest/query/export/train, old corpus review, real adapter admission, source corrections and canonical durable jobs remain. No broad BASE-01/03/04, TRUST-07/08, INGEST-01 or original preservation acceptance is waived. This is an explicit tested technical split/repair under the parent baseline, not deletion of a dependency.

See [afternoon evidence](runs/2026-11-25-afternoon-engineering-source-import-admission.md) for actual commands/failures/CI, data counts and rollback. Public imports/provider calls0; no production migration execution, merge or activation.

Afternoon exact implementation evidence: `d38fb68891f4a6ab24670dc9e846b672872bce4a` passed five jobs/every step in [run45713357044](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45713357044), including actual Drizzle concurrent insert counting, all10 preserved seed IDs and checked migration rollback. Source admission remains a declared-label minimum, not verified rights; CONN-006 stays PARTIAL and INGEST-01 not_started. Lease released; capability counter4/5, no parent/dependency/activation waiver.


## November25 evening source-publication recovery baseline

BASE-01.legacy_import_atomic_batch addresses the executed partial-write/retry defect in the actual legacy source import callback (500 with case saved/study missing, then duplicate skip on retry). All admitted new case/study pairs now share one transaction; scoped conflict counting, actual PostgreSQL rollback/retry/RLS/notification fixtures and API/UI failure states accompany the repair. See [evening evidence](runs/2026-11-25-evening-engineering-atomic-source-import.md). Exact implementation b4ccb59ac5c15e9624ffa7b701c7952fc7709fc8 passed all five jobs/every step in CI45740499980; decoded real PostgreSQL logs confirm rollback/retry/concurrency, actual notification and forced-RLS negative paths. No database execution is inferred from local fakes.

PRES-006/PRES-010 preservation is characterized further, not accepted: historical partial imports, canonical knowledge/outcome permissions, verified rights and publisher jobs remain open. No new migration or live source ingestion; retain0008 on rollback. CONN-006 stays PARTIAL. Every original parent dependency/acceptance and production/clinical gate remains.

Evening handoff: bounded capability5/5 verified; [capacity reassessment](runs/2026-11-25-five-capability-reassessment.md) records no accepted full-scope item/package, no measured automation-only completion date and no support for promising November2027. All86 items/12packages and external/clinical/release gates remain. Public imports0; no deployment/merge/activation. Lease released.


## November26 morning — audited manual-source provenance

BASE-01.manual_source_provenance repairs AUDIT-20261125-PROV-01 for new manual imports/extraction: unknown publisher/date no longer falls back to PubMed/current date; supplied publication precision/conflicts/unparsed/future values and case/import times remain distinct. Nullable checked migration0009 records typed unverified declaration metadata on cases/studies; no legacy source/date backfill. Actual API/DTO/UI, migration/rollback, RLS/atomic/replay and package/startup fixtures accompany the change. See [morning evidence](runs/2026-11-26-morning-engineering-source-provenance.md). Exact implementation d638512ffc61972531ce3d46bcf666d0aa9eb169 passed all five jobs/every step in CI45836411127, including actual metadata migration/readback/rollback and forced-RLS atomic tests.

PRES-006/PRES-010 and CONN-006 remain partial: historical corpus review, real source rights/admission/use enforcement, source versions/corrections, canonical durable jobs and full Place/rare clinical evidence are still open. No WORLD/INGEST parent dependency or original acceptance criterion is waived. No production migration or live ingestion/activation.

Morning handoff: source provenance capability6 verified pending independent review, no parent acceptance/activation. Lease released. Last five-capability capacity reassessment unchanged; no measured automated completion date. Next BASE-01.model_policy_baseline toward registry/admission prerequisites; actual source rights, historical corpus, authorized runtime/browser and clinical/release gates remain open.

## 2026-11-26 noon — BASE-01 model policy prerequisite

Fresh c3c0912 baseline retained main9642dbbe and original IDs/acceptance. New bounded BASE-01.model_policy_baseline (technical TRUST-08 prerequisite only) inventories unchanged legacy models/index and denies staging/production/invalid-environment calls before dispatch. Scoped read-only Administration diagnostic reads existing synthetic evaluation records, never infers provider approval from names/stages and hides unavailable/invalid data. Identical shared registry schema extracted/reexported for browser safety; no migration, approval, new model/index or production activation. Actual fake-provider prior baseline dispatched in production; new negative callbacks/transport/API/SSR tests pass locally. Typecheck/safety/loader build/package pass; local normal build has IPC EPERM; real SQL/browser unavailable locally. Exact-head CI pending; do not accept parent TRUST-08/BASE-01 or full release. Details: runs/2026-11-26-noon-engineering-model-policy.md. Public ingestion/live model requests0, historical real data unchanged; full registry evaluations, tokenizer/source rights, runtime, independent/clinical/pilot/authorization gates remain.

Model-policy follow-up: initial implementation910edc5 CI45875590741 had a missing-dependency legacy retrieval fixture (three DB jobs passed; downstream typed checks did not). Corrected with actual guard/constants in explicit synthetic context. Replacement da148291d0145721252a2850aed843e3acc16e79 CI45875844026 passes all five jobs/every step, with identical merge/implementation trees. Actual SQL/RLS/reuse/outage/malformed and normal build/typecheck/package verified. Bounded capability7 only; original parent states/86acceptance tuples unchanged. No provider calls/imports/activation, reviews empty/protection403, release gates open. Next ready BASE-01.policy_isolation_baseline; retain full TRUST-07/TRUST-08/world/ingestion dependencies.

## 2026-11-26 afternoon — identity and realtime isolation prerequisite

BASE-01.policy_isolation_baseline, BASE-03/04, technical TRUST-07.identity_sse_boundary; original AUTH-003/004/009 and PRES-011 remain open. Actual prior signed-scope helper disjoint IDs returned[] and existing policy interpreted it as unrestricted; now disjoint nonempty constraints deny authentication. Canonical deployment identity is checked before/after governed resolution, including development defaults. Actual prior fanOut delivered raw fictional case content to an expired researcher scope; the stream now uses authenticated immutable contexts, permission/purpose checks, safe versioned invalidation envelopes, bounded expiry/reauthentication and client reconnect/refetch/cleanup. No data/model/schema activation; full immediate revocation/consent/cache/vector/browser gates remain. Local policy, real loopback HTTP, safety/typecheck, loader build/package and preserved source/retrieval checks pass; SQL execution awaits exact-head CI, no local DB/browser. See runs/2026-11-26-afternoon-engineering-realtime-isolation.md. No source imports/live models/PHI/production writes. Original parent IDs/dependencies/acceptance unchanged.

Afternoon verification:5c4de394eacb236d8859efc635493bdf32a763ed CI45904318476 passes five jobs/every step; merge/implementation trees identical. Decoded typed/Wave3 logs confirm actual signed HTTP SSE, real governance/membership/revocation/intersection and legacy-map SQL/RLS/reuse, actual PostgreSQL listener sanitization, normal build/typecheck/package. Bounded capability8; all86parent IDs/dependency/acceptance unchanged. Full AUTH/consent/session/cache/vector/browser/IdP, data/model/source/clinical/pilot/production gates remain. Next BASE-01.legacy_case_policy_baseline; no merge/activation.

## 2026-11-26 evening — legacy case/query boundary

BASE-01.legacy_case_policy_baseline, BASE-03/04 and technical TRUST-07.legacy_archive_boundary characterize/fix unresolved legacy subject disclosure and stale failed-query payloads. Existing AUTH-003/004/006/009, PRES-001/003/006/011/012 remain open. Fourteen case/study/alert/profile read methods receive immutable request context, role/purpose/expiry/unresolved-scope denial and explicit tenant/environment query filters; similarity and alert/profile joins cannot shortcut that scope. Administration-only import totals avoid reading private teaching payloads. Failed-query cache cleanup and visible unavailable notice preserve unknown vs empty; DDx narrative behavior and unavailable grounding, pure denial/source/model paths remain. Local actual signed HTTP/domain/cache/SSR and existing preservation checks pass; real SQL awaits exact-head CI. No schema/rights/clinical activation or live import. Full derived/KV/cache/consent/object/service/browser/audit and release gates remain. See runs/2026-11-26-evening-engineering-legacy-archive.md; original86 IDs/dependencies/acceptance unchanged.

Evening verification: 07ef63b1758d5fe5299513bece05dd0984eb2221 [CI](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/45929765759) observed 2026-11-27T02:42:41Z: five jobs/every step success, matching implementation/merge trees. Decoded typed/embedding logs verify actual signed HTTP/domain/cache/SSR and disposable checked SQL/governance/14queries/scoped admin totals/text/vector/joins/RLS/reuse/owner WHERE. Normal build/typecheck/package and preserved tests pass, including database-read-clock immediate/future/expired revocation boundaries. Bounded capability9 once; original86parent statuses/dependencies/acceptance unchanged, full BASE/TRUST/consent/derived-cache/browser/rights/pilot/activation unresolved. Reviews empty/protection403; no merge, live source/model or production activation. Next BASE-01.derived_cache_policy_baseline; lease released by CAS checkpoint.


## November27 morning — legacy derived-access/freshness prerequisite

BASE-01.derived_cache_policy_baseline, BASE-03/04 and technical TRUST-07.legacy_derived_boundary repair AUDIT-20261126-CACHE-01; original AUTH-003/004/006/009, PRES-013 and REL-02/03 remain open.8 actual derived methods receive independent derivative permission/role/purpose/resource/expiry denial and explicit scoped SQL. Archive aggregate components use one read-only repeatable snapshot. Unadmitted process signal/KV aggregate/materialized vector caches are no longer authorities; source corrections appear on the next successful query, errors never reuse old signal success or report measured zero accuracy. Vector refresh compatibility is read-only, old artifacts retained. API aliases, source-admin count/refresh semantics and case/rare navigation preserved; client failure cleanup and unavailable-vs-zero display extend to derivatives. Local behavioral/HTTP/SSR/preservation/typecheck tests pass; real SQL is pending exact-head CI. No schema/backfill, live feed/model, full public aggregate/privacy/consent admission, production activation or broad parent acceptance. Details runs/2026-11-27-morning-engineering-derived-boundary.md. Original86 IDs/status/dependencies/acceptance and12 packages retained; counter9 until all checks pass, then required10-capability reassessment.

Morning verification: 1068b1bcbb6a76fd1662465f55703a9d2e412cd7 [CI](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46014116380) observed 2026-11-27T14:16:33Z: five jobs/every step success with identical merge/implementation trees, actual signed HTTP/client/SSR and scoped PostgreSQL8-method/RLS/reuse/correction/outage evidence. Normal build/typecheck/package and preservation checks pass. Counter10 once; required rolling6–10 reassessment in runs/2026-11-27-ten-capability-reassessment.md. Original86criteria/status/dependencies unchanged and0packages accepted. Full generic KV/clinical consent/object/public privacy/source rights/browser/pilot/authorization gates remain; no merge/activation/import. Lease released; next BASE-01.world_storage_policy_baseline without original dependency waiver.

## November27 noon — bounded world storage/policy prerequisite

**BASE-01.world_storage_policy_baseline; AUTH policy/preservation baseline, WORLD-01/02/03, TRUST-07.** Saved synthetic world fixture versions now use existing immutable event/outbox storage and administration API/UI; strict fixed-content input, trusted scope/actor/purpose/expiry, default-off writes, optimistic version/idempotency, read-time freshness and malformed-latest fail-closed behavior are verified as a bounded prerequisite on150688dc2e5e8e912cd66d1a3c6cb3842a1ec218, [CI46047841788](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46047841788): all five jobs/every step, actual authenticated loopback HTTP and checked PostgreSQL writer/outbox/concurrency/rollback/RLS/readback. Raw PostgreSQL timestamp representation exposed and repaired a fail-closed readback defect. Fictional place-to-case/forecast/card references remain unresolved and nonclinical. Existing clinical projector excludes the new namespace. This is a narrow BASE-01 technical prerequisite; no original gap row, WORLD persistence/spatial/source-correction acceptance or clinical gate is promoted. Actual commands/database/exact-head evidence and rollback: [noon checkpoint](runs/2026-11-27-noon-engineering-world-drafts.md).

## November27 afternoon — pinned world reference policy prerequisite

**BASE-01.world_reference_policy_baseline; AUTH-003/005/006/007, WORLD-01/02/03/04 and PRES-001/005/013.** A new pinned-snapshot administration audit checks structural reference graph/kinds/cycles/time/coverage/use and minimal scoped source/region/synthetic deidentified-case metadata in a read-only repeatable transaction. Same-snapshot structural matches and unversioned registry ID matches remain distinct from rights, clinical entitlement/entailment, geometry or confirmed exposure. Missing immutable source/boundary/case version contracts are explicit; patient-linked/foreign case metadata excluded. Original linked-object exclusion and full parent dependencies/acceptance retained. [Afternoon run evidence](runs/2026-11-27-afternoon-engineering-world-references.md) records implementation/tests, rollback, actual source0 and open gates. Verified as a bounded prerequisite at742d70f32bb79b7c7ff160a8c6417bbe3396ae89, [CI46074925169](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46074925169): all five jobs/every step, actual read-only repeatable registry correction/privacy/isolation SQL and authenticated loopback HTTP/SSR. No original broad gap or full clinical/source/spatial acceptance promoted.

## November27 evening — source declaration/version prerequisite

**BASE-01.source_manifest_version_baseline; WORLD-01/02/03, INGEST-01/02/06, AUTH-003/005/006, PRES-005/006/013.** Strict unreviewed source metadata declarations and withdrawal now use actor/registry/request/hash bindings and the existing atomic event/outbox writer. Source row watermark/configuration fingerprint and FOR SHARE protect the declaration snapshot; exact retries remain immutable receipts after source removal. World-reference diagnostics attach declaration event/version/hash while preserving unknown rights, publisher version mismatches, withdrawal/drift and nonclinical status. No fetch, source approval, accepted geometry/patient evidence or broad parent acceptance. Relevant test/rollback/actual source0 evidence: [evening checkpoint](runs/2026-11-27-evening-engineering-source-manifests.md). Verified as a bounded prerequisite atdffbbb25f2e5ccce2e03677c43fd0e701a199a0b / [CI46097974808](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46097974808): all five jobs/every step; actual atomic workflow/outbox/hash/CAS/row-lock/replay/rollback/RLS and world-reference withdrawal/drift SQL plus auth HTTP/SSR. Unknown auth/evidence defaults explicit. No broad parent acceptance or rights/clinical gate promoted.


## November 28 declaration-locked source normalization

**BASE-01.source_normalization_policy_baseline, WORLD-01/02/03, INGEST-01/02/06; AUDIT-20261127-DECL-FIT-01.** Read-only generated fixtures bind immutable declaration/event/hash/parser/publisher mappings; duplicates/drift/missing/time/unit/coverage/evidence/use/stale semantics reject. Zero remains zero. Administration API/UI shows provenance/counts/reasons; incompatible world declaration evidence kind/region/precision/mappings becomes unavailable. No arbitrary raw/patient input or publisher call; match remains unreviewed. Existing checked event/RLS DDL reused without writes or physical migration; remove preview for rollback while retaining mismatch exclusion/events. Local API/SSR/preservation/typecheck/loader build/package passes; real SQL/exact-head acceptance pending. Original86parent acceptance/dependencies/status and12packages retained; no credit until CI then bounded14 once. Rights/adapters/durable receipts/jobs/source correction, Place-to-case/rare, runtime/browser/clinical/pilot/owner gates remain open. [Morning evidence](runs/2026-11-28-morning-engineering-source-normalization.md).

Morning exact-head verification: 06f0ea964514ea4f0443fa8014c5273567760a43 / [CI46153747592](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/46153747592), observed 2026-11-28T14:18:10.968Z: all5jobs/every step success, matching merge tree; checked SQL all10normalization scenarios and correction/withdrawal/reused-session/no-write evidence, actual auth HTTP/SSR and preserved tests/typecheck/normal build/package passed. Bounded14once, next review15notdue. Lease released; full86/12acceptance and source/runtime/clinical/owner gates unchanged. Next source_normalization_receipt_baseline, then durable jobs/approved adapter and Place/rare integration.


## November28 durable synthetic normalization receipts

**BASE-01.source_normalization_receipt_baseline; WORLD-01/02/03, INGEST-01/02/06, AUTH-003/005/006, PRES-005/006/013.** Actual atomic event/outbox receipts bind declaration/parser/raw/result/request/actor hashes and normalization/rejections. Historical replay survives source removal but current fixture fit becomes unavailable after correction/supersession/withdrawal/staleness. Global canonical lock precedes row locks; identical retry reuses saved time/result. Guarded API/UI preserves no-stale history after withdrawal. Local behavioral/HTTP/SSR/preservation/typecheck/build passes; actual checked SQL/exact-head CI pending. Existing checked DDL reused; disable routes/writes for rollback while retaining events. No live fetch/job/checkpoint, physical migration or source/clinical/patient admission. Counter14until verified then15once, mandatory11–15review due. Original86criteria/dependencies/status and12packages intact. [Noon evidence](runs/2026-11-28-noon-engineering-normalization-receipts.md).
