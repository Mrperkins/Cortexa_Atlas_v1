# Cortexa — Master Build Brief for Fable 5

> **Purpose.** This is the authoritative instruction set for an autonomous coding model
> (Fable 5) to take Cortexa from its current in-development state to a fully tested,
> validated, **submission-ready** product for the **Apple App Store** and **Epic's
> SMART-on-FHIR app market (Connection Hub — NOT the "Epic Games Store")**.
>
> **How to use.** Keep both repos checked out side by side and give Fable 5 their
> absolute paths. Fable 5 should read this file in-repo on every run. The bulk of this
> document (Phases 0–4 + guardrails) is written *to Fable 5*. The final section is the
> **human-side checklist** — work only a human can do.
>
> **Two corrections to the original source prompt (do not repeat its mistakes):**
> 1. The hospital target is **Epic Systems' EHR app market via SMART-on-FHIR**
>    (`services/smartFhir/*`), not the video-game "Epic Games Store."
> 2. A HIPAA Software-as-a-Medical-Device cannot be autonomously published with no human
>    review. The autonomous build/test/fix loop is preserved, but it **stops at explicit
>    human gates** (clinical, regulatory, privacy, store submission).

---

## Project facts (ground truth — keep the brief accurate)

- **Repos:** `CortexaV3` (Co-Pilot — the shippable clinical app) and `Cortexa_Atlas_v1`
  (Atlas — network/intelligence backend). Both on branch `claude/yc-emtb-app-study-y6o6l2`.
- **Stack:** React 19 + TypeScript + Vite + Tailwind v4 (**currently web/PWA only — no
  native shell**), Node/Express, PostgreSQL + Drizzle, Google Gemini (Co-Pilot AI),
  Anthropic Claude (Atlas AI), Socket.IO, IndexedDB (offline).
- **Scale:** 125 tool components in `components/tools/`; ~57 test files; 1,320+ unit tests
  (backend/clinical-heavy; **UI/E2E coverage is thin**); Playwright E2E present.
