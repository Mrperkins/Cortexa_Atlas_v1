import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {drizzle} from 'drizzle-orm/node-postgres';
import {sql} from 'drizzle-orm';
import {functions,bind,context} from './fixtures/world-drafts.mjs';
import {resolveOutcomeContributionReview} from '../server/command/outcome-attribution.ts';
const url=new URL(process.env.DATABASE_URL??'postgres://missing.invalid');
assert.equal(process.env.ATLAS_OUTCOME_TEST_DATABASE,'true');assert.equal(url.hostname,'127.0.0.1');assert.equal(url.pathname,'/atlas_wave2');
const client=new pg.Client({connectionString:url.href}),schema='investigation_org_'+randomUUID().replaceAll('-','');await client.connect();
try{
 await client.query('CREATE SCHEMA '+schema);await client.query('SET search_path TO '+schema);
 // Disposable SQL fixture for actual workflow queries, deliberately owner-level
 // with no RLS. Existing checked-migration/isolation suites run separately.
 await client.query(`CREATE TABLE investigations(id text,tenant_id text,organization_id text,data_environment text,state text,projection_version integer,owner_id text,synthetic boolean);
 CREATE TABLE domain_events(event_id text,tenant_id text,organization_id text,data_environment text,event_type text,actor_id text,occurred_at timestamptz DEFAULT '2026-01-01',recorded_at timestamptz DEFAULT '2026-01-01',event_position serial,stream_id text,verification text,source_system text DEFAULT 'atlas.synthetic.command',payload jsonb DEFAULT '{}');`);
 for(const table of ['investigation_links','investigation_hypotheses','investigation_contributions','investigation_decisions','command_actions','investigation_outcomes']){
  await client.query('CREATE TABLE '+table+`(id text,tenant_id text,organization_id text DEFAULT 'synthetic-organization',data_environment text,investigation_id text,source_event_id text,created_at timestamptz DEFAULT now(),decided_at timestamptz DEFAULT now(),updated_at timestamptz DEFAULT now(),target_type text,target_id text,relationship text,author_id text,synthetic boolean DEFAULT true,independent_initial_opinion boolean DEFAULT false,revealed_at timestamptz,reveal_group_id text)`);
 }
 const c=context(),db=drizzle(client),org=c.principal.organizationId,tenant=c.principal.tenantId,env=c.dataEnvironment;
 await client.query('INSERT INTO investigations VALUES($1,$2,$3,$4,$5,1,$6,true)',['SYN-INV',tenant,org,env,'open','SYN-OWNER']);
 const services={db,sql,drainCommandProjector:async()=>{}};
 services.investigationProjection=bind(functions('server/command/workflow.ts',['investigationProjection']),services,'investigationProjection');
 const workspace=bind(functions('server/command/workflow.ts',['getInvestigationWorkspace']),services,'getInvestigationWorkspace');
 const event=async(id,eventOrg,type,payload={})=>client.query('INSERT INTO domain_events(event_id,tenant_id,organization_id,data_environment,event_type,actor_id,stream_id,payload) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',[id,tenant,eventOrg,env,type,c.principal.actorId,'investigation:SYN-INV',JSON.stringify({investigationId:'SYN-INV',...payload})]);
 for(const [suffix,eventOrg] of [['OK',org],['FOREIGN','SYN-OTHER-ORG']]){
  await event('SYN-E-'+suffix,eventOrg,'atlas.command.investigation.outcome.confirmed.v1',{outcomeId:'SYN-'+suffix,decisiveContributionReview:{marker:suffix}});
  for(const table of ['investigation_links','investigation_hypotheses','investigation_contributions','investigation_decisions','command_actions','investigation_outcomes'])await client.query('INSERT INTO '+table+'(id,tenant_id,data_environment,investigation_id,source_event_id,author_id) VALUES($1,$2,$3,$4,$5,$6)',['SYN-'+suffix,tenant,env,'SYN-INV','SYN-E-'+suffix,c.principal.actorId]);
 }
 const eventCount=async()=>Number((await client.query('SELECT count(*) AS n FROM domain_events')).rows[0].n);const eventsBeforeRead=await eventCount();
 let view=await workspace(c,'SYN-INV');assert.equal(await eventCount(),eventsBeforeRead,'workspace read adds no canonical events');
 for(const key of ['links','evidenceBoard','contributions','decisions','actions'])assert.deepEqual(view[key].map(x=>x.id),['SYN-OK'],key);
 assert.equal(view.outcome.id,'SYN-OK');assert.deepEqual(view.outcome.decisiveContributionReview,{marker:'OK'});assert.deepEqual(view.timeline.map(x=>x.eventId),['SYN-E-OK']);
 for(const [table,key] of [['investigation_contributions','contributions'],['investigation_decisions','decisions'],['command_actions','actions'],['investigation_outcomes','outcome']]){
  await client.query('UPDATE '+table+" SET organization_id='SYN-OTHER-ORG' WHERE id='SYN-OK'");const hidden=await workspace(c,'SYN-INV');assert.ok(key==='outcome'?hidden.outcome===null:hidden[key].length===0,'projection organization independently enforced');await client.query('UPDATE '+table+" SET organization_id=$1 WHERE id='SYN-OK'",[org]);
 }
 await client.query("UPDATE investigations SET organization_id='SYN-OTHER-ORG'");
 // Exact old omission reproduces the defect against the same fixture.
 assert.equal((await client.query('SELECT id FROM investigations WHERE tenant_id=$1 AND data_environment=$2 AND id=$3 AND synthetic=true',[tenant,env,'SYN-INV'])).rowCount,1);
 await assert.rejects(workspace(c,'SYN-INV'),/investigation_not_registered/);
 await client.query('UPDATE investigations SET organization_id=$1',[org]);
 for(const ctx of [{...c,principal:{...c.principal,organizationId:'SYN-OTHER-ORG'}},{...c,principal:{...c.principal,tenantId:'SYN-OTHER'}},{...c,dataEnvironment:'demo'}])await assert.rejects(workspace(ctx,'SYN-INV'),/investigation_not_registered/);
 // A foreign contribution or a foreign reveal may not award outcome credit.
 await client.query('DELETE FROM investigation_contributions');
 await client.query("INSERT INTO investigation_contributions(id,tenant_id,data_environment,investigation_id,source_event_id,author_id,independent_initial_opinion,reveal_group_id,revealed_at) VALUES('SYN-C',$1,$2,'SYN-INV','SYN-CONTRIB','SYN-AUTHOR',true,'SYN-GROUP','2026-01-02')",[tenant,env]);
 await event('SYN-CONTRIB',org,'atlas.command.investigation.contribution.added.v1',{contributionId:'SYN-C',authorId:'SYN-AUTHOR',synthetic:true,independentInitialOpinion:true});await client.query("UPDATE domain_events SET actor_id='SYN-AUTHOR' WHERE event_id='SYN-CONTRIB'");
 await event('SYN-REVEAL','SYN-OTHER-ORG','atlas.command.investigation.huddle.revealed.v1',{synthetic:true,revealGroupId:'SYN-GROUP'});
 const input={investigationId:'SYN-INV',decisiveContributionIds:['SYN-C'],confirmedAt:'2026-02-01T00:00:00Z'},review=()=>resolveOutcomeContributionReview(db,c,input);
 await assert.rejects(review(),/not_ready/);await client.query('UPDATE domain_events SET organization_id=$1 WHERE event_id=\'SYN-REVEAL\'',[org]);assert.equal((await review()).contributions.length,1);
 await client.query("UPDATE domain_events SET organization_id='SYN-OTHER-ORG' WHERE event_id='SYN-CONTRIB'");await assert.rejects(review(),/not_ready/);await client.query('UPDATE domain_events SET organization_id=$1 WHERE event_id=\'SYN-CONTRIB\'',[org]);await client.query("UPDATE investigation_contributions SET organization_id='SYN-OTHER-ORG'");await assert.rejects(review(),/not_ready/);
 console.log(JSON.stringify({suite:'investigation_organization_postgres',old_foreign_parent_reproduced:true,foreign_parent_denied:true,scope_variations_denied:3,workspace_child_kinds_filtered:5,foreign_outcome_and_timeline_excluded:true,foreign_contribution_and_reveal_denied:true,valid_same_org_preserved:true,fixture_events:await eventCount(),workspace_read_added_events:(eventsBeforeRead===2?0:null),outbox_writes:'not exercised; SQL reader fixture has no outbox',publisher_calls:0,public_imports:0,clinical_activation:false}));
}finally{await client.query('DROP SCHEMA IF EXISTS '+schema+' CASCADE');await client.end();}
