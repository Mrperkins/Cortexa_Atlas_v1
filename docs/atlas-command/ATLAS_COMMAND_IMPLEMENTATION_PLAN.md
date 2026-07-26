# Atlas Command Phased Implementation Plan

**Baseline:** `main@ca187bf239b2373133fdce4b87bf5c352f7d5217`  
**Objective:** Implement the complete Atlas Command roadmap in the fewest merge-safe waves while preserving every existing capability.

## 1. Why the minimum is three implementation waves

Two waves would force one of two unsafe choices:

1. build the Command experience on the current untrusted case/outbreak/auth model; or
2. combine foundational data/security migration, the complete continuous workflow, longitudinal prediction, federation, write-back, research, and enterprise rollout into one unreviewable cutover.

Three waves preserve a strict dependency order:

```mermaid
flowchart TD
    W1["Wave 1<br/>Truth, security, canonical foundation"]
    W2["Wave 2<br/>Command continuous workflow"]
    W3["Wave 3<br/>Longitudinal and enterprise intelligence"]
    W1 --> W2 --> W3
```

The five governing documents are the first commit on the Wave 1 integration branch. They do not create a fourth implementation wave.

## 2. Repository workflow

Use one draft PR per wave:

| Wave | Recommended branch | Merge target |
|---|---|---|
| 1 | `agent/atlas-command-wave-1-foundation` | `main` |
| 2 | `agent/atlas-command-wave-2-continuous-workflow` | latest merged `main` |
| 3 | `agent/atlas-command-wave-3-enterprise-intelligence` | latest merged `main` |

Rules:

- Branch from the exact current `main` SHA after confirming no competing open PR.
- Keep the PR draft until all wave exit gates pass.
- Use small, ordered commits inside the wave PR.
- Rebase/merge current `main` before final verification.
- Record the reviewed head SHA and recheck it before merge.
- Update the gap ledger in every implementation commit/PR.
- Do not open parallel architectural PRs that modify the same canonical schema, event envelope, authorization context, or projectors.
- Do not merge a partially activated clinical workflow.
- Production flags remain off until release gates pass.

## 3. Cross-wave preservation strategy

### 3.1 Additive migration

Canonical tables/events/projections are added alongside the current schema. Existing tables and routes remain until parity is demonstrated.

### 3.2 Compatibility layer

Create explicit adapters:

- legacy Case row/DTO ↔ canonical Case projection;
- legacy Alert DTO ↔ safe Signal compatibility projection;
- legacy Specialist/Profile DTO ↔ Clinician/legacy-reputation projection;
- trajectory ingest/export ↔ canonical events;
- denial endpoints ↔ governed assessment/action/outcome envelope.

### 3.3 Feature flags

Initial flags:

- `ATLAS_COMMAND_SHELL`
- `ATLAS_CANONICAL_WRITE`
- `ATLAS_CANONICAL_READ`
- `ATLAS_EVENT_PROJECTIONS`
- `ATLAS_SIGNAL_ENGINE`
- `ATLAS_COMMAND_MAP`
- `ATLAS_INVESTIGATIONS`
- `ATLAS_EXPERTISE_GRAPH`
- `ATLAS_LONGITUDINAL_SIGNALS`
- `ATLAS_ENTERPRISE_CONNECTORS`
- `ATLAS_APPROVED_WRITEBACK`

Flags are:

- server-authoritative;
- tenant/environment allowlisted;
- fail-closed in production;
- audited;
- tested in on/off/failure states;
- never used to bypass auth, consent, environment isolation, or provenance.

### 3.4 Shadow and dual-read

For migrated domains:

1. legacy write continues;
2. canonical event/write runs in shadow;
3. projector produces canonical read model;
4. parity job compares supported fields;
5. selected synthetic tenants dual-read;
6. canonical read becomes primary behind flag;
7. legacy adapter remains for old consumers;
8. removal occurs only in a later, separately reviewed cleanup after telemetry.

### 3.5 No-loss test inventory

Before Wave 1 changes, capture characterization tests for:

- archive list/search/pagination;
- case submit/detail/similar;
- DDx generate/refine/stream/panel;
- sourcer search/extract/import;
- consult;
- outcomes;
- profiles/leaderboards;
- notifications/SSE;
- ontology stats/enrichment;
- trajectory push/export/outcome;
- denial review/payers/summary/package;
- synthetic seed and local smoke.

These tests remain required through Wave 3.

## 4. Wave 1 — Truth, security, and canonical foundation

### 4.1 Outcome

Atlas stops presenting demo/derived data as verified healthcare intelligence and gains the secure, tenant-aware, event-driven foundation required by every Command workflow.

No production patient-level workflow activates in this wave.

### 4.2 Ordered slices

#### Slice 1.0 — Governing contract and characterization

- Commit the five `docs/atlas-command` artifacts.
- Add a route/capability inventory and characterization tests.
- Establish feature-flag registry and production-safe defaults.
- Update `INTEGRATION_TODO.md` to link the new ledger rather than duplicating state.

#### Slice 1.1 — Immediate truth corrections

- Remove production seed fallback.
- Add permanent demo/synthetic banners and server-derived environment.
- Remove generated deaths, dates, coordinates, severity, novelty, confidence, and outbreak wording.
- Add canonical `/api/signals`; retain `/api/outbreaks` only as a warning-labeled compatibility alias.
- Replace legacy endpoint output with explicit `archive_pattern` records and missing fields until the Signal engine exists.
- Correct home, outbreaks, source, ticker, and map claims.
- Replace connector constants-as-status with `unconfigured` records.
- Remove title-only clinical extraction; add metadata-only workflow.
- Add regression tests for every prohibited fabricated field and claim.

These changes ship early in the Wave 1 PR and are independently reviewable.

