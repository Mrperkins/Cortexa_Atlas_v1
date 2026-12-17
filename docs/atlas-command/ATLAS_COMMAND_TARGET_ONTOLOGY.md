# Atlas Command Target Ontology

**Baseline:** `main@ca187bf239b2373133fdce4b87bf5c352f7d5217`  
**Status:** Normative logical model; physical schemas may evolve without weakening these invariants.

## 1. Purpose

Atlas Command needs a shared clinical and operational language that can represent:

- a patient over time;
- multiple encounters and source systems;
- raw, normalized, inferred, disputed, corrected, and confirmed clinical information;
- disease and symptom hierarchies;
- population signals and clusters;
- investigations, evidence, decisions, actions, and outcomes;
- clinician identity and evidence-backed expertise;
- organizations, facilities, locations, consent, access, and connector state;
- knowledge, studies, guidelines, and governed model output.

The ontology must support patient care review, population intelligence, mystery-case collaboration, operational command, research, and federation without collapsing their permissions or certainty states.

## 2. Core invariants

1. **Original values are immutable.** Normalization creates a linked representation; it never overwrites source wording.
2. **Unknown stays unknown.** Null/missingness has an explicit reason and must not be replaced by an estimate.
3. **Assertion is not fact.** Suspected, inferred, confirmed, excluded, and entered-in-error statements remain distinct.
4. **Source and derivation are visible.** Every imported or derived assertion links to provenance.
5. **Tenant and environment are mandatory.** No canonical row/event exists without both.
6. **Corrections supersede.** The original is retained; corrections/retractions are new events/assertions.
7. **Authorization is contextual.** Access depends on actor, organization, purpose, consent, object, relationship, location, and time.
8. **Events are append-only.** Projections may be rebuilt from a versioned event history.
9. **Clinical and population scope are distinct.** Aggregation never silently grants access to members.
10. **Model output is typed as model output.** It cannot populate confirmed clinical fields directly.
11. **Identifiers are opaque.** No PHI is encoded in IDs, URLs, logs, topics, or cache keys.
12. **Time and geography preserve precision.** Approximate values are not presented as exact.

## 3. Common context envelope

Every first-class object and event includes or inherits:

| Field | Meaning |
|---|---|
| `id` | Stable opaque identifier |
| `tenant_id` | Owning/processing tenant |
| `data_environment` | `demo`, `synthetic_validation`, `development`, `staging`, or `production` |
| `schema_version` | Object/event schema version |
| `created_at` / `updated_at` | System lifecycle times; events are not updated |
| `created_by_actor_id` | Human/service/system actor |
| `source_id` | Immediate DataSource or derived-source record |
| `provenance_id` | Field/assertion derivation and lineage |
| `verification_status` | Trust/review state |
| `data_quality_status` | Completeness/quality state |
| `sensitivity` | Data classification |
| `policy_tags` | Purpose/use/export/training restrictions |
| `correlation_id` | Cross-object/request/workflow correlation |

Objects with patient/population data also include access scope references and retention policy.

## 4. Controlled vocabularies

### 4.1 Data environment

- `demo`
- `synthetic_validation`
- `development`
- `staging`
- `production`

### 4.2 Verification status

- `unverified`
- `source_attested`
- `system_validated`
- `clinician_reviewed`
- `clinician_confirmed`
- `laboratory_confirmed`
- `pathology_confirmed`
- `genetically_confirmed`
- `public_health_verified`
- `disputed`
- `retracted`
- `entered_in_error`

### 4.3 Data-quality status

- `complete`
- `incomplete`
- `stale`
- `conflicting`
- `unverified`
- `provider_confirmed`
- `imported`
- `inferred`
- `unavailable`
- `pending`
- `not_assessed`
- `unable_to_obtain`
- `declined`
- `not_applicable`
- `normal`
- `unknown`

These values describe state, not a scalar score. Optional scored quality includes dimension scores, method, version, and explanation.

### 4.4 Assertion state

- `suspected`
- `working`
- `possible`
- `probable`
- `clinician_confirmed`
- `laboratory_confirmed`
- `pathology_confirmed`
- `genetically_confirmed`
- `historical`
- `resolved`
- `excluded`
- `entered_in_error`

### 4.5 Assertion authorship

- `source_import`
- `patient_reported`
- `caregiver_reported`
- `clinician_authored`
- `laboratory_authored`
- `device_observed`
- `rule_derived`
- `model_inferred`
- `public_health_authored`

### 4.6 Missingness reason

- `not_collected`
- `not_available_from_source`
- `not_applicable`
- `unknown`
- `withheld`
- `declined`
- `unable_to_obtain`
- `redacted`
- `suppressed_for_privacy`
- `pending`
- `source_error`

### 4.7 Geographic precision

- `exact_authorized_point`
- `facility`
- `address`
- `postal_code`
- `city`
- `county`
- `health_district`
- `state_province`
- `country`
- `region`
- `custom_polygon`
- `unknown`
- `obfuscated`

### 4.8 Temporal precision

- `instant`
- `minute`
- `hour`
- `day`
- `month`
- `year`
- `range`
- `relative_only`
- `estimated`
- `unknown`

## 5. Identity, organization, and policy objects

| Object | Key fields | Important relationships |
|---|---|---|
| `User` | identity-provider subject, status, assurance level | member of Organization; linked to Clinician when applicable |
| `Actor` | human/service/system type, trusted role, authentication context | performs Event/Action/Decision; receives authorization |
| `Organization` | legal/display name, type, jurisdiction, parent | owns Facilities, Connectors, policies, tenant memberships |
| `Tenant` | organization/network boundary, environment settings | owns data, policies, keys, subscriptions |
| `Membership` | user, tenant, roles, scopes, effective period | grants candidate permissions; does not bypass policy |
| `Role` | clinician, specialist, public health, command, researcher, patient, admin, connector | evaluated with attributes/purpose |
| `Policy` | versioned RBAC/ABAC rules, effect, conditions | evaluated for reads/actions/exports/model use |
| `PurposeOfUse` | treatment, operations, public health, research, payment, patient access, etc. | required in access context |
| `ConsentDirective` | subject/scope/status/effective period/directives | permits/denies uses and disclosures |
| `DataUseGrant` | dataset/object scope, recipient, purpose, license, expiry | controls federation/export/training |
| `BreakGlassAccess` | requester, justification, scope, expiry, reviewers | produces audit/notification/review |
| `Credential` | clinician license, certification, board status, issuer, verification | supports identity and expertise claims |

## 6. Clinical objects

| Object | Key fields | Important relationships |
|---|---|---|
| `Patient` | tenant-local identity, demographics, identity-confidence, linkage state | has Encounters, ConsentDirectives, baselines, cohorts |
| `PatientIdentityLink` | source identifier token/hash, match method/confidence, reviewer | links source records without exporting raw identifiers |
| `Encounter` | type, status, class, start/end, facility, service line, source | belongs to Patient; contains clinical events |
| `EpisodeOfCare` | condition/problem scope, start/end/status | groups Encounters |
| `Observation` | code, original/canonical value, units, interpretation, method, status, times | occurs during Encounter; supports/contradicts assertions |
| `SymptomReport` | original wording, normalized phenotype, reporter, onset/course/severity | experienced by Patient; occurs in Encounter |
| `ExaminationFinding` | original and normalized finding, body site, presence, method | supports/contradicts DiagnosisAssertion |
| `LabResult` | analyte, value/range/unit, specimen, method, flags, status | subtype/projection of Observation |
| `VitalSign` | measurement, value/unit, position/device/method | subtype/projection of Observation |
| `Image` | modality, study/series identifiers, approved derivative, metadata | acquired in Encounter; reviewed by Contributor |
| `Waveform` | type, duration/sample metadata, approved derivative | acquired from Device/Encounter |
| `Document` | type, title, source, approved derivative, extraction state | yields observations/assertions/knowledge |
| `MedicationStatement` | drug concept, status, dose/route/frequency, source | patient medication context |
| `MedicationAdministration` | drug, dose/route/rate, start/stop, actor/device | occurs during Encounter; may produce Response |
| `Procedure` | concept/code, status, time, performer, body site | occurs during Encounter |
| `Intervention` | clinical/operational intervention, intent, status | linked to Recommendation/Action and Response |
| `Exposure` | substance/vector/place/occupation/travel/contact, period, certainty | overlaps Patient/Cluster/Location |
| `Device` | type/model/identifier class/capability/facility | supplies observations/events; may be adverse-event subject |
| `RiskFactor` | concept, state, evidence, period | modifies patient/cohort context |
| `FunctionalStatus` | domain/scale/value/method/time | longitudinal observation |
| `CaregiverObservation` | reporter relationship, original wording, normalized finding | supports longitudinal review |
| `Outcome` | type, certainty, evidence, time, state | confirms/refutes hypothesis; linked to actions/interventions |

