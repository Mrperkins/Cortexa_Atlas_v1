// Promoted from audit e00402b, AUDIT-20261203-HISTORY-REBUILD-SCOPE-01. Synthetic recorded fixtures only.
import assert from 'node:assert/strict';
import {PgDialect} from 'drizzle-orm/pg-core';
import {sql} from 'drizzle-orm';
import {emptyCanonicalProjectionState} from '../server/command/reducer.ts';
import {reduceCanonicalEventWithHistory} from '../server/command/case-history-reducer.ts';
import {validateCaseHistoryRevisionEvent,assertCaseHistoryRevisionCaseScope} from '../server/command/case-history-revisions.ts';
import {manifestFingerprint} from '../server/command/source-manifests.ts';
import {syntheticCaseHistoryFixture} from '../shared/case-history-fixtures.ts';
import {functions,bind} from '../scripts/fixtures/world-drafts.mjs';
const h=syntheticCaseHistoryFixture(),changed=structuredClone(h);changed.findings[0].state='unknown';
const opening={eventId:'SYN-AUDIT-OPEN',tenantId:'synthetic-tenant',organizationId:'SYN-ORG-A',dataEnvironment:'synthetic_validation',streamId:'case:SYN-AUDIT-HISTORY',streamSequence:1,eventType:'atlas.command.case.opened.v1',actorId:'SYN-AUTHOR-A',occurredAt:new Date('2026-12-03T00:00:00Z'),recordedAt:new Date('2026-12-03T00:00:00Z'),provenance:{sourceId:'SYN-FIXTURE',sourceSystem:'atlas.synthetic.command'},verification:'unverified',confidence:null,payload:{synthetic:true,caseId:'SYN-AUDIT-HISTORY',subjectType:'deidentified_subject',title:'SYN fixture',unresolvedQuestion:'SYN no clinical question',capsule:{patientStory:'SYN original',structuredHistory:h}}};
const state=reduceCanonicalEventWithHistory(emptyCanonicalProjectionState(),opening);
function revision(organizationId){const actorId='SYN-CORRECTOR',scope={tenantId:opening.tenantId,organizationId,dataEnvironment:opening.dataEnvironment},request={caseId:opening.payload.caseId,prior:{sequence:1,eventId:opening.eventId,historyHash:manifestFingerprint(h)},history:changed,reason:'SYN recorded correction fixture',idempotencyKey:'SYN-AUDIT-CORRECTION'};return{...opening,eventId:'SYN-AUDIT-REVISION',streamSequence:2,eventType:'atlas.command.case.history_revised.v1',organizationId,actorId,payload:{policy:'synthetic_case_history_revision_v1',synthetic:true,actorId,scope,request,requestHash:manifestFingerprint({actorId,scope,request}),historyHash:manifestFingerprint(changed)}};}
const valid=revision('SYN-ORG-A'),foreign=revision('SYN-ORG-B');
assert.equal(reduceCanonicalEventWithHistory(state,valid).cases[opening.payload.caseId].projectionVersion,2,'same-organization positive control');
assert.deepEqual(validateCaseHistoryRevisionEvent(foreign),foreign.payload,'event envelope and its own hashes are internally consistent');
let sqlCalls=0;const project=bind(functions('server/command/projector.ts',['applyCaseHistoryRevision']),{sql,manifestFingerprint,validateCaseHistoryRevisionEvent,assertCaseHistoryRevisionCaseScope},'applyCaseHistoryRevision');
await assert.rejects(project({execute:async query=>{sqlCalls++;const q=new PgDialect().sqlToQuery(query);assert.match(q.sql,/organization_id=/);assert.ok(q.params.includes('SYN-ORG-B'));return{rows:[]};}},foreign),/case_history_revision_projection_not_ready/);
let result,error;try{result=reduceCanonicalEventWithHistory(state,foreign);}catch(e){error=e.message;}
const foreignApplied=!!result&&result.cases[opening.payload.caseId].sourceEventId===foreign.eventId;
console.log(JSON.stringify({finding:'AUDIT-20261203-HISTORY-REBUILD-SCOPE-01',tested_scope:'in-memory actual reducer; actual projector function with controlled SQL executor, not a local database or HTTP exploit',same_tenant_environment:true,prior_organization:state.cases[opening.payload.caseId].organizationId,event_organization:foreign.organizationId,foreign_event_applied:foreignApplied,result_organization:result?.cases[opening.payload.caseId].organizationId,result_projection_version:result?.cases[opening.payload.caseId].projectionVersion,projector_control_sql_calls:sqlCalls,error:error??null,public_imports:0,real_patient_cases:0}));
assert.equal(foreignApplied,false,'Rebuild must reject a correction whose organization differs from the pinned prior case, matching the live projector scope predicate');

