import type { PoolClient } from "pg";
import { applyCheckedMigration } from "./migrations";

export async function applyGeneratedAlertState(client: PoolClient): Promise<void> {
  await applyCheckedMigration(client, {
    id: "0006_generated_alert_state",
    filename: "0006_generated_alert_state.sql",
    sha256: "38f32e17ca6e3f4e1c53df97b89661a1ef1f2e900fdaf11ccf96aac8a8710a8f",
  });
}
