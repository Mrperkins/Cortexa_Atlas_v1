import assert from 'node:assert/strict';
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
const restore=environment(),ctx=context(),copy=v=>structuredClone(v);let rows=[],source=copy(registryFixture),queries=[],clockTime=Date.now(),failCheckpoint=false,expireOnCheckpoint=false,txCount=0,realtimeClock=false;
const db={execute:async statement=>{const q=new PgDialect().sqlToQuery(statement);queries.push(q);if(q.sql.includes('clock_timestamp'))return{rows:[{now:new Date(realtimeClock?Date.now():clockTime)}]};if(q.sql.includes('pg_advisory_xact_lock'))return{rows:[]};assert.ok(q.params.includes(ctx.principal.tenantId));assert.ok(q.params.includes(ctx.dataEnvironment));if(q.sql.includes('idempotency_key'))return{rows:rows.filter(r=>q.params.includes(r.idempotencyKey))};if(q.sql.includes('event_stream_heads'))return{rows:[]};if(q.sql.includes('FROM domain_events'))return{rows:rows.filter(r=>q.params.includes(r.streamId)).slice()[q.sql.includes('LEFT JOIN')?'sort':'reverse'](...(q.sql.includes('LEFT JOIN')?[(a,b)=>a.sequence-b.sequence]:[])).slice(0,q.sql.includes('LEFT JOIN')?1001:21).map(r=>{if(!q.sql.includes('LEFT JOIN'))return r;const receipt=rows.find(x=>x.eventId===r.payload.receipt.eventId);return{...r,receiptPayload:receipt?.payload,receiptType:receipt?.eventType,receiptSequence:receipt?.sequence,receiptStream:receipt?.streamId,receiptActorId:receipt?.actorId,receiptActorType:receipt?.actorType,receiptSourceSystem:receipt?.sourceSystem,receiptRecordedAt:receipt?.recordedAt,receiptOrganizationId:receipt?.organizationId}})};if(q.sql.includes('data_sources'))return{rows:source?[source]:[]};throw Error('unknown query')},transaction:async(fn,config)=>{txCount++;if(config)assert.deepEqual(config,{isolationLevel:'repeatable read',accessMode:'read only'});const before=copy(rows);try{return await fn(db)}catch(e){rows=before;throw e}}};
const append=async(tx,c,input)=>{const prior=rows.find(r=>r.idempotencyKey===input.idempotencyKey);if(prior){assert.deepEqual(prior.payload,input.payload);return{eventId:prior.eventId,streamSequence:prior.sequence,replayed:true}}const streamId=input.aggregateType+':'+input.aggregateId,sequence=(rows.filter(r=>r.streamId===streamId).at(-1)?.sequence??0)+1;if(sequence!==input.expectedStreamSequence+1)throw Error('event_stream_sequence_conflict');const eventId='SYN-WORKER-'+rows.length;rows.push({eventId,sequence,recordedAt:new Date(realtimeClock?Date.now():clockTime),eventType:input.eventType,sourceSystem:'atlas.synthetic.command',actorType:'synthetic',actorId:c.principal.actorId,organizationId:c.principal.organizationId,payload:input.payload,streamId,idempotencyKey:input.idempotencyKey});if(input.eventType===SOURCE_WORKER_EVENT&&input.payload.request.operation==='run'){if(failCheckpoint)throw Error('SYN-CHECKPOINT-FAIL');if(expireOnCheckpoint)clockTime+=31000;}return{eventId,streamSequence:sequence,replayed:false}};
const record=bind(functions('server/command/workflow.ts',['recordSourceWorker']),{db,assertWorldDraftAccess,assertCommandWriteEnabled:c=>{assertWorldDraftAccess(c);if(process.env.ATLAS_CANONICAL_WRITE!=='true')throw Error('canonical_write_not_enabled')},advanceSourceWorker,appendSyntheticCommandInTransaction:append},'recordSourceWorker');
const inbox=()=>readSourceInbox(db,ctx,{sourceId:'SYN-SOURCE'},clockTime);
const read=()=>readSourceWorker(db,ctx,{sourceId:'SYN-SOURCE'});let serial=0;
async function action(operation,extra={}){const state=await read();return record(ctx,{sourceId:'SYN-SOURCE',expectedSequence:state.current?.sequence??0,idempotencyKey:'source-worker-SYN-REQUEST-'+(++serial),operation,...extra})}
async function seed(){rows=[];source=copy(registryFixture);clockTime=Date.now();const command=await prepareSourceManifest(db,ctx,declaration({manifest:normalizationManifest}));const result=await append(db,ctx,command);return{sourceId:source.id,eventId:result.eventId,sequence:1,manifestHash:command.payload.manifestHash,scenario:'valid',transport:'fixture'}}
try{
 const target=await seed();await action('enqueue',{target});await action('claim',{leaseSeconds:30});await action('run',{leaseToken:(await read()).current.state.lease.token});
 const before=await inbox();assert.equal(before.currentFixtureFit,true);
 const receipt=rows.find(r=>r.eventId===before.records[0].receiptEventId);
 receipt.payload.request.expectedReceiptSequence=100;
 receipt.payload.requestHash=manifestFingerprint({actorId:receipt.payload.actorId,request:receipt.payload.request});
 let receiptReaderError=null;try{await readNormalizationReceipts(db,ctx,{sourceId:'SYN-SOURCE'},clockTime)}catch(e){receiptReaderError=e.message}
 const after=await inbox();assert.equal(receiptReaderError,'normalization_receipt_history_not_ready');assert.equal(after.currentFixtureFit,true);
 console.log(JSON.stringify({testedSHA:'3d46fc07d585c9317c696f792d4257f08194d894',fixture:'self-consistent payload hash but expectedReceiptSequence100 at actual receipt sequence1',receiptReaderError,inboxCurrentFixtureFit:after.currentFixtureFit,inboxRecordStatus:after.records[0].status,sourceAdmissionAllowed:after.sourceAdmissionAllowed,clinicalUseAllowed:after.clinicalUseAllowed,actualDatabaseConnections:0,actualPublisherCalls:0},null,2));
}finally{restore();}
