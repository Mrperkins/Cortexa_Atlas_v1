# Atlas Command Wave 1 canonical command foundation

> Historical checkpoint: Wave 1 merged with
> `atlas-command-clinical-core-v1`. Wave 2 upgrades the projector to v2 and
> closes the synthetic connector-inbox, PostGIS aggregate-map, parallel replay,
> investigation collaboration, expertise, and outcome-loop prerequisites
> documented in `WAVE_2_CONTINUOUS_WORKFLOW.md`. Production activation gates in
> this document remain in force.

Status: **merge-ready foundation; synthetic-only; production activation blocked**

This checkpoint adds the first canonical clinical read models and the shared Disease and
Signal Explorer contract without replacing Atlas's current Case, DDx, literature,
similarity, consult, outcome, profile, denial, or Copilot trajectory behavior.

## 1. Activation boundary

Reference-data reads and Explorer validation/preview are available behind ordinary Atlas
authentication and authorization.

Every new canonical mutation is disabled unless all of these are true:

```text
ATLAS_CANONICAL_WRITE=true
data_environment is demo, synthetic_validation, or development
the authenticated principal is synthetic
every new aggregate ID begins with SYN-
```

Staging and production reject synthetic projections at both the command layer and database
constraint layer. The feature is not a path for real clinical ingestion. Synthetic
provenance explicitly excludes the records from federation, governed export, and model
evaluation.

## 2. Additive canonical projections

Migration `migrations/0003_atlas_command_clinical_core.sql` and the idempotent startup
equivalent add:

- `disease_concepts` and `phenotype_concepts`;
- `facilities`, `patients`, `encounters`, `observations`, and
  `diagnosis_assertions`;
- `canonical_cases` and `clinical_signals`;
- `investigations`, `investigation_links`, and `investigation_hypotheses`;
- `command_actions`;
- `saved_views` and `subscriptions`.

Every table has tenant and environment scope, and canonical object primary keys include
that scope so identical source-local IDs cannot collide across tenants/environments.
Clinical projections also carry explicit synthetic state, source event, projection
version, provenance, verification, and relevant time semantics. Forced PostgreSQL RLS
uses the validated deployment tenant/environment.

The migration is additive. It does not rename, drop, dual-write, or reinterpret legacy
tables.

## 3. Concept registry

`shared/clinical-concepts.ts` supplies registry version
`atlas-concepts-2026.1` with 100 roadmap-derived starter concepts:

- the required cardiovascular hierarchy, including ACS, myocardial infarction,
  STEMI/NSTEMI, heart-failure subtypes, arrhythmias, and other requested branches;
- cerebrovascular disease, including ischemic/hemorrhagic stroke and TIA;
- neuroimmune/demyelinating disease, including MS, NMOSD, MOGAD, ADEM, and related
  concepts;
- neurodegenerative/cognitive disease, including Alzheimer disease, dementia subtypes,
  Parkinson disease, ALS/MND, MCI, and progressive cognitive decline;
- every additional top-level domain in the governing filter specification;
- the requested symptom/phenotype set and clinically useful parent groups.

The registry resolves preferred terms, synonyms, and abbreviations while preserving
ambiguity. For example, `heart attack` resolves to myocardial infarction,
`water pouring diarrhea` resolves to high-volume diarrhea, and `MS` requires explicit
disambiguation.

This is an implementation seed derived from the governing roadmap, not a clinically
approved terminology release. Every seeded concept is therefore marked `draft`.
Reviewed definitions and formal terminology review remain activation gates. All
external terminology-code arrays are intentionally empty. Atlas does not fabricate
SNOMED CT, ICD, HPO, Orphanet, or other mappings; those require licensed/reviewed
sources and mapping evidence.

## 4. Shared Explorer contract

`shared/command.ts` defines a strict, versioned query containing:

- disease concepts, descendant behavior, and full diagnosis-assertion states;
- phenotype concepts and boolean intent;
- every roadmap signal mode;
- population, geography, facility, time, comparison, quality/provenance, and privacy
  facets;
- target projection, registry version, stable normalized fingerprint, and deterministic
  readable rendering.

Unknown fields fail validation. Unknown concepts and disease/phenotype kind mismatches are
reported rather than silently ignored.

Current API:

- `GET /api/v1/explorer/concepts`
- `POST /api/v1/explorer/resolve`
- `POST /api/v1/explorer/validate`
- `POST /api/v1/explorer/preview`
- `POST /api/v1/explorer/query`

The query endpoint currently executes only in non-production environments and only for
supported aggregate disease-burden/new-diagnosis and symptom-activity predicates over
canonical projections. Population joins,
geospatial/PostGIS queries, baselines, advanced phenotype boolean logic, and
restricted-facility projections return explicit `unavailable` decisions.

The planner:

- never returns patient membership;
- refuses patient resolution;
- applies configurable small-cell suppression (`ATLAS_SMALL_CELL_MINIMUM`, default 11);
- includes an authorization-scope fingerprint in addition to the query fingerprint;
- distinguishes no matching records, suppressed values, unsupported facets, and baseline
  unavailability;
- never converts an unavailable expected/observed value into zero.

