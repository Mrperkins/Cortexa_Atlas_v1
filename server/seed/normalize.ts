// SeedCase -> ImportCase normalization + license enforcement + batching.
//
// This is the choke point between source adapters and Atlas's import endpoint.
// Everything that reaches the corpus passes through normalizeCase(), which:
//   1. refuses non-commercial-licensed sources (assertCommercialUse)
//   2. builds a deterministic, source-namespaced case id (good for dedup —
//      the endpoint skips ids that already exist)
//   3. maps the neutral SeedCase onto the exact /api/sourcer/import field names.

import { assertCommercialUse } from "./license.ts";
import type { ImportCase, SeedCase, SeedSource } from "./types.ts";

// The import endpoint caps a batch at 50 cases.
export const IMPORT_BATCH_LIMIT = 50;

// Deterministic id: "SEED-<SRC>-<suffix>", uppercased & sanitized. Deterministic
// ids make re-running the seeder idempotent (existing ids are skipped server-side).
export function seedCaseId(source: SeedSource, idSuffix: string): string {
  const src = source.name.replace(/[^A-Za-z0-9]/g, "").slice(0, 8).toUpperCase();
  const suffix = String(idSuffix).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 24).toUpperCase();
  return `SEED-${src}-${suffix}`;
}

export function normalizeCase(source: SeedSource, c: SeedCase): ImportCase {
  // Gate: hard-fail if the source is not cleared for commercial use.
  assertCommercialUse(source.name, source.license);

  const resolved = c.resolved ?? true;
  const symptoms = (c.symptoms ?? []).filter(Boolean).join(", ");

  return {
    id: seedCaseId(source, c.idSuffix),
    flag: c.flag ?? "XX",
    loc: c.loc ?? "Reference",
    country: c.country ?? "Global",
    symptoms,
    tags: (c.tags ?? []).map((t) => t.toUpperCase()),
    resolved,
    dx: c.dx ?? null,
    cracked: c.cracked ?? null,
    differential: c.differential ?? [],
    presentation: c.presentation,
    pearl: c.pearl ?? null,
    treatment: c.treatment ?? null,
    outcome: c.outcome ?? null,
    // Only set pivot for resolved cases so the endpoint mints a CaseStudy.
    pivot: resolved ? c.cracked ?? undefined : undefined,
    license: source.license,
    source: source.name,
    pmid: c.pmid ?? null,
    sourceUrl: c.sourceUrl ?? source.sourceUrl ?? null,
    sourceAuthors: c.sourceAuthors ?? source.attribution ?? null,
    sourceJournal: c.sourceJournal ?? null,
    sourcePubDate: c.sourcePubDate ?? null,
  };
}

// Split an array into <=IMPORT_BATCH_LIMIT chunks for the import endpoint.
export function intoBatches<T>(items: T[], size: number = IMPORT_BATCH_LIMIT): T[][] {
  if (size < 1) throw new Error("batch size must be >= 1");
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

// Convenience: run an adapter's SeedCases through the gate + mapper.
export async function normalizeAll(
  source: SeedSource,
  cases: Iterable<SeedCase> | AsyncIterable<SeedCase>,
): Promise<ImportCase[]> {
  const out: ImportCase[] = [];
  for await (const c of cases as AsyncIterable<SeedCase>) {
    out.push(normalizeCase(source, c));
  }
  return out;
}
