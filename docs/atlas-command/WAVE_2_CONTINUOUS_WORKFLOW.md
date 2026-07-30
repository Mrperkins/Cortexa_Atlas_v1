# Atlas Command Wave 2 continuous workflow

Status: **merge candidate; synthetic validation only; production activation blocked**

Base: `main@a09ffb68188cccbc99e822d9a654f413fffe10d8`

Wave 2 turns the inactive canonical foundation into one reproducible Atlas Command
workflow without removing or replacing the archive, DDx, similar-case, literature,
consult, outcome, profile, trajectory, denial-prevention, or legacy surveillance
surfaces.

It is deliberately not a production clinical release. Every new write path and
patient reference in this checkpoint is synthetic, all activation flags are
default-off, staging/production use is rejected, external notification and EHR
write-back do not exist, and no connector is represented as live.

## 1. Continuous synthetic workflow

The governed scenario exercises the central Atlas promise in one sequence:

1. Register three versioned synthetic connector manifests.
2. Ingest 42 synthetic encounters from five synthetic facilities through an
   immutable connector inbox.
3. Deduplicate source events and quarantine conflicting source-event reuse.
4. Project Patient, Encounter, Observation, Facility, and provenance records.
5. Resolve disease, abbreviation, synonym, and phenotype searches through the
   shared concept registry.
6. Render disease-burden or symptom-activity facility aggregates with small-cell
   suppression; no patient coordinates are returned.
7. Compare the 36-hour gastrointestinal activity window with 21 comparable
   synthetic baseline windows.
8. Create a provisional symptom-anomaly signal only when observed, expected,
   source, facility, and deviation gates pass.
9. Open a human-reviewed investigation, inspect authorized synthetic membership,
   record hypotheses and structured independent opinions, and reveal huddle
   contributions through an explicit controlled-reveal event.
10. Rank synthetic clinicians from verified evidence with reasons, excluding
    unavailable or conflicted candidates.
11. Assign an event-backed review action and preserve status, reason, target, due
    time, evidence, and result fields.
12. Record a human-reviewed explanation and certainty. The authenticated actor is
    always the confirmer; a client cannot forge reviewer identity.
13. Transition the linked signal through its legal lifecycle, queue normalized-link
    cold-case candidates for human review, and never write a diagnosis during
    reanalysis.

The initial fixture produces the reviewable statement:

> Acute gastrointestinal syndrome watch: 42 encounters observed versus an
> expected mean of 11 over 36 hours, across five facilities and three synthetic
> sources. Etiology unconfirmed.

It does not assert cholera, an infectious outbreak, death, hospitalization, ICU
use, severity, a real location, or calibrated production confidence.

## 2. Data and migration foundation

`migrations/0004_atlas_command_continuous_workflow.sql` is an additive,
checksummed migration. The production build copies SQL migrations beside the
server artifact and startup fails closed on checksum/history conflicts in
staging or production.

The migration adds:

- PostGIS, reviewed Location and Region geometries, GiST indexes, and geocoding
  review records;
- connector definition, instance, sync-run, and immutable inbox records;
- signal membership and versioned syndromic baseline records;
- parallel projection generations, rows, and active aliases;
- structured investigation contributions, decisions, and outcomes;
- clinicians and verified expertise evidence;
- deduplicated notification deliveries; and
- cold-case reanalysis runs.

Every new table is tenant/environment scoped. Forced row-level security is
enabled for the deployment scope. Synthetic constraints reject synthetic rows in
staging and production.

The `wave2-postgis` CI job applies the migration twice to a real PostGIS 16
service, verifies spatial column types and GiST indexes, verifies forced RLS on
every new table, and proves that a non-superuser role cannot insert a cross-tenant
location.

## 3. Connector truth boundary

A connector health record includes configuration/authentication state, last
attempt/success, imported record count, lag, error state, license, permitted uses,
data quality, and geographic coverage.

The only supplied adapters have `syntheticTestAdapter: true`. Their health
responses always state that no real source is connected. Source-event identity
is unique per connector; an identical repeat is deduplicated, while reuse with a
different payload is counted as a conflict. A partially completed batch is
reported as requiring recovery instead of being mislabeled a successful
duplicate.

Accepted clinical events carry the source connector, original source-event ID,
permitted uses, limitations, event time, recorded time, verification, and
synthetic state. The source payload fingerprint uses a deterministic,
SHA-256-derived 128-bit identifier.

## 4. Signal and map truth boundary

