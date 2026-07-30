# Atlas Command Wave 3 — Longitudinal and Enterprise Intelligence

## Status

This checkpoint is the final integrated implementation wave in the three-wave
Atlas Command plan. It is additive, default-off, synthetic-only, and
production-blocked.

It does not activate:

- real patient data;
- real connector transport;
- external notifications;
- federation transport;
- research export;
- EHR/ePCR/public-health write-back;
- production model use.

Those capabilities require the owner-controlled decisions and evidence listed
in the governing gap ledger. A successful synthetic proof never changes an
activation gate.

## What this checkpoint proves

Wave 3 adds one governed, continuous synthetic workflow:

1. create versioned personalized baselines from verified, complete synthetic
   observations;
2. detect abrupt change, slow drift, increased variability, repeated episodes,
   and failure to return to baseline;
3. emit an explainable `PatientReviewSignal` without a diagnosis, treatment
   recommendation, or calibrated confidence claim;
4. expose heart-failure, stroke, multiple-sclerosis, and dementia review
   modules in the Patients workspace;
5. require an authorized human disposition and reason;
6. display verified synthetic facility-capacity and transfer state;
7. expose explicitly contract-only sandboxes across clinical, operational,
   public-health, environmental, One Health, and knowledge sources, and schedule
   bounded connector recovery without contacting a remote system;
8. apply federated small-cell and independent-organization suppression locally;
9. create a reproducible, expiring, privacy-review-required cohort request that
   cannot export data;
10. register an offline, outcome-label-gated model that cannot be promoted to
    production;
11. run preview → approve → commit → confirm → reconcile through an in-process
    synthetic adapter that performs no network I/O;
12. delete and deterministically replay the Wave 3 projections from immutable
    events.

## Longitudinal contract

### Baselines

`shared/longitudinal-enterprise.ts` defines the baseline contract:

- versioned `median_mad` method;
- observation code and unit identity;
- lookback and as-of time;
- minimum eligible sample count;
- independent-source count;
- first and last eligible observations;
- deterministic input fingerprint;
- explicit unavailable state and limitations.

Only complete observations with a verified source are eligible. A baseline with
too few observations, no source, or zero measurable variability remains
unavailable. An unavailable baseline cannot emit a review signal.

### Change evidence

The synthetic detector emits mathematical review evidence for:

- abrupt change;
- slow drift;
- increased variability;
- repeated episodes;
- failure to return to the configured baseline band.

Every evidence record includes:

- observation code;
- observed value;
- baseline median and median absolute deviation;
- robust deviation where available;
- review window;
- supporting observation IDs;
- plain-language explanation;
- limitations.

The method does not infer etiology, severity, deterioration, diagnosis, or a
treatment plan. Thresholds are synthetic validation policy, not clinical
reference ranges.

### Disease modules

The shared registry provides review-question and input-definition foundations
for:

| Module | Initial observation domains |
|---|---|
| Heart failure | Weight, edema, BNP/NT-proBNP, heart rate, blood pressure, renal response, dyspnea, activity |
| Stroke | Focal symptoms, blood pressure, AF burden, anticoagulant adherence, TIA episodes, function |
| Multiple sclerosis | Neurologic findings, relapse, imaging, adherence, infection, disability, fatigue, mobility |
| Dementia | Cognition, function, medication change, falls, delirium, sleep, behavior, caregiver observations |

The definitions are `draft_requires_clinical_governance` and
`productionEligible: false`. They intentionally contain no production
thresholds.

## Event and projection model

Wave 3 uses event namespaces that do not collide with the Wave 2 projector:

- `atlas.longitudinal.*`
- `atlas.enterprise.*`
- `atlas.governance.*`

The Wave 3 projector has its own tenant/environment checkpoint:

`atlas-command-longitudinal-enterprise-v1`

Projected streams include:

- patient baseline computed;
- patient review signal detected/reviewed;
- capacity observed;
- transfer recorded;
- connector recovery scheduled;
- external action previewed/transitioned;
- federation peer sandbox registered;
- research cohort requested;
- governed model registered.

Stream identity, initial sequence, transition sequence, current projection
version, legal lifecycle transition, synthetic environment, and production
eligibility are checked before projection.

The administration replay route deletes only Wave 3 synthetic projections for
the authenticated tenant/environment, clears only the Wave 3 checkpoint, and
replays immutable events. Wave 1 and Wave 2 state is untouched.

## Database foundation

Migration `0005_atlas_command_longitudinal_enterprise.sql` adds:

- `disease_monitoring_modules`
- `patient_baselines`
- `patient_monitoring_enrollments`
- `patient_review_signals`
- `patient_review_signal_reviews`
- `connector_recovery_attempts`
- `facility_capacity_snapshots`
- `transfer_episodes`
- `signal_lineage`
- `investigation_lineage`
- `federation_peers`
- `federation_query_receipts`
- `federation_corrections`
- `external_action_transactions`
- `research_cohort_requests`
- `research_dataset_artifacts`
- `governance_datasets`
- `governance_models`
- `governance_evaluation_runs`
- `operational_metrics`
- `disaster_recovery_rehearsals`

All 21 tables:

- contain tenant and data-environment scope;
- enable and force row-level security;
- receive the common deployment-scope policy;
- preserve provenance;
- constrain synthetic records to non-production environments;
- make production/export/model eligibility false by default.

