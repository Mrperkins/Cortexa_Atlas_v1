# Atlas Command Disease and Signal Explorer Specification

**Baseline:** `main@ca187bf239b2373133fdce4b87bf5c352f7d5217`  
**Applies to:** Command, Patients, Cases, Signals, Investigations, Network, Knowledge, Operations, analytics, subscriptions, cohorts, and governed exports.

## 1. Objective

Atlas must use one normalized, versioned query language instead of page-specific hard-coded filters.

The Explorer must let a user start with any of:

- a disease or subtype;
- a synonym, abbreviation, or code;
- a symptom, sign, syndrome, or patient phrase;
- a diagnosis/assertion state;
- a signal mode;
- a population;
- a geography/facility;
- a time or comparison period;
- a source, verification, confidence, completeness, or location-quality threshold.

It must preserve the user’s original terms, show how they resolved, expose ambiguity, and render the final query in readable language.

## 2. Query principles

1. Query semantics are evaluated server-side.
2. The normalized query, registry version, policy context, and as-of time are reproducible.
3. The same query means the same thing on every authorized surface.
4. Authorization and privacy constraints are part of query planning, not a UI filter.
5. A confirmed-diagnosis query never includes suspected, inferred, excluded, or entered-error assertions unless explicitly requested.
6. Parent selection includes descendants by default, visibly; users can select exact-only.
7. Original source values remain searchable.
8. Ambiguous abbreviations require selection or an explicit configured context rule.
9. Missing data is not equivalent to negative, normal, or zero.
10. Counts suppressed for privacy are not exposed through totals, exports, tooltips, or comparison arithmetic.

## 3. Disease concept hierarchy

The hierarchy is stored in the versioned DiseaseConcept registry. This seed is required for the initial Atlas Command release and is not an exhaustive clinical terminology.

### 3.1 Cardiovascular

- Ischemic heart disease
  - Coronary artery disease
  - Acute coronary syndrome
    - STEMI
    - NSTEMI
    - Unstable angina
- Heart failure
  - Heart failure with reduced ejection fraction (HFrEF)
  - Heart failure with preserved ejection fraction (HFpEF)
  - Acute decompensated heart failure
- Arrhythmias
  - Atrial fibrillation
  - Ventricular tachycardia
  - Bradyarrhythmias
- Cardiomyopathies
- Valvular disease
- Hypertensive disease
- Aortic disease
- Congenital heart disease
- Pericardial disease
- Myocarditis

### 3.2 Cerebrovascular

- Ischemic stroke
- Hemorrhagic stroke
- Subarachnoid hemorrhage
- Transient ischemic attack
- Cerebral venous sinus thrombosis
- Carotid disease
- Cerebral vasculitis
- Stroke of uncertain cause

### 3.3 Neuroimmune and demyelinating

- Multiple sclerosis
- Neuromyelitis optica spectrum disorder
- MOG-antibody disease
- Acute disseminated encephalomyelitis (ADEM)
- Autoimmune encephalitis
- Transverse myelitis
- Guillain-Barré spectrum

### 3.4 Neurodegenerative and cognitive

- Alzheimer disease
- Vascular dementia
- Lewy body dementia
- Frontotemporal dementia
- Parkinson disease
- Atypical parkinsonism
- ALS and motor-neuron disease
- Huntington disease
- Mild cognitive impairment
- Unspecified progressive cognitive decline

### 3.5 Additional top-level domains

Each domain must support parent/child expansion and later specialty-reviewed subtrees:

- Infectious disease
- Respiratory disease
- Gastrointestinal and hepatic disease
- Renal and genitourinary disease
- Endocrine and metabolic disease
- Hematology
- Oncology
- Autoimmune and rheumatologic disease
- Dermatology
- Musculoskeletal disease
- Maternal and obstetric disease
- Neonatal and pediatric disease
- Mental and behavioral health
- Toxicology
- Environmental and occupational disease
- Rare and genetic disease
- Congenital disease
- Trauma
- Undiagnosed and multisystem disease

### 3.6 Concept behavior

Each disease result shows:

- preferred name;
- breadcrumb;
- synonyms/abbreviations;
- codes and code-system versions;
- child count;
- exact vs include-descendants state;
- infectious/noninfectious and acute/chronic metadata;
- mapped specialties;
- registry version and deprecation notice.

Search must support:

- preferred names;
- synonyms;
- abbreviations;
- common lay terms;
- source/local terms;
- SNOMED CT, ICD-10-CM, ICD-11, Orphanet, OMIM, and approved local codes.

Code mappings are relationship-aware (`exact`, `broader`, `narrower`, `related`) and do not silently equate billing and clinical concepts.

