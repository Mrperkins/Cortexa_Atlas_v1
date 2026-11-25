# Co-Pilot ⟷ Atlas integration — follow-up TODO

Items that need your environment, credentials, or a decision — i.e. things that
couldn't be verifiably completed in the build sandbox (no Docker daemon, no Postgres
server, no Voyage/Anthropic/Epic keys). Everything else (the loop, day-1 bolstering,
SMART core+client, seeding, security flags, CI) is implemented and offline-verified.

## P0 — before this is trustworthy / before any real PHI

- [ ] **Live validation run.** `docker compose up --build` (Atlas repo) then
      `node scripts/e2e-smoke.mjs` → green. Seed a slice and run one real
      trajectory-aware `ddx`. Needs Docker + Postgres/pgvector + `VOYAGE_API_KEY` +
      `AI_INTEGRATIONS_ANTHROPIC_API_KEY`. Capture the on-the-wire payload to confirm de-id.
- [ ] **Formal de-identification review** (HIPAA Safe Harbor or Expert Determination)
      before any identified PHI flows to Atlas/Voyage. `phiSanitizer` is strong on
      MRN/dates but **heuristic on names** — defense-in-depth, not a guarantee.
- [ ] **BAA** with Voyage AI and Anthropic (or self-host embeddings) before PHI.
- [ ] **Set `ATLAS_SESSION_SALT`** to a strong secret in Co-Pilot prod (the default is a
      placeholder; the pseudonymous `session_ref` is only as good as the salt).
- [ ] **Enable Atlas access hardening in prod**: `ATLAS_REQUIRE_AUTH=true`.
      The manual import declared-license minimum is mandatory regardless of the
      legacy `ATLAS_STRICT_LICENSE` value; verified source rights remain a separate
      prerequisite. Consider **per-tenant keys** (the current guard is a
      single shared federation key) and rate limiting.

## P1 — completes the vision

- [ ] **Finish SMART launch.** Wire `services/smartFhir/client.ts`
      (`beginEhrLaunch`/`completeEhrLaunch`) into `services/HL7FHIRService.ts`: persist
      `{codeVerifier,state}` across the redirect, propagate `patient`/`encounter` into
      `FHIRConfig`. Validate against `launch.smarthealthit.org`, then the Epic sandbox
      (`fhir.epic.com`); register the app + redirect URIs. (Pure core + client are done
      and unit-tested; only the live handshake + wiring remain.)
- [ ] **Outcome-capture UX.** Add an explicit "record outcome" action that calls
      `services/atlasSync.submitEncounterOutcome` when a confirmed dx/disposition is
      known. (Intentionally NOT auto-fired on encounter close — see note below.)
      Optional: discharge chart-watcher via `HL7FHIRService` polling.
- [ ] **Matching quality.** Once point-of-care volume exists, implement **Option B**
      (separate `action_embedding` column + `searchCasesByTrajectory` score fusion;
      today it's Option A composite embedding). Build an offline eval harness
      (PMC-Patients — benchmark-only/non-commercial) to measure similar-case quality.

## P2 — breadth

- [ ] **Scoring-engine adoption.** Refactor `components/tools/ScoringTool.tsx` and
      `server/services/ClinicalAlgorithmEngine.js` to consume `services/clinicalScoring`
      (already validated by the 163-test suite). Seed the `clinical_algorithms` table
      from `SCHEMA_REGISTRY`. Add SOFA/RASS/RACE/NIHSS schemas, reconciled with
      ScoringTool's current inline definitions.
- [ ] **Drug availability in the med flow.** Wire `server/services/DrugAvailabilityService.js`
      (shortages/recalls + label-based interactions) into `/api/search-medication` and
      the `drug_safety_cache` table; surface shortage/recall flags in the UI.
- [ ] **Broaden Atlas grounding.** Use `AtlasGroundingPanel`/`useAtlasGrounding` in more
      tools beyond the Differential Diagnosis tool.
- [ ] **Real seed corpora** (Atlas repo): run `server/seed` against the actual DDXPlus
      release (confirm field names), then add MultiCaRe (CC BY) + Orphanet/HPO/MONDO
      spine adapters. Import requires a recognized declared license; populating
      a label does not establish verified per-record/source rights.

## Known issues found in CI (out of scope for this branch)

- [ ] **CortexaV3 e2e** — 3 pre-existing failures unrelated to this branch:
      `agency-dashboard.spec.ts` (element not found) and `case-sharing.spec.ts`
      (status ≠ 200). Root cause visible in CI Postgres logs: `null value in column
      "action_type" of relation "clinical_audit_log" violates not-null constraint`.
      Fix the audit-log insert (non-null `action_type`). The unit/typecheck/test job is green.
- [ ] **Atlas tsc backlog** — `npm run check` fails on pre-existing issues (ES5 target →
      `Set`/`Map` iteration; `Case.labFlag` unknown prop in `storage.ts`; `source`
      string|null vs undefined in `getCaseSample`). The repo builds via esbuild. Fix the
      backlog, then re-add the typecheck job to `.github/workflows/ci.yml`.

## Decisions needed from you

- [ ] Voyage AI vs self-hosted embeddings for PHI.
- [ ] Whether outcomes should ever be captured at EMS handoff, or only confirmed
      receiving-facility outcomes (drives the outcome-capture UX).

## Design note (intentional deviations)

- `submitEncounterOutcome` is **not** auto-fired on encounter close: a confirmed outcome
  is usually known later, and auto-firing would label the resolved corpus with
  unconfirmed diagnoses. It's exposed for an explicit action.
- All Atlas/loop integration is additive and **degrades to a no-op** when `ATLAS_BASE_URL`
  is unset — Co-Pilot runs fully standalone.

## Phase 2 follow-ups — infra / data (deferred, need decisions or runtime)

The denial engine + all client logic are built and verified (offline proofs). These
remaining Phase 2 items need infrastructure, licensed data, or product decisions and
were intentionally not built in-sandbox:

- [ ] **RCM dashboard UI + persistence.** Endpoints exist (`/api/denial/summary`,
      `/api/denial/package`). Needs a denial-review table (+ storage) and an internal-user
      auth model (the federation key is server-to-server, not for a browser) before a real
      dashboard can be shipped/verified.
- [ ] **Real code/payer data.** Replace the illustrative seed (ICD-10 `G93.41`/`J96.01`,
      NEMSIS `eDisposition.01`, seed payer configs) with licensed ICD-10-CM/CPT/NEMSIS
      dictionaries + payer policy feeds (+ BAAs). Engine logic is data-independent.
- [ ] **Learned denial patterns.** Wire denial outcomes into Atlas's existing outcome loop
      so the network learns which documentation gets denied (de-identified, over time).
- [ ] **Live runtime verification.** `/api/denial/*` endpoints are typechecked but not yet
      exercised against a running server + the Co-pilot/Epic clients end-to-end.
