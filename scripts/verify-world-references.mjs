import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {ZodError} from 'zod';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import express from 'express';
import {createServer} from 'node:http';
import {PgDialect} from 'drizzle-orm/pg-core';
import {context,environment,now,asOf,functions,bind} from './fixtures/world-drafts.mjs';
import {createAuthHarness,configuredFixtureEnvironment} from './fixtures/realtime-auth.mjs';
import {prepareWorldDraft,WORLD_DRAFT_EVENT} from '../server/command/world-drafts.ts';
import {auditWorldReferences,readWorldReferenceAudit} from '../server/command/world-references.ts';
import {worldReferenceQuerySchema,worldReferenceAuditSchema} from '../shared/world-references.ts';
import {WorldReferenceView} from '../client/src/components/command/world-references.tsx';
const restore=environment(),ctx=context(),copy=v=>JSON.parse(JSON.stringify(v));
const command=prepareWorldDraft(ctx,{idempotencyKey:'world-draft-SYN-REFERENCE',expectedSequence:0,asOf},now);
const snapshot={eventId:'SYN-EVENT-1',sequence:1,recordedAt:new Date(now-1000).toISOString(),asOf};
const pin={eventId:snapshot.eventId,sequence:1};
const emptyRegistry={sources:[],regions:[],cases:[],caseReadAllowed:true};
const registry={sources:[{id:'SYN-SOURCE',license:'SYN-LICENSE-DO-NOT-DISCLOSE',permittedUses:['regional_briefing','case_context'],updatedAt:asOf}],regions:[{id:'SYN-REGION',updatedAt:asOf}],cases:[{id:'SYN-CASE',projectionVersion:4,updatedAt:asOf,sourceRecordedAt:asOf}],caseReadAllowed:true};
const records=command.payload.records,edge=(audit,from,relation)=>audit.edges.find(e=>e.fromId===from&&e.relation===relation);
try{
 const base=auditWorldReferences(ctx,snapshot,records,emptyRegistry,now);assert.equal(base.clinicalUseAllowed,false);assert.equal(base.sourceAdmissionAllowed,false);assert.equal(base.referencesFullyResolved,false);
 const place=edge(base,'SYN-WORLD-EXPOSURE','place');assert.equal(place.state,'snapshot_match');assert.deepEqual(place.targetVersion,{eventId:'SYN-EVENT-1',sequence:1,sourceVersion:'fixture_v1',rawSnapshotHash:'0'.repeat(64)});
 assert.equal(edge(base,'SYN-WORLD-EXPOSURE','case').state,'unavailable');assert.equal(edge(base,'SYN-WORLD-HAZARD','clinical_review').targetId,null);
 const found=auditWorldReferences(ctx,snapshot,records,registry,now);assert.equal(edge(found,'SYN-WORLD-EXPOSURE','case').state,'registry_match_unversioned');assert.ok(edge(found,'SYN-WORLD-EXPOSURE','case').reasons.includes('case_projection_version_not_pinned'));assert.equal(edge(found,'SYN-WORLD-AIR','source').targetVersion,null);assert.doesNotMatch(JSON.stringify(found),/SYN-LICENSE-DO-NOT-DISCLOSE|projectionVersion|patient_id|capsule/);
 function changed(alter,from,relation,reason){const c=copy(records);alter(c);const a=auditWorldReferences(ctx,snapshot,c,emptyRegistry,now);assert.equal(edge(a,from,relation).state,'unavailable');assert.ok(edge(a,from,relation).reasons.includes(reason),reason);}
 changed(c=>c.find(r=>r.kind==='exposure_context').payload.placeId='SYN-MISSING','SYN-WORLD-EXPOSURE','place','target_missing_from_pinned_snapshot');
 changed(c=>c.find(r=>r.kind==='exposure_context').payload.placeId='SYN-WORLD-AIR','SYN-WORLD-EXPOSURE','place','target_kind_mismatch');
 changed(c=>c.find(r=>r.kind==='briefing_card').payload.evidenceIds=['SYN-WORLD-CARD'],'SYN-WORLD-CARD','evidence','reference_cycle');
 changed(c=>{c.find(r=>r.kind==='briefing_card').payload.evidenceIds=['SYN-WORLD-BRIEFING'];},'SYN-WORLD-BRIEFING','card','reference_cycle');
 changed(c=>c.find(r=>r.kind==='briefing_card').payload.evidenceIds=['SYN-WORLD-FORECAST'],'SYN-WORLD-CARD','evidence','forecast_state_not_preserved');
 for(const [alter,reason] of [[r=>r.times.ingestedAt=new Date(now).toISOString(),'target_not_available_at_snapshot'],[r=>r.coverage.regionIds=['SYN-OTHER'],'target_coverage_mismatch'],[r=>r.source.rightsState='withdrawn','target_source_use_unavailable'],[r=>r.source.permittedUses=['research'],'target_source_use_unavailable']])changed(c=>alter(c.find(r=>r.kind==='service_area')),'SYN-WORLD-EXPOSURE','place',reason);
 const stale=auditWorldReferences(ctx,snapshot,records,emptyRegistry,now+7200000);assert.ok(edge(stale,'SYN-WORLD-EXPOSURE','place').reasons.includes('target_expired'));
 assert.throws(()=>auditWorldReferences(ctx,snapshot,[...records,records[0]],registry,now),/duplicate/);
 const wrong=copy(records);wrong[0].tenantId='OTHER';assert.throws(()=>auditWorldReferences(ctx,snapshot,wrong,registry,now),/access_denied/);
 for(const modify of [r=>r.sources[0].license=null,r=>r.sources[0].permittedUses=[],r=>r.sources[0].updatedAt=new Date(now+1).toISOString()]){const r=copy(registry);modify(r);const a=auditWorldReferences(ctx,snapshot,records,r,now);assert.equal(a.sourceAdmissionAllowed,false);assert.ok(edge(a,'SYN-WORLD-AIR','source').reasons.length>=2);}
 const denied=auditWorldReferences(ctx,snapshot,records,{...registry,caseReadAllowed:false},now);assert.deepEqual(edge(denied,'SYN-WORLD-EXPOSURE','case').reasons,['case_reference_policy_denied']);
 let queries=[],configs=[],outage=false,malformed=false;
 const event={...snapshot,recordedAt:new Date(snapshot.recordedAt),eventType:WORLD_DRAFT_EVENT,sourceSystem:'atlas.synthetic.command',actorType:'synthetic',actorId:ctx.principal.actorId,organizationId:ctx.principal.organizationId,payload:command.payload};
 const db={transaction:async(fn,config)=>{configs.push(config);return fn(db)},execute:async statement=>{
  const q=new PgDialect().sqlToQuery(statement);queries.push(q);if(outage)throw Error('SYN-REGISTRY-OUTAGE');assert.ok(q.params.includes('synthetic-tenant'));assert.ok(q.params.includes('synthetic_validation'));
  if(/FROM domain_events\s+WHERE/.test(q.sql)){if(q.params.some(v=>String(v).startsWith('source_manifest:')))return{rows:[]};return{rows:[event]};}
  if(q.sql.includes('FROM data_sources'))return{rows:malformed?[{...registry.sources[0],permittedUses:'not-array'}]:registry.sources};
  if(q.sql.includes('FROM regions')){assert.ok(q.params.includes('synthetic-organization'));assert.match(q.sql,/synthetic=true/);return{rows:registry.regions};}
  if(q.sql.includes('FROM canonical_cases')){assert.ok(q.params.includes('synthetic-organization'));assert.match(q.sql,/patient_id IS NULL/);assert.match(q.sql,/deidentified_subject/);assert.doesNotMatch(q.sql,/c\.capsule|c\.title|SELECT.*patient_id/);return{rows:registry.cases};}
  throw Error('unrecognized query');
 }};
 const loaded=await readWorldReferenceAudit(db,ctx,pin,now);assert.equal(loaded.snapshot.eventId,pin.eventId);assert.equal(queries.length,5);assert.deepEqual(configs[0],{isolationLevel:'repeatable read',accessMode:'read only'});
 queries=[];await assert.rejects(readWorldReferenceAudit(db,ctx,{...pin,sequence:2},now),/snapshot_conflict/);assert.equal(queries.length,1,'stale pin stops before registry reads');
 for(const c of [{...ctx,dataEnvironment:'production'},{...ctx,principal:{...ctx.principal,patientIds:['SYN-PATIENT']}},{...ctx,principal:{...ctx.principal,roles:['clinician']}}]){const before=configs.length;await assert.rejects(readWorldReferenceAudit(db,c,pin,now),/denied|synthetic/);assert.equal(configs.length,before);}
 malformed=true;await assert.rejects(readWorldReferenceAudit(db,ctx,pin,now),/registry_not_ready/);malformed=false;outage=true;await assert.rejects(readWorldReferenceAudit(db,ctx,pin,now),/OUTAGE/);outage=false;
 assert.equal(worldReferenceQuerySchema.safeParse({eventId:'../bad',sequence:'1'}).success,false);assert.equal(worldReferenceQuerySchema.safeParse({eventId:pin.eventId,sequence:'1',caseId:'SYN-X'}).success,false);assert.throws(()=>worldReferenceAuditSchema.parse({...loaded,sourceAdmissionAllowed:true}));
 const html=(data,failed=false,busy=false)=>renderToStaticMarkup(React.createElement(WorldReferenceView,{data,failed,busy}));assert.match(html(loaded),/unversioned registry matches/);assert.match(html(loaded),/clinical use: blocked/);assert.match(html(loaded),/case projection version not pinned/);assert.doesNotMatch(html(loaded,true),/SYN-EVENT-1|SYN-WORLD-AIR/);assert.doesNotMatch(html(loaded,false,true),/SYN-EVENT-1|SYN-WORLD-AIR/);
 const file=ts.createSourceFile('wave2',readFileSync('server/command/wave2-routes.ts','utf8'),ts.ScriptTarget.Latest,true);let node;function visit(n){if(ts.isCallExpression(n)&&n.arguments[0]?.text==='/api/v1/command/world-drafts/references')node=n;ts.forEachChild(n,visit);}visit(file);assert.equal(node.arguments[1].getText(file),'requireAdministration');
 const wave2Error=bind(functions('server/command/wave2-routes.ts',['wave2Error']),{ZodError},'wave2Error');
 const handler=bind('const handler='+node.arguments[2].getText(file),{readWorldReferenceAudit,worldReferenceQuerySchema,db,getAtlasContext:r=>r.atlasContext,wave2Error},'handler');
 const restoreAuth=configuredFixtureEnvironment(),auth=createAuthHarness(),app=express(),server=createServer(app);process.env.ATLAS_DATA_ENVIRONMENT='synthetic_validation';process.env.ATLAS_AUTH_MODE='synthetic';app.use(auth.middleware);app.get('/api/v1/command/world-drafts/references',auth.requirePermission('administration:manage',{allowedPurposes:['healthcare_operations','system_operations'],resourceType:'atlas_wave2_administration'}),handler);
 try{
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});const endpoint=`http://127.0.0.1:${server.address().port}/api/v1/command/world-drafts/references`;
  const get=await fetch(endpoint+'?eventId=SYN-EVENT-1&sequence=1');assert.equal(get.status,200);assert.equal(get.headers.get('cache-control'),'no-store');assert.equal((await get.json()).snapshot.sequence,1);
  assert.equal((await fetch(endpoint+'?eventId=SYN-EVENT-1&sequence=2')).status,409);assert.equal((await fetch(endpoint+'?eventId=SYN-EVENT-1&sequence=1&caseId=SYN-X')).status,400);
  const before=queries.length;process.env.ATLAS_AUTH_MODE='jwt';for(const [claims,status] of [[{roles:['administrator'],purpose_of_use:'healthcare_operations'},503],[{roles:['clinician']},403],[{tenant_id:'OTHER'},401]])assert.equal((await fetch(endpoint+'?eventId=SYN-EVENT-1&sequence=1',{headers:{authorization:'Bearer '+auth.sign({data_environment:'synthetic_validation',...claims})}})).status,status);assert.equal(queries.length,before);
 }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));restoreAuth();}
 console.log('world references: pinned snapshot graph/kind/cycle/forecast/time/coverage/source-use gaps, nonclinical registry matches, repeatable read-only query scope, stale-pin/invalid/policy/outage denial, actual HTTP auth/permission and no-stale SSR pass; no real source/PHI/browser acceptance');
}finally{restore();}
