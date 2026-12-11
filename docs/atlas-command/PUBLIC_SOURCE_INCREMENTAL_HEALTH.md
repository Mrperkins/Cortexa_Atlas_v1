# Durable public-source attempt totals

ATLAS_PUBLIC_SOURCE_HEALTH_PROJECTION_ENABLED is a separate default-off maintenance mode. It does not grant source access or configure a runner. Existing source/service/identity/cadence/lease admission remains authoritative.

Checked migration0012 adds immutable health snapshots, an8192byte JSON body/hash limit, scoped receipt and previous-snapshot foreign keys, forced tenant/org/environment RLS and indexed scope/admission/head-fence uniqueness. It performs no historical backfill. Normal index-build locking must be assessed in authorized staging before release. No production migration has been performed.

When a source receipt commits, a valid tracked prefix advances in the same transaction. Fresh admitted history starts from its first receipt after proving no earlier current-admission receipt exists. Exact source retries return their original receipt and do not append a snapshot. An insertion error, late lease expiry or admission failure rolls the receipt/snapshot/job finish back together; the earlier committed claim and cadence budget remain. Totals describe committed immutable receipt attempts, not every HTTP call. A rolled-back or lost finish cannot be turned into an invented failed-attempt count.

GET /api/v1/command/public-source-jobs/health-projection uses a fixed number of indexed job/head/projection reads and returns totals only when the stored snapshot hash, current admission and canonical receipt match. It may read a bounded head/checkpoint result and is not a total-memory, CPU or latency SLO. These totals can exceed the legacy100receipt and complete-audit1000receipt bounds; they do not relax those controls or supply lineage/dispatch authority.

If tracking was absent or switched off while receipts advanced, no partial totals are emitted or silently restarted. The read returns needs_rebuild with no projection. POST to the same endpoint accepts only expectedVersion and seeds from the existing complete bounded current-admission audit. The write rechecks job/version/admission/head under the canonical job lock. A seed pins the last committed receipt's actual fence, even if an in-flight source claim has a newer job fence. Concurrent same-head seeds are idempotent; changed heads fail CAS. Incomplete/oversized history creates no partial seed. A separate explicit paged recovery interface now supports larger retained histories; see PUBLIC_SOURCE_PAGED_HEALTH_REBUILD.md. The original whole-history audit seed remains bounded and unchanged.

The UI hides wrong-head, failed, changed and late results. It labels totals as recorded operations, not independent source observations, disease counts, publisher freshness or clinical evidence. The updated mode has no clinical/publication/export authority.

A source finish samples the maintenance flag at its hook; an already in-flight receipt/snapshot transaction may still commit after the flag is disabled. Off-mode reads hide all projection data. Explicit seeds recheck the flag before commit. Disable source/worker processing as well when a hard operational stop is needed; do not erase committed claims or receipts.

Poisoned immutable snapshots fail closed. They are not overwritten by a normal seed; separately governed repair/versioning remains future recovery work. Lineage projection, governed corruption repair and actual runner load/heap/latency/restore drills and external source/runtime/clinical/review/activation gates remain open.

Rollback disables the maintenance mode first and retains0012, immutable snapshots, all source receipts/checkpoints/claims/budgets and existing legacy controls. No destructive down migration is provided. Actual execution, counts and limitations belong in the dated run report.