Identified source identifiers are held only in approved tenant identity services. Canonical object IDs remain opaque.

## 7. Disease, phenotype, and terminology objects

### 7.1 DiseaseConcept

Required fields:

| Field | Meaning |
|---|---|
| `id` | Atlas stable concept ID |
| `preferred_name` | Display term |
| `definition` | Reviewed definition/source |
| `concept_status` | active, deprecated, retired, draft |
| `organ_system` | One or more normalized domains |
| `disease_family` | Clinical grouping |
| `infectiousness` | infectious, noninfectious, mixed/unknown |
| `course` | acute, chronic, episodic, progressive, mixed/unknown |
| `typical_age_ranges` | Non-exclusive metadata with source |
| `specialties` | Clinical specialty associations |
| `display_metadata` | Filter ordering/icon/color only; never clinical truth |
| `version` | Registry version |

Relationships:

- `parent_of` / `child_of`
- `broader_than` / `narrower_than`
- `related_to`
- `has_typical_phenotype`
- `differential_with`
- `managed_by_specialty`

### 7.2 TerminologyCode

Fields:

- system (`SNOMED_CT`, `ICD_10_CM`, `ICD_11`, `LOINC`, `RxNorm`, `UCUM`, `CPT`, `HCPCS`, `NEMSIS`, `Orphanet`, `OMIM`, `HPO`, local);
- code;
- display;
- system/version/release;
- effective period;
- license/permitted use;
- mapping relationship (`exact`, `narrower`, `broader`, `related`, `unmatched`);
- mapping confidence, method, reviewer.

Code systems are not interchangeable. A billing code does not automatically define a clinical concept.

### 7.3 Synonym and abbreviation

`ConceptTerm` stores:

- term;
- language/locale;
- type (`synonym`, `abbreviation`, `misspelling`, `lay_term`, `legacy`, `local`);
- context and ambiguity;
- case sensitivity;
- target concept;
- source/version/reviewer.

“MS” must not resolve without context when it could mean multiple concepts. The resolver returns candidates and ambiguity metadata.

### 7.4 PhenotypeConcept

Represents symptoms, signs, functional changes, syndromes, and patient wording. It has the same versioning/term/code mapping principles as DiseaseConcept and may map to HPO/SNOMED/local concepts.

## 8. Diagnosis and hypothesis objects

### 8.1 DiagnosisAssertion

Fields:

- patient and encounter/episode;
- DiseaseConcept;
- original source wording/code;
- assertion state;
- certainty and method;
- author/asserter;
- onset/abatement/effective times;
- verification state;
- provenance;
- evidence links;
- supersedes/retracts/entered-error relationship.

A patient may have multiple concurrent assertions for the same disease from different sources/states. Projections must not flatten them without a documented authority policy.

### 8.2 Hypothesis

Used in investigations and diagnostic huddles:

- concept or free-text hypothesis;
- status (`proposed`, `active`, `deprioritized`, `supported`, `contradicted`, `confirmed`, `excluded`, `inconclusive`);
- author;
- current confidence and confidence history;
- supporting, contradicting, and missing EvidenceClaims;
- consensus/minority-signal state;
- deciding outcome/evidence.

### 8.3 EvidenceClaim

Links an Observation, source, knowledge record, clinician contribution, or derived result to a hypothesis/assertion:

- relationship (`supports`, `contradicts`, `does_not_fit`, `missing`, `neutral`);
- strength/confidence;
- rationale;
- author/method;
- validity/effective period;
- provenance and review.

## 9. Case and knowledge objects

| Object | Purpose |
|---|---|
| `Case` | Governed diagnostic/problem-solving capsule linked to a Patient when authorized or de-identified case subject |
| `CaseCapsule` | Versioned projection of story, timeline, positives, negatives, tests, considered/excluded diagnoses, treatment response, exposure/family context, unresolved question |
| `KnowledgeRecord` | Literature/guideline/teaching metadata with content/review/use state |
| `MetadataOnlyRecord` | Bibliographic record excluded from patient matching and clinical learning |
| `Study` | Research publication/protocol/results metadata |
| `Guideline` | Versioned recommendation source, jurisdiction, population, status |
| `TeachingRecord` | Outcome-confirmed case approved for education |
| `SimilarityMatch` | Query target, candidate, method/version, component scores, permitted explanation |

SimilarityMatch is a derived result with an expiry/as-of time; it is not a permanent clinical truth.

## 10. Signal and cluster objects

### 10.1 Signal

Signal types:

- `symptom_anomaly`
- `disease_incidence_change`
- `chronic_disease_burden`
- `patient_deterioration`
- `treatment_failure`
- `adverse_drug_event`
- `adverse_device_event`
- `environmental_exposure`
- `healthcare_associated_event`
- `capacity_resource_pressure`
- `confirmed_infectious_outbreak`

Required fields:

- type and lifecycle state;
- subject scope (patient/cohort/population/facility/region);
- observed metric/value and availability;
- expected baseline/value and availability;
- difference/relative change, when valid;
- time window;
- geography and precision;
- affected facilities;
- independent sources and source-dependence assessment;
- earliest/latest observation;
- growth/severity indicators;
- confounders;
- method/model/rule and version;
- confidence/calibration;
- data-quality/limitations;
- reviewer/owner;
- linked investigation;
- transition history.

### 10.2 Cluster

A Cluster groups members based on a declared method. It is not automatically an outbreak.

Fields:

- cluster type;
- member references or protected cohort reference;
- member count and suppression state;
- grouping dimensions;
- spatial/temporal boundary;
- method/version;
- similarity/distance metrics;
- independent-source assessment;
- lifecycle;
- split/merge lineage;
- reviewer.

Patient membership is never returned to an aggregate-only user.

### 10.3 Baseline

Fields:

- subject scope;
- metric/concept;
- population definition;
- geography/facility;
- temporal granularity/season;
- source set;
- estimation method/version;
- training/reference period;
- expected value/distribution;
- minimum data/quality;
- exclusions/confounders;
- effective/expiry time.

## 11. Investigation, collaboration, action, and notification objects

| Object | Key fields/behavior |
|---|---|
| `Investigation` | type, title, scope, state, owner, priority, detection summary, permissions, outcome |
| `InvestigationLink` | typed link to patient/case/signal/cluster/facility/exposure/knowledge/investigation |
| `Contribution` | structured type, content, author, scope, hypothesis/evidence link, review state |
| `Huddle` | participants, independent phase, reveal phase, synthesis, disagreement, times |
| `Task` | assignee, requester, target, due/status, completion evidence |
| `Decision` | options, evidence, actor(s), reason, decision time, supersession |
| `Recommendation` | author/model/rule, target, rationale, evidence, limitations, review status |
| `Action` | authorized actor, reason, target, due/status, execution result, external-effect state |
| `Communication` | channel, sender/recipients, purpose, secure content reference, delivery/receipt |
| `Subscription` | versioned filter query/target, cadence, thresholds, quiet hours, escalation |
| `Notification` | triggering event/query, recipient reason, delivery status, dedup/escalation |
| `AfterActionReview` | outcome, timeline, what worked/failed, follow-ups, approved learning use |

