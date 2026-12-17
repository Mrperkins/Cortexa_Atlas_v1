# Atlas engineering checkpoint, November 13, 2026

[Draft PR #7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7) was the sole open PR, with no submitted reviews. The starting head was `fdd766e3568fbfd66927324289032e308922a7db` with [five passing CI jobs](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/43313452783). Atlas main was `9642dbbeb7831a04f685e253a9df99e001485f42`. Copilot main was `80c47b6cc8ee047353aa4b8555cbd5ea6c71c991`. Writer lease commit `1efc5075dc2233a6b323b6e8481444213c0a0ec0`.

Read the current master plan, runbook, backlog, directive, ontology, implementation plan, gap ledger, capability contract and previous engineering and audit checkpoints. No applicable AGENTS.md appeared in the tracked tree or workspace ancestors. Shell Git lacked credentials. The branch update used the authenticated GitHub connector.

## V-14 repair

The [November 12 audit](2026-11-12-verification-and-ingestion-audit.md) traced a spurious hypothesis change to indexed and fallback pair ordering. This BASE-03 slice addresses that gap in TRUST-04/07 and PRES-011 before expanding to specialist workflows.

- `server/matching.ts` uses one candidate formatter for indexed, fallback and cold-sweep paths. The unresolved case comes first in a mixed pair, with the resolved case supplying the preferred hypothesis. Otherwise, stable case ID order determines direction and precedence. Both paths use the same displayed label and alert kind. Scoring still uses the original retrieval path. Unlabeled pairs display generic clinical similarity.
- `scripts/verify-generated-alerts-postgres.mjs` exercises different case hypotheses, reversed fallback input, unchanged review across retrieval paths, and a corrected hypothesis that creates a new review revision. The previous V-12 and V-13 checks remain in the same fixture.
- Existing alert IDs, migration 0007 and API/UI fields are reused. Some historical pairs may receive a one-time evidence revision when the common rule changes their previously displayed hypothesis or kind. Existing review history is retained. Code rollback requires a reviewed artifact and regression check. No new schema migration is needed.

## Checks and remaining gates

- Locked npm install, the V-14 audit reproduction, TypeScript, production build, packaged migration fixture, safety suite and audited trust fixture passed locally. The seed dry-run prepared 10 synthetic cases and imported zero. Build retained the PostCSS and bundle-size warnings.
- Chromium exited 134 after the environment denied its process-singleton socket. Local Docker and psql were unavailable. The disposable PostgreSQL test runs in CI.
- Zero public imports, live publisher requests or live model calls. No approved durable source job or authenticated staging endpoint was available. Source freshness, checkpoints and real revision propagation remain unknown. INGEST-01–04 gate the initial adapters.
- PR #7 remains draft pending independent review and release validation. Next is TRUST-05/06 specialist availability, response-time evidence and replay-safe reputation. Authenticated review and production authorization remain open.

## Published verification

The final application commit [`f5c5dff2444e`](https://github.com/Mrperkins/Cortexa_Atlas_v1/commit/f5c5dff2444e565b4301edc25bd9905be0e8af5c) passed all five [CI jobs](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/43444864710). The PostgreSQL 16 fixture verified the stable hypothesis, review and case direction with reversed fallback input and with one resolved case. It also verified that a genuine correction starts a new evidence revision. The initial commit exposed a TypeScript mismatch in the flag helper after a parameter narrowing. The follow-up corrected the helper signature and passed local TypeScript, build and V-14 reproduction before CI. Browser and authenticated clinical review remain release gates.
