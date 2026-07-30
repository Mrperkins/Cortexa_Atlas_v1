import type { PoolClient } from "pg";
import { applyCheckedMigration } from "./migrations";

const WAVE_3_MIGRATION = {
  id: "0005_atlas_command_longitudinal_enterprise",
  filename: "0005_atlas_command_longitudinal_enterprise.sql",
  sha256: "8ce4f35a8430cac16ac2db1fd82e750ab054a45ee5f719fb14e37b3a0b3d5a48",
} as const;

export async function applyCommandLongitudinalEnterprise(
  client: PoolClient,
): Promise<void> {
  const result = await applyCheckedMigration(client, WAVE_3_MIGRATION);
  console.log(`[db] Atlas Command Wave 3 migration ${result}`);
}
