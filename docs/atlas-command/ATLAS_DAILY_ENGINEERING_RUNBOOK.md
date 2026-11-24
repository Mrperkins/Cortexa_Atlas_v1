# Atlas daily delivery runbook

Owner: Ashanti Perkins. Created 2026-11-07.

## Goal and scope

Deliver the complete integrated Atlas vision: regional clinical briefings, rare/difficult-case investigation informed by patient and environmental history, and reviewed cross-case patterns. Preserve every capability in the existing governing directive, gap ledger and trajectory research roadmap. Do not redefine completion as a map, an LLM demo, a rare-disease-only product, or the Houston pilot.

Full implementation plan: [Cortexa Atlas Master Delivery Plan](https://chatgpt.com/library?file_id=libfile_57e61d1d40d881918007e20e22d1b619&account_id=personal).
Read the current report through the connected file service when content is required; do not rely on its title or an old scratch path.

Durable backlog: `docs/atlas-command/ATLAS_DELIVERY_BACKLOG.json`. Its dependencies, paths, acceptance criteria, evidence and blockers are the execution queue. The original gap ledger and PRES/OWN IDs remain authoritative for preservation and external gates. This runbook extends the roadmap; it does not waive truth, security, privacy, source rights, review or clinical-authorization controls.

## Bootstrap for every run

1. Inspect remote main SHA, current open PRs, existing integration branch, latest exact-head CI and previous run. Read all applicable AGENTS.md instructions.
2. Read the master directive, target ontology, implementation plan, gap ledger, capability contract, this runbook and backlog. For Copilot touches read its current instructions and predictive-trajectory roadmap. Reconcile stale document claims against source/tests.
3. Reuse the backlog's active branch/PR. Initial branch: `agent/atlas-delivery-20261107`. Do not create a competing branch or silently abandon another run's work. Fetch current remote content SHAs before writes; never force-push or overwrite unrelated changes.
4. Check for an in-progress writer. One engineering run changes application code; the verification task does not. Use an optimistic-concurrency checkpoint/lease and stale-lease recovery. Record run ID, start/expiry, base SHA and next item without credentials.
5. Check actual capabilities: authenticated repository reads/writes, complete checkout, locked dependencies, disposable PostGIS/pgvector DB, CI, browser test execution and approved source access. Source access alone is not a runnable environment. If shell auth is unavailable, use authenticated GitHub file/branch/commit tools and exact-head CI. If no safe write/test path exists, preserve a precise actionable blocker; never call a proposed patch tested.

## Engineering run

- Fix a red required check or material regression before expanding scope.
- Select the highest-priority unblocked item with satisfied dependencies. Begin with BASE-01/02/03/04, then TRUST-01 and other trust fixes. Complete one coherent testable slice per iteration rather than opening unrelated half-features.
- Implement changes, tests and migration/rollback evidence together. Public-data ingestion is authorized in development/staging after adapter rights and endpoint admission; no new PHI or paid resources are assumed.
- Run targeted behavior tests and applicable package scripts. Use Node 22/npm 10.9.4 and locked dependencies as specified by current CI. Existing commands include npm run check, npm run build, npm run test:safety, npm run test:wave2:postgis and npm run test:wave3:postgis. These are not the entire production-readiness suite.
- Preserve legacy API/UI contracts or provide tested compatibility adapters. Never weaken production/synthetic separation, RLS, source licenses, missingness or clinical truth to get a green check.
- Exercise implemented source jobs with permitted real public inputs in disposable development/staging storage when available; use recorded fixtures if live access is blocked and label the limitation.
- Commit/push code and maintain the active reviewable PR. Keep it draft until applicable gates pass. Merge only when repository review/branch policies and required exact-head checks are satisfied; do not waive independent review, fabricate approval, or merge partial clinical activation. A merge is not a deployment.
- Record the reviewed head, checks actually executed and results, accepted IDs, source import/checkpoint/rejection/lag evidence, failures/blockers, rollback and next exact action. Update the original gap ledger and backlog in the same PR.
- If an item awaits external agreement/reviewer/credential, mark it blocked_external with owner and required evidence, then continue other independent work. Do not ask the same unanswered question every day or repeatedly repeat completed fixes.

## Verification and ingestion audit run

This task does not change application code or create a parallel implementation PR.

- Read the latest branch/main checkpoint and required checks. Verify outcomes against exact head; pending, skipped or old-head checks are not pass evidence.
- Run available existing behavioral/API/browser/isolation/replay tests safely. Use synthetic records in disposable storage. Tests are executable work, not a reminder to the owner.
- Run already-implemented approved public-source jobs/probes through their supported interfaces in development/staging. Respect connector leases/checkpoints and publisher cadence; do not build an ad-hoc importer, bypass terms, use PHI, or write production data.
- Audit source freshness, schema drift, upstream duplication, raw snapshot/version records, rights/coverage and downstream invalidation. Empty/missing/stale are different. A card with an object ID is not necessarily entailed by its evidence.
- Save a dated verification report to a durable artifact or an approved docs-only checkpoint, avoiding concurrent changes to the writer's files. Include failures/reproduction/backlog IDs, tested SHA and next action. Do not claim the app is production ready based only on source proofs or CI.
- If a source/job is absent, identify its backlog task and validate available fixtures; do not invent an import count or label it live.

## Clinical and production boundary

Authorized unattended scope is engineering, testing, documentation, reviewable GitHub changes, and permitted public development/staging ingestion. No model or scheduled run may sign agreements, decide consent/access, confirm disease/outbreak facts, promote unreviewed training labels, buy resources, send clinical/public-health messages, export restricted cohorts, destructively change production, or activate clinical features. Follow existing approval workflows for those actions. Keep working on independent engineering while external gates wait.

Copilot remains authoritative and independently functional without Atlas. Patient trajectories remain research-only until the separate PT-8 authorization. Regional context cannot exclude rare inherited/imported disease. Similarity is not probability; proximity is not exposure; habitat is not infection; missing coverage is not zero; multiple derivative reports are not independent cases.

## Status and evidence

Allowed backlog statuses: not_started, in_progress, implemented, verified, blocked_external, accepted.
- implemented: code exists.
- verified: relevant behavioral checks executed and linked.
- accepted: the work item's acceptance evidence and applicable review gates are satisfied.
- activation is recorded separately.
Do not mark the entire platform accepted while promised external-gated modules remain unavailable.

Dated run report fields: run ID; role; main/branch/head; selected backlog ID; actual changes; tests/CI with links and outcomes; actual ingestion source/records/checkpoint/errors/lag; review/activation status; blockers and owner; next exact action. Never include secrets, PHI, or copyrighted raw corpora in GitHub artifacts.

## Stop condition

Continue until all in-scope backlog and original roadmap requirements are accepted and intended-use/production gates have actual recorded authorization. At that point pause both Atlas build automations by their stored IDs and publish final evidence. If engineering is exhausted but external gates remain, report the specific blocked completion state and avoid empty repeat work; do not mislabel the app complete or weaken gates.

## Full-scope execution addendum — November 24, 2026

Read `ATLAS_FULL_SCOPE_EXECUTION_PLAN_2026-11-24.md` alongside the full master plan and machine backlog. It maps all 86 items into 12 work packages without changing their acceptance or activation requirements. December 3 is a target/readiness decision, not a delivery promise; current full scope is not feasible by that date under demonstrated capacity and gates. Do not reduce scope or weaken validation to claim otherwise. Continue after the target if incomplete.

Engineering should finish dependency-ready capability slices and continue through further ready work within execution limits. Do not repeatedly rebuild verified synthetic trust layers or count documentation-only changes as product delivery. Distinguish testable technical work from externally gated real identity/evidence/authorization; if dependencies require splitting, document tested sub-prerequisites without deleting original acceptance. Preserve single-writer leases/CAS and the existing active PR. Independent verification remains read-only for application code/backlog and reports actual source runs, entailment, time/geographic fit and release gaps separately. Scheduling is configured in the existing task service; more sessions do not guarantee fixed daily throughput.
