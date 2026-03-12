# Cortexa Health — Global Clinical Intelligence Platform

## Overview
A clinical intelligence platform for global case matching, AI-powered differential diagnosis, real-time specialist consultation, and clinician reputation tracking. Built as a fullstack JavaScript application aligned with the Cortexa Health Full Platform Build Brief.

## Architecture
- **Frontend**: React + TypeScript + Vite, styled with Tailwind CSS + inline styles matching Cortexa brand
- **Backend**: Express.js with REST API endpoints
- **AI**: Anthropic Claude (claude-sonnet-4-6) via Replit AI Integrations for differential diagnosis, consult room, image analysis, and pivot suggestions
- **Database**: PostgreSQL via Drizzle ORM (tables: cases, alerts, case_studies, specialists, trending_vectors, kv_store). Seeded on first run if empty.
- **Storage**: DatabaseStorage (server/storage.ts) implementing async IStorage interface with Drizzle queries
- **Routing**: wouter for client-side routing

## Brand & Design System
- **Colors**: Navy `#0A1628`, Teal `#0A7C6E`, Blue `#1B4F8A`, Cyan `#2196A6`, Gold `#C9943A`, Background `#F4F1EC`, Warm `#EDE9E1`, Border `#E5E0D8`
- **Fonts**: Instrument Serif (display headlines, diagnoses, stats), DM Mono (IDs, labels, buttons, badges), Lato (all body copy)
- **Aesthetic**: "Well-lit operating theatre, not a startup app" — warm off-white bg, deep navy data panels, teal for resolved/confirmed states only
- **Case ID Format**: `SY-XXXX`
- **Alert ID Format**: `SYN-BXXX`
- **Case Study ID Format**: `CS-XXXX`

## Six-Tier Reputation System
1. Resident — Account created + verified
2. Fellow — 5 contributions, 1 case submitted
3. Attending — 20 contributions, 3 diagnostic pivots
4. Consultant — Top 15% in specialty, 10+ consults
5. Fellow of Cortexa — Top 2% globally, peer-nominated
6. Founding Fellow — First 100 clinicians, permanent