External side effects use an outbox transaction and explicit states:

`draft → previewed → approved → queued → sent → acknowledged`

Failure states preserve idempotency/retry evidence and never imply delivery.

## 12. Clinician expertise objects

### 12.1 Clinician

Fields:

- linked User/Actor where applicable;
- verified identity state;
- credentials/licenses and jurisdictions;
- specialty/subspecialty;
- organizations/facilities/care settings;
- languages and geographic expertise;
- consultation preferences/availability;
- conflicts of interest;
- response-time history;
- profile visibility and effective period.

### 12.2 ExpertiseEvidence

Evidence types:

- confirmed treatment history;
- outcome-validated contribution;
- verified diagnostic pivot;
- institutional role;
- publication;
- peer endorsement;
- board certification;
- case-review performance;
- recent experience;
- procedure history.

Fields:

- concept/domain;
- type;
- weight policy/version;
- source/provenance;
- verification;
- recency/effective period;
- outcome link;
- allowed visibility;
- dispute/correction state.

#### Synthetic contribution-usefulness admission (November 23, 2026)

The existing Contribution → Outcome → ExpertiseEvidence relationship now has a versioned synthetic review record (`synthetic_contribution_usefulness_v1`). It retains investigation/outcome/contribution IDs, immutable outcome/contribution source-event IDs, author, independent reviewer, useful/not-useful/uncertain/withdrawn verdict, reason, recorded time and stream version. Corrections and withdrawals append history; prior records are not overwritten.

Its current read model rechecks source versions, confirmed certainty and an active synthetic Actor → Clinician link. `syntheticPrerequisitesMet` describes only these test prerequisites. It is not credential verification, clinical evidence entitlement, a training label, expertise credit, causal impact or clinical-use authorization. No production record or reputation award is created. General source correction/retraction workflows and real credential admission remain separately gated.

#### Derived synthetic outcome expertise (November 24, 2026)

The administration-gated usefulness read adds `syntheticExpertise`, policy `synthetic_reviewed_outcomes_v1`, scoped to the current investigation. Current useful reviews with unchanged attributed sources, confirmed synthetic outcome certainty and an active eligible synthetic clinician link support a read-only score. It reuses the existing outcome-case weight (six points), counts one clinician/outcome once regardless of contribution or replay count, and records outcome, review, contribution and clinician-link event IDs plus actual last-review time. It makes no diagnostic-pivot, causal-impact or real identity claim. Ambiguous current outcome versions cannot contribute. No admitted evidence produces a null score or empty clinician list, not a measured zero; damaged latest review/link ledgers make the calculation unavailable rather than a partial total.

Changed or removed sources, unconfirmed certainty, not-useful/uncertain/withdrawn review, revoked/ineligible link or future review/link time remove eligibility on the next read. Existing events remain append-only. These query-time checks are not an atomic authorization or a historical as-of reconstruction. The calculation creates no `expertise_evidence` row, stored counter, real credit, training label or consultation-routing change; `creditAwarded`, `realReputationCreditAwarded` and `clinicalRoutingAllowed` remain false. Real evidence entitlement, credential admission, general retraction propagation, bias/gaming evaluation and historical score reconciliation remain open.

#### Historical reputation reconciliation dry run (November 24 evening)

Policy `reputation_reconciliation_dry_run_v1` exposes scoped unverified stored legacy totals separately from current source-backed synthetic evidence in Administration. There is no identity crosswalk based on names or equal IDs, no calculated replacement, and no write/backfill. Zero remains a stored unverified zero; malformed totals are unavailable; source outages fail the request. Each section is limited to 200 displayed records with an explicit partial-report marker. This is current evidence comparison, not historical as-of reconstruction, credential verification, clinical usefulness or routing authorization. Missing legacy source/identity lineage remains unresolved.

### 12.3 ClinicianMatch

Derived fields:

- target case/investigation/concept;
- candidate clinician;
- method/version;
- evidence components;
- care-setting/geographic/language/availability fit;
- conflict/permission checks;
- explanation;
- score/calibration;
- expiry.

Popularity and post volume are excluded from clinical-usefulness scoring.

## 13. Location, facility, capacity, and geospatial objects

| Object | Key fields |
|---|---|
| `Location` | PostGIS geometry/geography, precision, source, validation, obfuscation |
| `AdministrativeArea` | country/state/county/city/district boundaries, version |
| `CustomRegion` | tenant-defined polygon, owner, purpose, review |
| `Facility` | organization, type, address/location, capabilities, service area |
| `FacilityCapability` | specialty/lab/imaging/medication/service availability, source, verified time |
| `CapacityObservation` | ED/ICU/bed/transfer/resource metric, window, source, quality |
| `PatientFlowEvent` | origin/destination/service/time/status, authorized aggregation |
| `MapCell` | server-generated aggregate, boundary/resolution/count/suppression/noise metadata |

Coordinates inferred from a country centroid must be represented as country-level geometry/precision, never as a patient/event point.

## 14. Source and connector objects

### 14.1 DataSource

- source organization/system;
- source type;
- canonical URI/instance;
- license and permitted uses;
- jurisdiction/coverage;
- authority/reliability metadata;
- data owner/steward;
- retention and update policy.

### 14.2 ConnectorDefinition

- connector type and version;
- capability manifest;
- supported auth methods;
- source/terminology mappings;
- contract/test-kit version;
- supported synchronization/write-back semantics.

### 14.3 ConnectorInstance

- tenant/organization;
- ConnectorDefinition version;
- configured/authenticated state;
- service identity;
- scopes/capabilities;
- last attempted/successful sync;
- records imported/rejected;
- lag/checkpoint;
- error/degraded/paused/revoked state;
- license/permitted uses;
- coverage/data quality;
- key/version/revocation metadata.

### 14.4 IngestionBatch

- connector/source/checkpoint;
- requested/received/accepted/rejected counts;
- environment;
- start/end;
- mapping/terminology versions;
- errors/quarantine references;
- idempotency key;
- resulting event IDs.

## 15. Provenance and transformation

`ProvenanceRecord` includes:

- source object/version/hash;
- source actor/system;
- acquisition method/time;
- transformations in order;
- software/model/rule versions;
- de-identification/redaction summary;
- human reviewers/approvals;
- verification and data-quality result;
- license/consent/purpose policy decision;
- derived target objects/events.

For uploads, a `QuarantineArtifact` is a restricted transient object with:

- cryptographic hash;
- detected type/signature;
- malware scan result;
- extraction result;
- PHI findings;
- redaction plan/preview;
- reviewer decision;
- derivative reference;
- deletion due time/result.

QuarantineArtifact is never queryable through ordinary clinical/search APIs.

## 16. Event model

### 16.1 Event envelope

Every event contains:

| Field | Requirement |
|---|---|
| `event_id` | Globally unique opaque ID |
| `event_type` | Versioned domain event name |
| `schema_version` | Payload schema version |
| `tenant_id` / `data_environment` | Mandatory hard scope |
| `aggregate_type` / `aggregate_id` | Target entity stream |
| `patient_scope_id` / `population_scope_id` | As applicable; never both by accident |
| `encounter_id` | As applicable |
| `actor_id` / `trusted_role` | Who/what caused it |
| `source_id` | Originating system/data source |
| `occurred_at` | Clinical/business occurrence time |
| `recorded_at` | Source record time |
| `imported_at` | Atlas ingest time |
| `effective_period` | As applicable |
| `location_id` | With precision/policy |
| `provenance_id` | Mandatory for imported/derived events |
| `verification_status` | Event assertion state |
| `confidence` | Optional; method required when present |
| `correlation_id` / `causation_id` | Workflow lineage |
| `idempotency_key` | Required for external ingest/action |
| `supersedes_event_id` | Correction/retraction lineage |
| `payload` | Validated type-specific content |

