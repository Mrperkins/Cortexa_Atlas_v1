import type {PoolClient} from "pg";
import {applyCheckedMigration} from "./migrations.ts";
export class PublicSourceRecoveryMigrationError extends Error {constructor(cause:unknown){super("public_source_recovery_migration_failed",{cause});}}
export async function applyPublicSourceRecovery(client:PoolClient){try{return await applyCheckedMigration(client,{id:"0011_public_source_probe_recovery",filename:"0011_public_source_probe_recovery.sql",sha256:"2d0f3161374dca6758262c26d8de65194f4c4148f205135e73f4d53b0260293d"});}catch(e){throw new PublicSourceRecoveryMigrationError(e);}}