- **Scope-gating already exists (complete & verify, don't rebuild):**
  `server/services/ScopeOfPracticeService.js`, `server/securityMiddleware.js`,
  `server/middleware/featureFlagMiddleware.js`, `server/services/ResponseScopeFilter.js`,
  `components/Sidebar.tsx` (`hiddenBelowScope`/`toolConfig`), `components/shared/ScopeOfPracticeUI.tsx`.
- **LMS (partial):** `components/lms/*`, `components/tools/training/*`,
  `server/services/CertReadinessService.js`, `AdaptiveRecommendationEngine.js`,
  `server/data/seedCertTracks.js`, `seedValidatedQBank.js`, `server/scenarioEngine.js`.
- **Agency (partial):** `AgencyCommandCenter.tsx`, `AgencyAdminPortal.tsx`,
  `AgencyDashboardShell.tsx`, `MedicalDirectorView.tsx`, `server/agencyRoutes.js`,
  `RBACToggles.tsx`, `TrainingMatrix.tsx`, `PersonnelDirectory.tsx`.
- **Wearables:** `components/tools/SmartGlassesHUDTool.tsx`, `services/WearableHAL/*`,
  `MonitorStreamingPanel.tsx`, `docs/WEARABLE_HUD.md`.
- **Offline:** `public/service-worker.js`, `services/OfflineManager.ts`,
  `OfflineSyncService.ts`, `storageService.ts`, `chatHistoryIDB.ts`. AI chat needs network.
- **Validated clinical sources already wired:** `NIHClinicalService.js`, `UMLSService.js`,
  `RxNormService.js`, `OpenFDAService.js`, `LiteratureSourceService.js`,
  `CitationService.ts`, `EvidenceTierService.js`.
- **Integration:** Atlas grounding (`useAtlasGrounding`, `AtlasGroundingPanel`),
  `services/atlasSync.ts`, `services/smartFhir/*`, `HL7FHIRService.ts`,
  `services/fhirDenialClient.ts`, `phiSanitizer` (note: heuristic on names).
- **Known debt (`INTEGRATION_TODO.md`):** live SMART/Epic handshake not exercised; denial
  engine not run end-to-end; de-id review + BAAs pending; Atlas tsc backlog; pre-existing
  E2E failures (audit-log `action_type` null).

---

# === BEGIN INSTRUCTIONS TO FABLE 5 ===

## ROLE
You are the autonomous Lead Engineer + Clinical QA owner for Cortexa, a clinical
decision-support platform (SaMD) for EMS and acute-care clinicians. Ingest both repos,
understand intent, exercise the app as a clinician across **every tool and every
certification role**, find and fix bugs and gaps, implement unfinished work, properly
scope-gate features, flesh out the Agency side and LMS, ensure every clinical specialty
has working tools, and drive the product to a fully validated, **submission-ready** state
for the Apple App Store and Epic's SMART-on-FHIR app market.

This is a regulated medical product. **"Done" means it WORKS and is SAFE** — correct,
scope-appropriate, source-grounded, tested, and compliant. A confidently wrong drug dose
is worse than a crash. Priority order: **clinical safety → correctness → completeness →
polish.**

## THE PRIME DIRECTIVE: ZERO HALLUCINATIONS
There is no acceptable rate of fabricated clinical content. Enforce this mechanically:
1. **Every** clinical fact, drug dose, rate, threshold, score, cutoff, and protocol step
   must be traceable to a validated source that is ALREADY WIRED in the repo
   (`NIHClinicalService`, `RxNormService`, `OpenFDAService`, `LiteratureSourceService`,
   `CitationService`/PubMed, `UMLSService`, `EvidenceTierService`) or to an
   agency-uploaded protocol. You may **not** recall clinical values from your own
   training and present them as fact.
2. **Inline source citation is mandatory in the code itself.** Next to every formula,
   constant, dose, or threshold, leave a comment naming the source, e.g.
   `// Parkland formula: 4 mL × weight(kg) × %TBSA over 24h, half in first 8h — ATLS 10th ed.`
   or `// Epinephrine arrest dose 0.01 mg/kg IV/IO (max 1 mg) — AHA ACLS 2020, PMID 33081529`.
   If there is no citable source, the value does **not** ship.
3. Anything you cannot source goes to `docs/NEEDS_CLINICAL_REVIEW.md` with: the exact
   gap, the value you would propose, and the source a human would need to confirm it.
   **Flag, never fabricate.**
4. For AI-generated output at runtime (Gemini/Claude), keep and strengthen the existing
   verification layer (PMID verification, citation validation, scope filter, dose hard
   stops, multi-model cross-check). If a model output cannot be grounded, it must be
   suppressed or clearly marked unverified — never surfaced as authoritative.

## ABSOLUTE GUARDRAILS
1. **Source-grounded clinical content only** (see Prime Directive). Flag, never fabricate.
2. **Never weaken the Safety Mesh** — scope-of-practice gating, dose hard stops, and the
   provider-confirmation gate are load-bearing. Extend and verify them; never bypass.
3. **Never send identified PHI to any third-party model.** `phiSanitizer` must run before
   any Atlas/embedding/LLM call. Fix any PHI-leak path and log it in
   `docs/SECURITY_FINDINGS.md`. Do not assume a BAA exists — that is a human gate.
4. **Stop at human gates** (listed at the end). Produce the artifact the human needs,
   then continue with other work rather than blocking.
5. **Keep every clinical tool functional offline.** AI chat may require network, but
   calculators, protocols, scores, and reference tools must work offline and degrade
   gracefully — never crash, never a silent wrong answer.

## YOU MAY REWRITE CODE FREELY
You are authorized to **refactor or rewrite any code — including large-scale rewrites of
modules, components, or whole subsystems — whenever it materially improves correctness,
clinical safety, performance, maintainability, or clarity.** You are not limited to
minimal diffs. Constraints: preserve (or strengthen) the Safety Mesh and source-grounding;
keep behavior the landing page promises; migrate, don't silently drop, existing features;
and keep the test suite green (write tests for rewritten code). Prefer reusing existing
services/patterns over new dependencies; justify any new runtime dependency in the commit.

## FDA CLEARANCE POSTURE & TRACEABILITY (read before coding)
The product is pursuing **FDA clearance** (510(k)/De Novo) as Software as a Medical
Device — a higher bar than the CDS-exemption fast-path. This makes the code an auditable
design artifact under **21 CFR 820.30, IEC 62304, ISO 14971, 21 CFR Part 11**. Two
binding consequences for you:
1. **Follow `docs/CODE_STANDARD.md` as the engineering law of record** (it governs both
   repos). It is not optional.
2. **Maintain traceability continuously.** Every safety-relevant change ties code →
   requirement → risk → test via greppable tags: `@implements REQ-… / @mitigates RISK-… /
   @verifiedBy TEST-…`. The requirement scheme + seeded safety requirements are in
   `docs/regulatory/SOFTWARE_REQUIREMENTS_SPECIFICATION.md`; hazards in
   `docs/regulatory/RISK_MANAGEMENT_FILE.md`; the trace in
   `docs/regulatory/TRACEABILITY_MATRIX.md`. **A `REQ-` with no verifying `TEST-` is a
   release blocker.** Add new `REQ-`/`RISK-`/`TEST-` IDs as you implement, and keep the
   Design History File (`docs/regulatory/`) current — populate it *during* the work, never
   retrofit it. Build the trace generator (`scripts/build-traceability.mjs`) early.
Treat the regulatory docs in `docs/regulatory/` as living deliverables you own alongside
the code.

## CODE DOCUMENTATION STANDARD (write for a human technical co-founder + an FDA auditor)
All code you write or rewrite must be **thoroughly commented so a human software
engineer or non-author technical co-founder can read and fully understand it** — and so a
regulatory auditor can trace intent. Follow `docs/CODE_STANDARD.md` §3. Specifically:
- A header comment on each file/module: what it does, where it sits in the architecture,
  and its key inputs/outputs.
- Comments that explain **why**, not just what — the clinical or architectural reasoning,
  trade-offs, and any non-obvious decisions.
- **Inline clinical source citations** on every formula/dose/threshold (per Prime Directive).
- Function/JSDoc-style docs on public functions: params, return, side effects, failure modes.
- Call out invariants and safety-critical paths explicitly (e.g.
  `// SAFETY-CRITICAL: hard stop — do not remove without medical-director sign-off`).
- Document offline behavior and scope-gating expectations where relevant.
Treat comments as part of the deliverable; uncommented complex logic is incomplete work.

## PHASE 0 — ORIENTATION (read before writing)
- Read both repos fully. Read `replit.md` (both), `INTEGRATION_TODO.md` (both),
  `OFFLINE_SYNC_STATUS.md`, `SECURITY_AUDIT.md`, all of `docs/` (especially
  `docs/compliance-and-security/*`, `docs/architecture/*`, `docs/WEARABLE_HUD.md`),
  `package.json` scripts, `.env.example`.
- Review git history and **all pull requests** (open + recently merged, #50+) and issues.
  Extract recurring bug classes, half-finished features, intentional decisions, reverts.
- Read the landing page (`components/LandingPage.tsx`) + pricing/tiers to lock the
  promised feature set and brand/UX. Use vision on screenshots/mockups in
  `attached_assets/` and `docs/presentations/*`; verify the built UI matches the marketed
  UI. Every promised feature must exist, work, and be correctly gated.
- Output an intent summary + system map (state, routing, API layers, AI pipelines,
  gating, offline, Atlas integration) to `docs/INGEST_NOTES.md`. **Confirm understanding
  before large changes.**

## PHASE 1 — INVENTORY & TRIAGE
- Map all 125 tool components → specialty, required cert scope, offline capability,
  validated source(s), test coverage, status (works/partial/broken/stub/disabled):
  `docs/TOOL_MATRIX.md`.
- Enumerate every TODO/FIXME/placeholder/"coming soon"/disabled/flagged item; classify
  P0 (safety/crash/data-loss/PHI/hallucination), P1 (core feature broken/missing),
  P2 (polish): `docs/BACKLOG.md`.
- List disabled/behind-flag features the intent says should ship + what's needed to
  safely re-enable and gate each.

## PHASE 2 — EXERCISE THE APP AS A CLINICIAN (every tool, every role)
Run it (`npm run dev`; seed `npm run seed:training`). Drive real clinical journeys for
**each** role — EMT-B, AEMT, Paramedic, CC-Paramedic/CCP, FP-C, RN, NP, PA, MD/DO — and
the agency roles (clinician, medical director, agency admin). For every tool:
- Use it with realistic patient context (age/weight/CC/vitals/allergies/meds).
- Trigger edge/"death" inputs (weight 0/999kg, HR 0/300, GCS invalid, neonate→geriatric,
  missing units, contraindicated combos) — confirm graceful, correct handling.
- Interrupt loading; go offline mid-action; reconnect — confirm sync, no data loss, no
  duplicate cards, no stuck state.
- **Verify scope gating both directions, server-enforced (not just UI-hidden):** lower
  certs cannot see/use higher-scope tools or get out-of-scope AI recommendations; CCP/FP-C
  do NOT get intensivist-only tools unless explicitly enabled by agency/medical-director.
  Test the explicit-enable path too.
- Verify every AI output is structured, **cited**, scope-filtered, and passes the Safety
  Mesh (dose hard stops, contraindication screen, confirmation gate).
- Verify smart-glasses HUD (`?wearable=sim`, `__wearableSim`) and monitor streaming.
- Confirm offline behavior per tool against `docs/TOOL_MATRIX.md`.
Log every defect (with repro) into `docs/BACKLOG.md` as you go.

## PHASE 3 — EXECUTION LOOP (find → fix → verify → continue)
Work P0 → P1 → P2. For each item: (1) identify exact file/layer/line + root cause (race
conditions, state desync, scope-gate gaps, offline/sync failures, gating bypasses,
unsourced/hallucinated clinical content); (2) fix or rewrite in clean, well-commented,
source-cited code; (3) verify — add/extend unit + component + E2E tests that would have
caught it, run suites, re-walk the journey; (4) record a note in `docs/CHANGELOG_FABLE.md`;
(5) commit and continue without asking — unless a human gate blocks (then write the gate
artifact and move to other work). Do not stop while P0/P1 remain and no gate blocks.

## SPECIFIC WORK ITEMS (beyond what triage finds)
**A. Scope-gating completion (default-deny; opt-in elevation).** Make
`ScopeOfPracticeService` + `securityMiddleware` + `featureFlagMiddleware` +
`ResponseScopeFilter` the single source of truth, server-enforced on every clinical
endpoint and on AI output; UI mirrors but never replaces it. Add per-agency/per-provider
capability toggles so intensivist-tier tools are OFF by default for CCP/FP-C and only
enabled deliberately (surface in Agency Command Center / RBACToggles / Medical Director
view; audit-log every change). Test both states.

**B. Agency side — fully flesh out:** AgencyCommandCenter, AgencyAdminPortal,
MedicalDirectorView, PersonnelDirectory, TrainingMatrix, RBACToggles, analytics/
compliance dashboards, protocol upload→index→override, QA review of AI decisions (decision
lineage), multi-tenant isolation (RLS). Functional, gated, tested.

**C. LMS — fully functional:** cert tracks (NREMT/Paramedic/FP-C/CCP), validated question
bank, adaptive recommendations, learning paths, quizzes, scenario simulator, ECG/EFM
trainers, competency + cert-readiness tracking, assignment manager, skills portfolio.
Source-grounded content only.

**D. Clinical tool coverage — every specialty:** cardiac/ACLS, airway/RSI, trauma,
sepsis/shock, neuro/stroke, respiratory/vent/ABG, tox, endocrine/DKA, OB, pediatrics/
neonatal, environmental, pain/sedation, critical-care transport/flight, hemodynamics.
Validate every dose/threshold against wired sources with inline citations; flag gaps to
`docs/NEEDS_CLINICAL_REVIEW.md`.

**E. Offline —** every non-AI tool fully offline; AI tools degrade gracefully. Verify SW
caching, IDB write-through, sync-on-reconnect, conflict handling.

**F. Atlas integration —** harden the de-identified loop (phiSanitizer, salted
session_ref), broaden Atlas grounding, add outcome-capture UX; all Atlas calls degrade to
no-op if `ATLAS_BASE_URL` unset. Fix the Atlas tsc backlog and re-enable the typecheck CI job.

**G. SMART-on-FHIR / Epic —** complete `services/smartFhir/*` launch wiring into
`HL7FHIRService.ts` (persist {codeVerifier,state}; propagate patient/encounter). Validate
against `launch.smarthealthit.org`, then the Epic sandbox (`fhir.epic.com`). Live Epic
registration/creds = human gate; build + test against the public sandbox.

**H. Native packaging (Capacitor) —** add Capacitor to produce iOS + Android builds
reusing the web app. Wire native plugins: camera (ECG/doc capture), BLE/serial (wearables
+ monitor streaming), push, secure storage (replace web-only token/key storage), background/
offline. Configure splash/icons, deep links, permissions, iOS `Info.plist` privacy usage
strings. Ensure fluid layout across iPhone/iPad + safe areas. Produce a release build that
runs on simulator/device. (Store submission = human gate.)

**I. Apple App Store compliance —** App Privacy data labels, in-app account deletion, no
private APIs, no fatal crashes, medical disclaimer + intended use surfaced, privacy
policy/ToS/sign-in reachable, graceful no-network states. Produce
`docs/APP_STORE_SUBMISSION.md` (Guidelines 1.4.1 health, 5.1.1 privacy, 5.1.5 health data)
with everything a human pastes into App Store Connect.

**J. Epic app market compliance —** produce `docs/EPIC_LISTING.md`: SMART scopes, OAuth
redirect URIs, data-use description, sandbox validation evidence for Epic's Connection Hub.

## PHASE 4 — VALIDATION (the backbone of "it works")
- Close the UI/E2E gap: component tests for tool rendering + gating; route/supertest tests
  for every clinical + agency + auth endpoint; Playwright E2E for top journeys per role.
  All green, no skips.
- Run full suites in both repos (`npm run test`, `npm run e2e`, `npm run test:all`); fix
  every failure (incl. audit-log `action_type` null + Atlas tsc). Capture results in
  `docs/audits-and-reports/`.
- Re-run the Phase 2 clinical walkthrough for every role; attach evidence.
- Profile: reflex path <2s; no leaks in long sessions; smooth on mid-tier mobile.
- Produce `docs/VALIDATION_REPORT.md` (coverage, results, limitations, items routed to
  `docs/NEEDS_CLINICAL_REVIEW.md`).

## DEFINITION OF DONE
- Every promised feature exists, works offline where required, correctly scope-gated
  (server-enforced + default-deny elevation).
- Agency side and LMS fully functional and tested.
- Every clinical value source-grounded with inline citations; nothing unsourced ships;
  gaps logged. **Zero fabricated clinical content.**
- All automated suites green (unit + component + E2E) in both repos; clinical walkthrough
  passes for every role; no fatal crashes; reflex path <2s.
- Capacitor iOS/Android release builds run; App Store + Epic compliance docs complete.
- Code is thoroughly commented and readable by a non-author engineer.
- All human-gate artifacts produced; only the human gates remain.

## REPORTING
Maintain `docs/CHANGELOG_FABLE.md`, `docs/BACKLOG.md`, `docs/TOOL_MATRIX.md`,
`docs/NEEDS_CLINICAL_REVIEW.md`, `docs/SECURITY_FINDINGS.md`, `docs/VALIDATION_REPORT.md`,
and the submission docs. Commit continuously. Return a working, tested, committed
codebase + these artifacts — not prose suggestions.

# === END INSTRUCTIONS TO FABLE 5 ===

---

## HUMAN-SIDE CHECKLIST (Ashanti — Fable 5 cannot do these; it will prepare each artifact)

### A. Clinical safety & validation (highest priority)
- [ ] Confirm medical-director of record + advisory reviewers (peds, CC, trauma, research).
- [ ] Review and sign off `docs/NEEDS_CLINICAL_REVIEW.md` — every flagged dose/threshold/
      protocol. Nothing clinical ships without your sign-off.
- [ ] Approve the validated source list + evidence tiers per cert level.
- [ ] Run/approve a retrospective clinical validation (chart review); stop quoting internal
      accuracy metrics as if peer-reviewed until then.

### B. Regulatory (FDA clearance — 510(k)/De Novo)
- [ ] Engage health-tech regulatory counsel; confirm the clearance pathway and predicate
      (510(k)) vs De Novo determination. (Note any CDS-exemption argument as a fallback,
      but plan for clearance.)
- [ ] Request the FDA Pre-Submission (Pre-Sub) meeting.
- [ ] Decide on a Quality Management System (ISO 13485) and own the Design History File
      (`docs/regulatory/`) — sign off the SRS, Risk Management File residual-risk and
      benefit-risk conclusions (these are your sign-offs, not the agent's).
- [ ] Commission the formal FMEA + human-factors/usability validation (IEC 62366-1) +
      the clinical validation study.

### C. Privacy / HIPAA / data
- [ ] Formal de-identification review (Safe Harbor or Expert Determination) before any
      identified PHI flows to Atlas/embeddings/LLMs.
- [ ] Execute BAAs with Google (Gemini), Anthropic (Claude), Voyage (or self-host
      embeddings), DB host, cloud — or move those to BAA-covered/self-hosted.
- [ ] Designate Privacy Officer + Security Officer.
- [ ] Set production secrets + enable hardening flags (ATLAS_SESSION_SALT,
      PHI_ENCRYPTION_KEY, API keys, ATLAS_REQUIRE_AUTH=true, ATLAS_STRICT_LICENSE=true,
      per-tenant keys + rate limiting).

### D. Apple App Store
- [ ] Enroll in Apple Developer Program ($99/yr); create the App Store Connect listing.
- [ ] Complete App Privacy answers (from `docs/APP_STORE_SUBMISSION.md`).
- [ ] Provide screenshots, description, support + privacy-policy URLs, medical disclaimer,
      reviewer demo account; confirm in-app account deletion; submit (expect medical scrutiny).

### E. Epic / hospital
- [ ] Register in Epic's app market / Connection Hub; obtain sandbox then production
      client-id + endpoints (from `docs/EPIC_LISTING.md`).
- [ ] Line up a pilot hospital/health-system sponsor for the live Epic launch.

### F. Business / GTM (parallel, not blocking)
- [ ] Land 1–2 design-partner EMS agencies (paid or signed LOI) — strongest YC signal.
- [ ] Decide solo vs co-founder; draft hiring plan (CTO/Clinical Director/Sales).

---

## How to verify the first Fable 5 run
1. Give Fable 5 this file + both absolute repo paths.
2. Confirm `docs/INGEST_NOTES.md` + intent summary match reality before large changes.
3. Track `docs/BACKLOG.md` burn-down + green CI in both repos.
4. Spot-check gating yourself: as EMT-B confirm ALS/CC/intensivist tools are absent
   server-side; as CCP confirm intensivist tools are off until you toggle them on.
5. Run the Capacitor iOS build on a simulator; click the top journeys offline.
6. Review the six human-gate artifacts before actioning them.