## Key Pages
| Route | Page | Description |
|-------|------|-------------|
| `/` | Home | Muted, brand-forward landing page (full-width with bottom nav). Hero with SYNDEX logo + profile avatar link (top-right) + "Global Clinical Intelligence" tagline + "EXPLORE THE NETWORK" CTA. Live stats strip (cases/countries/outbreaks/specialists from /api/stats/aggregate + /api/outbreaks). Five tool cards (Feed, DDx Generator, Archive, Outbreaks, Profile). Live Pulse section below tools (cases indexed, resolved/open, outbreak clusters) with SSE pulse dot. Platform status footer (SSE status, ingestion, case count, version). |
| `/feed` | Live Data Feed | Full-width responsive dashboard (bypasses 480px container). Features: clean top nav (logo + SSE LIVE indicator + UTC clock + urgent badge + profile avatar), **carousel hero with two slides** toggled via NETWORK/OUTBREAKS tabs: (1) interactive world map with case markers from /api/cases + animated arcs from /api/alerts + NodeCard on click, (2) Live Outbreak Map showing 15 global outbreak alerts with severity-colored dots (critical/high/moderate/watch) + "VIEW ALL" button linking to /outbreaks, OutbreakAlertDrawer detail sheet on click. Both maps use React Simple Maps with GeoBackground. Live ticker below map (65s scroll speed, flag emojis), bottom navigation bar (FEED/ARCHIVE/SUBMIT/ALERTS/RANKS/PROFILE), spotlight bottom-sheet drawer with AI differential, platform impact stats, AI match alerts + recently cracked in 2-col grid, trending clinical clusters on navy, specialists online panel |
| `/outbreaks` | Outbreaks | Full-width outbreak intelligence page (bypasses 480px container). **LIVE DATA**: fetches from `/api/outbreaks` (TanStack Query + SSE `outbreak:update` auto-refetch), merges 15 seed alerts with 30+ dynamic cluster alerts generated from DB cases (tag clustering + country clustering). Features: sticky navy nav (SYNDEX OUTBREAKS + UTC clock + CRITICAL badge), live outbreak ticker (red-themed with flag emojis from dynamic data, 42s scroll), live indicator strip showing cluster count, stats strip (ACTIVE ALERTS / CRITICAL / NOVEL/UNKNOWN / DATA FEEDS), 4-tab view (ALERTS / MAP / LITERATURE / SOURCES) with badge counts. Filters (region/class/severity/search) apply to ALERTS + MAP tabs. Alert cards show severity-colored left border, pulsing dots for critical, case/death counts. MAP tab renders OutbreakMap with severity dots + compact alert list. LITERATURE shows 8 case studies/trials. SOURCES shows 21 global surveillance feeds. AlertDrawer bottom-sheet with full detail. Own bottom nav (FEED/OUTBREAKS/ARCHIVE/ALERTS/RANKS). |
| `/archive` | Archive | Filterable global case archive with tabs, hover states, CRACKED signature |
| `/case/:id` | Case Detail | Full clinical record: pivot card with glow, ML confidence widget (animated on unresolved), differential with strikethrough, gold pearl, timeline, action center with teal consult + amber outcome buttons always visible |
| `/submit` | Case Submission | Dual-mode (Ongoing/Study) with full field sets, live AI differential engine |
| `/consult/:id` | Consult Room | AI chat with teal-bordered AI messages, "I've Seen This" + Cold Case Sweep banners |
| `/leaderboard` | Leaderboard | Three-tab rankings with medal styling, gold #1 border, tier reference table |
| `/notifications` | Notifications | AI Match Intelligence page: case-to-case match display with source/matched case mini-cards side by side, alert types (match/seen_this/cold_sweep), confidence %, activity feed below. Uses matchedCaseId to resolve both sides of a match. |
| `/outcome/:id` | Outcome Loop | AI pivot suggestions, gold points card, loop closure |
| `/annotate/:id` | Image Annotator | Canvas with modality-specific backgrounds, click-to-place markers, AI findings overlay |
| `/case-studies` | Case Study Library | Filter pills, card layout with diagnostic pivot, detail view with hero card |
| `/profile` | User Profile | Editable personal dashboard: navy header with tier/reputation (EDIT button toggles inline form for name/specialty/country/institution/bio/response time), bio + institution cards below header, stats grid, contribution tabs, activity feed, achievements, points breakdown, tier ladder. PUT /api/profile persists overrides in KV store. |
| `/sourcer` | Case Sourcer | Full-width desktop admin tool: search 6 sources (PubMed, Europe PMC, OpenAlex, Semantic Scholar, CrossRef, WHO DON) individually or "PULL ALL SOURCES" bulk mode. Extract cases via Claude AI, import to PostgreSQL (max 50/batch). Renders outside 480px mobile container. |
| `/ddx` | DDx Generator + Case Review | Full-width page with two tabs, each with explanatory description text. (1) DDx Generator — enter clinical presentation, get AI-ranked differential with confidence bars, rationale, key discriminating tests, red flags, clinical pivot insight, and immediate workup actions. Bulk file upload (drag-and-drop + click-to-browse) for imaging, charts, reports below textarea. Example prompts provided. "OPEN CASE" CTA switches to Case Review tab. (2) Case Review Portal — 5-step wizard (Patient demographics, Timeline, Workup with symptom tags + labs/imaging/priorTx + bulk file upload for imaging/charts/reports, Narrative + question for network, Review + submit with attachment count). Submits real cases to /api/cases with file metadata. Back button returns to dashboard. |

