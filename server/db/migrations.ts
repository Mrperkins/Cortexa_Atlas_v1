import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { PoolClient } from "pg";

export interface CheckedMigration {
  id: string;
  filename: string;
  sha256: string;
}

function migrationCandidates(filename: string): string[] {
  // The production CommonJS bundle ships checked SQL beside its entry point.
  // Resolve it there even when the process is launched from another directory.
  if (typeof __dirname === "string") {
    return [resolve(__dirname, "migrations", filename)];
  }

  const moduleDirectory = dirname(fileURLToPath(import.meta.url));
  return [
    resolve(process.cwd(), "migrations", filename),
    resolve(process.cwd(), "dist", "migrations", filename),
    resolve(moduleDirectory, "..", "..", "migrations", filename),
    resolve(moduleDirectory, "migrations", filename),
  ];
}

async function readMigration(filename: string): Promise<string> {
  const failures: string[] = [];
  for (const path of migrationCandidates(filename)) {
    try {
      return await readFile(path, "utf8");
    } catch (error) {
      const code =
        error && typeof error === "object" && "code" in error
          ? String(error.code)
          : "read_failed";
      failures.push(`${path}:${code}`);
    }
  }
  throw new Error(`atlas_migration_file_unavailable:${filename}:${failures.join(",")}`);
}

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export async function applyCheckedMigration(
  client: PoolClient,
  migration: CheckedMigration,
): Promise<"applied" | "already_applied"> {
  const sql = await readMigration(migration.filename);
  const actualChecksum = sha256(sql);
  if (actualChecksum !== migration.sha256) {
    throw new Error(
      `atlas_migration_checksum_mismatch:${migration.id}:${actualChecksum}`,
    );
  }

  await client.query(`
    CREATE TABLE IF NOT EXISTS atlas_schema_migrations (
      migration_id varchar(120) PRIMARY KEY,
      filename varchar(240) NOT NULL,
      sha256 varchar(64) NOT NULL,
      applied_at timestamptz NOT NULL DEFAULT NOW()
    )
  `);
  await client.query(
    `SELECT pg_advisory_lock(hashtext('atlas-command-schema-migrations'))`,
  );
  try {
    const existing = await client.query<{
      sha256: string;
      filename: string;
    }>(
      `SELECT sha256, filename
       FROM atlas_schema_migrations
       WHERE migration_id = $1`,
      [migration.id],
    );
    if (existing.rows[0]) {
      if (
        existing.rows[0].sha256 !== migration.sha256 ||
        existing.rows[0].filename !== migration.filename
      ) {
        throw new Error(`atlas_migration_history_conflict:${migration.id}`);
      }
      return "already_applied";
    }

    await client.query("BEGIN");
    try {
      await client.query(sql);
      await client.query(
        `INSERT INTO atlas_schema_migrations (
          migration_id,
          filename,
          sha256
        ) VALUES ($1, $2, $3)`,
        [migration.id, migration.filename, migration.sha256],
      );
      await client.query("COMMIT");
      return "applied";
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  } finally {
    await client.query(
      `SELECT pg_advisory_unlock(hashtext('atlas-command-schema-migrations'))`,
    );
  }
}
