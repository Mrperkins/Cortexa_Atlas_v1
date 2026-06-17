// Cold-start loader: runs a SeedAdapter through the license gate + normalizer
// and POSTs batches to Atlas's existing POST /api/sourcer/import endpoint.
//
// This needs a running Atlas instance (ATLAS_BASE_URL, default http://localhost:5000)
// reachable on the network. It changes NOTHING in Atlas's code path — it reuses the
// import endpoint, so embeddings (lazy job) and ontology enrichment fire as usual.
//
// Usage (after wiring a real dataset loader into an adapter):
//   ATLAS_BASE_URL=http://localhost:5000 node --experimental-strip-types \
//     server/seed/seedAtlas.ts
//
// Datasets are fetched/parsed by source-specific loaders (not included — they
// depend on the files you download). Each loader returns a SeedAdapter; pass it
// to seedFromAdapter().

import { IMPORT_BATCH_LIMIT, intoBatches, normalizeCase } from "./normalize.ts";
import type { ImportCase, SeedAdapter } from "./types.ts";

export interface SeedRunOptions {
  atlasBaseUrl?: string;
  batchSize?: number;
  throttleMs?: number; // pause between batches to let lazy embed/enrich keep up
  dryRun?: boolean; // normalize + log, but do not POST
}

export interface SeedRunResult {
  source: string;
  prepared: number;
  imported: number;
  batches: number;
}

async function postBatch(baseUrl: string, cases: ImportCase[]): Promise<number> {
  const res = await fetch(`${baseUrl}/api/sourcer/import`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ cases }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`import failed (${res.status}): ${text.slice(0, 200)}`);
  }
  const json = (await res.json()) as { count?: number };
  return json.count ?? 0;
}

export async function seedFromAdapter(
  adapter: SeedAdapter,
  opts: SeedRunOptions = {},
): Promise<SeedRunResult> {
  const baseUrl = opts.atlasBaseUrl ?? process.env.ATLAS_BASE_URL ?? "http://localhost:5000";
  const batchSize = Math.min(opts.batchSize ?? IMPORT_BATCH_LIMIT, IMPORT_BATCH_LIMIT);
  const throttleMs = opts.throttleMs ?? 750;

  // Gate + normalize every case up front (license enforced here; throws on violation).
  const prepared: ImportCase[] = [];
  for await (const c of adapter.build() as AsyncIterable<Parameters<typeof normalizeCase>[1]>) {
    prepared.push(normalizeCase(adapter.source, c));
  }

  const batches = intoBatches(prepared, batchSize);
  let imported = 0;
  for (let i = 0; i < batches.length; i++) {
    if (opts.dryRun) {
      console.log(`[seed] (dry-run) batch ${i + 1}/${batches.length}: ${batches[i].length} cases`);
      continue;
    }
    const count = await postBatch(baseUrl, batches[i]);
    imported += count;
    console.log(`[seed] batch ${i + 1}/${batches.length}: +${count} (total ${imported})`);
    if (i < batches.length - 1 && throttleMs > 0) {
      await new Promise((r) => setTimeout(r, throttleMs));
    }
  }

  return { source: adapter.source.name, prepared: prepared.length, imported, batches: batches.length };
}
