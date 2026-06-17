// Seed a RUNNING Atlas with the synthetic CC0 demo corpus, so the loop has matchable
// content immediately (works via text-search even before a Voyage key is set).
//   ATLAS_BASE_URL=http://localhost:5000 node --experimental-strip-types scripts/seed-demo.mjs
//
// Idempotent (deterministic ids). Uses the existing license-gated seed pipeline.

import { demoAdapter } from "../server/seed/sources/demoCases.ts";
import { seedFromAdapter } from "../server/seed/seedAtlas.ts";

const dryRun = process.argv.includes("--dry-run");
const result = await seedFromAdapter(demoAdapter(), { dryRun });
console.log(`[seed-demo] ${dryRun ? "(dry-run) " : ""}prepared=${result.prepared} imported=${result.imported} batches=${result.batches}`);