### 16.2 Initial event types

- `patient.created`
- `patient.identity_linked`
- `patient.identity_corrected`
- `encounter.opened`
- `encounter.closed`
- `observation.recorded`
- `observation.corrected`
- `symptom.reported`
- `diagnosis.proposed`
- `diagnosis.confirmed`
- `diagnosis.excluded`
- `diagnosis.entered_in_error`
- `medication.started`
- `medication.administered`
- `procedure.performed`
- `test.resulted`
- `exposure.recorded`
- `patient_risk.changed`
- `case.created`
- `case.capsule_revised`
- `case.contribution_added`
- `case.outcome_confirmed`
- `signal.detected`
- `signal.reviewed`
- `signal.transitioned`
- `cluster.created`
- `cluster.merged`
- `cluster.split`
- `investigation.opened`
- `investigation.link_added`
- `hypothesis.proposed`
- `evidence.claimed`
- `task.assigned`
- `decision.recorded`
- `action.requested`
- `action.approved`
- `action.completed`
- `outcome.confirmed`
- `consent.changed`
- `connector.sync_completed`
- `connector.health_changed`
- `notification.delivered`
- `correction.entered`

### 16.3 Projection rules

- Projectors are deterministic, versioned, idempotent, and tenant/environment scoped.
- Projection checkpoints include event ID/sequence and projector version.
- Rebuilds run into a parallel projection and compare before swap.
- A projection failure does not mutate the event store.
- Read-model caches include tenant, environment, policy-relevant scope, query version, and as-of time.

## 17. Physical data architecture

### 17.1 PostgreSQL

Use relational tables for identity, policy, canonical objects, state machines, references, and integrity constraints.

### 17.2 PostGIS

Use geometry/geography and spatial indexes for locations, regions, facilities, clusters, custom polygons, aggregation, and tiles.

### 17.3 pgvector

Use vectors only for governed retrieval/relationship suggestions. Vector rows require:

- tenant/environment;
- source/object/version;
- embedding model/version;
- input policy classification;
- created/expiry time;
- permitted uses.

Vector search must apply authorization and environment constraints before candidate disclosure. Approximate-nearest-neighbor search is not an authorization boundary.

### 17.4 JSONB

JSONB is appropriate for versioned event payloads and source-specific extensions, not as a substitute for core relationships, policy scopes, or queryable clinical state.

### 17.5 Row-level security

Use PostgreSQL row-level security or an equivalent proven enforcement layer for tenant isolation. Application checks remain defense in depth. Background jobs use scoped service identities rather than a global bypass.

## 18. Query/read projections

Required projections:

- `patient_current_state`
- `patient_timeline`
- `encounter_summary`
- `case_capsule`
- `case_search`
- `disease_assertion_current`
- `signal_detail`
- `signal_queue`
- `investigation_workspace`
- `action_queue`
- `clinician_expertise`
- `clinician_match`
- `facility_capacity`
- `map_aggregate`
- `connector_health`
- `subscription_delivery`
- `outcome_learning`
- `legacy_case`
- `legacy_alert`

Each projection documents source events, update latency, authorization scope, reconciliation, and rebuild procedure.

## 19. Compatibility mapping from the baseline

| Baseline structure | Canonical target | Migration rule |
|---|---|---|
| `cases` | Case + optional Patient/Encounter + assertions/knowledge | Preserve row ID as external legacy ID; create canonical IDs and mapping |
| `cases.symptoms` | SymptomReport/CaseCapsule original text | Preserve verbatim; normalization is additive |
| `cases.tags` | ConceptTerm/DiseaseConcept/PhenotypeConcept mappings | Do not treat tags as confirmed diagnoses |
| `cases.dx` | DiagnosisAssertion | State inferred only from explicit legacy fields/review; otherwise unknown/working |
| `cases.ontology` | DiseaseConcept mappings + assertion metadata | Preserve original JSON snapshot and enrichment version |
| `cases.timeline` | Domain events/CaseCapsule timeline | Backfill only supported events; ambiguous entries remain legacy timeline items |
| `trajectory_steps` | Canonical events/Trajectory projection | Preserve relative time and Copilot no-PHI contract |
| `alerts` | Signal/Notification compatibility projection | Do not upgrade to verified Signal without source evidence |
| `specialists` | Clinician + legacy reputation projection | Points/tier are legacy display data, not verified ExpertiseEvidence |
| `case_studies` | TeachingRecord/KnowledgeRecord | Add permission/license/review state |
| `similarity_index` | SimilarityMatch/read projection | Add method/model/tenant/environment/as-of metadata |
| `trending_vectors` | Derived aggregate projection | Recompute from authorized canonical queries; label method/window |
| denial engine input/output | Recommendation/Assessment domain extension | Preserve pure engine; add policy/data/version/outcome governance |

Backfill must not manufacture patients, encounters, exact times, coordinates, confirmation, or provenance that the legacy record does not contain.

## 20. Minimum ontology acceptance tests

1. A suspected MS assertion, confirmed MS assertion, and excluded MS assertion remain separately queryable.
2. “Heart attack,” “acute MI,” “myocardial infarction,” NSTEMI, and STEMI resolve without collapsing clinically distinct subtypes.
3. Original symptom wording survives normalization and correction.
4. Two tenants can use the same source identifier without cross-linking.
5. Demo and production objects cannot join, search, export, subscribe, or embed together.
6. Aggregate access does not disclose patient membership.
7. A corrected lab result preserves and supersedes the original.
8. Replaying the same idempotent ingest batch creates no duplicate clinical events.
9. Rebuilding projections from events produces the same current state.
10. A model-inferred diagnosis cannot satisfy a confirmed-diagnosis filter.
11. A country-level location cannot render as an exact point.
12. A metadata-only article cannot enter patient-level similarity retrieval.
13. Consent revocation changes access/export/training eligibility without deleting required audit history.
14. A connector shown as healthy has a recent successful health/sync record.
15. The legacy Case API returns equivalent supported content from canonical projections during migration.


## 21. Physical-world draft contracts and context preflight (November 25, 2026)

The bounded WORLD-01 implementation is `shared/world-evidence.ts`, version `world_evidence_v1`. These are strict draft contracts, not new persisted tables, live feeds, geospatial joins or clinical authorization. Existing canonical objects/events remain authoritative. WORLD-02 migrations/RLS and WORLD-03 correction projections are still gated.

The envelope carries opaque ID, tenant/environment, schema/contract version, creation actor/time, provenance/correlation, data quality, sensitivity/policy/retention reference, source record/version/hash/upstream statement, source-rights metadata, separate evidence and verification state, event/publication/ingestion/expiry times, spatial support/precision/boundary/coverage, supersession reference and explicit limitations. Source rights metadata is not itself evidence of a signed agreement or actual publisher access. Unknowns remain null/unknown; no source independence is inferred from citation count.

| Draft object | Versioned payload and boundary |
| --- | --- |
| ServiceArea | Region membership and boundary reference/version; no patient coordinates |
| Hazard | Category, syndrome concept references and clinical review reference; no treatment recommendation |
| IndustrialAsset | Power plant/data center/refinery/chemical/transport inventory, permits and separate release evidence; permit/proximity never dose or causation |
| EnvironmentalObservation | Parameter/value/unit/method/basis; measured/preliminary observations and modeled fields remain distinct; future targets require forecast artifacts |
| VectorObservation | Taxon, habitat/presence/abundance/pathogen evidence, integer count/effort; habitat/presence never infection, modeled suitability never detection |
| PopulationSeries | Metric/units/population/reporting period/optional denominator; unknown denominator/value is not zero local case mix |
| ForecastArtifact | Target/issue/valid period, model/version, point/interval/units and input evidence; forecast state survives source verification |
| ExposureContext | Case/place/residence/travel/occupation/contact window and evidence references; assertion stays context_for_review, no measured dose/confirmed cause |
| BriefingCard | Service area/topic/evidence references and context/hypothesis/forecast claim state; forecast cards retain forecast state |
| Briefing | Service area/as-of/card references; no automatic observation or clinical confirmation |

