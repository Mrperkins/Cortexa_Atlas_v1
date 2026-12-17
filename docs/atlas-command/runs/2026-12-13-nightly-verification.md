# Atlas independent verification — December 13, 2026

**Material execution blocker removed; full scope remains NO-GO.** Tested integration `9fa5b7eb71e794e4e09d53e40110f3054fa8dba3`, main `9642dbbeb7831a04f685e253a9df99e001485f42`, [PR #7](https://github.com/Mrperkins/Cortexa_Atlas_v1/pull/7). This audit changes no application code, backlog, lease, review state or deployment policy.

## Core CI is restored and the pending runtime tests pass

[Core CI 49174216342](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/49174216342) passes **all five jobs and every reported step on this exact head**. This includes the real PostgreSQL and Chrome suites that previously could not start. The repository is now public and public Git reads succeed; the audit did not change visibility. These are observed facts, not proof of the historical failure's underlying billing/quota cause.

The eight-file change since the previous audit adds a separate Pages interface build, hash routing, explicit unavailable-backend responses, preview-only SSE/service-worker suppression and browser validation. The existing CI workflow only adds a Pages check: no existing check was removed, skipped or weakened.

Primary [SQL job 151271913240](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/49174216342/job/151271913240) confirms the pending paged health recovery:
- A1,005-receipt untracked synthetic prefix is verified over41pages of at most25receipts, with a32MiB per-page transfer budget.
- The full suite records1,008fixture transports/1,008immutable receipts,42immutable rebuild pages and2health snapshots across recovery and later-head scenarios. These are **recorded synthetic fixtures, not live source imports**.
- Restart/lost-reply/concurrent cursor idempotence, final-page/snapshot rollback, partial-total withholding, head/admission/foreign-cursor/poison/RLS refusal, registered API authorization/no-store and seed→incremental1,006 behavior pass.

Primary [Chrome job 151271913478](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/49174216342/job/151271913478) confirms prefix withholding, wrong-head refusal, pinned continuation POST and complete-then-failed hiding in actual Chrome158.0.8127.88 with4controlled POSTs. The preserved case/Place/Investigation, privacy, source, audit and migration suites also pass.

**Qualified technical verification is now supported for the pending recovery slice.** The writer's December11 “unverified” record was accurate then but is stale as current status. Its original test criteria are not rewritten. The machine backlog/gap/run/counter still need a new writer handoff linking this validated head and retaining failed history. The recorded counter remains56; this audit does not promote it to57 or accept the broader original INGEST-02/04 requirements.

[Issue #8](https://github.com/Mrperkins/Cortexa_Atlas_v1/issues/8) remains open, but its CI-execution blocker no longer reproduces on this head. Single-writer/repository-owner reconciliation is the next ready delivery step; do not rebuild already verified trust/recovery work.

## Pages builds successfully but publication is blocked by protection rules

The separate [Pages run 49174211625](https://github.com/Mrperkins/Cortexa_Atlas_v1/actions/runs/49174211625) is **not green overall**. Build and compiled-bundle Chrome checks pass; deploy job151272087923 fails before any step.

The public run annotation, directly observed in the browser, states:

> Branch "agent/atlas-delivery-20261107" is not allowed to deploy to github-pages due to environment protection rules.

Owner: **repository deployment/environment owner**. Approve an allowed preview deployment route under the existing protection policy, then rerun deployment. This audit did not change/waive protection, retry deployment, merge or activate clinical/production functionality. No live-site success or current404 is asserted from the web tool's inaccessible-URL result.

The actual compiled preview browser test passes home/feed navigation, hash-route reload, a blocked mutation, no service-worker registration and **zero API network requests**. It is an interface preview with a visible unavailable-server warning. It is not an Express/PostgreSQL deployment, live ingestion, AI service, saved clinical workflow or production acceptance.

## Independent local checks and actual source probes

Pinned **Node22.23.5/npm10.9.4** typecheck, five focused existing behavioral/API/component checks, production build, packaged migration/checksum/relocation and full safety pass locally. The current Pages build also passes independently. The preservation contract is103capabilities/188sourcefiles, separate from delivery credits and clinical validation.

The audit restored605current remote hash-matching blobs with0mismatches, including fresh authoritative copies of all8changed preview files;148historical/assets/docs blobs remain absent. Dependencies were reused; no fresh local npmci, complete checkout or approved staging stack is claimed. Core CI supplies locked-install, actualSQL and Chrome evidence. No tracked/ancestor AGENTS found.

Three supported development source-readiness probes remain disabled/unconfigured, recording **0SQL,0workerHTTP,0publishercalls,0publicimports**. Actual source version, operational checkpoint, freshness/lag, rejections/dead letters, live drift, raw snapshots, rights/retention/coverage/independence and live correction propagation remain unknown or unverified. CI fixture counts and manifest metadata are not source approvals. No ad-hoc importer, real PHI, new source grant, paid resource, agreement, external notification or clinical activation.

Retained claim-content and case/Place tests preserve literal source spans, units, temporal/geographic fit, contradiction/withdrawal and corrected lifetime references. Paired Investigation tests preserve authorization/pins/replay without claiming source independence or a cluster. Literal fit, proximity and object IDs do not prove clinical entailment, patient exposure, disease or common cause. Rare inherited/imported disease cannot be excluded geographically.

## Full scope, capacity and handoff

All86original ID/status/dependency/acceptance tuples and12package mappings remain unchanged:13verified,7in progress,66not started, **0accepted original items and0accepted full packages**. The JSON preserves every original acceptance record. Regional/rare-case/cross-case/collaboration/outcome, environmental/industrial/vector, forecast, enterprise and research-only trajectory scope remains intact. Copilot main is now `dcc15c920d311d5b16e8672d67ca8f507e326322`; no Copilot code is changed here.

PR #7 is now non-draft, but has0independent reviews. Non-draft status is not approval. Branch-protection visibility still returns403; policy is unknown and not waived. No merge or production authorization.

| Owner | Remaining gate / next action |
|---|---|
| Single application writer | Reconcile the new validated head, pending recovery test evidence, original gap/backlog/run/throughput and issue8 status without erasing historical failures. |
| Deployment/environment owner | Resolve the Pages branch-protection rejection through an approved route; verify live preview only after permitted publication. |
| Runtime/security/operations owners | Actual staging/DB/IdP/service identity/worker decisions, signed-in privacy/accessibility/adversarial/load/restore/recovery/canary evidence. CI recovery does not authorize operational deployment. |
| Source/legal owners | Actual rights, versions, coverage/lag, retention/raw snapshots, terminology/literature, independence and live correction evidence. |
| Clinical/partner/release owners | Credentials/intended use, clinical entailment, independent validation, agreements, full pilot, full-scope review and explicit production authorization. |

The51–55capacity arithmetic remains265seconds median commit→first observation and1,135seconds lease→first observation. Official counter56, next review60; the pending slice now has runtime evidence but lacks a new writer record. There is no new completed five-capability window, scope-weighted/full-time throughput or supported completion-date forecast.47–85engineer-weeks/approximatelyNovember2027 remains prior subjective conditional planning.

Engineering is still observed paused; verification is active. This audit changes neither setting. New evidence removes the prior CI-execution blocker and identifies the separate Pages protection gate; full-scope completion and production authorization remain absent. Only new dated audit artifacts are appended with expected-head CAS.
