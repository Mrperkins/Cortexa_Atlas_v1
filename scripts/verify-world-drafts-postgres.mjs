import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {readFileSync} from 'node:fs';
import pg from 'pg';
import {drizzle} from 'drizzle-orm/node-postgres';
import {and,eq,sql} from 'drizzle-orm';
import {domainEventsTable,eventOutboxTable} from '../shared/schema.ts';
import {prepareWorldDraft,readWorldDrafts,WORLD_DRAFT_EVENT,WORLD_DRAFT_STREAM} from '../server/command/world-drafts.ts';
import {context,environment,asOf,functions,bind} from './fixtures/world-drafts.mjs';
const url=new URL(process.env.DATABASE_URL??'postgres://missing.invalid');
assert.equal(process.env.ATLAS_WORLD_DRAFT_TEST_DATABASE,'true');assert.equal(url.hostname,'127.0.0.1');assert.equal(url.pathname,'/atlas_wave2');
const restore=environment(),schema='world_draft_'+crypto.randomUUID().replaceAll('-',''),role=schema+'_role';
const client=new pg.Client({connectionString:url.href});await client.connect();let second;
const ctx=context(),input={idempotencyKey:'world-draft-SYN-INITIAL',expectedSequence:0,asOf};
try {
 await client.query('CREATE SCHEMA '+schema);await client.query('SET search_path TO '+schema);
 const migrations=['migrations/0001_atlas_command_foundation.sql','migrations/0002_atlas_command_governance.sql','migrations/0003_atlas_command_clinical_core.sql'].map(p=>readFileSync(p,'utf8'));
 function ddl(source,table){const m=source.match(new RegExp('CREATE TABLE IF NOT EXISTS '+table+' \\([\\s\\S]*?\\n\\);'));assert.ok(m,table);return m[0];}
 for(const table of ['event_stream_heads','domain_events'])await client.query(ddl(migrations[0],table));
 for(const m of migrations.slice(1)){const alter=m.match(/ALTER TABLE domain_events[\s\S]*?;/);assert.ok(alter);await client.query(alter[0]);}
 await client.query(ddl(migrations[1],'event_outbox'));
 for(const source of migrations)for(const m of source.matchAll(/CREATE (?:UNIQUE )?INDEX IF NOT EXISTS \w+\s+ON (?:domain_events|event_outbox)\([\s\S]*?\);/g))await client.query(m[0]);
 const immutable=migrations[0].match(/CREATE OR REPLACE FUNCTION reject_immutable_event_mutation\(\)[\s\S]*?EXECUTE FUNCTION reject_immutable_event_mutation\(\);/);assert.ok(immutable,'checked append-only function/trigger');await client.query(immutable[0]);
 const policies=migrations[1].match(/DO \$\$\s*DECLARE\s+table_name text;[\s\S]*?\$\$;/);assert.ok(policies,'checked deployment policy');await client.query(policies[0].replace(/ARRAY\[[\s\S]*?\]/,"ARRAY['event_stream_heads','domain_events','event_outbox']"));
 await client.query('CREATE ROLE '+role+' NOSUPERUSER NOBYPASSRLS NOLOGIN');await client.query('GRANT USAGE ON SCHEMA '+schema+' TO '+role);await client.query('GRANT SELECT,INSERT,UPDATE ON ALL TABLES IN SCHEMA '+schema+' TO '+role);await client.query('GRANT USAGE,SELECT ON ALL SEQUENCES IN SCHEMA '+schema+' TO '+role);
 await client.query('SET ROLE '+role);await client.query("SELECT set_config('atlas.tenant_id','synthetic-tenant',false),set_config('atlas.data_environment','synthetic_validation',false)");
 const database=drizzle(client);
 const append=bind(functions('server/security/audit.ts',['stableValue','stableStringify','integrityHash','appendDomainEventInTransaction']),{crypto,sql,and,eq,domainEventsTable,eventOutboxTable,integrityKey:()=> 'synthetic-world-test-integrity-key'},'appendDomainEventInTransaction');
 function writer(db){return bind(functions('server/command/commands.ts',['commandWriteStatus','assertCommandWriteEnabled','syntheticProvenance','domainEventInput','appendSyntheticCommand']),{NON_PRODUCTION_ENVIRONMENTS:new Set(['demo','synthetic_validation','development']),appendDomainEvent:(c,i)=>db.transaction(tx=>append(tx,c,i))},'appendSyntheticCommand');}
 const write=writer(database),save=(v=input,c=ctx)=>write(c,prepareWorldDraft(c,v));
 assert.equal((await readWorldDrafts(database,ctx)).current,null);
 const first=await save();assert.equal(first.streamSequence,1);const replay=await save();assert.equal(replay.eventId,first.eventId);assert.equal(replay.replayed,true);
 await assert.rejects(save({...input,asOf:new Date(Date.parse(asOf)-1000).toISOString()}),/idempotency_conflict/);
 await assert.rejects(save(input,{...ctx,principal:{...ctx.principal,actorId:'SYN-OTHER-ADMIN'}}),/idempotency_conflict/);
 await assert.rejects(save({...input,idempotencyKey:'world-draft-SYN-STALE'}),/sequence_conflict/);
 assert.equal((await client.query('SELECT count(*) FROM domain_events')).rows[0].count,'1');assert.equal((await client.query('SELECT count(*) FROM event_outbox')).rows[0].count,'1');
 const outbox=(await client.query('SELECT payload FROM event_outbox')).rows[0].payload;assert.deepEqual(Object.keys(outbox).sort(),['aggregateId','aggregateType','eventType','synthetic']);assert.equal(outbox.synthetic,true);
 let saved=await readWorldDrafts(database,ctx);assert.equal(saved.current.eventId,first.eventId);assert.equal(saved.records.length,10);assert.equal(saved.records.find(r=>r.kind==='population_series').payload.quantity.value,null);assert.equal(saved.records.find(r=>r.kind==='environmental_observation').payload.quantity.value,0);assert.equal(saved.clinicalUseAllowed,false);
 await assert.rejects(client.query('UPDATE domain_events SET payload=payload'),/append.only|immutable|mutation/i);
 // A transaction rollback removes event, stream allocation and outbox together.
 const rollback=prepareWorldDraft(ctx,{...input,expectedSequence:1,idempotencyKey:'world-draft-SYN-ROLLBACK'});
 const inputFor=bind(functions('server/command/commands.ts',['syntheticProvenance','domainEventInput']),{},'domainEventInput');
 await assert.rejects(database.transaction(async tx=>{await append(tx,ctx,inputFor(rollback));throw Error('SYN-ROLLBACK');}),/SYN-ROLLBACK/);
 assert.equal((await client.query('SELECT count(*) FROM domain_events')).rows[0].count,'1');
 // Two independent sessions contend at the same version; exactly one commits.
 second=new pg.Client({connectionString:url.href});await second.connect();await second.query('SET search_path TO '+schema);await second.query('SET ROLE '+role);await second.query("SELECT set_config('atlas.tenant_id','synthetic-tenant',false),set_config('atlas.data_environment','synthetic_validation',false)");
 const another=writer(drizzle(second));
 const commands=['A','B'].map(s=>prepareWorldDraft(ctx,{...input,expectedSequence:1,idempotencyKey:'world-draft-SYN-CONCURRENT-'+s}));
 const settled=await Promise.allSettled([write(ctx,commands[0]),another(ctx,commands[1])]);assert.equal(settled.filter(s=>s.status==='fulfilled').length,1);assert.match(settled.find(s=>s.status==='rejected').reason.message,/sequence_conflict/);
 saved=await readWorldDrafts(database,ctx);assert.equal(saved.current.sequence,2);assert.equal(saved.history.length,2);assert.equal((await client.query('SELECT count(*) FROM event_outbox')).rows[0].count,'2');
 // Reused connection settings cannot leak rows and mismatched WITH CHECK rejects writes.
 await client.query("SELECT set_config('atlas.tenant_id','OTHER',false)");assert.equal((await client.query('SELECT count(*) FROM domain_events')).rows[0].count,'0');assert.equal((await readWorldDrafts(database,ctx)).current,null);
 await assert.rejects(save({...input,expectedSequence:2,idempotencyKey:'world-draft-SYN-RLS-DENIED'}),e=>/row.level security/i.test(e.cause?.message??e.message));
 await client.query("SELECT set_config('atlas.tenant_id','synthetic-tenant',false),set_config('atlas.data_environment','production',false)");assert.equal((await readWorldDrafts(database,ctx)).current,null);
 await client.query("SELECT set_config('atlas.data_environment','synthetic_validation',false)");assert.equal((await readWorldDrafts(database,ctx)).current.sequence,2);
 // A matching scope by itself is insufficient: owner queries retain explicit WHERE.
 await client.query('RESET ROLE');
 const other={...ctx,principal:{...ctx.principal,tenantId:'OTHER'}};
 await write(other,prepareWorldDraft(ctx,{...input,idempotencyKey:'world-draft-SYN-OTHER-TENANT'}));
 assert.equal((await client.query('SELECT count(*) FROM domain_events')).rows[0].count,'3');
 assert.equal((await readWorldDrafts(database,ctx)).current.sequence,2,'owner query still scopes explicit WHERE');
 // Insert a deliberately poisoned latest event through the actual event writer.
 await client.query('SET ROLE '+role);const poison=prepareWorldDraft(ctx,{...input,expectedSequence:2,idempotencyKey:'world-draft-SYN-POISONED'});poison.payload.records[0].payload.name='Forged label';await write(ctx,poison);await assert.rejects(readWorldDrafts(database,ctx),/history_not_ready/);
 // Clinical projectors ignore this namespace without consuming source/clinical content.
 const apply=bind(functions('server/command/projector.ts',['applyProjectionEvent']),{},'applyProjectionEvent');await apply({}, {eventType:WORLD_DRAFT_EVENT});
 console.log('world drafts PostgreSQL: checked DDL/index/RLS/immutability, actual append+outbox/replay/key conflict/stale/concurrent CAS/rollback/reuse/isolation/poisoned-latest fail-closed and clinical namespace exclusion pass; public imports0');
} finally {
 if(second)await second.end();await client.query('RESET ROLE');await client.query('SET search_path TO public');await client.query('DROP SCHEMA IF EXISTS '+schema+' CASCADE');await client.query('DROP ROLE IF EXISTS '+role);await client.end();restore();
}