`assessWorldEvidence` checks draft structure and tenant/environment, requested use/region/window/as-of fit, missingness, quality, expiry and rights metadata. It rejects invalid unit/time/evidence combinations. Case context requires the requested case ID. Linked briefs/cards/forecasts/exposures remain excluded with `linked_evidence_not_resolved` until their references/entitlements and actual source content are resolved by later work. `usableAsContext` reports this preflight only; `clinicalUseAllowed` is always false. There is no clinical entailment, diagnosis, exposure pathway/dose, source independence, geospatial containment or lawfulness determination.

The read-only `GET /api/v1/command/world-evidence-preview` uses the existing administration permission/purpose middleware plus a domain synthetic-principal/environment/admin/purpose guard. It generates ten fictional fixtures, never queries a database or a publisher, sets no-store, and cannot run in staging/production. The Administration panel decodes the strict response, hides failed/loading data, retains zero vs unknown and labels all output synthetic/nonclinical. No source ingestion job/health/cursor is created.

Technical prerequisite split: BASE-01.world_contract_baseline inspects/tests existing source/runtime/request-envelope and verification vocabulary compatibility solely for this draft-contract slice. BASE-01's full ledger acceptance and WORLD-01's original dependency remain unchanged. The four existing code verification values are retained without mapping source_verified/clinician_verified to confirmed diagnosis or changing the target ontology's broader controlled vocabulary. Full WORLD-01 graph/action/reference mapping, source entitlement/clinical/geospatial acceptance and downstream migrations stay open.

### Bounded synthetic world draft persistence — November27

The existing event-store foundation can retain fixed server-generated world fixture snapshots through `atlas.world.synthetic_fixture_snapshot.saved.v1`, stream `world_fixture_snapshot:SYN-WORLD-DRAFT`. This is a default-off synthetic administration ledger, not WORLD-02 projection tables, real-source ingestion, entitlement resolution or clinical admission. Read-time preflight assesses stored timestamps; links remain unresolved. No production migration/activation or original WORLD-01/02/03 dependency/acceptance change. See the November27 noon run evidence.

Verified prerequisite evidence:150688dc2e5e8e912cd66d1a3c6cb3842a1ec218 / CI46047841788; fixed saved window is retained while freshness/availability uses trusted read time. Actual API authentication/permission and disposable checked SQL replay/rollback/RLS/corrupt-latest tests pass; full WORLD-02/03 and source/clinical acceptance remain open.

### Pinned world reference audit prerequisite — November27 afternoon

`GET /api/v1/command/world-drafts/references` binds an administration audit to a saved synthetic snapshot event ID/sequence. Structural world edges retain the snapshot and target source version/hash. Mutable source/region/case registry matches are unversioned and cannot admit rights or clinical evidence. Synthetic deidentified canonical-case metadata is separately policy/source filtered; patient-linked objects are excluded. Registry changes after the fixture cut point cannot reconstruct historical rights. Missing immutable manifests/boundaries/case pins, geometry, clinical entitlement and entailment remain unresolved; clinical/source admission alwaysfalse. No full WORLD-01/02/03/04 acceptance or clinical linked-object exclusion is changed. See the afternoon checkpoint for actual tests and rollback.

Reference-audit prerequisite verified at742d70f / CI46074925169 with actual SQL read consistency across registry correction and synthetic deidentified-case exclusion of patient payloads; this does not pin immutable manifests/boundaries/cases or admit source rights. Next BASE-01.source_manifest_version_baseline retains original dependencies.

### Unreviewed source-manifest declarations — November27 evening

Source declarations record proposed endpoint/auth/cadence/coverage/evidence/parser/publisher/record-field/retention/use metadata as immutable source-scoped event versions. The existing mutable DataSource row is bound by a watermark and configuration fingerprint, not treated as a license grant. Declaration/withdrawal actions are synthetic administration only and default-off; source/clinical/live-fetch admission remainsfalse. World references expose declaration event/version/hash independently of actual source rights or raw publisher evidence, and current withdrawal/drift/mismatch cannot fall back to an older matching declaration. No real adapter/job dispatch, SOURCE rights approval, WORLD-02 schema/spatial/source-uniqueness acceptance or patient/clinical authorization follows. See evening evidence for actual tests and rollback.

Source declaration prerequisite verified atdffbbb2 / CI46097974808 with actual transaction/registry lock, source-removal withdrawal and read-time declaration drift/unknown semantics. Authentication/evidence kind may remain unknown. Immutable declaration pins do not establish an approved publisher manifest or source-record normalization; next BASE-01.source_normalization_policy_baseline retains original dependencies.


### Declaration-locked normalization prerequisite (November 28)

Synthetic air fixture previews bind declaration event/hash, parser/publisher version, external record identity, event/publication/server-ingestion times, units, evidence kind, region/precision and requested use. Explicit mismatch/drift/duplicate/stale/missing rejection is separate from rights admission or persistence. Declaration reference matching requires necessary evidence/coverage/parser/mapping semantics; it does not prove entailment, geometry, independence or Place-to-patient eligibility. Source/live/clinical admission stays blocked; no full WORLD/INGEST acceptance or physical migration.


### Synthetic normalization receipt (November28)

Immutable nonclinical receipts bind declaration/parser/raw fixture/result/request/actor hashes and normalization/rejection through checked event/outbox storage. Historical retry preserves original ingestion time/result; current declaration eligibility is separate from saved success. Correction/withdrawal cannot erase history or approve publication. Fixture review fit is not rights, entailment, geometry, exposure or patient eligibility. No operational source checkpoint/live feed implied.


### Durable source fixture job (November28)

Source job transitions retain declaration/parser target, actor/request/state fingerprints, DB-clock lease owner/token/fence/expiry, bounded attempt/backoff/dead-letter state and last immutable receipt checkpoint. Receipt and completion checkpoint commit together; failure/expiry cannot silently advance cursor. This event-backed job is synthetic/nonclinical and does not grant rights or operational source freshness. Legacy clinical connector inbox remains separate; real public raw/versioned inbox/retention/cadence/admission remain original INGEST/WORLD requirements.


### Versioned fixture source inbox — November28 evening

A nonclinical metadata-only inbox namespace binds each batch to the exact immutable normalization receipt event/sequence/result hash and source declaration/hash. Per-record publisher release and external record version remain distinct. Identical version/content attempts do not create independent records; same-version conflict quarantines the version and descendants. Corrections require exact prior version and compatible event/publication time; incompatible lineage invalidates the old current value. Retraction is an immutable null-value tombstone, not measured zero. Declared retention must be metadata_only before worker queuing; no raw publisher body is retained or arbitrary input accepted. Receipt, inbox and worker checkpoint are one transaction; old job histories retain optional inbox pins without default/hash mutation. Read-time source/retention/declaration/staleness and hash/receipt integrity failures cannot reuse an old current value. Bounded replay fails unavailable instead of returning a truncated current view.

This is BASE-01.source_raw_inbox_policy_baseline, verified at0d402449ea14fe31a8dd91b24e11931f1c0dacb0 / CI46215270779 with actual checked SQL/auth HTTP/SSR; not WORLD/INGEST full acceptance, operational publisher health, true source independence, patient evidence/clinical entitlement or production activation. Existing clinical inbox/projector remain separate. Exact source-to-world provenance, correction invalidation in dependent Place/case evidence, rights-approved real adapters/raw retention, spatial/clinical fit and every original gate remain open.


