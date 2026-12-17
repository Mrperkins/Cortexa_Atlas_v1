import type { PoolClient } from "pg";
import { applyCheckedMigration } from "./migrations.ts";

export class LegacyCaseIdCapacityError extends Error {
  constructor(cause: unknown) {
    super("legacy_case_id_capacity_migration_failed", { cause });
    this.name = "LegacyCaseIdCapacityError";
  }
}

export async function applyLegacyCaseIdCapacity(client: PoolClient) {
  try { return await applyCheckedMigration(client, {
    id: "0008_legacy_case_id_capacity",
    filename: "0008_legacy_case_id_capacity.sql",
    sha256: "2cfed9e4d98c6202d1fac93a1a53365aedbfa68078a6427d170db7f573a8e24d",
  }); } catch (cause) { throw new LegacyCaseIdCapacityError(cause); }
}
