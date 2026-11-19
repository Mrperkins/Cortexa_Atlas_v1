# Atlas engineering checkpoint, November 19, 2026

Writer run `atlas-engineering-20261119-reputation-projection`. [Draft PR #7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7) was the sole open Atlas PR, with no submitted reviews. Starting branch `07328d4942d50f4463373a21300cf08b022bc90e`, Atlas main `9642dbbeb7831a04f685e253a9df99e001485f42`, Copilot main `80c47b6cc8ee047353aa4b8555cbd5ea6c71c991`, writer lease `cc39902a40d2dbe4562b3ab27e81029803c7d599`. [Starting head CI](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/44324833031) passed all five jobs. Read the current delivery plan, runbook, backlog, master directive, ontology, implementation plan, gap ledger, capability contract, Copilot research roadmap, previous engineering checkpoint and November 18 audit. No applicable AGENTS.md was found in the tracked tree or workspace ancestors.

## TRUST-06 / BASE-03 / PRES-012

The existing canonical expertise records and event identifiers now support an evidence reputation projection. It recomputes on every read using the existing expertise weights for confirmed outcomes and diagnostic pivots. Each source event contributes once. Unverified, unconfirmed, future, expired or conflicting copies contribute nothing. The result carries policy, evidence and source event IDs. Empty eligible evidence returns unknown. Snapshot correction or withdrawal removes the contribution on the next read. This is a current evidence snapshot, with no additive score writes and no reconstruction of historical snapshots.

The existing synthetic clinician matching API now attaches that projection. Its evidence query checks tenant/environment, time and the matching source event payload and verification. The Command investigation workspace displays reviewed-outcome evidence points and IDs beside each synthetic clinician. Existing ranking and availability remain separate. The accepted event type is the existing synthetic expertise fixture event; real-source admission stays gated. This score is a versioned engineering policy using existing weights, with intended-use validation still open.

Legacy clinician scores lack trustworthy event lineage. The directory and profile return reputation as null, preserve stored values, hide the unsupported points breakdown and tier-progress estimate, and display unknown. Existing profile and responder checks now cover that contract. This response change is deliberate for TRUST-06. It does not map legacy short IDs onto canonical clinician identities or claim to reconcile old totals.

No database migration or data deletion. Existing expertise/event tables hold the inputs. The API projection is additive. Existing numeric profile reputation consumers must handle null. A code revert would re-expose old unverified totals. Full score reconciliation, real credential/identity and reviewed contribution admission remain open, so TRUST-06 stays in progress.

## Checks

- 265 text/code blobs verified against the starting Git tree, binary assets omitted. Shell Git credentials unavailable. Locked dependency install passed. Local Node 24.22.3/npm 11.9.0.
- `npm run check` passed after correcting the synthetic seed's nullable display type.
- `npm run test:safety`, `node --experimental-strip-types scripts/verify-audited-trust.mjs && npm run test:ddx-embedding-handlers && npm run test:retrieval-ui` passed. Evidence fixtures cover replay, duplicates, correction/withdrawal, expiry and clinician separation. Actual profile methods and server-rendered header show unknown, while earlier responder and DDx regressions passed.
- `node --import tsx script/build.ts && node --experimental-strip-types scripts/verify-packaged-migrations.mjs` passed with existing PostCSS/bundle warnings. Packaged SQL replay/rollback passed.
- `node --experimental-strip-types server/seed/verify.seed.ts && node --experimental-strip-types scripts/seed-demo.mjs --dry-run` passed. Ten synthetic cases prepared, zero imported.
- New `scripts/verify-reputation-postgres.mjs` executes the actual clinician-match query against disposable schema tables, with loopback and explicit database guards. It tests event provenance, repeat reads, correction, expiry and cross-scope controls. Syntax passed locally. Added to the existing Wave 2 CI job. No local postgres/psql/Docker. Awaiting execution in hosted CI.
- Chromium probe exited 134 at process-singleton socket creation. Authenticated browser/API acceptance remains open.
- Implementation head CI pending publication.

Zero public imports, publisher probes, live model calls, source leases or checkpoints. No new public adapter. INGEST-01–04 still precede live source acceptance, so source versions, rejects, lag, freshness and correction propagation remain unmeasured. Independent review and production/clinical activation remain open. Continue TRUST-06 event/identity admission and historical reconciliation before declaring it complete.