### Source-derived current world observation view — November29

A read-only repeatable-snapshot administration view maps actual saved fixture inbox environmental metadata into the existing WorldRecord contract. It binds exact inbox version/event, source external record/version/raw hash/parser/publisher, receipt event/sequence and source declaration event/hash. Original ingestion actor/time survive another reader's request. Zero remains0; correction supersedes the prior observation ID. Retraction, quarantine, stale/withdrawn/superseded source, requested-region/time/use mismatch or invalid receipt metadata cannot retain a current derived value; frozen inbox-version mismatch conflicts. Shared complete receipt-row validation includes actual sequence=request.expectedReceiptSequence+1. No physical DDL/backfill/history mutation.

The view is synthetic/unverified/rights-unknown, unavailable as context, nonclinical and nonpersisted. Exact IDs/declared county support do not establish geometry, source rights/independence, patient exposure, source-span entailment, rare-disease relevance or clinical eligibility. Case-context use is a metadata filter, not a patient link. Real world ledger/projection persistence, source approvals and full Place-to-case/rare acceptance remain under original WORLD/INGEST/PLACE/RARE dependencies. BASE-01.source_world_correction_policy_baseline verified atfd3c4b780770dbfee171c7fb6a475e7fca8756ce / CI46271399128; audit repair is included without a separate capability credit. Rollback removes new read surfaces while retaining strict validation and immutable source histories.


### Immutable source-world snapshots and pinned reference inspection — November29

The source-world snapshot event stores exact saved-inbox-derived records/pins with actor/request/result seals; immutable history and current source fit remain separate. The new read-only source-world reference audit requires exact snapshot event/sequence/result hash/record identity before minimal registry inspection. Current source invalidation denies current region/case metadata; case-context use and policy are required before synthetic deidentified case SQL. Patient-linked cases and private title/capsule/diagnosis data are excluded. Case projection/source-event metadata must have been available at the source snapshot cut; a later correction is unavailable, never retroactively reconstructed.

Region identifiers are unversioned boundary metadata. Source pins and synthetic case projection versions do not establish actual source rights, source-span entailment, geometry containment, exposure pathway/dose, patient linkage or rare-disease relevance. All clinical/source/patient admission flags remainfalse. No clinical objects are created or existing flows replaced; original WORLD/INGEST/PLACE/RARE dependencies and full acceptance retained. BASE-01.source_world_reference_integration_baseline verified at1e9ee7878f2ceb705ee6f0ec6cc830aee8415ce9 / CI46315760458 pending independent review. Rollback removes new read modules/route/UI and retains immutable source histories/currentness validation.


### Versioned synthetic Place evidence composition — November29 evening

`atlas.world.place_fixture_draft.saved.v1` retains server-composed observation cards over exact current source-world snapshot/record pins, one requested region/use/window, optional eligible synthetic deidentified-case metadata, and actor/request/result seals. Inputs cannot supply measurements or clinical claims. Duplicate/conflicting evidence, wrong scope/window, unavailable case/source/region or stale version denies composition. Atomic event/outbox/CAS and source/region/case row locks preserve capture; exact replay retains original bytes after source changes.

Read-time dependency revalidation separates saved history from current fixture fit. Source correction/retraction/withdrawal/removal/new snapshot, staleness or case/region changes exclude current cards; malformed latest/history fails unavailable rather than selecting an older version. Region IDs remain unversioned boundary metadata; case projection references remain synthetic deidentified metadata. No source-span entailment, geographic containment, patient exposure/dose, source independence, rare diagnosis, source-rights or clinical/patient admission is inferred. Existing clinical/canonical workflows remain unchanged and all original WORLD/PLACE/RARE/INGEST dependencies/acceptance apply.

BASE-01.place_evidence_composition_baseline verified at943fb860b7180e5872c698d760bedd7acaaeb578 / CI46338974737 pending independent review. Existing checked event/outbox storage reused without physicalDDL/backfill; rollback removes new compose/read/UI/writes while retaining immutable evidence history. This is not the accepted clinician Place→case→investigation→outcome journey.


### Place evidence support diagnostics — November30 morning

Read-only exact saved-Place event/sequence/result assessment derives measurement kind/value/unit and normalized payload field pointers from actual saved cards, plus publication/ingestion/event/request-window/capture-fit booleans. These are structured fixture metadata pointers, not publisher-text spans or entailment. Source-backed clinical cards still require licensed content support and temporal/geographic fit. Source/case invalidation excludes current evidence; no patient exposure link is created.

Bounded scoped PostGIS diagnostics hash current region registry geometry/metadata and expose CRS/type/validity/empty/size; unusable geometry cannot establish containment. Current geometry explicitly unversioned, immutableBoundaryPin:null even with matching timestamps. Source authority, immutable boundaries, containment and publisher entailment remain original WORLD/PLACE/RARE/INGEST requirements. Source/patient/clinical flagsfalse. No DDL/backfill/writes; rollback removes new read surfaces while retaining histories and source-empty Place history visibility repair.

Implemented39794f21ae1cffcf58458701de50fc7a755bc107; local behavioral/authHTTP/SSR/typecheck/safety/loaderbuild passed. CI46437418220 attempts1/2 failed before steps, checkedPostGIS NOTexecuted/no verified credit. Exact evidence and recovery owners: runs/2026-11-30-morning-engineering-place-evidence.md.


### Immutable synthetic region boundary capture — November30 afternoon

Synthetic boundary capture stores exact server-read bounded valid EPSG4326 EWKB and registry source/region metadata in append-only event/outbox with scope/actor/request/shape hashes. Authority remains unreviewed_registry_declaration. Read APIs expose immutable version/event/hash/size/time metadata only; current registry hash match is technical currentness, not authority or geographic containment. Same-timestamp shape changes invalidate current binding, while original snapshot/replay/history survive correction/deletion. Invalid/empty/oversize registry preserves historical versions without a current fingerprint; corrupt history/SQL outages fail unavailable. No patient or clinical admission follows.

Existing Place drafts remain unbound to these new versions; next technical split must bind new captures explicitly and preserve legacy semantics before promoting a Place boundary link. Original WORLD/PLACE/RARE/INGEST/rights/entailment/geometry/patient dependencies remain. Existing checked event/outbox DDL reused; no physical migration/backfill. Rollback removes new read/capture/panel but retains immutable evidence/events and earlier Place behavior. Local actual PostGIS/HTTP/SSR tests pass; required exact-headCI/review pending, no parent acceptance.


### November30 boundary-pinned synthetic Place payload v2

A new optional strict boundaryPin(eventId,positive sequence,boundaryHash) selects exact immutable unreviewed region capture metadata for new synthetic Place payloadv2. Saved request/result hash seals the version metadata; a correction/new capture/deletion/scope change invalidates current cards while retaining immutable history. V1body/hash/replay remain compatible and explicitly boundary-unbound. Shared DTOs expose metadata only, never rawEWKB. New UI requires current pin and preserves original retrybody/key. This is not licensed geographic authority/containment, source claim entailment, patient exposure, rare-disease exclusion or clinical admission. Existing immutable event/outbox DDL reused; rollback disables v2writes/UI but retains compatible decoder/currentness/history.


## December 1 structured claim-span technical prerequisite

The synthetic Place inspection can assess a bounded structured observation claim against a separately hashed server-authored fixture document and UTF-16 code-unit span. The document hash is canonical JSON SHA-256 over `{text}` and is explicitly distinct from the source raw-snapshot hash. Document/source pins, exact quote and valid Unicode boundaries are necessary but not sufficient: parameter, measured value/unit, evidence kind, event time and administrative region must match; publication and requested-window fit are separately checked.

