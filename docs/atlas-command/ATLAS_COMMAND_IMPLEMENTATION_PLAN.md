# Atlas Command Phased Implementation Plan

**Baseline:** `main@ca187bf239b2373133fdce4b87bf5c352f7d5217`  
**Active Wave 3 base:** `main@5e76cae1049d656ff4fb4ce60122626860371e07`  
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
| 3 | `agent/atlas-command-wave-3-longitudinal-enterprise` | latest merged `main` |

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

**Merged Wave 1 checkpoint (PR #4, merge `a09ffb68188cccbc99e822d9a654f413fffe10d8`):**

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

That merged checkpoint also provides:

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

Its canonical Command foundation additionally provides:

- a third additive migration with forced-RLS canonical projections for DiseaseConcept,
  PhenotypeConcept, Facility, Patient, Encounter, Observation, DiagnosisAssertion,
  canonical Case, Signal, Investigation/link/hypothesis, Action, SavedView, and
  Subscription;
- a versioned 100-concept roadmap-derived starter registry covering the required cardiovascular,
  cerebrovascular, neuroimmune/demyelinating, neurodegenerative/cognitive, additional
  domains, and symptom/phenotype terms, with ambiguity handling, `draft` status pending
  clinical review, and deliberately no invented external terminology codes;
- a strict v1 Disease and Signal Explorer query contract, deterministic renderer and
  fingerprint, registry resolution/validation/preview APIs, and truthful aggregate
  execution for supported disease-burden and symptom-activity queries;
- aggregate-only query planning with explicit unsupported states, authorization-scope
  fingerprinting, configurable small-cell suppression, no patient membership, and no
  false zero/baseline value;
- synthetic-only, default-off facility/patient/encounter/observation/diagnosis/case/signal/
  investigation/action/saved-view/subscription commands that append immutable events and
  return `202`;
- a database-monotonic, versioned, transactionally checkpointed projector with
  stream-identity, sequence, legal-transition, and stale-version guards, deterministic
  reducer replay proof, and event-projected Investigation/Action workflow foundations.

The detailed API, activation, truth, and remaining-blocker boundary is in
[`WAVE_1_CANONICAL_COMMAND_FOUNDATION.md`](./WAVE_1_CANONICAL_COMMAND_FOUNDATION.md).

This checkpoint completes the Wave 1 **merge boundary** for an additive, default-off,
synthetic-only foundation. It does not complete production activation. To preserve the
three-wave program without simulating unavailable production services, unfinished
dependencies remain explicit activation gates for the earliest feature that needs them:
connector inbox/deduplication, parallel rebuild/legacy parity, and PostGIS are first-order
Wave 2 prerequisites; production identity, approved real Patient identity linkage,
approved PHI processing, licensed terminology, and the complete assurance matrix remain
Wave 3 release prerequisites. No dependent feature may turn on before its gate passes.

| Wave 1 slice | Implemented in this checkpoint | Required before dependent activation |
|---|---|---|
| 1.2 Test/migration | Three versioned additive SQL migrations; parity/governance/command structural proofs; staging/production migration hard failure; locked dependency graph and blocking full typecheck CI job | Green full-checkout CI evidence, checksummed migration runner, up/down/restore rehearsal, Postgres/pgvector/PostGIS integration, and remaining assurance matrix |
| 1.3 Identity/policy | Signed JWT boundary, database-authoritative active identity/membership, forced RLS, purpose/scope/consent decisions, revocation, durable break-glass notification/review, rate limits, immutable audit | Production IdP/session adapter, first-class patient/object links for complete consent, suspicious-access response, distributed limits, exhaustive isolation tests |
| 1.4 Upload safety | Pre-persistence inspection/scan, private quarantine, deterministic redaction candidates and integrity hashes, review, staged derivative publication, recoverable deletion | Approved production scanner/PHI processors, complete document/DICOM/media handling, filesystem/database fault-injection and integration suites |
| 1.5 Ontology | Identity/governance/provenance plus additive core clinical projections and roadmap-derived disease/phenotype starter registries | Clinical terminology review/definitions, remaining clinical/expertise/knowledge objects, licensed mappings, PostGIS Location/geometry model, real identity-link service |
| 1.6 Events | Append-only envelope/store, atomic sequence, integrity, semantic idempotency, transactional outbox/retry, versioned canonical projector/checkpoint, deterministic reducer replay | Connector inbox/deduplication, parallel rebuild/swap, legacy shadow adapter and parity reports, PostgreSQL fault/replay tests |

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

### 4.3 Wave 1 merge gates

- Exact-head offline truth, security, governance, upload, and command proofs are green.
- Full repository typecheck and production build are green.
- No unsupported epidemiological facts, production seed fallback, or false
  connector-live claim remains.
- Production cannot start anonymously or with demo fallback.
- Canonical writes are default-off, synthetic-only, and rejected in production.
- Quarantine/redaction/approval/deletion synthetic proofs are green.
- Canonical reducer replay and lifecycle invariants are deterministic.
- The machine-readable capability contract preserves the current Atlas surface and the
  new canonical/Explorer/Investigation/Action surface.
- Owner-gated dependencies are disabled or fail-closed, never simulated as live.

These gates permit merging the inactive foundation and starting Wave 2. They do not
authorize real clinical data or production use.

### 4.4 Cross-wave activation gates — not waived by merge

- Connector inbox/deduplication, synthetic multi-facility ingest, parallel projector
  rebuild/swap, and legacy parity must pass before Wave 2 ingest is enabled.
- PostGIS, spatial indexes, geographic precision, aggregation, suppression, and privacy
  tests must pass before the Command Map is enabled.
- PostgreSQL/pgvector/PostGIS migration, RLS, concurrency, crash/replay, up/down/restore,
  API, browser, accessibility, load, security, DR, and degraded-mode evidence must pass
  before the relevant production capability is enabled.
- Production IdP/session provisioning, real identity linkage, approved consent/legal
  policy, approved malware/PHI processors, and licensed terminology remain owner-gated
  production prerequisites.
- The Copilot optional boundary must be rechecked at every Wave 2/3 integration point.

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

### 5.2.1 Wave 2 branch checkpoint

The branch based on merged Wave 1 (`main@a09ffb68188cccbc99e822d9a654f413fffe10d8`)
implements the continuous synthetic path described in
`WAVE_2_CONTINUOUS_WORKFLOW.md`:

- checked PostGIS migration plus a real PostGIS/GiST/forced-RLS CI job;
- synthetic connector manifests, truthful health, inbox deduplication/conflict
  handling, and three-source/five-facility fixtures;
- 42 projected encounters and an authorized synthetic signal-membership view;
- normalized concept resolution plus initial stroke, heart-failure, MS,
  dementia, and gastrointestinal Command Map selections;
- one versioned, explicitly uncalibrated observed-versus-expected detector with
  source/facility/confounder evidence and no inferred epidemiologic facts;
- aggregate privacy suppression with no patient coordinates;
- event-backed signal review, investigation, hypotheses, structured
  contributions, controlled reveal, decisions, actions, outcomes, signal
  outcome transitions, and cold-case review;
- verified-evidence clinician matching with transparent reasons and
  conflict/availability exclusion;
- synthetic in-app subscription evaluation with source/confidence thresholds,
  cadence scheduling, quiet-hour holds, deduplication, and “why received” copy;
- parallel reducer replay, parity reporting, guarded generation alias
  activation, and stale-generation invalidation; and
- responsive Command, Investigations, Patients, Network, Signals, and Operations
  workflow views plus a metadata-only canonical event timeline.

This is a merge checkpoint for the default-off synthetic workflow, not a waiver
of production gates. Full role-driven navigation, custom polygon/tiling/
anti-differencing, signal/investigation merge-split, real connector recovery,
complete browser/accessibility/load/DR evidence, real credentialing and
cross-institution communication, and every role/map/subscription mode remain
explicitly open.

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

### 6.1.1 Wave 3 implementation checkpoint

The current Wave 3 branch adds the complete safe repository foundation and one
continuous synthetic proof without activating any unavailable production
service:

- versioned personalized median/MAD baselines with eligibility, explicit
  unavailable states, independent-source counts, limitations, and deterministic
  fingerprints;
- explainable abrupt-change, slow-drift, variability, repeated-episode, and
  failure-to-baseline evidence;
- non-diagnostic, confidence-unknown, production-ineligible patient review
  signals with contradictions, data-quality limits, review questions, and
  reasoned human dispositions;
- heart-failure, stroke, multiple-sclerosis, and dementia input/review module
  definitions, all pending clinical governance and retrospective evaluation;
- immutable longitudinal/enterprise/governance event namespaces, a separate
  tenant/environment projector, optimistic transition guards, and deterministic
  synthetic replay;
- additive forced-RLS tables for longitudinal state, connector recovery,
  capacity/transfers, signal/investigation lineage, federation, research,
  approved actions, model evaluation, metrics, and disaster-recovery evidence;
- truthful SMART-on-FHIR, HL7 v2, NEMSIS, lab, and remote-monitoring sandbox
  capability manifests plus bounded retry evidence; no live source is claimed;
- facility-capacity and transfer projections and Operations UI;
- local-only federated aggregate privacy preview enforcing minimum cells and
  independent organizations;
- reproducible, expiring, privacy-review-required cohort request and dataset
  lifecycle foundations, with export false;
- outcome-label-gated model registry/evaluation foundations, with production
  eligibility false;
- preview → approve → commit → confirm → reconcile through an in-process
  synthetic adapter that performs no network call;
- role-derived navigation, guarded deep links, a longitudinal Patients view,
  an enterprise Operations view, a governance Administration view, and a
  patient projection that excludes speculative signals;
- dependency-backed Wave 3 proofs, a checked migration, and a real PostgreSQL
  integration job covering idempotency, forced RLS, cross-tenant denial,
  synthetic-production denial, and unapproved-model denial.

The exact contract, endpoints, evidence, and remaining gates are in
[`WAVE_3_LONGITUDINAL_ENTERPRISE.md`](./WAVE_3_LONGITUDINAL_ENTERPRISE.md).

This is a merge boundary, not production completion. Treatment association,
cross-biomarker methods, utilization/trajectory resemblance, clinical
thresholds/evaluation, additional connector families, real federation,
research export, external communication/write-back, and the final
browser/accessibility/load/DR/security rollout evidence remain fail-closed or
owner-blocked. They are not relabeled complete.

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

## 12. Immediate next actions for the Wave 3 merge boundary

1. Keep Waves 1–3 default-off and synthetic-only while preserving every
   production activation gate in this plan and the gap ledger.
2. Run the complete full-checkout CI matrix, fix exact-head failures, and retain
   the reviewed head SHA before merge.
3. Complete browser/accessibility/load/DR/security evidence that can run without
   production credentials; record external or clinical evidence as
   `BLOCKED_OWNER`, never as passed.
4. Preserve the mystery-case network, controlled independent judgment,
   disagreement, verified expertise, outcome feedback, cold-case learning,
   archive, DDx, literature, consult, trajectory, and denial functions.
5. Do not activate real clinical data, external notifications, federation,
   research export, model promotion, or EHR/public-health write-back until the
   corresponding gap-ledger acceptance evidence is recorded.
