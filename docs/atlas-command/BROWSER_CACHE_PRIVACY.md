# Browser cache privacy repair

This is a bounded TRUST-07 / PLACE-04 / REL-03 repair for AUDIT-20261205-CACHE-01. It does not accept the broader parents or grant clinical/offline-snapshot permissions.

The generic worker never reads or writes API responses in CacheStorage. GET APIs bypass browser HTTP cache, preserve original request authorization/credentials and online status/body, and return an explicit no-store503 unavailable result on network failure. There is no private offline fallback.

The cache-name migration from syndex-v1 to atlas-static-v2 purges old syndex-/atlas-static- namespaces while preserving unrelated owners. Activation sanitizes even the current cache before claiming clients; cleanup failure prevents that claim. API reads retry legacy-cache cleanup to handle late old-controller cache recreation. Cleanup failure cannot enable private fallback. This only changes browser cache when the repaired worker executes; no database DDL/backfill/history mutation occurs.

Only explicit same-origin, query-free public app-shell/icon/manifest or hashed build-asset paths may cache, using credential-omitting fills with no inherited Authorization. Private/no-store, credential-vary, non200/redirect/opaque, wrong URL/content type and arbitrary dynamic/cross-origin/authenticated requests are not retained. Cached responses are revalidated against the same policy before reuse. Missing assets do not prevent safe worker installation; public app-shell/static offline behavior remains, while unavailable files are explicit503. This is not governed offline clinical data.

Worker registration bypasses its update HTTP cache without forcing a reload that could discard a pending operation. The device-offline notice is accessible and only reports navigator.onLine=false; it is not an API availability or source-freshness promise.

Tests: original audit invariant fails before the fix; full VM lifecycle/CacheStorage model passes after. A separate dependency-free headless Chrome fixture serves the checked/packaged-identical worker on disposable localhost with real CacheStorage, cookie-bearing page, old/current poisoned entries and late recreation; it proves cookie-free static fills, online API/401, changed-auth offline503, no private persistence and public asset/navigation fallback. CI runs it after build and fails when no browser is available. This is a real worker/browser check, not full authenticated Atlas E2E, deployment or clinical acceptance.

Rollback must retain network-only API and purge guards. Optional static caching/banner can be disabled; never restore the vulnerable worker. Full production/old-client rollout, storage-denied devices, privacy/accessibility/load/restore, real source admission and intended-use/pilot/review approvals remain external gates. Record a material blocker removal with0new capability credit; bounded delivery count stays42, next reassessment45.
