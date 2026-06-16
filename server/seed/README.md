# Atlas cold-start seeding (Workstream 0a)

Solves the corpus cold-start: without seed data, the point-of-care sync-read channel
(`/api/ddx/generate`, `searchCasesByVector`) returns nothing on day one and the
Co-Pilot⟷Atlas loop looks dead. This module pre-seeds the `cases` corpus with
**commercially-licensed** reference/teaching cases through Atlas's *existing*
`POST /api/sourcer/import` path — no endpoint or schema change required.

## Design

```
source dataset ──(loader)──► SeedAdapter ──► normalizeCase() ──► POST /api/sourcer/import
                              (per source)    │  license gate          (existing endpoint:
                                              │  + id + field map        addCase → lazy embed
                                              ▼                          → ontology enrich)
                                          ImportCase
```

- **`license.ts`** — the single gate. Only `CC0 / CC-BY / CC-BY-SA / US-public-domain / HPO`
  are admitted. `assertCommercialUse()` **throws** on NonCommercial/DUA/proprietary
  sources so restricted data can never leak into the production index.
- **`types.ts`** — neutral `SeedCase` intermediate + the `ImportCase` shape that mirrors
  the import endpoint's fields exactly.
- **`normalize.ts`** — license enforcement, deterministic namespaced ids (idempotent
  re-runs — the endpoint skips existing ids), `SeedCase → ImportCase`, batching (≤50).
- **`sources/ddxplus.ts`** — first adapter (pure/offline-testable).
- **`seedAtlas.ts`** — loader that normalizes + POSTs batches to a running Atlas.
- **`verify.seed.ts`** — offline proof (no DB, no network, no `node_modules`).

## Verify the pipeline (offline, runs anywhere)

```bash
node --experimental-strip-types server/seed/verify.seed.ts
# → ALL SEED CHECKS PASSED
```

## Approved cold-start sources (commercial-OK)

| Source | License | Adapter | Notes |
|---|---|---|---|
| **DDXPlus** | CC BY 4.0 | `sources/ddxplus.ts` ✅ | ~1.3M synthetic; presentation→differential→dx; zero PHI |
| **MultiCaRe** | CC BY 4.0 | _todo_ | ~96K pre-structured real PMC case reports |
| **PMC OA `oa_comm`** | CC0/CC-BY/-SA | _todo_ | scale corpus; filter to JATS case-reports; **`oa_comm` only** |
| **Orphanet + HPO + MONDO/DO spine** | CC-BY / CC0 / HPO | _todo_ | one frequency-weighted disease→phenotype reference case per rare disease |
| **ClinicalTrials.gov / CDC NNDSS** | US public domain | _todo_ | condition→outcome + regional prevalence prior |

**Excluded from the production index** (benchmark-only, in a separate store): MIMIC
(PhysioNet DUA), PMC-Patients (NC), WHO/DON & ECDC (NC), BMJ Case Reports, OMIM
descriptive text (paid; MIM *numbers* via MONDO xref are fine).

## Run a real seed (needs running Atlas + dataset files)

1. Stand up Atlas (`DATABASE_URL`, pgvector, `VOYAGE_API_KEY` for embeddings).
2. Download the dataset (e.g. DDXPlus release + `release_evidences.json` /
   `release_conditions.json`). For DDXPlus use `sources/ddxplusLoader.ts`:
   `ddxplusFromRows(rows, evidencesJson, conditionsJson)` — pass CSV rows parsed
   with any CSV lib (it handles the Python-literal list cells). Confirm header
   names against the release you pulled.
3. Run:
   ```bash
   ATLAS_BASE_URL=http://localhost:5000 \
     node --experimental-strip-types server/seed/<your-loader>.ts
   ```
   Embeddings populate via the existing lazy job; ontology (ICD-10/Orphanet/OMIM/
   SNOMED fields) auto-enriches. Then confirm a sample presentation through
   `/api/ddx/generate` returns non-empty grounding.

## Deferred

- Persisted per-row `license` column on `cases` (today the gate is enforced at load
  time). Add alongside the trajectory columns in Phase 2.
- Source loaders for the _todo_ adapters above.
