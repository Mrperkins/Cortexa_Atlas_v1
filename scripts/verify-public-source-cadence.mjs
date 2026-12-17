// Regression derived from the independent audit reproduction; SQL fixture records the new claim budget.
// Controlled-clock reproduction. Imports the existing worker unchanged, uses a controlled
// SQL-reader/clock and recorded synthetic responses. No publisher/real DB call.
import assert from 'node:assert/strict';
import {PgDialect} from 'drizzle-orm/pg-core';
import {executePublicSourceJob} from '../server/sources/public-source-jobs.ts';
import {publicFingerprint} from '../server/sources/nws-alerts.ts';
import {PUBLIC_ADAPTER} from '../shared/public-source-jobs.ts';
import {context} from './fixtures/world-drafts.mjs';
import {publicFixtureEnvironment,responseFixture} from './fixtures/public-source-jobs.mjs';
const restore=publicFixtureEnvironment(),t0=Date.now(),ctx={...context(),dataEnvironment:'development'},copy=x=>structuredClone(x);
let time=t0,receipts=[],row={tenant_id:ctx.principal.tenantId,organization_id:ctx.principal.organizationId,data_environment:'development',adapter_id:PUBLIC_ADAPTER.id,queued_by_actor:ctx.principal.actorId,request_version:0,version:1,request_key:'public-probe-SYN-AUDIT-QUEUE',admission_hash:publicFingerprint(JSON.parse(process.env.ATLAS_PUBLIC_SOURCE_ADMISSION_JSON)),status:'queued',attempt:0,fence:0,lease_token:null,lease_expires_at:null,next_attempt_at:new Date(t0).toISOString(),checkpoint:null,checkpoint_receipt_id:null,last_receipt_id:null};
const initialRow=copy(row);let afterCommit=null;const statements=[];
const db={transaction:async fn=>{const before=copy({row,receipts});try{const result=await fn(db);afterCommit?.();return result;}catch(e){row=before.row;receipts=before.receipts;throw e;}},execute:async statement=>{
 const q=new PgDialect().sqlToQuery(statement),p=q.params;statements.push(q.sql);
 if(q.sql.includes('clock_timestamp'))return{rows:[{now:new Date(time)}]};
 assert.ok(p.includes(ctx.principal.tenantId));assert.ok(p.includes(ctx.principal.organizationId));assert.ok(p.includes('development'));
 if(q.sql.startsWith('SELECT * FROM public_source_probe_controls'))return{rows:[]};
 if(q.sql.startsWith('SELECT * FROM public_source_probe_jobs'))return{rows:[copy(row)]};
 if(q.sql.startsWith('SELECT * FROM public_source_probe_receipts'))return{rows:receipts.filter(r=>p.includes(r.request_key)||p.includes(r.id)).map(copy)};
 if(q.sql.startsWith("UPDATE public_source_probe_jobs SET status='leased'")){row={...row,status:'leased',version:row.version+1,attempt:row.attempt+1,fence:p[0],lease_token:p[1],lease_expires_at:p[2],next_attempt_at:p[3]};return{rows:[]};}
 if(q.sql.startsWith('INSERT INTO public_source_probe_receipts')){receipts.push({id:p[0],tenant_id:p[1],organization_id:p[2],data_environment:p[3],adapter_id:p[4],actor_id:p[5],request_version:p[6],fence:p[7],request_key:p[8],admission_hash:p[9],transport:p[10],result:JSON.parse(p[11]),result_hash:p[12],completed_at:p[13]});return{rows:[]};}
 if(q.sql.startsWith('UPDATE public_source_probe_jobs SET status=')){row={...row,status:p[0],version:row.version+1,lease_token:null,lease_expires_at:null,next_attempt_at:p[1],last_receipt_id:p[2],checkpoint_receipt_id:p[3],checkpoint:p[4]?JSON.parse(p[4]):null};return{rows:[]};}
 throw Error('Unexpected audit SQL: '+q.sql);
}};
const dispatchTimes=[];let entered,release;const firstEntered=new Promise(r=>entered=r),gate=new Promise(r=>release=r);
try{
 const first=executePublicSourceJob(db,ctx,{operation:'run',expectedVersion:1,requestKey:'public-probe-SYN-AUDIT-FIRST'},{now:()=>time,transport:async url=>{assert.equal(url,PUBLIC_ADAPTER.endpoint);dispatchTimes.push(time);entered();await gate;return responseFixture(time);}});
 await firstEntered;const dueAfterClaim=row.next_attempt_at,leaseAfterClaim=row.lease_expires_at;assert.equal(Date.parse(dueAfterClaim)-t0,300000);assert.equal(receipts.length,0,'budget persisted before any result receipt');
 // Natural lease expiry in controlled DB time; no fabricated completed receipt.
 time=t0+31000;let beforeDeadlineBlocked=false,secondResult;
 try{secondResult=await executePublicSourceJob(db,ctx,{operation:'run',expectedVersion:row.version,requestKey:'public-probe-SYN-AUDIT-RECLAIM'},{now:()=>time,transport:async url=>{assert.equal(url,PUBLIC_ADAPTER.endpoint);dispatchTimes.push(time);return responseFixture(time);}});}catch(e){if(!/public_probe_not_due_conflict/.test(e.message))throw e;beforeDeadlineBlocked=true;}
 time=t0+299999;await assert.rejects(executePublicSourceJob(db,ctx,{operation:'run',expectedVersion:row.version,requestKey:'public-probe-SYN-AUDIT-299'},{now:()=>time,transport:async()=>{throw Error('early dispatch');}}),/public_probe_not_due_conflict/);assert.equal(dispatchTimes.length,1);assert.equal(row.attempt,1);release();await assert.rejects(first,/public_probe_lease_conflict/);
 if(beforeDeadlineBlocked){time=t0+300000;await executePublicSourceJob(db,ctx,{operation:'run',expectedVersion:row.version,requestKey:'public-probe-SYN-AUDIT-AFTER-DUE'},{now:()=>time,transport:async()=>{dispatchTimes.push(time);return responseFixture(time);}});}
 const evidence={tested_behavior:'existing executePublicSourceJob under controlled SQL/clock; not a real PostgreSQL cadence test',fixture_only:true,publisher_network_calls:0,declared_minimum_interval_seconds:PUBLIC_ADAPTER.minimumIntervalSeconds,lease_seconds:(Date.parse(leaseAfterClaim)-t0)/1000,persisted_due_after_claim_seconds:(Date.parse(dueAfterClaim)-t0)/1000,dispatch_offsets_seconds:dispatchTimes.map(t=>(t-t0)/1000),before_deadline_reclaim_blocked:beforeDeadlineBlocked,second_result:secondResult??null,old_owner_fenced:true,receipt_count:receipts.length};
 console.log(JSON.stringify(evidence,null,2));
 assert.equal(beforeDeadlineBlocked,true,'AUDIT-20261201-CADENCE-01: expired lease must not bypass the declared300second connector cadence after a lost in-flight result');
 assert.ok(dispatchTimes[1]-dispatchTimes[0]>=PUBLIC_ADAPTER.minimumIntervalSeconds*1000);assert.equal(row.attempt,2);assert.equal(Date.parse(row.next_attempt_at)-time,600000,'reclaim reserves exponential retry budget');assert.equal(receipts.length,1);
 time+=31000;await assert.rejects(executePublicSourceJob(db,ctx,{operation:'run',expectedVersion:row.version,requestKey:'public-probe-SYN-AFTER-COMPLETE'},{now:()=>time,transport:async()=>{throw Error('completed dispatch');}}),/public_probe_not_due_conflict/);
 // A restart/stall after claim commit must deny HTTP before invoking transport.
 row=copy(initialRow);receipts=[];time=t0;afterCommit=()=>{time=t0+31000;afterCommit=null;};let lateDispatches=0;
 await assert.rejects(executePublicSourceJob(db,ctx,{operation:'run',expectedVersion:1,requestKey:'public-probe-SYN-LATE-DISPATCH'},{now:()=>time,transport:async()=>{lateDispatches++;return responseFixture(time);}}),/public_probe_lease_conflict/);assert.equal(lateDispatches,0);assert.equal(receipts.length,0);assert.equal(Date.parse(row.next_attempt_at)-t0,300000);
 row=copy(initialRow);receipts=[];time=t0;const activeGrant=process.env.ATLAS_PUBLIC_SOURCE_ADMISSION_JSON;afterCommit=()=>{process.env.ATLAS_PUBLIC_SOURCE_ADMISSION_JSON='null';afterCommit=null;};await assert.rejects(executePublicSourceJob(db,ctx,{operation:'run',expectedVersion:1,requestKey:'public-probe-SYN-REVOKED-DISPATCH'},{now:()=>time,transport:async()=>{lateDispatches++;return responseFixture(time);}}),/public_probe_not_enabled/);assert.equal(lateDispatches,0);process.env.ATLAS_PUBLIC_SOURCE_ADMISSION_JSON=activeGrant;
 console.log('Expired or revoked owner after claim commit: transport calls0; committed cooldown retained; no receipt.');
}finally{release?.();restore();}
