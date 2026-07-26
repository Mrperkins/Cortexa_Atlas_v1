import type { DataEnvironment } from "../../shared/runtime.ts";
import { getRuntimeInfo } from "../safety/truth.ts";

const SAFE_DATABASE_SETTING = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/;

export interface AtlasDeploymentScope {
  tenantId: string;
  organizationId: string;
  dataEnvironment: DataEnvironment;
  productionLike: boolean;
}

function safeSetting(name: string, value: string): string {
  if (!SAFE_DATABASE_SETTING.test(value)) {
    throw new Error(`${name}_contains_unsupported_characters`);
  }
  return value;
}

export function getDeploymentScope(): AtlasDeploymentScope {
  const runtime = getRuntimeInfo();
  const productionLike =
    runtime.dataEnvironment === "production" ||
    runtime.dataEnvironment === "staging";
  const tenantId =
    process.env.ATLAS_TENANT_ID?.trim() ||
    (productionLike ? "" : "synthetic-tenant");
  const organizationId =
    process.env.ATLAS_ORGANIZATION_ID?.trim() ||
    (productionLike ? "" : "synthetic-organization");

  if (!tenantId) throw new Error("ATLAS_TENANT_ID_required");
  if (!organizationId) throw new Error("ATLAS_ORGANIZATION_ID_required");

  return {
    tenantId: safeSetting("ATLAS_TENANT_ID", tenantId),
    organizationId: safeSetting("ATLAS_ORGANIZATION_ID", organizationId),
    dataEnvironment: runtime.dataEnvironment,
    productionLike,
  };
}

/**
 * PostgreSQL row policies read these transaction-stable connection settings. Atlas
 * currently runs one tenant/environment per deployment, so every pooled connection
 * receives the same scope before any query can execute.
 */
export function postgresScopeOptions(): string {
  const scope = getDeploymentScope();
  const existing = process.env.PGOPTIONS?.trim();
  return [
    existing,
    `-c atlas.tenant_id=${scope.tenantId}`,
    `-c atlas.organization_id=${scope.organizationId}`,
    `-c atlas.data_environment=${scope.dataEnvironment}`,
  ]
    .filter(Boolean)
    .join(" ");
}