## API Endpoints
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/cases` | Paginated cases (query: page, limit, search, status, region) returns `{items, total, page, pages}` |
| GET | `/api/cases/map` | Lightweight map markers `{id, flag, loc, country, resolved, dx, symptoms, crackedBy, crackedBySpec}` |
| GET | `/api/cases/ticker` | Top 15 unresolved cases for live ticker |
| GET | `/api/cases/recent` | Recent cases (limit param, default 20) for activity feeds |
| GET | `/api/cases/:id` | Single full case detail |
| POST | `/api/cases` | Submit new case (dual-mode: ongoing/study) |
| GET | `/api/alerts` | Match alerts |
| GET | `/api/specialists` | Specialist list |
| GET | `/api/leaderboard/:type` | Leaderboard by type (diagnostic/responder/regional) |
| GET | `/api/case-studies` | Case studies |
| GET | `/api/vectors` | Trending vectors |
| POST | `/api/outcomes` | Close outcome loop |
| POST | `/api/consult/message` | AI consultation |
| POST | `/api/differential` | AI differential diagnosis |
| POST | `/api/ddx/generate` | Rich DDx Generator — returns ranked differential with confidence/rationale/keyTests, redFlags, pivot, immediateActions |
| POST | `/api/uploads` | Bulk file upload (multer, up to 20 files, 25 MB each). Accepts images, DICOM, PDFs, docs. Returns file metadata (id, name, size, type, filename) |
| GET | `/api/uploads/:filename` | Serve uploaded file by filename (path-traversal protected) |
| POST | `/api/image-analysis` | AI image findings |
| POST | `/api/pivot-suggestions` | AI pivot analysis for outcome loop |
| GET | `/api/profile` | Current user profile with stats, contributions, activity, achievements, points |
| PUT | `/api/profile` | Update profile overrides (displayName, specialty, country, institution, bio, responseTimeGoal) — persists in KV store |
| GET | `/api/sourcer/search` | Proxy PubMed search with query and maxResults params |
| GET | `/api/sourcer/abstract/:pmid` | Fetch abstract text for a PubMed article |
| GET | `/api/sourcer/europepmc/search` | Search Europe PMC for case reports |
| GET | `/api/sourcer/europepmc/abstract/:source/:id` | Fetch abstract from Europe PMC |
| GET | `/api/sourcer/openalex/search` | Search OpenAlex (250M+ works) for case reports |
| GET | `/api/sourcer/semanticscholar/search` | Search Semantic Scholar for case reports |
| GET | `/api/sourcer/crossref/search` | Search CrossRef (140M+ DOIs) for case reports |
| GET | `/api/sourcer/who/search` | Search WHO Disease Outbreak News for outbreak reports |
| POST | `/api/sourcer/bulk-pull` | Query ALL 6 sources in parallel, deduplicate, return up to 100 articles |
| POST | `/api/sourcer/extract` | Claude AI extraction of structured case data from article |
| POST | `/api/sourcer/import` | Import extracted cases into PostgreSQL (max 50 per batch) |
| GET | `/api/stats/aggregate` | Platform aggregate stats (totalCases, countries, specialties, journals, sources, resolved, open) |
| GET | `/api/stats/ingestion` | Live ingestion progress (caseCount, target, status, progress %, queryIndex) |
| POST | `/api/ontology/enrich-all` | Batch-process all unenriched cases through Cortexia Atlas ontology schema via Claude (batches of 3, 1.5s delay) |
| GET | `/api/ontology/status` | Current enrichment progress (processed, total, errors, running) |
| GET | `/api/ontology/stats` | Ontology statistics (dx_type breakdown, disease categories, rare/ultra-rare counts, teaching cases, avg scores) |
| POST | `/api/ontology/reset` | Clear all ontology data from cases (admin utility) |

## Key Files
- `shared/schema.ts` — Types and Zod schemas (Case, Alert, CaseStudy, Clinician, etc.)
- `server/db.ts` — Drizzle + pg pool connection using DATABASE_URL
- `server/matching.ts` — Case-matching engine: generateCaseAlerts() computes pairwise tag overlap + dx similarity, generates match/cold_sweep alerts (SYN-A-XXX IDs), auto-runs at startup and after import/submit/outcome, 15s debounce, caps at 25 diverse alerts
- `server/storage.ts` — DatabaseStorage with async IStorage interface, seed data, and all CRUD methods. Leaderboard derived from specialists table (no hardcoded data). Profile activity/achievements/points computed from real case contributions.
- `server/routes.ts` — 30+ async API routes with Claude AI integration. 6 sourcer search endpoints (PubMed, Europe PMC, OpenAlex, Semantic Scholar, CrossRef, WHO DON) + bulk-pull. generateCaseAlerts() triggered on import/submit/outcome.
- `client/src/App.tsx` — Router with SVG bottom navigation (hides on form screens). Dashboard and Sourcer bypass 480px container for full-width rendering.
- `client/src/lib/constants.ts` — Brand colors, fonts, tier system
- `client/src/lib/outbreak-data.ts` — Shared outbreak types, 15 alerts, 21 sources, 8 studies, ticker data, filter constants. Used by both dashboard and outbreaks page.
- `client/src/pages/outbreaks.tsx` — Full outbreak intelligence page with 4-tab view, filters, map, literature, sources, alert drawer
- `client/src/components/syndex-ui.tsx` — Shared UI components (Dot, Pill, Avatar, TierBadge, CortexaLogo, SectionLabel, Spinner)
- `client/src/pages/case-sourcer.tsx` — Case Sourcer admin tool with 6-source selector + "PULL ALL SOURCES" bulk mode (full-width desktop)
- `client/src/index.css` — Cortexa-themed CSS variables + dashboard responsive classes (.syndex-shell, .syndex-hero, .syndex-hero-map, .syndex-hero-cases, .syndex-below, .syndex-grid-2) + keyframe animations (pulseRing, pulseDot, ticker, breathe, arcIn, nodeIn)

## Design Constraints
- **No emojis** (with exception): Text alternatives or Lucide icons used throughout
  - Country flags use 2-letter ISO codes (GB, SG, DE, etc.) except in the dashboard live ticker which uses flag emojis for visual geographic impact
  - CaseStudy `emoji` field uses 2-letter specialty codes
  - Navigation uses inline SVG icons (network graph, archive box, plus circle, bell, trophy)
- **Typography rules**: Instrument Serif ONLY for display headlines/stats/diagnoses. DM Mono ONLY for labels/IDs/buttons. Lato for everything else.
- **Color rules**: Teal ONLY for confirmed/resolved states + CTAs. Amber for active/pending. Gold for founding/premium tier only.
- **Signature elements**: "CRACKED BY:" line on every resolved case in lists. "What Cracked It" navy card with teal glow. AI messages with teal left border.

## Deployment & Ingestion
- **Deployment target**: `cloudrun` (autoscale)
- **Build**: `npm run build` (Vite frontend + esbuild server bundle -> dist/)
- **Run (prod)**: `node ./dist/index.cjs`
- **Runtime migrations**: `runStartupMigrations()` in `server/db.ts` adds missing columns (e.g. `ontology`) at server boot — handles prod DB schema sync since `db:push` can't run during build
- **Ingestion**: ENABLED — bulk ingestion (150+ disease queries, continuous until 1500+ cases then maintenance mode), auto-ingest every 10 min, outbreak ingest every 15 min, WHO ingest every 30 min. Starts 10s after server boot.
- **API payload optimisation**: gzip compression enabled via `compression` middleware. `/api/cases` is paginated (default 20/page) — frontend never loads full case list. Lightweight endpoints (`/map`, `/ticker`, `/recent`) serve minimal data for specific UI needs. Individual `/api/cases/:id` returns full case data including ontology. Scales to millions of cases.
- **KV store**: `kv_store` table (key varchar PK, value text) for persistent state (bulkQueryIndex, etc.)

## PWA
- **Manifest**: `client/public/manifest.json` — standalone display, portrait orientation, navy theme
- **Service Worker**: `client/public/sw.js` — cache-first for static assets, network-first for API calls with offline fallback
- **Icons**: icon-192.png, icon-512.png, icon-maskable-512.png, apple-touch-icon.png (generated from favicon via sharp)
- **Install prompt**: Dashboard shows branded install banner when `beforeinstallprompt` fires; dismissable with localStorage persistence
- **Registration**: Service worker registered in `client/src/main.tsx` on window load

## Cortexia Atlas Clinical Ontology
- **Schema**: `CaseOntology` interface in `shared/schema.ts` — JSONB column `ontology` on cases table
- **Fields**: dx_type (COMMON/UNCOMMON/RARE/ULTRA_RARE), disease_category array, icd10_code, icd11_code, orphanet_id, omim_id, snomed_ct_concept, confidence_level + score, diagnostic_odyssey_duration_days, clinicians_seen_prior, misdiagnoses_prior, rare_disease_triggers, age_range, biological_sex, illness_duration_category, trajectory, key_symptom_clusters, key_labs_flags, teaching_case_flag, data_quality_score, enriched_at
- **Enrichment**: POST `/api/ontology/enrich-all` processes cases through Claude with condensed ontology system prompt, normalizes nested/flat response formats
- **DDx/Panel integration**: Ontology context injected into DDx generator and MDT panel review system prompts (rare disease triggers, disease categories, minority signal policy)

## Dependencies
- `@anthropic-ai/sdk` — Claude AI
- `drizzle-orm` + `drizzle-zod` — ORM and schema validation
- `pg` — PostgreSQL client
- `react-simple-maps` — Interactive world map with real geography
- `framer-motion` — Animations
- `recharts` — Charts
- `wouter` — Client routing
- `@tanstack/react-query` — Data fetching
- `lucide-react` — Icons
- Full shadcn/ui component suite
