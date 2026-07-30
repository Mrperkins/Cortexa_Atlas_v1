# Atlas Command Governing Master Directive

**Repository:** `Mrperkins/Cortexa_Atlas_v1`  
**Baseline:** `main@ca187bf239b2373133fdce4b87bf5c352f7d5217`  
**Status:** Governing implementation contract  
**Companion documents:**

- `ATLAS_COMMAND_GAP_LEDGER.md`
- `ATLAS_COMMAND_TARGET_ONTOLOGY.md`
- `ATLAS_COMMAND_DISEASE_SIGNAL_FILTER_SPEC.md`
- `ATLAS_COMMAND_IMPLEMENTATION_PLAN.md`

## 1. Authority and mission

This directive governs the evolution of the current Atlas clinical-case intelligence prototype into **Atlas Command**, a unified healthcare intelligence, investigation, collaboration, and learning layer.

Atlas Command must:

1. See clinically meaningful patterns across authorized patients, encounters, facilities, organizations, and external sources.
2. Preserve uncertainty and provenance rather than converting incomplete data into unsupported facts.
3. Connect a case or signal to clinicians with relevant, verified experience.
4. Coordinate investigations, reviews, actions, and outcomes.
5. Learn only from governed, outcome-confirmed data.
6. Remain safe, truthful, tenant-isolated, explainable, auditable, and reversible.

Atlas Command is not an autonomous diagnosis engine, a public patient-tracking map, a device controller, an EHR, or a substitute for clinician/public-health judgment.

## 2. Product boundary

### 2.1 Atlas

Atlas owns:

- cross-case and cross-system intelligence;
- normalized knowledge, disease, phenotype, and relationship models;
- population and organization-level signals;
- investigations, evidence boards, clinician expertise matching, and collaboration;
- longitudinal pattern recognition and review signals;
- connector health, provenance, governed federation, outcomes, and learning.

### 2.2 Cortexa Copilot

Cortexa Copilot owns direct point-of-care workflow and authoritative encounter state. The existing boundary is permanent:

- Copilot must work when Atlas is unset, unavailable, slow, rejecting requests, or offline.
- Atlas is advisory and must never become a hidden dependency for Copilot patient-care workflows.
- Atlas must not control devices or silently write clinical conclusions into Copilot or an EHR.
- Atlas integrations must be bounded, timeout-safe, retry-safe, and degradable to a no-op.
- Pseudonymous trajectory and outcome exchange must remain additive and governed.

### 2.3 Systems of record

EHRs, ePCRs, registries, laboratory systems, and other approved sources remain systems of record. Atlas stores governed source representations, immutable events, projections, investigation state, and approved derivatives; it must not silently replace source truth.

## 3. Existing capabilities that must survive

Implementation must preserve or intentionally migrate all current user-visible and API capabilities:

- global case archive;
- case submission and case detail;
- differential generation, refinement, streaming, and specialist-panel review;
- text and vector similar-case retrieval;
- literature sourcing and license-gated import;
- ontology enrichment;
- consult rooms and structured case discussion;
- diagnostic-pivot and outcome capture;
- case studies;
- notifications and real-time event updates;
- clinician profiles, contributions, reputation, and leaderboards;
- case map and current surveillance presentation, after truth/safety correction;
- point-of-care trajectory ingest, matching, outcome backfill, and federated export;
- denial-prevention review, payer-configurable seed rules, analytics, and documentation packaging;
- offline synthetic seed and local smoke-test workflows.

No feature may disappear because a new canonical model is introduced. Existing routes may be deprecated only after a compatible replacement exists, migration telemetry shows no required consumer remains, and the deprecation is documented.

## 4. Non-negotiable truth and clinical-safety rules

### 4.1 No fabricated epidemiology

Atlas must never invent or estimate a clinical or epidemiological fact and present it as observed. This includes:

- deaths;
- cases;
- onset or alert dates;
- hospitalizations or ICU admissions;
- severity;
- coordinates or geographic precision;
- confidence;
- etiologies;
- outbreak/cluster status;
- source independence;
- treatment response or outcome.

Derived metrics are permitted only when:

1. every input is attributable;
2. the derivation is deterministic or a versioned statistical method;
3. the output is labeled as derived;
4. missing inputs remain missing;
5. the method, version, window, population, and limitations are visible;
6. the result passes privacy and minimum-cell rules.

Unknown values must remain unknown. Examples:

- `Case count unavailable`
- `Mortality unknown`
- `Etiology unconfirmed`
- `Geographic precision: country`
- `Derived from 3 participating sources`

### 4.2 Signal is not diagnosis

A signal is an observation requiring review. It must not silently become:

- a patient diagnosis;
- a confirmed outbreak;
- a quality conclusion;
- a public-health notification;
- an EHR entry;
- a clinician reputation change.

The UI and APIs must distinguish observation, assertion, inference, recommendation, decision, action, and confirmed outcome.

### 4.3 Human review

Human approval is mandatory before:

- publishing a de-identified derivative to a clinical network;
- escalating a provisional signal to a verified event;
- contacting public health or an outside organization;
- creating a patient-specific action from a model output;
- writing to an EHR/ePCR;
- exporting a cohort;
- using data for model evaluation or training;
- break-glass access.

### 4.4 Clinical AI boundary

Model output must be:

- explicitly labeled;
- linked to source evidence;
- bounded by deterministic validation;
- versioned by model, prompt/workflow, and evaluation set;
- reviewable and rejectable;
- excluded from confirmed fields until a trusted human/source confirms it.

Prompt instructions alone are not a safety control. Models must not supply missing facts, authorize access, determine consent, perform tenant filtering, calculate small-cell suppression, or commit write-back.

## 5. Runtime and data-environment isolation

Every persisted first-class object, event, derived result, export, evaluation row, and audit entry must carry a `data_environment`:

- `demo`
- `synthetic_validation`
- `development`
- `staging`
- `production`

Rules:

1. Environments are hard-isolated in storage and queries, not merely filtered in the UI.
2. Production must never fall back to demo or synthetic records.
3. Demo and synthetic screens display a permanent, unmistakable banner.
4. Demo/synthetic records cannot be exported, federated, included in production analytics, or used for model training/evaluation unless the evaluation explicitly targets synthetic data.
5. Cross-environment identifiers must not be linkable by default.
6. Environment is server-derived from trusted deployment and service identity; clients cannot elevate it.
7. Seed data is disabled in production startup and production empty states.

## 6. Identity, tenancy, consent, and authorization

The optional shared federation-key guard is not an end-user security model. Atlas Command requires:

- authenticated human users;
- organization and tenant identity;
- service identities for connectors and jobs;
- role-based and attribute-based access control;
- patient-, cohort-, investigation-, facility-, region-, and source-scoped policies;
- purpose-of-use enforcement;
- consent and data-use policy enforcement;
- expiring credentials and session controls;
- key rotation and revocation;
- rate limits and abuse controls;
- suspicious-access detection;
- break-glass access with mandatory justification, time limit, notification, and review;
- append-only audit records with integrity protection.

Authorization must be enforced in the domain/service and query layers. A route guard alone is insufficient. Every background job, event consumer, export, vector search, cache key, and subscription must be tenant- and environment-scoped.

The default is deny. A user who can view an aggregate signal does not automatically gain access to underlying patient records.

## 7. Privacy-preserving ingestion

Identified content must not be written to normal Atlas storage before the approved privacy workflow completes.

Required workflow:

1. Stream the upload into an isolated, access-restricted quarantine.
2. Enforce size/count limits and verify the actual file signature, container, and MIME type.
3. Scan for malware and active content.
4. Extract text and metadata using sandboxed processors.
5. detect identifiers and PHI;
6. produce an explainable redaction/de-identification plan;
7. generate a redaction preview;
8. require authorized human confirmation before network publication;
9. store only the approved derivative in shared Atlas storage;
10. retain the identified original only within the originating tenant and only under an explicit retention/legal basis;
11. delete quarantine/original bytes according to policy;
12. record hashes, transformations, tools/versions, reviewer, decisions, timestamps, and deletion result.

Additional rules:

