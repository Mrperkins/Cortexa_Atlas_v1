import type {PoolClient} from "pg";
import {applyCheckedMigration} from "./migrations.ts";
export class PublicSourceHealthMigrationError extends Error {constructor(cause:unknown){super("public_source_health_migration_failed",{cause});}}
export async function applyPublicSourceHealth(client:PoolClient){try{await applyCheckedMigration(client,{id:"0012_public_source_health_snapshots",filename:"0012_public_source_health_snapshots.sql",sha256:"2954e3de6c5addf207341d117a82641b29af168c8bc9c2a721b9f139a0124a3e"});return await applyCheckedMigration(client,{id:"0013_public_source_health_rebuild",filename:"0013_public_source_health_rebuild.sql",sha256:"53641b1619dd14303bfa72a63b0d117ddef127452049936c0edc3dec8c425cd9"});}catch(e){throw new PublicSourceHealthMigrationError(e);}}