## 4. Symptom and phenotype hierarchy

The initial required searchable phenotype set includes:

- explosive or high-volume diarrhea;
- vomiting;
- acute abdominal pain;
- fever;
- rash;
- encephalopathy;
- new weakness;
- ataxia;
- tremor;
- cognitive decline;
- syncope;
- chest pain;
- dyspnea;
- hypoxia;
- edema;
- weight loss;
- abnormal bleeding;
- jaundice;
- renal decline;
- recurrent unexplained falls;
- treatment-resistant seizure;
- repeated unexplained hypotension.

Each selection may include:

- presence (`present`, `absent`, `unknown`, `not_assessed`);
- onset and duration;
- severity;
- frequency/recurrence;
- course (`improving`, `stable`, `worsening`, `fluctuating`);
- body site/laterality where applicable;
- reporter (`patient`, `caregiver`, `clinician`, `device`, `source_import`);
- verification;
- original wording;
- normalized concept and mapping confidence.

“Pertinent negative” is a recorded absent finding, not an unmentioned symptom.

## 5. Diagnosis-state facet

Allowed selections:

- Suspected
- Working
- Possible
- Probable
- Clinician-confirmed
- Laboratory-confirmed
- Pathology-confirmed
- Genetically confirmed
- Historical
- Resolved
- Excluded
- Entered in error

Default behavior:

- disease searches include active `working`, `possible`, `probable`, and confirmed states only when the surface explicitly asks for broad clinical relevance;
- burden/incidence views default to the reviewed state set configured for that metric;
- patient matching displays state per match;
- `excluded` and `entered_in_error` are never included by default;
- model-inferred records do not satisfy a clinician-confirmed or verified query.

The readable query must name the selected states.

## 6. Signal-mode facet

Allowed modes:

- Total burden
- New diagnoses
- Symptom activity
- Change from expected baseline
- Patient-risk predictions
- Emergency presentations
- Hospital admissions
- ICU admissions
- Mortality
- Complications
- Treatment failure
- Readmission
- Diagnostic delay
- Unresolved cases
- Clinical-trial eligibility
- Specialist availability

Every mode references a versioned metric definition. The UI provides:

- numerator;
- denominator;
- inclusion/exclusion criteria;
- time attribution;
- confirmation requirements;
- source requirements;
- update cadence;
- known limitations.

If Atlas lacks the required inputs, the mode is unavailable or explicitly incomplete; it does not substitute a proxy without disclosure.

## 7. Population facet

Supported fields:

- age/range and age-at-event semantics;
- biological sex;
- pregnancy status/gestational range;
- pediatric/adult;
- race and ethnicity only where authorized, appropriate, defined, and justified;
- comorbidities;
- risk factors;
- medication exposure;
- vaccination status;
- occupation;
- travel;
- environmental exposure;
- social determinants;
- care setting;
- payer/program where permitted.

Rules:

- sensitive attributes require purpose/use authorization;
- unknown is a selectable state;
- pediatric/adult boundaries are explicit in the query;
- derived attributes expose method/source;
- race/ethnicity are not used as biological proxies;
- high-dimensional combinations are subject to stronger privacy protection.

## 8. Geography and facility facet

Supported scopes:

- country;
- state/province;
- county;
- city;
- health district;
- facility;
- service area;
- ZIP/postal-code aggregation;
- custom polygon;
- distance from an exposure;
- authorized patient-level location.

Each geographic condition includes:

- Location/region identifier and boundary version;
- relation (`within`, `intersects`, `distance_from`);
- precision requirement;
- whether approximate locations qualify;
- facility/event/residence/exposure location semantic;
- privacy resolution/minimum zoom.

Country-level records must not be plotted at a fabricated coordinate. They qualify for country aggregates only.

## 9. Time and comparison facet

Supported ranges:

- last hour;
- last 24 hours;
- last 7 days;
- last 30 days;
- quarter;
- year;
- custom period;
- compare with previous period;
- compare with seasonal baseline.

The query specifies which time is used:

- event/observation time;
- encounter arrival/admission time;
- diagnosis assertion time;
- result time;
- recorded time;
- imported time;
- signal detected/reviewed time.

Default is domain-specific and visible. Atlas must not compare imported time in one cohort with clinical occurrence time in another.

Comparison fields include:

- reference type;
- reference window;
- seasonality method;
- geography/facility;
- source set;
- baseline version;
- minimum data and quality;
- absolute/relative/rate metric.

## 10. Data-quality and provenance facet

Supported fields:

