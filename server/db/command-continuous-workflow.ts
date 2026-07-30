import type { PoolClient } from "pg";
import { applyCheckedMigration } from "./migrations";

const WAVE_2_MIGRATION = {
  id: "0004_atlas_command_continuous_workflow",
  filename: "0004_atlas_command_continuous_workflow.sql",
  sha256: "fbbd7bd70fc3a2e7b86d9b5eda252ac2a607af0cc6b4a35a87d3957b16ece826",
} as const;

export async function applyCommandContinuousWorkflow(
  client: PoolClient,
): Promise<void> {
  const result = await applyCheckedMigration(client, WAVE_2_MIGRATION);
  console.log(`[db] Atlas Command Wave 2 migration ${result}`);
}