Supported-fixture, contradicted, unavailable and ineligible remain distinct. Metadata-only content, unsupported prose/instructions, changed version/hash/span, future publication, denied retention/use or retraction cannot establish supported evidence. Denied/retracted content is omitted. The preview is read-only and uses the existing source/Place correction/currentness and authorization path. It is neither a raw publisher snapshot nor natural-language entailment, geographic containment, source-rights approval, patient exposure or rare-disease diagnosis evidence. All clinical/source/patient admission remains false. Original EvidenceClaim and source/clinical acceptance criteria are unchanged; no parallel clinical evidence authority is created.


## December 1 retained synthetic claim-content prerequisite

The existing immutable domain-event/outbox store can retain exact server-authored structured fixture documents/spans with tenant/environment/organization/actor, Place/source-version pins, request/content hashes and source-derived validity deadline. Captures and operator withdrawals are append-only. Receipts never return text; history returns metadata only. Retained text is independently revalidated against current Place, source, use, case, region/boundary and expiry before return. Source correction/retraction/declaration withdrawal or permission change hides the current body without rewriting its original event. A malformed latest event cannot fall back to earlier content.

Only the exact known synthetic document grammar is accepted; caller text/URLs or publisher text cannot be relabeled as fixtures. This is a technical retention prerequisite under the original Document/EvidenceClaim/Briefing objects, not a second clinical authority. Publisher raw content, redistribution/legal grants, object-store retention/deletion, source independence, patient exposure and rare-case clinical entailment remain unaccepted. Operator withdrawal is not a legal approval/regrant. Public publisher imports remain zero and clinical/source/patient admission remains false. No physical DDL or historical backfill is needed; rollback disables the new workflow while retaining the version decoder, immutable records and strict currentness.

Retained-content write time comes from the database after the global append lock, and refreshes again after mutable source/region/case locks. Default reads establish their repeatable snapshot with a database-clock statement. A contender's request-start time must not classify a newer committed head as future/corrupt; expected-version conflicts remain distinct from poisoned history. Missing clock data fails closed. Explicit deterministic test time is not a route parameter.


## December 1 separate public-adapter job prerequisite

`public_source_probe_jobs` and immutable `public_source_probe_receipts` are separate nonclinical infrastructure, not synthetic domain events or canonical patient/world publication. The fixed versioned NWS Texas alert adapter classifies source messages as **reported** and retains bounded metadata/hashes only. Exact raw-body SHA-256, parser/manifest pins, CAP identifier/reference chains and rejected row indices survive attempts; no publisher narrative is stored. Identical versions are duplicates, conflicting same IDs quarantine, and missing/empty/invalid/conditional-unchanged remain distinct. An active-alert snapshot omission is not a retraction or absence of hazards. Update/Cancel metadata references are preserved; downstream correction/retraction/Place/case publication remains separate required work.

A scoped expiring deployment-owner admission record, independent decision/terms snapshot references and default-off dispatch flag precede any SQL/network write. An unreviewed source manifest/request cannot grant rights. This initial live path is development-only under existing synthetic administration identity restrictions; it cannot accept PHI, staging/production or patient joins. No admission is configured by this implementation. A configured assertion is not a verified legal/clinical approval. Recorded test transports are immutable receipt metadata explicitly marked recorded_fixture, never live/public imports.

Durable SQL job versions serialize enqueue/claim and bind request key/actor/expected version, with database-clock due/expiry, lease token/fence, bounded attempts/retry/dead letter and atomic receipt/checkpoint finalization after current admission and lease revalidation. Conditional checkpoints bind exact immutable successful receipt metadata; rejected/drift/rate-limit/timeout attempts cannot advance them. A reclaimed or revoked owner cannot publish a receipt. Organization is part of forced RLS and explicit predicates. The supported administration API executes bounded steps; a production scheduler/service identity, admitted deployment, reviewed source terms and operational cadence evidence remain required. UI refresh does not poll a publisher.

Checked additive migration0010 creates only these new tables/indexes/policies and immutable receipt trigger. No historical backfill or existing clinical-event rewrite. Rollback disables dispatch/routes/UI while retaining tables/receipts/checksum history; no destructive down migration or security dependency reversal. Original BASE/WORLD/INGEST/PLACE/RARE acceptance and production gates remain unchanged.


### Nonclinical public-probe operator control (December 2)

PublicProbeControl is an immutable scoped operator receipt, separate from source observations, source approval and clinical events. It records retirement reason, actor/request/version, prior and target external-admission hashes, prior checkpoint/probe receipt references, incremented fence and preserved next dispatch deadline. An active lease cannot be retired. Expired claims get a conservative interval after lease expiry, including claims created before persisted cadence was implemented.

A current independently configured development admission is required even to retire obsolete jobs. Only metadata for an old-admission job is exposed; old source counts/content/checkpoint bodies are withheld. Retirement clears conditional checkpoint bindings, performs no network request and cannot grant source rights. Current-admission enqueue remains subject to the preserved deadline and must use a new request key. Immutable probe/control history is retained; no patient/world/Place/case publication or parser upgrade is inferred.

### December 2: retained public parser versions
Public metadata message identity now retains sender/identifier/sent references under current v2 manifest. Original v1 identifiers-only receipts/checkpoints remain immutable historical evidence, never current-dispatch admission. Scoped operator controls record prior/target known parser/manifest metadata when known; unknown prior version stays null. These are unreviewed source reports, not independent cases, patient exposure, applied retractions or confirmed outcomes.

### December2evening: public message reference resolution
A PublicMessageLineage view links current-admission reported Update/Cancel identities to exact successful v2 immutable receipt/record pins. Direct identity matching is distinct from source independence, validated correction, current warning, exposure and confirmed outcome. Missing/conflicting/non-earlier references remain explicit unknowns; bounded-history overflow withholds the graph. No source-world, Place, patient or case correction is applied by this read-only view.


### December3: complete metadata revision preview
PublicRevisionPreview derives bounded connected reference components from current-admission immutable v3 metadata receipts. Exact sender/identifier/original-sent/hash identities carry root/member/terminal receipt/transport pins. Resolved means complete unambiguous recorded ancestry only; competing terminals, missing/conflicting/non-earlier references, unsupported Alert references, cycles and post-Cancel revisions withhold the affected component. Unrelated components stay separate. Late ancestry can resolve incomplete previews; no receipt is changed. Empty/304/partial snapshots withdraw nothing. Current-warning status, source independence, clinical entailment and applied source-world/Place/case corrections are not inferred. Patient links/clinical use remain false.


### December3: reported structured history within existing CaseCapsule
The optional case_history_v1 extension retains report-level present/absent/unknown findings, onset age, exact/day/month/year/unknown source time precision, lifetime residence/travel/occupation/exposure/family/medication/intervention episodes, measured/unknown/not-performed values/units and original report text/source references. Comparison bounds are internal only, never substituted for reported precision. Zero is a value; unassessed is not negative. Conflicting reports can coexist under distinct IDs without automatic harmonization.

Existing case.opened.v1/JSONB persistence is reused; no second patient object or destructive migration. Known v1 is validated before projection; old opaque connector fields/unknown versions stay uninterpreted and immutable. The synthetic deidentified inspector checks exact source-event/projection/history equality, excludes patient-linked/foreign objects and withholds unsupported/invalid state. No terminology/license/UCUM normalization, source authority, clinical validation, spatial exposure, diagnostic exclusion or World/Place/public-source correction is implied. Original RARE/WORLD/Place acceptance remains open.


December3evening CaseCapsule correction prerequisite: append-only case.history_revised.v1 within existing case stream, exact prior event/sequence/history hash, actor/scope/request binding and current projection read. Replaces only versioned structuredHistory, preserving original event/report and other capsule fields. Reports are not clinical confirmation; historical place context is not exposure. Historical information-time reconstruction remains separate pending work. No new physical DDL/clinical activation; exact execution is in the dated evening JSON.