- source type;
- source organization;
- connector instance;
- verified/unverified;
- verification type;
- data completeness;
- data-quality state/threshold;
- last updated;
- imported versus directly observed;
- clinician-confirmed versus model-inferred;
- minimum independent sources;
- minimum confidence;
- exact versus approximate location;
- terminology mapping confidence;
- permitted-use/license class;
- data environment;
- human review state.

Independent-source count must use source-lineage/dependence rules. Two feeds republishing the same original report are not two independent sources.

## 11. Normalized query model

Illustrative version-one shape:

```json
{
  "queryVersion": "1.0",
  "registryVersion": "atlas-concepts-2026.1",
  "scope": {
    "subject": "population",
    "purposeOfUse": "healthcare_operations"
  },
  "concepts": {
    "diseases": [
      {
        "conceptId": "atlas:disease:ischemic-stroke",
        "includeDescendants": true,
        "assertionStates": ["probable", "clinician_confirmed"]
      },
      {
        "conceptId": "atlas:disease:tia",
        "includeDescendants": true,
        "assertionStates": ["probable", "clinician_confirmed"]
      }
    ],
    "phenotypes": []
  },
  "signalMode": "emergency_presentations",
  "population": {
    "age": { "min": 40, "unit": "years" },
    "careSettings": ["ems", "emergency_department"]
  },
  "geography": {
    "regionIds": ["atlas:region:dfw"],
    "relation": "within"
  },
  "time": {
    "field": "encounter_start",
    "preset": "last_30_days"
  },
  "comparison": {
    "type": "seasonal_baseline",
    "lookbackYears": 3
  },
  "quality": {
    "minimumIndependentSources": 1,
    "includeModelInferred": false
  },
  "privacy": {
    "requestedResolution": "county"
  }
}
```

The server adds trusted context:

- actor;
- tenant;
- environment;
- roles/attributes;
- purpose;
- consent/policy decision;
- allowed facilities/regions/patients;
- maximum map resolution/export permissions.

Clients cannot widen these values.

## 12. Boolean and cohort semantics

Within a facet:

- multiple disease concepts default to `OR`;
- multiple assertion states default to `OR`;
- a disease group and a population group combine with `AND`;
- phenotype groups support `ANY`, `ALL`, and explicit exclusions;
- exclusion conditions must distinguish absent, excluded, and missing.

Across facets:

`concepts AND population AND geography AND time AND quality AND authorization`

Advanced cohort builder supports nested groups but always shows a readable representation and estimated privacy impact before execution.

## 13. Query lifecycle and APIs

Target API surface:

| Endpoint | Purpose |
|---|---|
| `POST /api/v1/explorer/resolve` | Resolve text/code to concept candidates with ambiguity |
| `POST /api/v1/explorer/validate` | Validate query semantics, availability, policy, privacy |
| `POST /api/v1/explorer/preview` | Return readable query, supported metrics, suppression estimate |
| `POST /api/v1/explorer/query` | Execute authorized query against a named projection |
| `POST /api/v1/explorer/compare` | Execute two governed cohorts with compatible metrics |
| `POST /api/v1/saved-views` | Save a normalized query/version/presentation |
| `POST /api/v1/subscriptions` | Subscribe to a validated query condition |
| `POST /api/v1/cohorts` | Create an approved dynamic/static cohort reference |

All endpoints require:

- authentication;
- tenant/environment context;
- purpose of use;
- idempotency for writes;
- structured audit;
- query cost/timeout limits;
- privacy policy evaluation.

## 14. Readable query renderer

The renderer is deterministic and versioned. It does not use a language model to decide query meaning.

Example:

> Ischemic stroke or transient ischemic attack · adults 40+ · probable or clinician-confirmed · EMS and emergency-department presentations · DFW region · last 30 days by encounter start · compared with 3-year seasonal baseline · model-inferred records excluded

It also displays:

- hidden authorization constraints, phrased as “limited to authorized facilities/regions” without leaking denied scope;
- unknown/unsupported facets;
- concept ambiguity resolved by the user;
- privacy aggregation/suppression;
- registry/as-of version.

## 15. Explorer UX

### 15.1 Global drawer

The drawer includes:

1. search/resolve;
2. selected concepts as breadcrumbs/chips;
3. expandable disease hierarchy;
4. symptom/phenotype builder;
5. diagnosis states;
6. signal mode;
7. population;
8. geography/facility;
9. time/comparison;
10. data quality/provenance;
11. readable query and result availability;
12. Apply, Save, Pin, Compare, Subscribe, Share.

### 15.2 Search behavior

