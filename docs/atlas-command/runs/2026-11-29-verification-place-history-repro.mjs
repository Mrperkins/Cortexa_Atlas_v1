import {preparePlaceDraft,readPlaceDrafts,PLACE_DRAFT_EVENT} from '../../../server/command/place-drafts.ts';
import {PlaceDraftView} from '../../../client/src/components/command/place-drafts.tsx';
import {readSourceWorldReferences} from '../../../server/command/source-world-references.ts';
import {SourceWorldReferenceView} from '../../../client/src/components/command/source-world-references.tsx';
import {prepareSourceWorldSnapshot,readSourceWorldSnapshots,SOURCE_WORLD_SNAPSHOT_EVENT} from '../../../server/command/source-world-snapshots.ts';
import {SourceWorldSnapshotsView} from '../../../client/src/components/command/source-world-snapshots.tsx';
import assert from 'node:assert/strict';
import {readSourceWorld} from '../../../server/command/source-world.ts';
import {SourceWorldView} from '../../../client/src/components/command/source-world.tsx';
import {readSourceInbox,SOURCE_INBOX_EVENT,projectSourceInbox} from '../../../server/command/source-inbox.ts';
import {SourceInboxView} from '../../../client/src/components/command/source-inbox.tsx';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {ZodError} from 'zod';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import express from 'express';
import {createServer} from 'node:http';
import {PgDialect} from 'drizzle-orm/pg-core';
import {context,environment,functions,bind} from '../../../scripts/fixtures/world-drafts.mjs';
import {registryFixture,declaration} from '../../../scripts/fixtures/source-manifests.mjs';
import {normalizationManifest} from '../../../scripts/fixtures/source-normalization.mjs';
import {createAuthHarness,configuredFixtureEnvironment} from '../../../scripts/fixtures/realtime-auth.mjs';
import {prepareSourceManifest,manifestFingerprint} from '../../../server/command/source-manifests.ts';
import {assertWorldDraftAccess} from '../../../server/command/world-drafts.ts';
import {advanceSourceWorker,readSourceWorker,SOURCE_WORKER_EVENT} from '../../../server/command/source-worker.ts';
import {readNormalizationReceipts} from '../../../server/command/source-normalization-receipts.ts';
import {sourceWorkerInputSchema} from '../../../shared/source-worker.ts';
import {SourceWorkerView} from '../../../client/src/components/command/source-worker.tsx';
const restore=environment(),ctx=context(),copy=v=>structuredClone(v);let regionRows=[],caseRows=[],registryOutage=false;let rows=[],source=copy(registryFixture),queries=[],clockTime=Date.now(),failCheckpoint=false,expireOnCheckpoint=false,txCount=0,realtimeClock=false;
const db={execute:async statement=>{const q=new PgDialect().sqlToQuery(statement);queries.push(q);if(q.sql.includes('FROM regions')){if(registryOutage)throw Error('SYN-REFERENCE-OUTAGE');assert.ok(q.params.includes(ctx.principal.organizationId));return{rows:regionRows}};if(q.sql.includes('FROM canonical_cases')){if(registryOutage)throw Error('SYN-REFERENCE-OUTAGE');assert.ok(q.params.includes(ctx.principal.organizationId));assert.match(q.sql,/patient_id IS NULL/);assert.doesNotMatch(q.sql.split('FROM')[0],/patient_id|c\.title|c\.capsule/);return{rows:caseRows}};if(q.sql.includes('clock_timestamp'))return{rows:[{now:new Date(realtimeClock?Date.now():clockTime)}]};if(q.sql.includes('pg_advisory_xact_lock'))return{rows:[]};assert.ok(q.params.includes(ctx.principal.tenantId));assert.ok(q.params.includes(ctx.dataEnvironment));if(q.sql.includes('idempotency_key'))return{rows:rows.filter(r=>q.params.includes(r.idempotencyKey))};if(q.sql.includes('event_stream_heads'))return{rows:[]};if(q.sql.includes('FROM domain_events'))return{rows:rows.filter(r=>q.params.includes(r.streamId)).slice()[q.sql.includes('LEFT JOIN')?'sort':'reverse'](...(q.sql.includes('LEFT JOIN')?[(a,b)=>a.sequence-b.sequence]:[])).slice(0,q.sql.includes('LEFT JOIN')?1001:21).map(r=>{if(!q.sql.includes('LEFT JOIN'))return r;const receipt=rows.find(x=>x.eventId===r.payload.receipt.eventId);return{...r,receiptPayload:receipt?.payload,receiptType:receipt?.eventType,receiptSequence:receipt?.sequence,receiptStream:receipt?.streamId,receiptActorId:receipt?.actorId,receiptActorType:receipt?.actorType,receiptSourceSystem:receipt?.sourceSystem,receiptRecordedAt:receipt?.recordedAt,receiptOrganizationId:receipt?.organizationId}})};if(q.sql.includes('data_sources'))return{rows:source?[source]:[]};throw Error('unknown query')},transaction:async(fn,config)=>{txCount++;if(config)assert.deepEqual(config,{isolationLevel:'repeatable read',accessMode:'read only'});const before=copy(rows);try{return await fn(db)}catch(e){rows=before;throw e}}};
const append=async(tx,c,input)=>{const prior=rows.find(r=>r.idempotencyKey===input.idempotencyKey);if(prior){assert.deepEqual(prior.payload,input.payload);return{eventId:prior.eventId,streamSequence:prior.sequence,replayed:true}}const streamId=input.aggregateType+':'+input.aggregateId,sequence=(rows.filter(r=>r.streamId===streamId).at(-1)?.sequence??0)+1;if(sequence!==input.expectedStreamSequence+1)throw Error('event_stream_sequence_conflict');const eventId='SYN-WORKER-'+rows.length;rows.push({eventId,sequence,recordedAt:new Date(realtimeClock?Date.now():clockTime),eventType:input.eventType,sourceSystem:'atlas.synthetic.command',actorType:'synthetic',actorId:c.principal.actorId,organizationId:c.principal.organizationId,payload:input.payload,streamId,idempotencyKey:input.idempotencyKey});if(input.eventType===SOURCE_WORKER_EVENT&&input.payload.request.operation==='run'){if(failCheckpoint)throw Error('SYN-CHECKPOINT-FAIL');if(expireOnCheckpoint)clockTime+=31000;}return{eventId,streamSequence:sequence,replayed:false}};
const record=bind(functions('server/command/workflow.ts',['recordSourceWorker']),{db,assertWorldDraftAccess,assertCommandWriteEnabled:c=>{assertWorldDraftAccess(c);if(process.env.ATLAS_CANONICAL_WRITE!=='true')throw Error('canonical_write_not_enabled')},advanceSourceWorker,appendSyntheticCommandInTransaction:append},'recordSourceWorker');
const inbox=()=>readSourceInbox(db,ctx,{sourceId:'SYN-SOURCE'},clockTime);
const world=async(patch={})=>readSourceWorld(db,ctx,{sourceId:'SYN-SOURCE',inboxSequence:(await inbox()).lastSequence,regionId:'SYN-REGION',use:'case_context',windowStart:new Date(clockTime-86400000).toISOString(),windowEnd:new Date(clockTime).toISOString(),...patch},clockTime);
const read=()=>readSourceWorker(db,ctx,{sourceId:'SYN-SOURCE'});let serial=0;
async function action(operation,extra={}){const state=await read();return record(ctx,{sourceId:'SYN-SOURCE',expectedSequence:state.current?.sequence??0,idempotencyKey:'source-worker-SYN-REQUEST-'+(++serial),operation,...extra})}
async function seed(){rows=[];source=copy(registryFixture);clockTime=Date.now();const command=await prepareSourceManifest(db,ctx,declaration({manifest:normalizationManifest}));const result=await append(db,ctx,command);return{sourceId:source.id,eventId:result.eventId,sequence:1,manifestHash:command.payload.manifestHash,scenario:'valid',transport:'fixture'}}
const prepare=(tx,c,i)=>prepareSourceWorldSnapshot(tx,c,i,realtimeClock?Date.now():clockTime);
const save=bind(functions('server/command/workflow.ts',['recordSourceWorldSnapshot']),{db,assertWorldDraftAccess,assertCommandWriteEnabled:c=>{assertWorldDraftAccess(c);if(process.env.ATLAS_CANONICAL_WRITE!=='true')throw Error('canonical_write_not_enabled')},prepareSourceWorldSnapshot:prepare,appendSyntheticCommandInTransaction:append},'recordSourceWorldSnapshot');
const snapshots=()=>readSourceWorldSnapshots(db,ctx,{sourceId:'SYN-SOURCE'},realtimeClock?Date.now():clockTime);
async function runFixture(target,scenario='valid'){await action('enqueue',{target:{...target,scenario}});await action('claim',{leaseSeconds:30});await action('run',{leaseToken:(await read()).current.state.lease.token});}
const preparePlace=(tx,c,i)=>preparePlaceDraft(tx,c,i,realtimeClock?Date.now():clockTime);
const placeWriter=bind(functions('server/command/workflow.ts',['recordPlaceDraft']),{db,assertWorldDraftAccess,assertCommandWriteEnabled:c=>{assertWorldDraftAccess(c);if(process.env.ATLAS_CANONICAL_WRITE!=='true')throw Error('canonical_write_not_enabled')},preparePlaceDraft:preparePlace,appendSyntheticCommandInTransaction:append},'recordPlaceDraft');
const places=()=>readPlaceDrafts(db,ctx,{regionId:'SYN-REGION',use:'case_context'},realtimeClock?Date.now():clockTime);
function inputFrom(snapshot,key='place-draft-SYN-FIRST',sequence=0){const q=snapshot.latestSnapshot.view.query;return{regionId:q.regionId,use:q.use,windowStart:q.windowStart,windowEnd:q.windowEnd,caseId:'SYN-CASE',pins:snapshot.currentRows.map(r=>({sourceId:q.sourceId,eventId:snapshot.latestSnapshot.eventId,sequence:snapshot.latestSnapshot.sequence,resultHash:snapshot.latestSnapshot.resultHash,recordId:r.record.id})),expectedSequence:sequence,idempotencyKey:key};}
async function seedPlace(){const target=await seed();await runFixture(target);regionRows=[{id:'SYN-REGION',updatedAt:new Date(clockTime-1000)}];caseRows=[{id:'SYN-CASE',projectionVersion:4,sourceEventId:'SYN-CASE-EVENT',sourceRecordedAt:new Date(clockTime-2000),updatedAt:new Date(clockTime-1000)}];const w=await world();await save(ctx,{query:w.query,expectedSequence:0,idempotencyKey:'source-world-snapshot-SYN-PLACE-SEED'});return target;}
import {sourceWorldSnapshotOverviewSchema} from '../../../shared/source-world-snapshots.ts';
let sourceState;
const componentCode=functions('client/src/components/command/source-world-snapshots.tsx',['SourceWorldSnapshotsPanel']);
const compiled=ts.transpileModule(componentCode+'\nreturn SourceWorldSnapshotsPanel;', {fileName:'audit-component.tsx',compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.React}}).outputText;
const Parent=new Function('React','useState','useQuery','apiRequest','sourceWorldSnapshotOverviewSchema','SourceWorldSnapshotsView','PlaceDraftPanel','SourceWorldReferencePanel',compiled)(React,React.useState,()=>({data:sourceState,isFetching:false,isError:false,refetch:async()=>{}}),()=>{throw Error('unexpected transport')},sourceWorldSnapshotOverviewSchema,SourceWorldSnapshotsView,()=>React.createElement('p',null,'PLACE-DRAFT-HISTORY-MOUNTED'),()=>null);
try{
 const target=await seedPlace(),request=inputFrom(await snapshots());await placeWriter(ctx,request);sourceState=await snapshots();let draft=await places();assert.equal(draft.history.length,1);assert.equal(draft.currentCards.length,1);
 const before=renderToStaticMarkup(React.createElement(Parent,{query:sourceState.latestSnapshot.view.query}));assert.match(before,/PLACE-DRAFT-HISTORY-MOUNTED/);
 await runFixture(target,'correction');sourceState=await snapshots();draft=await places();assert.equal(sourceState.currentRows.length,0);assert.equal(draft.history.length,1);assert.equal(draft.currentCards.length,0);
 const after=renderToStaticMarkup(React.createElement(Parent,{query:sourceState.latestSnapshot.view.query}));assert.doesNotMatch(after,/PLACE-DRAFT-HISTORY-MOUNTED/);
 console.log(JSON.stringify({finding:'AUDIT-20261129-PLACE-HISTORY-01',testedSha:'4afcaf49811f3dbc6902c2d04e627d9fdc11ea6b',before:{sourceRows:1,placeHistory:1,placePanelMounted:true},after:{sourceRows:sourceState.currentRows.length,placeHistory:draft.history.length,currentPlaceCards:draft.currentCards.length,placePanelMounted:false},classification:'API history preserved and stale values hidden; actual parent JSX unmounts whole Place history/reload panel when current source rows become empty. SSR with injected query state/child marker, not real browser.',publicImports:0}));
}finally{restore();}