**Active Wave 1 checkpoint (draft PR #4):**

- server-owned runtime modes and fail-closed demo activation;
- global non-production/synthetic environment banner;
- canonical `archive_pattern` response with explicit missingness;
- fabricated deaths, event dates, coordinates, severity, and novelty removed;
- Signal/Home/Network copy corrected and demo fixtures gated;
- connector catalog defaults to `unconfigured` with explicit health fields;
- insufficient literature creates `metadata_only` without model invocation;
- metadata-only matching/import and synthetic export/production-import guards;
- signed RS256 request identities with issuer/audience/environment validation, bounded credentials, JWKS refresh, role/purpose/scope policy, and production fail-closed configuration;
- first-class tenant, organization, principal, membership, consent-directive, and data-source foundations plus tenant/environment fields on legacy records;
- tenant/environment-scoped SSE, rate limits, routes, federation guards, and immutable security audit records;
- an append-only domain-event foundation with atomic per-stream sequence, provenance, correlation, supersession, and integrity evidence;
- a memory-first upload quarantine with signature/MIME checks, malware scanning, PHI screening, preview, human approval, derivative-only publication, retention deletion, and audited lifecycle events;
- versioned additive migration SQL plus its startup-compatible equivalent and production activation checks for unclassified legacy rows;
- dependency-free truth, security, migration-parity, upload, PHI-redaction, and malware proofs in CI plus a focused strict typecheck during development;
- the detailed operational boundary and remaining work in [`WAVE_1_SECURITY_UPLOAD_FOUNDATION.md`](./WAVE_1_SECURITY_UPLOAD_FOUNDATION.md).

The next integrated checkpoint on the same draft branch additionally provides:

- forced PostgreSQL row-level isolation for every current legacy and canonical table,
  driven by validated tenant/organization/environment connection settings, with
  production refusal for superuser or `BYPASSRLS` roles;
- database-authoritative active principal/membership/purpose/scope resolution and
  token/principal revocation on every JWT authentication;
- patient-scoped consent resolution, governed consent/revocation APIs, durable
  break-glass use records, role-targeted internal notification, and independent review;
- semantic event idempotency, an advisory-lock concurrency boundary, a transactional
  outbox with retry/stale-claim handling, and projector checkpoint storage;
- event-atomic upload transitions, derivative integrity hashes, staged publication, and
  recoverable rejection/retention/publication filesystem operations;
- a second versioned governance migration plus dependency-free governance/outbox and
  recovery regression proofs.

This checkpoint is `IN_PROGRESS`, not a Wave 1 exit. Production identity-provider/login
selection, multi-tenant-in-one-process isolation, first-class Patient linkage for complete
consent coverage, suspicious-access response, complete media de-identification, canonical
clinical objects, inbox/replay/projectors, full-repository typecheck, PostgreSQL fault and
RLS integration tests, and the complete assurance matrix remain open. Production activation
remains prohibited.

| Wave 1 slice | Implemented in this checkpoint | Required before exit |
|---|---|---|
| 1.2 Test/migration | Two versioned additive SQL migrations; parity/governance proofs; staging/production migration hard failure | Checksummed migration runner, up/down/restore rehearsal, Postgres/pgvector/PostGIS integration, full typecheck and assurance matrix |
| 1.3 Identity/policy | Signed JWT boundary, database-authoritative active identity/membership, forced RLS, purpose/scope/consent decisions, revocation, durable break-glass notification/review, rate limits, immutable audit | Production IdP/session adapter, first-class patient/object links for complete consent, suspicious-access response, distributed limits, exhaustive isolation tests |
| 1.4 Upload safety | Pre-persistence inspection/scan, private quarantine, deterministic redaction candidates and integrity hashes, review, staged derivative publication, recoverable deletion | Approved production scanner/PHI processors, complete document/DICOM/media handling, filesystem/database fault-injection and integration suites |
| 1.5 Ontology | Identity/governance/provenance foundations and legacy tenant/environment context | Complete clinical object graph, terminology registries, PostGIS location model |
| 1.6 Events | Append-only envelope/store, atomic sequence, integrity, semantic idempotency, transactional outbox/retry, checkpoint storage, provenance, correlation and supersession | Inbox/deduplication for connectors, projectors, replay/rebuild tools, projection invariants and legacy parity |

#### Slice 1.2 — Test and migration foundation

- Fix the TypeScript backlog.
- Make full typecheck required.
- Add unit, API, PostgreSQL/pgvector, browser smoke, and accessibility test foundations.
- Add PostGIS to the development/test stack.
- Replace ad hoc startup `ALTER TABLE` logic with versioned, checksummed migrations.
- Fail startup on migration failure.
- Implement backup/restore hooks and a migration rollback test pattern.
- Add secret/dependency scanning and PHI-safe structured logging.

#### Slice 1.3 — Identity, tenancy, environment, and policy

- Add User, Actor, Organization, Tenant, Membership, Role, Policy, PurposeOfUse, ConsentDirective, DataUseGrant, ServiceIdentity, and BreakGlassAccess.
- Integrate human authentication through an adapter with a synthetic/local provider for tests.
- Separate human sessions from connector/service credentials.
- Create trusted request context.
- Enforce tenant/environment at database/domain/query/event/cache/SSE levels.
- Add RBAC/ABAC/purpose/consent policy decisions and immutable audit.
- Add rate limiting, key rotation/revocation, suspicious-access telemetry.
- Add cross-tenant/environment negative tests for every storage/query path.

Production identity-provider activation remains owner-gated, but unsafe anonymous production startup is prohibited.

#### Slice 1.4 — Quarantine and de-identification pipeline

- Replace direct disk upload with QuarantineArtifact workflow.
- Add signature/MIME/container validation and media processors.
- Add pluggable malware scan and PHI detector/redactor interfaces.
- Add preview/review/approval and approved derivative storage.
- Add retention/deletion job and audit evidence.
- Keep identified original tenant-restricted.
- Add synthetic PHI leak, malformed file, zip-bomb/active-content, deletion, and failure tests.

External vendors/scanners may use test adapters until approved, but production activation fails closed.

#### Slice 1.5 — Canonical ontology and terminology registry

- Add common context/provenance/data-quality/time/location structures.
- Add Patient, Encounter, Observation, SymptomReport, ExaminationFinding, DiagnosisAssertion, DiseaseConcept, PhenotypeConcept, terminology mapping, Organization, Facility, Location, DataSource, ConnectorDefinition/Instance, Consent, Case, Signal, Cluster, Investigation, Clinician, ExpertiseEvidence, Action, Outcome.
- Seed the required disease hierarchy and phenotype concepts with version/source metadata.
- Preserve original terminology and explicit missingness.
- Add PostGIS geometry and spatial indexes.
- Add concept resolver and registry-version tests.

#### Slice 1.6 — Event store and projections

- Add immutable event envelope/store, stream sequence, idempotency, correlation/causation, supersession.
- Add outbox/inbox for reliable internal/external processing.
- Implement projectors for legacy Case, canonical case search, patient current state, signal, investigation, connector health, and audit as needed for Wave 1.
- Add replay, projector version, parallel rebuild/swap, checkpoint, and parity harness.
- Map supported legacy case/trajectory/outcome changes into canonical events in shadow mode.

#### Slice 1.7 — Compatibility and foundation verification

- Run dual-write/shadow projection on synthetic fixtures.
- Prove legacy API/UI characterization tests still pass.
- Prove Copilot works with Atlas absent, slow, unauthorized, and failed.
- Prove demo/production and tenant isolation.
- Prove metadata-only literature exclusion from patient matching.
- Prove upload original cannot be fetched through ordinary routes.
- Update ledger, migrations, runbooks, threat model, data lifecycle, and rollback instructions.

### 4.3 Wave 1 exit gates

- Full typecheck/build/tests green.
- No unsupported epidemiological facts remain.
- No production seed fallback or false connector-live claim remains.
- Production cannot start anonymously or with demo fallback.
- Tenant/environment isolation negative suite green.
- Quarantine/redaction/approval/deletion synthetic suite green.
- Canonical event replay and legacy projection parity green.
- Current Atlas capabilities remain available via compatibility paths.
- Copilot optional boundary green.
- Migration up/down/restore rehearsal documented and green.
- Owner-gated dependencies are disabled/fail-closed, not simulated as live.

## 5. Wave 2 — Atlas Command continuous workflow

### 5.1 Outcome

Deliver the minimum credible Atlas Command release as one continuous, synthetic, multi-facility workflow:

1. ingest normalized events;
2. filter disease/symptom activity;
3. render safe aggregate burden/activity;
4. detect a baseline deviation;
5. open an investigation;
6. link authorized patients/cases;
7. find relevant clinicians;
8. assign actions/request structured contributions;
9. record a confirmed explanation/outcome;
10. reanalyze unresolved cases/monitored patients.

### 5.2 Ordered slices

#### Slice 2.1 — Unified shell and shared components

- Build role-aware Command shell and guarded routes.
- Add Command, Investigations, Patients, Cases, Network, Signals, Knowledge, Operations, Administration navigation.
- Host existing narrow case/consult/outcome views inside the responsive shell.
- Add shared filter drawer, provenance badge, confidence explanation, data-quality state, timeline, audit history, action panel, evidence board, map legend, clinician match card.
- Decompose large pages incrementally and preserve routes/deep links.

#### Slice 2.2 — Disease and Signal Explorer

- Implement concept resolution, validate, preview, query, and compare APIs.
- Implement hierarchy, symptoms, diagnosis states, signal modes, population, geography/time/comparison, quality/provenance facets.
- Add readable query renderer.
- Add saved views, pins, sharing, cohort comparison, and subscriptions.
- Add authorization/privacy-aware query planner, query hash/version/as-of semantics, cost limits, caches.
- Move Archive and current surveillance filters onto the shared engine.

#### Slice 2.3 — Command map and network canvas

- Implement PostGIS-backed region/facility/event locations and reviewed geocoding queue.
- Implement server-side aggregate cells/tiles, small-cell suppression, obfuscation, minimum zoom, anti-differencing.
- Add initial disease burden and symptom-activity modes.
- Add investigation, clinician-expertise, facility-network, and relationship views.
- Add time window/animation and synchronized detail panel.
- Patient-level map remains separately authorized and disabled by default.

#### Slice 2.4 — Signal pipeline

- Normalize synthetic chief complaints, symptoms, diagnosis assertions, labs, medications, procedures, EMS/ED/admission/ICU events.
- Add encounter/report deduplication.
- Add baseline service by geography/facility/hour/day/season.
- Implement at least one reviewed, versioned anomaly method.
- Add source-dependence/triangulation and feed/coding-change confounder checks.
- Add temporal/geographic/phenotype grouping and provisional Signal creation.
- Implement complete signal detail fields and lifecycle.
- Add false-signal/inconclusive outcomes and evaluation harness.

The initial target example is acute gastrointestinal syndrome. It may state observed vs expected only from synthetic verified inputs; it may not name cholera without supporting evidence.

#### Slice 2.5 — Investigation and action workspace

- Implement investigation types, owners, permissions, linked entities, timeline/map, evidence board, hypotheses, missing information, literature/similar cases, tasks, decisions, actions, communications, outcome, after-action review.
- Implement assign/request/escalate/cohort/summary/handoff/reanalysis action types.
- Add merge/split/close and lineage.
- Add transactional outbox for external-effect actions, with external adapters disabled/test-double-only unless approved.

#### Slice 2.6 — Mystery cases and diagnostic collaboration

- Create versioned Case Capsule.
- Add structured contribution types.
- Add evidence-to-hypothesis relationships, consensus/minority state, controlled-reveal huddles, final synthesis, must-not-miss/pivot plan, documented disagreement.
- Expand outcome capture to certainty/evidence/crack/treatment/response/helpful/misleading/time/teaching permission.
- Trigger governed cold-case sweep on confirmed outcomes.
- Preserve current DDx, panel, consult, case detail, and outcome UIs through adapters.

#### Slice 2.7 — Clinician expertise network

- Add verified identity/credential workflow adapters.
- Build ExpertiseEvidence graph and transparent weighting/versioning.
- Implement explainable matching for disease, phenotype, case setting, geography/language, availability, outcomes, conflicts.
- Add secure asynchronous request and huddle lifecycle, response escalation, translation hook, audit.
- Reframe legacy points/leaderboards as community activity until outcome-confirmed reputation is available.

#### Slice 2.8 — Queues, notifications, and outcome learning

- Build command queue and role-specific queues.
- Add subscriptions to disease/syndrome/geography/facility/cohort/case/investigation/medication/device/expertise.
- Implement immediate/hourly/daily/critical/assigned delivery, confidence/source thresholds, quiet hours, escalation, “why received.”
- Add diagnostic, signal, response, action, and outcome metrics.
- Add delivery idempotency/dedup/retry/audit.

#### Slice 2.9 — End-to-end release verification

- Seed multiple synthetic organizations/facilities/patients/encounters/sources.
- Exercise the 10-step continuous workflow.
- Exercise false signal, feed change, stale connector, small cell, denied patient drill-through, no-response escalation, disagreement, correction, and outcome reanalysis.
- Run accessibility, security, isolation, performance, migration, replay, rollback, offline/degraded, and Copilot-boundary suites.

### 5.3 Wave 2 exit gates

- The continuous workflow passes through UI and API with reproducible synthetic fixtures.
- All filter surfaces use the same normalized query semantics.
- Map output enforces scope/suppression/precision and contains no fabricated points.
- Signal lifecycle and human validation are complete.
- Investigations/actions/outcomes are event-backed and audited.
- Clinician recommendations have evidence explanations.
- Existing archive/DDx/similar/literature/consult/profile/outcome/trajectory/denial functions pass parity.
- Accessibility target and performance budgets pass.
- No external notification/write-back occurs outside approved test adapters.

## 6. Wave 3 — Longitudinal and enterprise intelligence

### 6.1 Outcome

Extend the verified Command foundation into longitudinal prevention, multi-facility/regional operations, governed federation, research, approved write-back, and production model governance.

### 6.2 Ordered slices

#### Slice 3.1 — Longitudinal patient state

- Complete patient/episode/encounter/observation timelines and source-authority reconciliation.
- Add personalized baseline objects for vitals, labs, weight, mobility, cognition, symptoms, sleep, adherence, functional status, utilization, wearables.
- Add abrupt change, slow drift, variability, repeated episodes, failure-to-baseline, treatment-associated change, multi-marker relationship, utilization, and trajectory-resemblance methods.
- Emit explainable PatientReviewSignals with contradiction/data-quality/urgency.
- Add clinician acknowledge/reject/override/action/outcome calibration loop.

#### Slice 3.2 — Disease-specific modules

- Heart disease/heart failure.
- Stroke/cerebrovascular disease.
- Multiple sclerosis/neuroimmune/demyelinating disease.
- Dementia/neurodegenerative/cognitive decline.

For each:

- reviewed concept/observation definitions;
- input completeness rules;
- signal methods and thresholds;
- contraindication/confounder/data-quality logic;
- synthetic scenario suite;
- retrospective evaluation plan;
- clinician-facing explanation and review workflow;
- flag/tenant allowlist and rollback.

No module silently records diagnoses.

#### Slice 3.3 — Connector framework and synthetic sandboxes

- Finalize connector SDK/manifest/capabilities/auth/mapping/sync/idempotency/retry/health/license/revocation/version negotiation/test sandbox.
- Add prioritized synthetic SMART on FHIR/FHIR REST, HL7 v2, NEMSIS/ePCR, lab, radiology metadata, pharmacy, claims, registry, remote monitoring/wearable, CAD inputs.
- Add public-health/environmental/poison/wastewater/One Health/weather/air-quality/shortage/safety/literature/trials capability adapters where licensed and approved.
- Never mark a real connector healthy without live recorded evidence.

#### Slice 3.4 — Enterprise operations

- Multi-facility/regional tenancy and delegated administration.
- Facility capability, ED/ICU pressure, transfers, delays, specialist coverage, lab/medication/supply status.
- Capacity and transfer maps/queues/actions/outcomes.
- Regional network policies and cross-organization invitation/participation.
- Public-health role experience and jurisdiction-aware workflow.

#### Slice 3.5 — Governed federation

- Service identity, mutual authorization, consent/purpose/license enforcement.
- Privacy-preserving aggregate queries and minimum cells.
- Source/provenance and revocation propagation.
- Cross-network schema/capability/version negotiation.
- Correction/retraction and deletion-policy propagation.
- Federation load/security/privacy evaluation.

#### Slice 3.6 — Approved write-back and communications

- Preview → approve → commit → confirm → reconcile workflow.
- Human authorization and reason.
- Idempotency, retry, partial-failure, duplicate, conflict, and rollback behavior.
- Source-system audit and Atlas audit correlation.
- Patient/public-health/external recipient verification.
- Activate only connector-by-connector after sandbox and owner approval.

#### Slice 3.7 — Research cohorts

- Approved de-identified dynamic/static cohorts.
- Data-quality/provenance filters.
- Reproducible query/registry/projection/as-of versions.
- Data access review, purpose/license/consent, expiry/revocation, export audit.
- Small-cell and re-identification risk review.
- Researcher workspace without patient drill-through unless separately authorized.

#### Slice 3.8 — Model and learning governance

- Model/prompt/workflow registry.
- Governed dataset registry and lineage.
- Outcome-confirmed labels and circularity/leakage controls.
- Offline/retrospective/shadow/prospective evaluation stages.
- Calibration, subgroup/source/facility performance, drift, alert burden, actionability.
- Approval, canary, monitoring, rollback/disable, incident response.
- Similarity, signal, longitudinal, expertise-match, and summarization evaluation suites.

#### Slice 3.9 — Production hardening and rollout

- Backup/restore and disaster-recovery drills.
- SLOs, capacity/load/latency/abuse/chaos tests.
- Data retention/deletion/legal hold.
- Security assessment and threat-model closure.
- Regional/facility rollout runbooks, tenant allowlists, canary and rollback.
- Operator/clinician/admin training and support workflows.

### 6.3 Wave 3 exit gates

- Longitudinal signals are explainable, evaluated, reviewable, and non-diagnostic.
- Each disease module has clinical review and evaluation evidence.
- Real connectors display truthful health/licensing/coverage.
- Federation and research exports pass consent, privacy, license, isolation, and audit gates.
- Write-back is human-approved, idempotent, confirmed, and connector-specific.
- DR, load, security, model governance, and production rollout evidence passes.
- Patient role shows verified information only and provides consent controls.

## 7. Minimum credible release traceability

| Required continuous step | Wave deliverable |
|---|---|
| Ingest normalized multi-facility clinical events | Wave 1 canonical ingest/events; Wave 2 synthetic sources |
| Filter stroke, heart failure, MS, dementia | Wave 1 registry; Wave 2 Explorer |
| Display disease burden and symptom activity | Wave 2 Command Map |
| Detect abnormal symptom pattern against baseline | Wave 2 Signal pipeline |
| Open an investigation | Wave 2 Investigation workspace |
| Identify affected patients/cases | Wave 2 authorized links/cohorts |
| Find verified relevant clinicians | Wave 2 Expertise graph/matching |
| Assign actions/request contributions | Wave 2 Action/collaboration engine |
| Record confirmed explanation/outcome | Wave 2 Outcome loop |
| Reanalyze unresolved cases/monitored patients | Wave 2 cold-case sweep; Wave 3 longitudinal expansion |

## 8. Validation matrix

| Concern | Wave 1 | Wave 2 | Wave 3 |
|---|---:|---:|---:|
| Typecheck/build/unit | Required | Required | Required |
| Legacy characterization/parity | Required | Required | Required |
| PostgreSQL/pgvector | Required | Required | Required |
| PostGIS/privacy aggregation | Foundation | Required | Required |
| Tenant/environment/consent isolation | Required | Required | Required |
| Auth/rate/security/audit | Required | Required | Required |
| PHI upload/leak | Required | Required | Required |
| Event replay/migration/rollback | Required | Required | Required |
| Browser/accessibility | Smoke/foundation | Required | Required |
| Signal/model evaluation | Harness | Required signal | Required all models |
| Load/latency/abuse | Baseline | Command budgets | Production scale |
| Connector contracts | Foundation | Synthetic source contracts | Full framework |
| Backup/restore/DR | Pattern | Rehearsal | Production drill |
| Copilot absence/degraded mode | Required | Required | Required |

## 9. Rollout stages

Every clinical/enterprise capability follows:

1. local deterministic/unit validation;
2. integration tests with synthetic fixtures;
3. end-to-end synthetic tenant;
4. shadow computation with no user-visible output;
5. reviewer-only display;
6. tenant allowlist/canary;
7. monitored wider rollout;
8. explicit production activation.

Rollback must disable the feature and return to a previously verified projection/API without deleting events or corrupting legacy compatibility.

## 10. Initial performance and reliability budgets

Budgets must be measured and revised with evidence:

- ordinary authorized API reads: p95 target ≤ 500 ms;
- Explorer preview/validation: p95 target ≤ 750 ms;
- common filtered list/aggregate queries: p95 target ≤ 1.5 s;
- map initial aggregate/tile: p95 target ≤ 2 s;
- command queue freshness: ≤ 60 s unless source cadence is slower;
- event projection lag under normal load: ≤ 10 s;
- interactive UI response after data loaded: ≤ 100 ms;
- long-running cohort/reanalysis uses cancellable job state rather than blocking HTTP.

Safety/policy checks may not be bypassed to meet latency.

## 11. Deferred does not mean omitted

An item may be moved within its assigned wave only when the gap ledger records:

- exact item;
- reason;
- owner;
- dependency;
- risk/non-impact analysis;
- substitute or disabled state;
- new acceptance criteria and target.

No roadmap feature is removed merely to hold the wave count at three. If a feature cannot safely meet its wave gate, the PR remains draft or the feature remains fail-closed behind a flag; it is not relabeled complete.

## 12. Immediate next actions on the Wave 1 branch

1. Commit these five governing documents.
2. Add baseline characterization tests and a route/security inventory.
3. Implement immediate truth corrections:
   - production seed fallback removal;
   - demo/synthetic environment banner/isolation;
   - removal of generated deaths/dates/coordinates/severity/novelty;
   - truthful connector states;
   - metadata-only literature path.
4. Fix TypeScript and require typecheck in CI.
5. Begin versioned migration/auth/tenant/event foundations only after the characterization suite is green.
