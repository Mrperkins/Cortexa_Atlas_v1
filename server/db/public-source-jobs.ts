import type {PoolClient} from "pg";
import {applyCheckedMigration} from "./migrations.ts";
export class PublicSourceProbeMigrationError extends Error {constructor(cause:unknown){super("public_source_probe_migration_failed",{cause});}}
export async function applyPublicSourceProbeJobs(client:PoolClient){try{return await applyCheckedMigration(client,{id:"0010_public_source_probe_jobs",filename:"0010_public_source_probe_jobs.sql",sha256:"5648a42c2278b1ce9d4690b3c2ead0dc45b22e94830c1a01f5ed4953b377a713"});}catch(e){throw new PublicSourceProbeMigrationError(e);}}
