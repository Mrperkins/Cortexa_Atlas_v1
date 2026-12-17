import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {ZodError} from 'zod';
import React from 'react';
import express from 'express';
import {createServer} from 'node:http';
import {createAuthHarness,configuredFixtureEnvironment} from './fixtures/realtime-auth.mjs';
import {renderToStaticMarkup} from 'react-dom/server';
import {PgDialect} from 'drizzle-orm/pg-core';
import {worldDraftInputSchema,worldDraftOverviewSchema} from '../shared/world-drafts.ts';
import {prepareWorldDraft,readWorldDrafts,WORLD_DRAFT_EVENT} from '../server/command/world-drafts.ts';
import {WorldDraftView} from '../client/src/components/command/world-drafts.tsx';
import {context,environment,now,asOf,functions,bind} from './fixtures/world-drafts.mjs';
const restore=environment(),ctx=context(),input={idempotencyKey:'world-draft-SYN-INITIAL',expectedSequence:0,asOf};
const copy=v=>JSON.parse(JSON.stringify(v));
try {
 const command=prepareWorldDraft(ctx,input,now);assert.equal(command.payload.records.length,10);assert.equal(command.expectedStreamSequence,0);assert.equal(command.eventType,WORLD_DRAFT_EVENT);
 assert.deepEqual(prepareWorldDraft(ctx,input,now),command);
 for(const extra of [{records:[]},{tenantId:'OTHER'},{clinicalUseAllowed:true},{sourceMode:'live'}])assert.equal(worldDraftInputSchema.safeParse({...input,...extra}).success,false);
 for(const invalid of [{...input,expectedSequence:-1},{...input,expectedSequence:1.5},{...input,idempotencyKey:'bad'}])assert.throws(()=>prepareWorldDraft(ctx,invalid,now));
 assert.throws(()=>prepareWorldDraft(ctx,{...input,asOf:new Date(now+1).toISOString()},now),/future_time/);
 let rows=[],calls=0;const db={execute:async q=>{calls++;const query=new PgDialect().sqlToQuery(q);assert.ok(query.params.includes(ctx.principal.tenantId));assert.ok(query.params.includes('synthetic_validation'));assert.match(query.sql,/LIMIT 21/);return{rows};}};
 const empty=await readWorldDrafts(db,ctx,now);assert.equal(empty.current,null);assert.equal(empty.records.length,0);
 for(const change of [c=>c.dataEnvironment='production',c=>c.dataEnvironment='staging',c=>c.principal.synthetic=false,c=>c.principal.actorType='human',c=>c.principal.tenantId='OTHER',c=>c.principal.organizationId='OTHER',c=>c.principal.roles=['clinician'],c=>c.principal.purposeOfUse='research',c=>c.principal.purposeOfUse='treatment',c=>c.principal.expiresAt=new Date(now).toISOString(),c=>c.principal.issuedAt=new Date(now+1).toISOString(),c=>c.principal.patientIds=['SYN-CASE'],c=>c.principal.facilityIds=['SYN-FAC'],c=>c.principal.regionIds=['SYN-REGION'],c=>c.principal.investigationIds=['SYN-INV'],c=>c.principal.patientIds=null,c=>c.principal.breakGlass={}]){
  const c=copy(ctx);change(c);const before=calls;assert.throws(()=>prepareWorldDraft(c,input,now),/denied|synthetic/);await assert.rejects(readWorldDrafts(db,c,now),/denied|synthetic/);assert.equal(calls,before,'denial before IO');
 }
 delete process.env.ATLAS_CANONICAL_WRITE;assert.throws(()=>prepareWorldDraft(ctx,input,now),/not_enabled/);assert.equal((await readWorldDrafts(db,ctx,now)).writeEnabled,false);process.env.ATLAS_CANONICAL_WRITE='true';
 const event={eventId:'SYN-EVENT-1',sequence:1,recordedAt:new Date(now-1000),eventType:WORLD_DRAFT_EVENT,sourceSystem:'atlas.synthetic.command',actorType:'synthetic',actorId:ctx.principal.actorId,organizationId:ctx.principal.organizationId,payload:command.payload};rows=[event];
 rows=[{...event,recordedAt:event.recordedAt.toISOString().replace('T',' ').replace('Z','+00')}];assert.equal((await readWorldDrafts(db,ctx,now)).current.recordedAt,event.recordedAt.toISOString(),'actual raw PostgreSQL timestamptz format normalizes');rows=[event];
 const saved=await readWorldDrafts(db,ctx,now);assert.equal(saved.current.sequence,1);assert.equal(saved.records.length,10);assert.equal(saved.clinicalUseAllowed,false);assert.equal(saved.publicRecordsImported,0);
 assert.ok(saved.fit.rows.find(r=>r.kind==='exposure_context').reasons.includes('linked_evidence_not_resolved'));
 assert.equal(saved.fit.rows.find(r=>r.kind==='environmental_observation').value,0);assert.equal(saved.fit.rows.find(r=>r.kind==='environmental_observation').usableAsContext,true);
 const stale=await readWorldDrafts(db,ctx,now+7200000);assert.ok(stale.fit.rows.find(r=>r.kind==='environmental_observation').reasons.includes('expired'));assert.equal(stale.records[0].times.publishedAt,saved.records[0].times.publishedAt,'never regenerate evidence on read');
 for(const alter of [e=>e.payload.records[0].tenantId='OTHER',e=>e.payload.records[0].payload.name='Fabricated claim',e=>e.payload.records.pop(),e=>e.payload.records[0].source.rightsState='withdrawn',e=>e.payload.extra='unknown',e=>e.eventType='atlas.command.patient.registered.v1',e=>e.sourceSystem='live',e=>e.actorType='human',e=>e.actorId='OTHER',e=>e.organizationId='OTHER',e=>e.recordedAt=new Date(now+1),e=>e.recordedAt=null,e=>e.recordedAt='invalid',e=>e.sequence=2]){
  const bad=copy(event);alter(bad);rows=[bad];await assert.rejects(readWorldDrafts(db,ctx,now),/not_ready/);
 }
 rows=[{...event,sequence:3},event];await assert.rejects(readWorldDrafts(db,ctx,now),/not_ready/);
 rows=Array.from({length:21},(_,i)=>({...event,eventId:'SYN-'+i,sequence:21-i}));const truncated=await readWorldDrafts(db,ctx,now);assert.equal(truncated.history.length,20);assert.equal(truncated.historyTruncated,true);
 rows=[event];await assert.rejects(readWorldDrafts({execute:async()=>{throw Error('SYN-OUTAGE');}},ctx,now),/OUTAGE/);
 const html=(data,failed=false,busy=false,pending=false)=>renderToStaticMarkup(React.createElement(WorldDraftView,{data,failed,busy,pending,save:()=>{},reload:()=>{}}));
 assert.match(html(saved),/Version 1/);assert.match(html(saved),/Clinical use: blocked/);assert.match(html(saved),/0 ug\/m3/);assert.match(html(stale),/expired/);assert.match(html(empty),/No saved fixture/);
 assert.doesNotMatch(html(saved,true),/SYN-EVENT-1|SYN-WORLD-AIR/);assert.doesNotMatch(html(saved,false,true),/SYN-EVENT-1|SYN-WORLD-AIR/);assert.match(html(saved,true,false,true),/Retry same synthetic save/);
 assert.throws(()=>worldDraftOverviewSchema.parse({...saved,clinicalUseAllowed:true}));
 // Execute registered callbacks and the actual error mapper. This is not a full browser/auth runtime.
 const f=ts.createSourceFile('wave2',readFileSync('server/command/wave2-routes.ts','utf8'),ts.ScriptTarget.Latest,true),nodes=[];
 function visit(n){if(ts.isCallExpression(n)&&n.arguments[0]?.text==='/api/v1/command/world-drafts')nodes.push(n);ts.forEachChild(n,visit);}visit(f);assert.equal(nodes.length,2);
 const error=bind(functions('server/command/wave2-routes.ts',['wave2Error']),{ZodError},'wave2Error');
 let writes=0;const services={readWorldDrafts,prepareWorldDraft,getAtlasContext:r=>r.context,db,wave2Error:error,appendSyntheticCommand:async(c,command)=>{writes++;assert.equal(command.payload.savedByActorId,c.principal.actorId);return{eventId:'SYN-WRITTEN',streamSequence:1,replayed:false};}};
 async function invoke(method,c=ctx,body=input){const n=nodes.find(n=>n.expression.name.text===method);assert.equal(n.arguments[1].getText(f),'requireAdministration');const fn=bind('const handler='+n.arguments[2].getText(f),services,'handler');let status=200,result;const res={setHeader:(k,v)=>assert.equal(v,'no-store'),status:s=>{status=s;return res},json:v=>{result=v;return res}};await fn({context:c,body},res);return{status,result};}
 assert.equal((await invoke('get')).result.current.sequence,1);assert.equal((await invoke('post')).status,202);assert.equal(writes,1);
 assert.equal((await invoke('post',ctx,{...input,records:[]})).status,400);assert.equal(writes,1);
 assert.equal((await invoke('post',{...ctx,principal:{...ctx.principal,patientIds:['SYN-X']}})).status,403);assert.equal(writes,1);
 delete process.env.ATLAS_CANONICAL_WRITE;assert.equal((await invoke('post')).status,503);assert.equal(writes,1);
 // Real loopback HTTP with actual authentication/permission middleware and
 // registered handlers. Governance, consent, audit, database and append stores
 // are explicit fakes; checked SQL persistence is a separate CI test.
 const restoreAuth=configuredFixtureEnvironment(),auth=createAuthHarness(),app=express(),server=createServer(app);
 process.env.ATLAS_DATA_ENVIRONMENT='synthetic_validation';process.env.ATLAS_AUTH_MODE='synthetic';process.env.ATLAS_CANONICAL_WRITE='true';
 app.use(express.json());app.use(auth.middleware);
 const httpServices={...services,getAtlasContext:r=>r.atlasContext};
 for(const n of nodes){const method=n.expression.name.text;const handler=bind('const handler='+n.arguments[2].getText(f),httpServices,'handler');app[method]('/api/v1/command/world-drafts',auth.requirePermission('administration:manage',{allowedPurposes:['healthcare_operations','system_operations'],resourceType:'atlas_wave2_administration'}),handler);}
 try {
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  const endpoint=`http://127.0.0.1:${server.address().port}/api/v1/command/world-drafts`;
  const get=await fetch(endpoint);assert.equal(get.status,200);assert.equal(get.headers.get('cache-control'),'no-store');assert.equal((await get.json()).current.sequence,1);
  const post=body=>fetch(endpoint,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
  assert.equal((await post(input)).status,202);const written=writes;
  assert.equal((await post({...input,records:[]})).status,400);assert.equal(writes,written);
  process.env.ATLAS_CANONICAL_WRITE='false';assert.equal((await post(input)).status,503);assert.equal(writes,written);
  process.env.ATLAS_CANONICAL_WRITE='true';process.env.ATLAS_AUTH_MODE='jwt';
  const startReads=calls;
  for(const [claims,status] of [[{roles:['administrator'],purpose_of_use:'healthcare_operations'},503],[{roles:['clinician'],purpose_of_use:'treatment'},403],[{tenant_id:'OTHER'},401],[{exp:Math.floor(Date.now()/1000)-1},401]]){
   const response=await fetch(endpoint,{headers:{authorization:'Bearer '+auth.sign({data_environment:'synthetic_validation',...claims})}});assert.equal(response.status,status);
  }
  assert.equal(calls,startReads,'authenticated denials never reach draft SQL');assert.equal(writes,written);
  process.env.ATLAS_AUTH_MODE='synthetic';process.env.ATLAS_DATA_ENVIRONMENT='production';assert.equal((await fetch(endpoint)).status,401);assert.equal(calls,startReads);
 } finally {server.closeAllConnections();await new Promise(resolve=>server.close(resolve));restoreAuth();}
 console.log('world drafts: fixed10 snapshots, scope/expiry/purpose/flag/input denial before IO, persisted freshness, poison/gap fail-closed, bounded history, actual registered API, real loopback auth/permission HTTP denial and SSR loading/error/retry/empty pass; no browser/live sources');
} finally {restore();}