December4 CaseCapsule recorded-history prerequisite: same immutable case opening/revision stream, complete bounded exact versions and current-head binding, shared prior-case tenant/organization/environment/synthetic/deidentified/patient guard. API/UI returns structured reports and version metadata only; recording timestamps are not information-time availability (informationTimeEstablished=false, asOf rejected). No automatic source authority, exposure, diagnosis, DDL/backfill or clinical activation. See CASE_HISTORY_RECORDED_VERSIONS.md and dated morning evidence; all original requirements remain.


December4noon case-history observation receipt: a separate immutable non-command event records the complete bounded chain visible to one repeatable-read database observer, actor/scope/request pins and database observation time. Reopening validates immutable prefix plus current case eligibility and patient exclusion. It preserves typed report wording/unknowns without copying unrelated narrative. Observed-transaction time is not a global commit/source-availability cutoff; arbitrary asOf and original information-time/Place/rare clinical acceptance remain open. No new DDL/production activation; see CASE_HISTORY_OBSERVATION_RECEIPTS.md.


December4afternoon reported-history/Place fit: read-only present comparison binds exact current case-history event/sequence/hash and selected lifetime episode to current pinned Place/source evidence. Original reported dates/precision remain; comparison is certain/possible/disjoint/unknown metadata overlap. Reference equality is not containment/exposure/authority/clinical relevance; different geography cannot exclude inherited/imported rare disease. Source/case correction/retraction/scope/patient mismatch withholds output. No DDL/asOf/clinical activation. Original parent criteria preserved; see CASE_PLACE_EPISODE_FIT.md.


December4 corrected-history reference recovery: current_metadata_only caseReference may carry an optional historyHash only for a validated current corrected-history event. Exact event/sequence/body hash and synthetic deidentified/nonpatient scope are checked; recorded/update metadata must strictly predate a new source capture. Older opening DTOs/immutable hash inputs remain unchanged. New source-world/Place captures can bind corrected history; prior captures never gain retrospective eligibility. No source authority, exposure, clinical relevance or global asOf guarantee is established. No DDL or clinical activation; see CASE_HISTORY_REFERENCE_RECOVERY.md.


December4 witnessed history / current Place comparison: an optional observed-history receipt pin selects the exact witnessed case episode while Place/source eligibility is evaluated currently. Response retains receipt hash, observation/capture times and explicit observed_history_compared_with_current_place basis. sourceAvailabilityAtObservationEstablished=false. This is not a joint historical evidence snapshot or arbitrary global information-time cutoff. Existing current-case outputs, source/patient/scope guards and clinical flags remain unchanged. See OBSERVED_HISTORY_PLACE_CONTEXT.md.


December5 joint observed context: an immutable actor/scope-bound CasePlaceObservation seals the exact current case episode and source/Place comparison visible in one repeatable-read snapshot, with database observedAt, request/context/observation hashes and metadata-only outbox. Existing current comparison GET stays read-only; canonical capture has a separate internal write transaction path. Reopen checks current case chain/eligibility and source/Place dependencies, withholds content on change while preserving receipt identity/time. This is not arbitrary global asOf, publisher/source authority, historical patient entitlement, exposure or clinical relevance. No DDL or activation; see JOINT_CASE_PLACE_OBSERVATIONS.md.


### Investigation case and Place context inspection — December5

Existing Investigation and in_scope case links support read-only inspection of the requesting actor's immutable joint case/Place observation. Parent event/version/stream head, canonical opening scope/link and current case/source policy remain mandatory. The result is context_only_unreviewed and cannot attach evidence, support a hypothesis, award outcome credit or grant patient/clinical access. This is a query over existing entities, not a parallel Investigation or new evidence-confirmation type. See INVESTIGATION_CASE_PLACE_INSPECTION.md.


### Saved unreviewed investigation context references — December5

An actor-owned metadata reference binds existing Investigation, its canonical in_scope case link and an immutable joint case/Place receipt. Existing event-log save/withdraw events retain IDs/hashes/original observation time without source/case content. Current parent/case/source eligibility is resolved on read; withdrawal cannot be replayed into active content. It is not a parallel Investigation, medical projection, EvidenceClaim confirmation, hypothesis support or outcome credit. See INVESTIGATION_CONTEXT_REFERENCES.md.

### Saved context reference discovery — December5 evening

Discovery is a bounded actor-owned current-policy query over existing metadata reference streams for a canonical linked case. It creates no new entity, source/case copy, clinical review, hypothesis support or outcome credit. Current canonical parent and complete case-history eligibility precede scanning; each reference reopens through current receipt/source policy. Keyset pages are not a historical snapshot; withdrawal retains metadata with content hidden.


## Additive logical metadata — December 6 context disposition
Versioned actor-owned unreviewed ContextDisposition links one existing saved context-reference/hash/save-event to current Investigation revision and a structured retain/exclude/clear decision. It is a nonprojecting immutable event-log stream, not clinical Evidence, confirmed Outcome or hypothesis support. Current parent/source/case policy controls visibility; reassessment/withdrawal/retraction suppress old decisions. No physical DDL/backfill; retain decoders/history on rollback. See CONTEXT_DISPOSITIONS.md.


## Additive operator read-model — December7
PublicProbeHealth v1 is current-admission operational journal metadata, not EnvironmentalObservation, clinical Evidence, actual source coverage or source-freshness certification. It binds overview clock/current job/canonical receipt and reports attempt age, immutable journal outcome/transport totals and dispatch budget separately. History overflow withholds partial counts. Derive from checked0010/0011; no new physical DDL/backfill/hash rewrite. See PUBLIC_PROBE_OPERATIONAL_HEALTH.md.


## Additive reported-presentation read-model — December7
InvestigationCasePresentation v1 links current canonical Investigation/in_scope Case to its current recorded structured-history version. ReportedInventory preserves original source/time, known negatives/unknown/zero, recorded lifetime categories and raw-label state variation. It creates no ClinicalClaim, confirmed contradiction/diagnosis, independent evidence or outcome credit; missing is not absent. Read-only over existing checked history; no physical DDL/backfill/hash rewrite. See INVESTIGATION_CASE_PRESENTATION.md.


## Additive case-history origin metadata — December9
CaseHistoryOrigin v1 binds the current recorded case version/hash, actor/scope and request hash to an ordinary canonical Investigation opening. It is an audit reference, not a new Investigation entity, ClinicalClaim, source verification or patient link. The normal projector creates the sole in_scope deidentified case relationship; current case/source policy remains authoritative. Existing opening event types/decoders/history are retained without DDL/backfill/hash rewrite. See CASE_INVESTIGATION_START.md.


### Reported case comparison view — December9 technical prerequisite
`synthetic_reported_finding_comparison_v1` is a read-only current snapshot view, not a persisted Case/Cluster/MatchExplanation or clinical assertion. Anchor/candidate event/sequence/history hashes bind full reported-history replay. Literal NFKC/lowercase/whitespace labels only; source report/state/time preserved, duplicate labels ambiguous, absent/unknown/missing distinct.25case-ID window with continuation, within-window ordering only; no global ranking/denominator/source independence/disease or cluster support. Source/Place context and clinical evidence review remain separate. No geography-based rare-disease exclusion or new source/PHI/clinical admission. Original NET-01/RARE-05 dependencies/acceptance unchanged.


### Paired Investigation opening basis — December9 technical prerequisite
`caseComparisonOrigin` adds immutable synthetic unreviewed origin metadata to existing Investigation opened.v1: two exact recorded case pins, authenticated actor/scope/request hash and literal comparison keys. Existing native caseIds scope and normal two in_scope links are reused. Current eligibility and recorded basis remain separate; replay after corrected reports never rewrites the opening or confirms current overlap. Source independence is unassessed; no cluster/common cause/hypothesis support/outcome/clinical/patient admission. No new persisted entity/physical migration or canonical event/hash/parser rewrite. Full NET-01/NET-02/RARE-05 acceptance and all regional/rare/source/clinical gates remain unchanged.