## 5. Event-backed commands and projections

Supported synthetic commands:

- `POST /api/v1/command/facilities`
- `POST /api/v1/command/patients`
- `POST /api/v1/command/encounters`
- `POST /api/v1/command/observations`
- `POST /api/v1/command/diagnosis-assertions`
- `POST /api/v1/command/cases`
- `POST /api/v1/command/signals`
- `POST /api/v1/command/investigations`
- `POST /api/v1/command/investigations/:id/transitions`
- `POST /api/v1/command/actions`
- `POST /api/v1/command/actions/:id/transitions`
- `POST /api/v1/saved-views`
- `POST /api/v1/subscriptions`

Writes validate structured data, patient/investigation scope, purpose of use, consent, and
semantic idempotency. Aggregate creation requires stream sequence zero; lifecycle
transitions use an explicit transition matrix and compare-and-set expected stream sequence,
so concurrent stale commands fail with a conflict instead of forking state. They append an
immutable domain event, put metadata only on the transactional outbox, and return `202`
with `projectionStatus: pending`.

`atlas-command-clinical-core-v1` processes events by a database-assigned monotonic global
event position under a transaction advisory lock. Event append also uses a bounded global
transaction lock so an uncommitted lower identity position cannot be skipped by a
later-committing transaction. It applies projection writes and advances its checkpoint in
one transaction. Aggregate stream sequence prevents stale events from replacing newer
state. Unknown non-Command events are safely ignored; an unknown `atlas.command.*` event
fails the batch rather than being silently discarded. This serialization is a correctness
boundary for the foundation, not the final high-throughput event-bus design.

Read endpoints:

- `GET /api/v1/command/status`
- `GET /api/v1/command/facilities`
- `GET /api/v1/command/patients/:id`
- `GET /api/v1/command/patients/:patientId/cases/:caseId`
- `GET /api/v1/command/investigations`
- `GET /api/v1/command/investigations/:id`
- `GET /api/v1/command/actions`
- `GET /api/v1/saved-views`
- `GET /api/v1/subscriptions`

## 6. Clinical truth guards

- A model-inferred diagnosis cannot use a confirmed assertion state.
- Confirmed infectious outbreak creation is unavailable until the governed human-review
  transition exists; the detection endpoint cannot assert it.
- Signal observed and expected values are paired with explicit availability.
- Derived differences require both observed and expected values and are recomputed by the
  server rather than trusted from the client.
- Signal time windows must have positive duration.
- Patient demographics are coarse structured bands; the synthetic endpoint has no
  name, exact date of birth, MRN, address, or direct identifier field.
- Action assignment records actor, reason, target, due time, evidence, and result; it
  performs no external side effect.
- Saved views and subscriptions reuse the exact validated Explorer query.

## 7. Verification

`npm run test:command` is dependency-free in CI and proves:

- required hierarchy, descendant, synonym, original-phrase, and ambiguity behavior;
- absence of invented terminology codes;
- deterministic event replay;
- ordered investigation/action transitions;
- explicit unavailable signal metrics;
- rejection of synthetic projections in production;
- RLS/schema/synthetic constraints in migration 0003;
- default-off command activation, export/federation/evaluation exclusions;
- small-cell and unavailable-baseline safeguards.

`npm run test:command:contracts` is dependency-backed and proves stable Explorer
fingerprints plus diagnosis, signal-count, outbreak-claim, terminal-outcome, and action
target invariants. The package graph is now lockfile-backed, the TypeScript target is
ES2022, and the full `npm run check` is a blocking CI job. The local scratch checkout
lacks several unchanged frontend/server files, so the complete result must be confirmed
by CI against the full PR checkout.

## 8. Remaining activation blockers

- PostgreSQL migration, RLS, concurrency, projector, crash, and replay integration tests;
- parallel rebuild/swap tooling and legacy Case parity reports;
- connector inbox/deduplication and synthetic multi-facility fixtures;
- real identity-link service and approved consent/legal-basis policy;
- licensed terminology mappings;
- PostGIS Location, region, tiling, and privacy tests;
- production identity-provider and operational readiness;
- complete clinical/expertise/knowledge ontology;
- green remote evidence for the newly blocking full repository typecheck, plus browser,
  accessibility, load, security, DR, and degraded-mode suites.

Until those gates pass, this foundation proves architecture and synthetic workflow
behavior only. It does not authorize real patient data or production clinical decisions.

## 9. Merge boundary

Wave 1 may merge and Wave 2 may begin when the exact PR head has green offline safety
proofs, command-contract proofs, the full repository TypeScript check, the production
build, and the machine-enforced Atlas capability-preservation contract.

Merging this foundation does not activate a clinical workflow. Canonical writes remain
default-off and synthetic-only, production rejects synthetic projections, the starter
terminology remains `draft`, and every blocker in section 8 remains a hard prerequisite
for the feature that depends on it. Early Wave 2 must close connector inbox/deduplication,
legacy parity/rebuild, and PostGIS prerequisites before enabling ingest or map slices.
Production identity, approved PHI processors, licensed terminology, and the complete
assurance matrix remain release gates and may not be represented as live.