- Debounced, keyboard navigable, screen-reader announced.
- Shows concept type, breadcrumb, synonyms, codes, and ambiguity.
- “MS” returns explicit candidates rather than silently selecting multiple sclerosis.
- A term not in the registry can be searched as original text but is visibly “unmapped.”
- Recently used/pinned filters are user/tenant scoped.

### 15.3 Hierarchy behavior

- Parent selection indicates descendant inclusion.
- Users can deselect descendants.
- The resulting chip says `Cardiovascular (all descendants)` or `Cardiovascular (selected children)`.
- Deprecated concepts resolve to their replacements with an audit-visible mapping.

### 15.4 Compare

Users may compare two cohorts only when:

- metric definitions are compatible;
- time/geography/source semantics are shown;
- each cohort independently passes privacy rules;
- the difference itself passes anti-differencing rules.

### 15.5 Save, share, and subscribe

A SavedView stores:

- name/description;
- owner/team;
- normalized query and hash;
- registry/query versions;
- target visualization/table settings;
- policy/allowed-sharing scope;
- created/as-of time.

Sharing grants access to the query definition, not automatically to its results. The recipient’s current authorization is reevaluated.

A Subscription stores the same normalized query plus:

- trigger condition;
- confidence/minimum-source thresholds;
- cadence (`immediate`, `hourly_digest`, `daily_digest`, `critical_only`);
- assigned-to-me behavior;
- quiet hours;
- escalation chain;
- expiry.

Every notification explains the matching condition and why the recipient was eligible.

## 16. Map query behavior

Map queries return server-side aggregates or authorized patient-level results.

Aggregate cell fields:

- cell/region ID and geometry/tile reference;
- metric and version;
- value or suppressed state;
- denominator/rate where applicable;
- time window;
- source count/quality;
- location precision;
- comparison and uncertainty;
- update time;
- limitations.

Rules:

- no client-side aggregation of raw patient coordinates for broad maps;
- minimum-cell and dominance thresholds;
- minimum zoom and obfuscation;
- consistent suppression across table, map, export, and tooltip;
- anti-differencing protections across adjacent queries;
- country-level data renders as country area/aggregate, not a jittered point.

## 17. Performance and caching

- Queries compile to canonical predicates over versioned projections.
- Common concept ancestry uses closure/materialized-path support.
- PostGIS indexes serve spatial predicates/tiles.
- Time, tenant, environment, concept, assertion-state, facility, and source fields are indexed according to measured plans.
- Cache keys include tenant, environment, actor/policy scope hash, query hash/version, projection version, and as-of time.
- Caches never cross authorization or environment boundaries.
- Expensive cohort/map operations are cancellable and may execute asynchronously with durable job state.

## 18. Privacy and authorization behavior

The planner produces one of:

- `allowed`;
- `allowed_aggregated`;
- `allowed_with_suppression`;
- `denied`;
- `requires_approval`;
- `unavailable`.

Patient membership, exact geography, sensitive attributes, and exports have separate permissions. The planner must prevent:

- small cells;
- differencing attacks;
- drill-through to unauthorized members;
- repeated narrowing that identifies a person;
- inference through map zoom/tooltips;
- sharing a view that broadens access;
- cross-tenant or demo/production joins.

## 19. Data availability and honest empty states

The Explorer distinguishes:

- no matching records;
- matching records suppressed for privacy;
- source not connected;
- source connected but stale/degraded;
- metric unavailable from selected sources;
- permission denied;
- data still processing;
- baseline unavailable;
- concept unmapped;
- query invalid.

It must not show zero when the value is unknown, unavailable, denied, or suppressed.

## 20. Acceptance tests

1. “MS” requires disambiguation and can select multiple sclerosis without including excluded assertions.
2. Selecting Cardiovascular with descendants includes HFrEF/HFpEF but exact-only does not.
3. “Heart attack” resolves to myocardial infarction while preserving STEMI/NSTEMI distinctions.
4. Original phrase “water pouring diarrhea” remains searchable after mapping to high-volume diarrhea.
5. Confirmed MS and excluded MS produce different counts.
6. Unknown pregnancy status is not treated as not pregnant.
7. Country-level location never appears as an exact point.
8. The same SavedView yields a new authorized result for a user with narrower facility scope.
9. A model-inferred record cannot satisfy clinician-confirmed.
10. A stale connector can be excluded by `last updated` quality.
11. Two republished reports from one source lineage count as one independent source.
12. A suppressed map cell cannot be recovered through table totals or cohort comparison.
13. Demo records never appear in a production query.
14. Two cohort comparisons use the same metric/time/source semantics or fail validation.
15. The example stroke/TIA query renders in readable language and reproduces from its stored hash/version.
