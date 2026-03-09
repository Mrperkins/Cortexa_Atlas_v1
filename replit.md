# Syndex Health — Global Clinical Intelligence Platform

## Overview
A clinical intelligence platform for global case matching, AI-powered differential diagnosis, real-time specialist consultation, and clinician reputation tracking. Built as a fullstack JavaScript application.

## Architecture
- **Frontend**: React + TypeScript + Vite, styled with Tailwind CSS + inline styles matching Syndex brand
- **Backend**: Express.js with REST API endpoints
- **AI**: Anthropic Claude (claude-sonnet-4-6) via Replit AI Integrations for differential diagnosis, consult room, and image analysis
- **Storage**: In-memory (MemStorage) with rich mock clinical data — no database
- **Routing**: wouter for client-side routing

## Brand
- **Colors**: Navy `#0A1628`, Teal `#0E7C7B`, Gold `#C9943A`, Background `#F4F1EC`, Border `#E8E3DA`
- **Fonts**: Instrument Serif (headings), DM Mono (labels/UI), Inter (body)
- **Case ID Format**: `SY-XXXX`
- **Alert ID Format**: `SYN-BXXX`

## Six-Tier Reputation System
1. Resident — Account created
2. Fellow — 5 contributions
3. Attending — 20 contributions, 3 pivots
4. Consultant — Top 15%, 10+ consults
5. Fellow of Syndex — Top 2%, peer-nominated
6. Founding Fellow — First 100 clinicians

## Key Pages
| Route | Page | Description |
|-------|------|-------------|
| `/` | Dashboard | Stats, alerts, active cases, trending clusters |
| `/archive` | Archive | Filterable global case archive |
| `/case/:id` | Case Detail | Full case view with timeline, differential, actions |
| `/submit` | Case Submission | Multi-mode submission with live AI differential |
| `/consult/:id` | Consult Room | AI-powered clinical consultation chat |
| `/leaderboard` | Leaderboard | Three-tab reputation rankings |
| `/notifications` | Notifications | Alert feed with match, sweep, I've-seen-this types |
| `/outcome/:id` | Outcome Loop | Close cases and earn 1000 pts |
| `/annotate/:id` | Image Annotator | Canvas-based medical image annotation with AI |
| `/case-studies` | Case Study Library | Browseable published case studies |

## API Endpoints
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/cases` | All cases |
| GET | `/api/cases/:id` | Single case |
| POST | `/api/cases` | Submit new case |
| GET | `/api/alerts` | Match alerts |
| GET | `/api/specialists` | Specialist list |
| GET | `/api/leaderboard/:type` | Leaderboard by type |
| GET | `/api/case-studies` | Case studies |
| GET | `/api/vectors` | Trending vectors |
| POST | `/api/outcomes` | Close outcome loop |
| POST | `/api/consult/message` | AI consultation |
| POST | `/api/differential` | AI differential diagnosis |
| POST | `/api/image-analysis` | AI image findings |

## Key Files
- `shared/schema.ts` — Types and Zod schemas
- `server/storage.ts` — MemStorage with all mock data
- `server/routes.ts` — API routes with Claude AI integration
- `client/src/App.tsx` — Router and bottom navigation
- `client/src/lib/constants.ts` — Brand colors and tier system
- `client/src/components/syndex-ui.tsx` — Shared UI components
- `client/src/index.css` — Syndex-themed CSS variables

## Design Constraints
- **No emojis**: All emoji characters have been replaced with text alternatives throughout the codebase
  - Country flags use 2-letter ISO codes (GB, SG, DE, etc.)
  - CaseStudy `emoji` field uses 2-letter specialty codes (VH, PD, NR, ZN, OC, RD)
  - UI icons replaced with text/symbols: bell->"!", eye->"EYE", sweep->"CSW", checkmark->"OK", trophy->"PTS", brain->"Dx"
  - New cases get flag "XX" as default

## Dependencies
- `@anthropic-ai/sdk` — Claude AI
- `framer-motion` — Animations
- `recharts` — Charts
- `wouter` — Client routing
- `@tanstack/react-query` — Data fetching
- Full shadcn/ui component suite