- File extensions and client MIME headers are not proof of type.
- Identified originals must never be served by a public filename route.
- Logs, URLs, analytics, traces, and error messages must not contain PHI.
- A failed scan, incomplete de-identification, or unknown file type fails closed.
- Medical images, DICOM metadata, waveforms, and documents have media-specific PHI policies.

## 8. Literature and knowledge-corpus integrity

Patient-level clinical extraction requires one of:

- full structured case content;
- an abstract with sufficient clinical detail;
- human-reviewed extraction from an authorized source.

Title-only inference is prohibited. If clinical detail is insufficient:

- create a `metadata_only` knowledge record;
- preserve bibliographic metadata and license;
- mark clinical fields unknown;
- exclude the record from patient-level matching, outcome learning, and clinical model evaluation;
- permit a reviewer to promote it after source verification.

All knowledge records require provenance, license, permitted uses, extraction method, source version, review state, and retraction/correction handling.

## 9. Unified ontology and event foundation

Atlas Command must migrate from a single case-centered JSON model to explicit, connected objects defined in `ATLAS_COMMAND_TARGET_ONTOLOGY.md`.

Core requirements:

- stable, tenant-safe identifiers;
- first-class Patient, Encounter, Observation, DiagnosisAssertion, DiseaseConcept, Case, Signal, Cluster, Investigation, Clinician, ExpertiseEvidence, Action, Outcome, Consent, DataSource, Connector, Location, and related objects;
- normalized terminology with original source values preserved;
- provenance and verification at object and field/assertion level;
- explicit uncertainty, missingness, data quality, and location precision;
- immutable domain events;
- replayable, versioned projections;
- corrections through superseding events rather than destructive history edits;
- idempotency and correlation identifiers;
- effective, occurred, recorded, imported, and corrected times;
- PostgreSQL, PostGIS, and pgvector used according to their strengths.

The existing `cases`, `alerts`, `specialists`, similarity, trajectory, and denial structures remain available through compatibility projections/adapters during migration.

## 10. Signal model

The generic use of “outbreak” must be replaced by a broader signal model:

- symptom anomaly;
- disease incidence change;
- chronic-disease burden;
- patient deterioration;
- treatment failure;
- adverse drug event;
- adverse device event;
- environmental/occupational exposure;
- healthcare-associated event;
- capacity/resource pressure;
- confirmed infectious outbreak.

Every signal must expose:

- observed and expected values, when available;
- absolute and relative difference, when calculable;
- time window and geographic boundary;
- affected facilities and independent sources;
- earliest/latest observation;
- growth/severity indicators;
- confounders and data-quality limitations;
- method/model and version;
- confidence/calibration;
- reviewer and lifecycle state.

Lifecycle:

`detected → under_review → watch → probable_cluster → verified_event → active_response → monitoring → closed`

Terminal alternatives:

- `false_signal`
- `inconclusive`

Lifecycle transitions require authorization, reason, actor, timestamp, and audit history.

## 11. Disease and Signal Explorer

One versioned filter language and query service must power Command, Patients, Cases, Signals, Investigations, Network, Knowledge, Operations, analytics, saved views, subscriptions, and authorized exports.

The required hierarchy, facets, query model, privacy rules, and UX are defined in `ATLAS_COMMAND_DISEASE_SIGNAL_FILTER_SPEC.md`.

Hard-coded page-specific disease arrays are not authoritative. User-entered terms must resolve through normalized concepts while preserving the original query.

## 12. Command application

Atlas Command uses one responsive application shell with role-governed navigation:

1. Command
2. Investigations
3. Patients
4. Cases
5. Network
6. Signals
7. Knowledge
8. Operations
9. Administration

The desktop Command experience includes:

- central geographic/network/relationship canvas;
- command queue;
- intelligence detail panel;
- live event timeline;
- global Disease and Signal Explorer;
- accessible keyboard, screen-reader, reduced-motion, and high-contrast behavior.

Existing narrow/mobile case, consultation, and outcome views remain useful. They must be hosted inside the new shell rather than discarded or forcing the desktop command surface into a 480-pixel container.

## 13. Geospatial privacy

Atlas Command uses PostGIS-backed locations with:

- geometry/geography types;
- reviewed geocoding;
- precision and source metadata;
- region/facility/custom polygons;
- spatial indexes;
- server-side aggregation and tiling;
- time animation;
- small-cell suppression;
- location obfuscation and minimum zoom;
- cross-facility and cross-border policy enforcement.

Patient dots must not appear on public or broadly scoped maps. Patient-level geography is allowed only for a specifically authorized user and purpose. Aggregated maps must not enable re-identification by differencing small cohorts or combining filters.

## 14. Investigations and actions

Significant signals, mystery cases, deterioration events, treatment failures, adverse events, exposures, near misses, and operational risks create or join an Investigation.

Investigations contain:

- detection summary;
- linked entities;
- evidence board;
- timeline and map;
- hypotheses with supporting, contradicting, and missing evidence;
- similar resolved cases and literature;
- contributors, owner, tasks, decisions, actions, communications, outcome, and after-action review.

Every action requires an authorized actor, reason, target, due time, status, evidence, completion result, and immutable audit history.

Model recommendations never become actions automatically.

## 15. Mystery cases and clinician expertise

The current case collaboration experience must evolve without losing existing workflows.

Requirements:

- structured case capsule;
- structured contribution types;
- evidence board;
- independent initial opinions and controlled reveal;
- asynchronous/live huddles;
- documented disagreement and minority-signal preservation;
- outcome loop and cold-case sweep;
- verified clinician identity/license where required;
- evidence-backed expertise graph;
- transparent matching explanation;
- secure cross-institution communication;
- reputation based on outcome-confirmed usefulness, not posting volume or popularity.

Existing leaderboards must not be promoted as clinical competence until evidence and governance meet this standard.

## 16. Longitudinal patient intelligence

Patient review signals compare observations against a documented baseline and must explain:

- what changed;
- which baseline and window were used;
- supporting and contradicting observations;
- possible explanations;
- data-quality limits;
- similar trajectories;
- recommended review urgency.

Predictions remain review signals. They do not silently create diagnoses or chart entries.

Disease modules for heart disease, stroke, multiple sclerosis/demyelinating disease, dementia/cognitive decline, and later domains must use versioned observation definitions and clinically reviewed rules/evaluations.

## 17. Connector truth

A connector is “live” only when Atlas has a verifiable connector-health record.

Required fields:

- configured;
- authenticated;
- last attempted/successful sync;
- records imported/rejected;
- current lag;
- error state;
- capability manifest and negotiated version;
- license and permitted uses;
- data quality and geographic/organizational coverage;
- service identity;
- revocation/disconnect state.

A configured name or UI constant is not proof of connectivity. The UI must use `unconfigured`, `configured`, `degraded`, `error`, `paused`, or `healthy` based on recorded evidence.

## 18. Outcomes, learning, and model governance

Track:

- diagnostic accuracy and time to diagnosis;
- signal-to-review and review-to-action times;
- action acceptance/completion;
- patient and investigation outcomes;
- cluster confirmation, false-alert, and missed-event rates;
- clinician response and referral completion;
- supported impact claims;
- calibration and subgroup performance;
- data/model drift.

Training/recalibration datasets require approved purpose, consent/data-use compatibility, environment isolation, de-identification, lineage, outcome confirmation, dataset versioning, reproducibility, and review.

No model may train directly on unreviewed model output, demo data, unconfirmed diagnoses, unresolved speculative hypotheses, or records whose license/consent prohibits the use.

## 19. Engineering structure

Prefer a modular monolith with explicit domain boundaries before introducing distributed services.

Target domains:

- `identity-access`
- `tenancy-consent`
- `ingestion-connectors`
- `terminology`
- `clinical-events`
- `patients-encounters`
- `cases-knowledge`
- `signals-clusters`
- `investigations-actions`
- `expertise-collaboration`
- `geospatial`
- `subscriptions-notifications`
- `outcomes-learning`
- `audit-observability`

Frontend domains:

- `command/`
- `investigations/`
- `patients/`
- `cases/`
- `network/`
- `signals/`
- `knowledge/`
- `operations/`
- `administration/`
- `filters/`
- `maps/`
- `timelines/`
- `evidence/`

Large current files must be decomposed incrementally behind stable route/service interfaces. Do not rewrite the application in one cutover.

