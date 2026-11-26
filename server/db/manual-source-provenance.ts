import type { PoolClient } from "pg";
import { applyCheckedMigration } from "./migrations.ts";
export class ManualSourceProvenanceMigrationError extends Error {
  constructor(cause: unknown) { super("manual_source_provenance_migration_failed", { cause }); this.name = "ManualSourceProvenanceMigrationError"; }
}
export async function applyManualSourceProvenance(client: PoolClient) {
  try { return await applyCheckedMigration(client, {
    id: "0009_manual_source_provenance", filename: "0009_manual_source_provenance.sql",
    sha256: "50d3612ef03419b45d1912c041fd2fb70e60e8a06c6322dedad1c502add6ab25",
  }); } catch (cause) { throw new ManualSourceProvenanceMigrationError(cause); }
}
