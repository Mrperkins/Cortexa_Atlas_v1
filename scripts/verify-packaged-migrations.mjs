import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { applyCheckedMigration as nativeApply } from "../server/db/migrations.ts";

const filenames = [
  "0004_atlas_command_continuous_workflow.sql",
  "0005_atlas_command_longitudinal_enterprise.sql",
  "0006_generated_alert_state.sql",
  "0007_generated_alert_review_revision.sql",
  "0008_legacy_case_id_capacity.sql",
  "0009_manual_source_provenance.sql",
  "0010_public_source_probe_jobs.sql",
  "0011_public_source_probe_recovery.sql",
  "0012_public_source_health_snapshots.sql",
  "0013_public_source_health_rebuild.sql",
];
const require = createRequire(import.meta.url);
const originalCwd = process.cwd();
const sandbox = await mkdtemp(join(tmpdir(), "atlas-packaged-migrations-"));

function fixtureClient({ history, failOn } = {}) {
  const calls = [];
  return {
    calls,
    async query(sql, values) {
      calls.push({ sql, values });
      if (sql === failOn) throw new Error("synthetic SQL failure");
      return { rows: history && sql.includes("SELECT sha256, filename") ? [history] : [] };
    },
  };
}

try {
  const bundle = join(sandbox, "artifact", "index.cjs");
  const packagedDirectory = join(sandbox, "artifact", "migrations");
  const unrelatedCwd = join(sandbox, "working-directory");
  await mkdir(packagedDirectory, { recursive: true });
  await mkdir(join(unrelatedCwd, "migrations"), { recursive: true });
  await build({
    entryPoints: [fileURLToPath(new URL("../server/db/migrations.ts", import.meta.url))],
    platform: "node",
    bundle: true,
    format: "cjs",
    minify: true,
    outfile: bundle,
    define: { "process.env.NODE_ENV": '"production"', "import.meta.url": "undefined" },
  });
  const { applyCheckedMigration } = require(bundle);
  process.chdir(unrelatedCwd);

  for (const filename of filenames) {
    const packaged = new URL(`../dist/migrations/${filename}`, import.meta.url);
    const sql = await readFile(new URL(`../migrations/${filename}`, import.meta.url), "utf8");
    assert.equal(await readFile(packaged, "utf8"), sql, "The production build must copy the checked SQL");
    const id = filename.slice(0, -4);
    const sha256 = createHash("sha256").update(sql).digest("hex");
    const migration = { id, filename, sha256 };
    const history = { filename, sha256 };
    const packagePath = join(packagedDirectory, filename);

    assert.equal(await nativeApply(fixtureClient({ history }), migration), "already_applied");
    await writeFile(join(unrelatedCwd, "migrations", filename), sql);
    const missing = fixtureClient();
    await assert.rejects(applyCheckedMigration(missing, migration), /atlas_migration_file_unavailable/);
    assert.deepEqual(missing.calls, [], "Missing packaged SQL must fail before database access");
    await writeFile(packagePath, sql + "\n-- synthetic checksum drift");
    const tampered = fixtureClient();
    await assert.rejects(applyCheckedMigration(tampered, migration), /atlas_migration_checksum_mismatch/);
    assert.deepEqual(tampered.calls, [], "Changed packaged SQL must fail before database access");
    await copyFile(packaged, packagePath);

    const fresh = fixtureClient();
    assert.equal(await applyCheckedMigration(fresh, migration), "applied");
    assert.equal(fresh.calls[3].sql, "BEGIN");
    assert.equal(fresh.calls[4].sql, sql);
    assert.deepEqual(fresh.calls[5].values, [id, filename, sha256]);
    assert.equal(fresh.calls[6].sql, "COMMIT");
    assert.match(fresh.calls.at(-1).sql, /pg_advisory_unlock/);

    const applied = fixtureClient({ history });
    assert.equal(await applyCheckedMigration(applied, migration), "already_applied");
    assert.equal(applied.calls.length, 4);
    assert.match(applied.calls.at(-1).sql, /pg_advisory_unlock/);

    const conflict = fixtureClient({ history: { ...history, filename: "different.sql" } });
    await assert.rejects(applyCheckedMigration(conflict, migration), /atlas_migration_history_conflict/);
    assert.equal(conflict.calls.length, 4);
    assert.match(conflict.calls.at(-1).sql, /pg_advisory_unlock/);

    const failing = fixtureClient({ failOn: sql });
    await assert.rejects(applyCheckedMigration(failing, migration), /synthetic SQL failure/);
    assert.deepEqual(failing.calls.slice(3, -1).map(call => call.sql), ["BEGIN", sql, "ROLLBACK"]);
    assert.match(failing.calls.at(-1).sql, /pg_advisory_unlock/);
  }
  console.log("Packaged Wave 2/3 SQL passed moved-bundle, missing, tampered, history and rollback fixtures.");
} finally {
  process.chdir(originalCwd);
  await rm(sandbox, { recursive: true, force: true });
}