## 20. Compatibility, migration, and rollback

Every migration slice must include:

1. current behavior inventory;
2. additive schema/API change;
3. backfill/replay strategy;
4. dual-read or compatibility projection when needed;
5. parity tests;
6. feature flag and tenant allowlist;
7. metrics and audit evidence;
8. rollback/disable plan;
9. removal criteria for legacy behavior.

Destructive schema changes are prohibited until:

- backfill is complete;
- replay and parity checks pass;
- production telemetry confirms no dependency;
- rollback has been tested;
- a separate removal decision is recorded.

## 21. Required assurance

Production readiness requires:

- full TypeScript checking;
- unit and property tests;
- API integration tests;
- PostgreSQL, PostGIS, and pgvector integration tests;
- end-to-end browser tests;
- multi-tenant/environment isolation tests;
- authentication/authorization/consent tests;
- file-ingestion and PHI-leak tests;
- security tests and dependency/secret scanning;
- accessibility tests;
- load, latency, and abuse tests;
- connector contract tests;
- model and signal evaluation tests;
- migration, replay, upgrade, rollback, backup, and disaster-recovery tests;
- offline/degraded-mode and Copilot-boundary tests.

The existing build or offline proof suite is not a substitute for these gates.

## 22. Observability and audit

Use structured, PHI-safe logs and metrics with:

- correlation/trace IDs;
- tenant and environment identifiers represented safely;
- route/job/connector latency;
- queue depth and retry counts;
- ingestion accept/reject reasons;
- authorization denials and suspicious access;
- signal volume, review time, transitions, and false-positive outcomes;
- projection lag and replay failures;
- model/version usage and validation failures;
- quarantine deletion and retention evidence.

Audit records are append-only, integrity-protected, access-controlled, exportable for authorized review, and subject to retention policy.

## 23. Execution model

The fewest safe implementation waves are defined in `ATLAS_COMMAND_IMPLEMENTATION_PLAN.md`:

1. **Truth, security, and canonical foundation**
2. **Atlas Command continuous workflow**
3. **Longitudinal and enterprise intelligence**

Within each wave:

- inspect before change;
- use small, reviewable commits on one integration branch/PR;
- preserve existing behavior through adapters and flags;
- keep the PR draft until all wave gates pass;
- record progress in the gap ledger;
- do not merge partial clinical activation;
- do not claim live/production/validated behavior without evidence.

## 24. Stop conditions

Stop implementation and record the blocker when work requires:

- real PHI or credentials in source/test data;
- an unapproved external write or notification;
- a licensed dataset not available under confirmed terms;
- a BAA, consent, regulatory, clinical, privacy, or security decision;
- an unresolved conflict with the Copilot boundary;
- destructive migration without tested recovery;
- activation before required safety/evaluation evidence exists.

Use synthetic data and test doubles for implementation. Never weaken a control to make a demo pass.

## 25. Completion definition

Atlas Command is not complete because screens exist. A feature is complete only when:

- the canonical model and events exist;
- authorization, tenant, environment, consent, and provenance rules are enforced;
- UI and API semantics match;
- uncertainty and limitations are visible;
- tests and evaluation demonstrate intended and failure behavior;
- migration and rollback are proven;
- documentation and the gap ledger are updated;
- no existing capability is silently lost.

The minimum credible continuous workflow is complete when Atlas can safely ingest normalized synthetic multi-facility events, filter diseases and symptoms, display authorized aggregate burden/activity, detect a baseline deviation, open an investigation, identify linked patients/cases, match relevant clinicians, assign actions, capture the confirmed explanation/outcome, and reanalyze unresolved cases or monitored patients.

## 26. Bootstrap for future implementation sessions

Before changing code:

1. Confirm the current `main` SHA and open PRs.
2. Read this directive and all four companion documents.
3. Read `INTEGRATION_TODO.md` and current CI.
4. Inspect the exact files touched by the next ledger items.
5. Confirm the active wave, feature flags, migration state, and preservation tests.
6. Update the gap ledger evidence/status in the same PR as implementation.

If repository reality conflicts with these documents, do not guess. Update the gap analysis with evidence and preserve the stricter safety interpretation until reviewed.