for(const [key,value] of [['caseId','SYN-WRONG'],['tenantId','OTHER'],['organizationId','OTHER'],['dataEnvironment','development'],['synthetic',false],['subjectType','patient'],['patientId','SYN-PATIENT']]){
 const prior=structuredClone(state);prior.cases[opening.payload.caseId][key]=value;const before=JSON.stringify(prior);assert.throws(()=>reduceCanonicalEventWithHistory(prior,valid),/prior_scope_conflict/);assert.equal(JSON.stringify(prior),before);
 let updates=0;await assert.rejects(project({execute:async q=>{updates++;return{rows:[{...prior.cases[opening.payload.caseId],eventId:opening.eventId,sequence:1}]}}},valid),/prior_scope_conflict/);assert.equal(updates,1,'scope rejection precedes UPDATE');
}
console.log('History prior-scope repair passed audit reproduction and case/tenant/org/environment/synthetic/subject/patient parent mismatch denial in both reducer and projector functions.');

// Raw pg bigint sequences are strings. Exercise the actual rebuild function,
// so invalid sequences cannot be mistaken for the later scope rejection.
const raw=e=>({event_id:e.eventId,event_position:'1',tenant_id:e.tenantId,organization_id:e.organizationId,data_environment:e.dataEnvironment,stream_id:e.streamId,stream_sequence:String(e.streamSequence),event_type:e.eventType,actor_id:e.actorId,occurred_at:e.occurredAt,recorded_at:e.recordedAt,provenance:e.provenance,verification:e.verification,confidence:e.confidence,payload:e.payload});
let rebuildRows=[];
const rebuild=bind(functions('server/command/rebuild.ts',['rebuildSyntheticProjection']),{db:{execute:async q=>{const text=new PgDialect().sqlToQuery(q).sql;return{rows:text.includes('FROM domain_events')?rebuildRows:[]};}},sql,randomUUID:()=> 'SYN-SEQUENCE-FIXTURE',COMMAND_PROJECTOR_NAME:'SYN-FIXTURE',emptyCanonicalProjectionState,reduceCanonicalEvent:reduceCanonicalEventWithHistory},'rebuildSyntheticProjection');
const previousFlag=process.env.ATLAS_WAVE2_PROJECTION_REBUILD;process.env.ATLAS_WAVE2_PROJECTION_REBUILD='true';
try{
 const c={principal:{tenantId:opening.tenantId,synthetic:true},dataEnvironment:opening.dataEnvironment};
 rebuildRows=[raw(opening),raw(foreign)];await assert.rejects(rebuild(c),/case_history_revision_prior_scope_conflict/,'raw bigint opening reaches the intended poisoned-scope rejection');
 for(const value of ['0','-1','9007199254740993','1.5','NaN']){rebuildRows=[{...raw(opening),stream_sequence:value}];await assert.rejects(rebuild(c),/projection_stream_sequence_invalid/);}
}finally{if(previousFlag===undefined)delete process.env.ATLAS_WAVE2_PROJECTION_REBUILD;else process.env.ATLAS_WAVE2_PROJECTION_REBUILD=previousFlag;}
console.log('Actual rebuild normalizes PostgreSQL bigint sequences and rejects nonpositive, fractional, nonfinite and unsafe sequences.');
