// Neutral intermediate shapes for cold-start seeding.
//
// Each external source (DDXPlus, PMC oa_comm, MultiCaRe, the Orphanet/HPO/MONDO
// ontology spine, ClinicalTrials.gov) has its own raw format. A source adapter
// maps raw records -> SeedCase. normalize.ts then maps SeedCase -> ImportCase,
// the exact payload accepted by POST /api/sourcer/import (see server/routes.ts).

import type { SeedLicense } from "./license.ts";
import type { Differential } from "../../shared/schema.ts";

// Describes a seed source and its provenance/licensing. The loader gates on
// `license` before emitting any case.
export interface SeedSource {
  name: string; // e.g. "DDXPlus", "Orphanet-HPO", "PMC-oa_comm", "MultiCaRe"
  license: SeedLicense;
  sourceUrl?: string; // canonical landing page / dataset DOI
  attribution?: string; // required attribution string, if any (CC-BY / HPO)
}

// Source-agnostic case the corpus understands. Adapters fill what they have;
// missing fields degrade gracefully. `idSuffix` is a stable, source-unique id
// fragment used to build a deterministic, dedup-friendly case id.
export interface SeedCase {
  idSuffix: string; // stable per-record id within the source (e.g. orphanet code, ddxplus row #)
  presentation: string; // clinical narrative — the primary text that gets embedded
  symptoms: string[]; // discrete symptom phrases
  tags: string[]; // UPPERCASE system/category tags, e.g. ["NEUROLOGICAL","HEPATIC"]
  dx?: string | null; // ground-truth / final diagnosis
  differential?: Differential[]; // ranked differential when the source provides one
  cracked?: string | null; // the diagnostic pivot, when known
  pearl?: string | null; // teaching point
  treatment?: string | null;
  outcome?: string | null;
  resolved?: boolean; // default true for literature/reference cases
  // optional demographics/geo — purely reference, never PHI for seed data
  ageRange?: string | null;
  sex?: string | null;
  flag?: string; // 2-letter region code; defaults to "XX" (unknown/global)
  loc?: string;
  country?: string;
  // provenance passthrough
  pmid?: string | null;
  sourceUrl?: string | null;
  sourceAuthors?: string | null;
  sourceJournal?: string | null;
  sourcePubDate?: string | null;
}

// The exact shape consumed by POST /api/sourcer/import (one element of `cases`).
// Field names mirror server/routes.ts import handler so no endpoint change is needed.
export interface ImportCase {
  id: string;
  flag: string;
  loc: string;
  country: string;
  symptoms: string; // endpoint also accepts string[]; we always send a joined string
  tags: string[];
  resolved: boolean;
  dx: string | null;
  cracked: string | null;
  differential: Differential[];
  presentation: string;
  pearl: string | null;
  treatment: string | null;
  outcome: string | null;
  // case-study creation in the endpoint triggers on (resolved && pivot)
  pivot?: string;
  specialty?: string;
  title?: string;
  license?: string; // mandatory declared-label minimum at import; not verified source rights
  source: string;
  pmid: string | null;
  sourceUrl: string | null;
  sourceAuthors: string | null;
  sourceJournal: string | null;
  sourcePubDate: string | null;
}

// A source adapter is a generator/array of SeedCases plus its descriptor.
export interface SeedAdapter {
  source: SeedSource;
  build(): Iterable<SeedCase> | AsyncIterable<SeedCase>;
}
