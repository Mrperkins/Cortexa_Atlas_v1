# Run Atlas locally + validate the Co-Pilot ⟷ Atlas loop

Brings Atlas up with Postgres+pgvector and exercises the trajectory loop end-to-end.

## 1. Start the stack

Create `.env` (compose auto-reads it; optional keys only needed for `ddx`):

```bash
cat > .env <<'ENV'
FEDERATION_API_KEY=dev-federation-key
# Optional — only /api/ddx/generate (embedding + LLM) needs these:
VOYAGE_API_KEY=
AI_INTEGRATIONS_ANTHROPIC_API_KEY=
AI_INTEGRATIONS_ANTHROPIC_BASE_URL=
ENV
docker compose up --build
```

- `db` = `pgvector/pgvector:pg16` (the `vector(1024)` column + HNSW index need it).
  `scripts/init-db.sql` runs `CREATE EXTENSION vector` before the app boots.
- `atlas` builds from the Dockerfile and runs its idempotent migrations on start
  (the new Phase 2 columns are `ALTER TABLE ... IF NOT EXISTS`).
- Atlas listens on `http://localhost:5000`.

## 2. Exercise the loop

```bash
node scripts/e2e-smoke.mjs
```

Drives, against the running server:

| Phase | Step | Needs keys? |
|---|---|---|
| 2 | `POST /api/federate/push` a point-of-care trajectory, read it back | no |
| 3 | `POST /api/outcomes` backfill by `session_ref`, confirm resolved + dx | no |
| 4a | `GET /api/federate/export` — trajectory_text federated, `session_ref` is **not** | no |
| 1/3 | `POST /api/ddx/generate` (trajectory mode) — differential + similarTrajectories | **yes** (Voyage + Anthropic) |

The first three phases are key-free. The `ddx` step is skipped (non-fatal) if the
instance has no `VOYAGE_API_KEY` / Anthropic key.

## 3. Seed the corpus (cold-start)

**Quick demo seed (no dataset download, no keys):** 10 synthetic CC0 teaching cases —
the loop has matchable content immediately (text-search grounding works even before a
Voyage key; vector grounding kicks in once `VOYAGE_API_KEY` is set):

```bash
ATLAS_BASE_URL=http://localhost:5000 node --experimental-strip-types scripts/seed-demo.mjs
```

**Real corpora:** with a `VOYAGE_API_KEY` set, seed commercially-licensed cases (see
`server/seed/README.md`). For DDXPlus: download the release, then feed rows through
`server/seed/sources/ddxplusLoader.ts` and `server/seed/seedAtlas.ts`.

## Access configuration and source import policy

- `ATLAS_REQUIRE_AUTH=true` — require the federation key (`x-cortexa-network-key`) on
  the read/outcome/ddx endpoints (`/api/cases/:id`, `/api/outcomes`, `/api/ddx/generate`).
- `/api/sourcer/import` always enforces the existing declared-license allowlist;
  setting or omitting the legacy `ATLAS_STRICT_LICENSE` flag cannot bypass it.
  Unknown/restricted licenses, malformed rows and metadata-only records are
  rejected and counted. A recognized label is a minimum check, not verified
  source rights or clinical authorization. Extraction models cannot assign licenses.
- Checked migration `0008_legacy_case_id_capacity` widens legacy case/index keys
  to 160 characters without rewriting IDs, preserving all ten demo seed IDs.
  Capacity-migration failures stop startup in every environment.
  A code rollback retains wider columns; disable import if the guard cannot run.
  Never narrow keys containing longer source identifiers. Production migration
  execution still requires the applicable release authorization.

## Notes

- Without Docker you can run `npm install && npm run dev` against any Postgres with
  pgvector and `DATABASE_URL` set.
- The Co-Pilot side points at Atlas via `ATLAS_BASE_URL` + `FEDERATION_API_KEY`
  (see CortexaV3 `.env.example`); when unset, Co-Pilot runs fully standalone.