The first method is
`atlas-seasonal-standardized-deviation@1.0`. It is deterministic and reviewable,
but explicitly uncalibrated for production.

Every generated signal includes:

- observed and expected values with availability;
- absolute and relative deviation;
- window start/end;
- facilities and independent-source count;
- earliest/latest observations and growth rate;
- unknown hospitalization, ICU, and mortality fields;
- source-dependence notes;
- method/version;
- confounders and limitations;
- reviewer, verification, and lifecycle; and
- affected synthetic patient/encounter counts.

The map returns reviewed facility aggregate centroids only after the cell meets
the configured minimum. Suppressed cells return neither a count nor a centroid.
A visible cross-facility sum is named as an aggregate cell count, not a unique
patient total.

## 5. Human diagnostic-intelligence network

The investigation workspace preserves independent clinical judgment:

- supporting, contradicting, and missing evidence remain distinct;
- contribution types are structured but retain concise clinical free text;
- independent initial opinions can be hidden until controlled reveal;
- synthesis can preserve dissent contribution IDs;
- clinician matches cite verified evidence, setting, language, availability, and
  conflicts;
- outcome-confirmed cases and diagnostic pivots outweigh publications,
  endorsements, or activity; and
- unverified evidence never makes a clinician eligible.

The fixture’s clinician identities, credentials, experience, availability, and
outcomes are visibly synthetic. Each expertise evidence record points to a real
immutable fixture event rather than an invented event identifier.

## 6. Command application

`/command` is a desktop-first responsive shell with the nine governing domains:

1. Command
2. Investigations
3. Patients
4. Cases
5. Network
6. Signals
7. Knowledge
8. Operations
9. Administration

Implemented Wave 2 views include:

- shared normalized concept resolution and pinned disease/symptom selections;
- command queue;
- aggregate map and synchronized intelligence panel;
- metadata-only canonical event timeline;
- signals and truthful connector operations;
- authorized synthetic affected-patient membership;
- investigation rail, evidence board, controlled-reveal huddle, decisions,
  outcomes, actions, and canonical timeline; and
- explainable clinician network matching.

Existing narrow mobile case/consult/outcome experiences remain available through
their existing routes. The shell does not copy or replace those implementations.
Full role-driven navigation hiding and remaining domain-specific dashboards are
still open work.

## 7. Activation

All of these settings are required to exercise the scenario, and all default to
off:

```text
ATLAS_CANONICAL_WRITE=true
ATLAS_WAVE2_SYNTHETIC_INGEST=true
ATLAS_WAVE2_SIGNAL_PIPELINE=true
ATLAS_COMMAND_MAP=true
ATLAS_WAVE2_PROJECTION_REBUILD=true
```

The runtime must also be `demo`, `synthetic_validation`, or `development`, with
the synthetic principal. Enabling the environment variables does not bypass the
runtime, identity, authorization, RLS, or synthetic constraints.

## 8. Verification

Dependency-free proof:

```text
npm run test:wave2
```

It covers fixture cardinality and time semantics, connector validation and
collision decisions, strong deterministic fingerprints, observed/expected
deviation, unavailable baseline behavior, privacy suppression, signal lifecycle
and outcome paths, expertise ranking, controlled reveal, deterministic replay,
outcome/reanalysis events, migration structure/checksum, truth-copy regression,
and UI safety boundaries.

Database integration proof:

```text
ATLAS_POSTGIS_TEST_DATABASE=true \
DATABASE_URL=postgresql://... \
npm run test:wave2:postgis
```

The complete PR gate also runs all earlier truth/security/governance/upload/
Command proofs, the machine-readable capability contract, full TypeScript
checking, and the production build.

## 9. Deliberate non-claims and next-wave gates

This checkpoint does not claim:

- a real FHIR, HL7, NEMSIS, laboratory, public-health, environmental, or other
  connector;
- production identity-provider, consent/legal policy, credential verification,
  terminology licensing, or real patient identity linkage;
- calibrated/multimethod surveillance or public-health certification;
- external email/SMS/public-health delivery, secure cross-institution messaging,
  or EHR write-back;
- complete custom-polygon tiling, animation, anti-differencing, or every target
  map mode;
- production cluster merge/split, connector crash recovery, or live feed-change
  detection;
- full browser/accessibility/load/security/DR/degraded-mode evidence; or
- longitudinal patient baselines and prediction modules.

Those remain explicit Wave 3/production activation gates. Merging Wave 2
preserves a default-off synthetic validation system; it does not authorize real
clinical use.
