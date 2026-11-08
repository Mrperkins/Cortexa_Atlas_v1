// Verification artifact only. Fake query client; no DB or application changes.
// Native source is the control; CJS bundling matches script/build.ts's format.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { applyCheckedMigration as nativeApply } from "../../../server/db/migrations.ts";

const filename = "0004_atlas_command_continuous_workflow.sql";
const descriptor = {
  id: "0004_atlas_command_continuous_workflow", filename,
  sha256: createHash("sha256").update(readFileSync(new URL(`../../../migrations/${filename}`, import.meta.url))).digest("hex"),
};
let fakeQueries = 0;
const client = { query: async sql => {
  fakeQueries++;
  return { rows: /SELECT sha256, filename/.test(sql) ? [{ sha256: descriptor.sha256, filename }] : [] };
} };
assert.equal(await nativeApply(client, descriptor), "already_applied");
const controlQueries = fakeQueries;
fakeQueries = 0;
const result = await build({
  entryPoints: [fileURLToPath(new URL("../../../server/db/migrations.ts", import.meta.url))],
  platform: "node", bundle: true, format: "cjs", minify: true, write: false,
  define: { "process.env.NODE_ENV": '"production"' }, logLevel: "silent",
});
const module = { exports: {} };
new Function("require", "module", "exports", result.outputFiles[0].text)(createRequire(import.meta.url), module, module.exports);
let outcome = null, failure = null;
try { outcome = await module.exports.applyCheckedMigration(client, descriptor); }
catch (error) { failure = { code: error.code, name: error.name, message: error.message }; }
console.log(JSON.stringify({
  sourceModule: "server/db/migrations.ts", productionBuildFormat: "cjs",
  nativeControl: "already_applied", nativeFakeQueries: controlQueries,
  bundledOutcome: outcome, bundledFailure: failure, bundledFakeQueries: fakeQueries,
  actualDatabaseConnections: 0, actualDdlApplied: 0,
  buildWarnings: result.warnings.map(warning => warning.id),
}, null, 2));
assert.equal(failure, null, "Production-format checked migration must read existing SQL without an import.meta error");
assert.equal(outcome, "already_applied");