The migration is checksummed and applied after Wave 2.

## API

| Method and route | Permission boundary | External effect |
|---|---|---|
| `GET /api/v1/command/wave3/status` | `atlas:read` | None |
| `POST /api/v1/command/wave3/scenarios/longitudinal-enterprise/install` | `administration:manage` | Synthetic events only |
| `GET /api/v1/command/wave3/patient-review-signals` | `patient:read` for treatment/operations | None |
| `POST /api/v1/command/wave3/patient-review-signals/:id/reviews` | `patient:write` for treatment/operations | Synthetic event only |
| `GET /api/v1/command/wave3/patients/:id/verified-summary` | Scoped `patient:read` and consent | None |
| `GET /api/v1/command/wave3/patient-self/verified-summary` | Patient-only, self-scoped `patient:read`, patient-access purpose, and consent | None |
| `GET /api/v1/command/wave3/enterprise-overview` | `facility:read` for operations/public health | None |
| `GET /api/v1/command/wave3/governance-overview` | `administration:manage` | None |
| `GET /api/v1/command/wave3/research-governance-overview` | `explorer:read` for research | None |
| `GET /api/v1/command/wave3/privacy-governance-overview` | `audit:read` for privacy/operations | None |
| `POST /api/v1/command/wave3/external-actions/:id/transitions` | `action:write` | In-process synthetic adapter only |
| `POST /api/v1/command/wave3/federation/privacy-preview` | `federation:read` | Local suppression only |
| `POST /api/v1/command/wave3/research/cohorts/preview` | `explorer:read` for research | Validation only; no materialization/export |
| `POST /api/v1/command/wave3/projections/rebuild` | `administration:manage` | Synthetic projection replay only |

Every route inherits signed identity/synthetic development identity, role,
purpose, resource scope, consent evaluation, rate limit, and mandatory security
audit from the existing `/api` boundary.

The patient-access projection intentionally returns:

- verified baseline summaries;
- no unreviewed review-signal list;
- no hypotheses;
- no speculative diagnoses.

## User experience

The existing Command shell and every Wave 2 view remain available.

Wave 3 adds:

- role-derived navigation and guarded deep links;
- a Patients longitudinal review queue with baseline evidence,
  contradictions, data-quality limitations, and human dispositions;
- the existing authorized affected-patient membership view beneath the new
  longitudinal view;
- an Operations view for capacity, transfers, truthful connector health,
  sandboxes, and recovery;
- an Administration view for activation gates, federation suppression,
  research governance, model governance, and the no-network action lifecycle.

The global environment banner and production-blocked language remain.

## Assurance

### Dependency-backed proof

`server/command/verify.wave3.ts` verifies:

- eligibility and deterministic baseline fingerprints;
- explicit unavailable baselines;
- all five implemented change patterns;
- diagnostic/confidence/production boundaries;
- all four disease-module definitions;
- patient-review and external-action state machines;
- bounded connector backoff;
- federated privacy suppression;
- role navigation;
- production-model schema rejection;
- the complete synthetic scenario;
- migration checksum, table inventory, forced-RLS policy presence, and
  production/export/model default gates;
- absence of external network calls in the Wave 3 service and projector;
- patient projection exclusion of speculative review signals.

`scripts/verify-wave3-ui.mjs` adds a dependency-free UI contract for explicit
button types, role-derived navigation/deep-link denial, responsive Wave 3
layouts, truthful guarded/degraded states, longitudinal explanation fields,
connector activation language, and the patient speculation boundary. It is not
a substitute for the still-required automated and manual WCAG 2.2 AA evidence.

### PostgreSQL proof

`scripts/verify-wave3-postgis.mjs` runs the migration twice and verifies:

- idempotency;
- all 21 tables;
- forced RLS on every table;
- required indexes;
- same-tenant visibility;
- cross-tenant insert denial using a non-superuser/non-`BYPASSRLS` role;
- rejection of synthetic records in production;
- rejection of an unapproved production model.

CI runs:

- offline syntax/proof gates;
- Wave 2 and Wave 3 contract proofs;
- full TypeScript checking;
- production build;
- Wave 2 PostGIS integration;
- Wave 3 PostgreSQL/RLS/gate integration.

## Production activation gates

The following remain owner-blocked and are not simulated:

- production IdP and organization/tenant provisioning;
- approved patient identity linkage and consent policy;
- production malware/PHI processors;
- licensed terminology and source data;
- real FHIR/HL7/NEMSIS/lab/remote-monitoring credentials and contracts;
- public-health jurisdictions and recipients;
- clinician credential verification;
- clinical review, thresholds, retrospective evaluation, calibration, subgroup
  performance, and acceptable alert burden for every disease module;
- federation agreements, mutual service identity, correction/retraction
  propagation, and privacy evaluation;
- research governance/IRB/data-access committee and export retention;
- connector-specific write-back approval, recipient verification,
  separation-of-duty, rollback, and external receipt reconciliation;
- production backup/restore, load, accessibility, security, chaos, and rollout
  evidence.

Until those gates are recorded in the ledger:

- `ATLAS_CANONICAL_WRITE` remains synthetic-only;
- every real transport remains disabled;
- every cohort/export/model promotion remains ineligible;
- every patient-review signal remains review-only and non-diagnostic.
