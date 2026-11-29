import type {SQL} from "drizzle-orm";
import type {AtlasRequestContext} from "../../shared/security.ts";
import {sourceWorldQuerySchema,sourceWorldOverviewSchema,sourceWorldPinSchema,type SourceWorldOverview} from "../../shared/source-world.ts";
import {worldRecordSchema,assessWorldEvidence,WORLD_CONTRACT_VERSION} from "../../shared/world-evidence.ts";
import {readSourceInbox} from "./source-inbox.ts";
import {readSourceManifest,manifestFingerprint} from "./source-manifests.ts";
import {assertWorldDraftAccess} from "./world-drafts.ts";
type Reader={execute(query:SQL):Promise<{rows:unknown[]}>};
// Caller supplies one read-only repeatable snapshot. This derives a current
// observation from saved metadata; no regenerated measurement or ID-only match.
export async function readSourceWorld(tx:Reader,context:AtlasRequestContext,candidate:unknown,now=Date.now()){
 assertWorldDraftAccess(context,now);const query=sourceWorldQuerySchema.parse(candidate),inbox=await readSourceInbox(tx,context,{sourceId:query.sourceId},now);
 if(inbox.lastSequence!==query.inboxSequence)throw Error("source_world_inbox_sequence_conflict");
 const declaration=await readSourceManifest(tx,context,query.sourceId,now),rows:SourceWorldOverview["rows"]=[],excluded:SourceWorldOverview["excluded"]=[],evaluatedAt=new Date(now).toISOString();
 for(const saved of inbox.records){
  const n=saved.normalized,reasons:string[]=[];
  if(!inbox.currentFixtureFit)reasons.push(...inbox.reasons.filter(r=>r!=="fixture_metadata_only_rights_unreviewed"));
  if(saved.status!=="current_unreviewed")reasons.push("source_record_"+saved.status);
  if(!declaration.current?.manifest||saved.declarationEventId!==declaration.current.eventId||n.declarationHash!==declaration.current.manifestHash)reasons.push("declaration_pin_unavailable");
  if(query.regionId!==n.regionId)reasons.push("outside_requested_region");
  if(!n.requestedUses.some(use=>use===query.use))reasons.push("requested_use_unavailable");
  if(Date.parse(n.eventAt)<Date.parse(query.windowStart)||Date.parse(n.eventAt)>Date.parse(query.windowEnd))reasons.push("outside_requested_window");
  if(n.value===null||n.recordOperation==="retract")reasons.push("retracted_or_value_unavailable");
  if(reasons.length){excluded.push({externalId:saved.externalId,recordVersion:saved.recordVersion,reasons:[...new Set(reasons)]});continue;}
  const pin=sourceWorldPinSchema.parse({sourceId:query.sourceId,inboxSequence:inbox.lastSequence,inboxEventId:saved.inboxEventId,receiptEventId:saved.receiptEventId,receiptSequence:saved.receiptSequence,declarationEventId:saved.declarationEventId,declarationHash:n.declarationHash,externalId:saved.externalId,recordVersion:saved.recordVersion,publisherVersion:n.publisherVersion,parserVersion:n.parserVersion,rawSnapshotHash:saved.rawSnapshotHash});
  const identity=(version:string)=>"SYN-SOURCE-WORLD-"+manifestFingerprint({sourceId:query.sourceId,externalId:n.externalId,version}).slice(0,32);
  const record=worldRecordSchema.parse({contractVersion:WORLD_CONTRACT_VERSION,schemaVersion:1,id:identity(saved.recordVersion),kind:"environmental_observation",tenantId:context.principal.tenantId,dataEnvironment:context.dataEnvironment,createdAt:evaluatedAt,createdByActorId:context.principal.actorId,provenanceId:saved.receiptEventId,correlationId:context.correlationId,sensitivity:"synthetic",dataQualityState:"complete",policyTags:["synthetic_fixture_only","not_clinical_evidence"],retentionPolicyRef:saved.declarationEventId,evidenceState:n.evidenceKind,verification:"unverified",source:{sourceId:query.sourceId,recordId:n.externalId,version:saved.recordVersion,rawSnapshotHash:saved.rawSnapshotHash,upstreamStatementId:null,licenseId:null,rightsState:"unknown",rightsReviewRef:null,permittedUses:[]},times:{event:{start:n.eventAt,end:n.eventAt},publishedAt:n.publishedAt,ingestedAt:n.ingestedAt,expiresAt:new Date(Date.parse(n.publishedAt)+declaration.current!.manifest!.cadence.staleAfterSeconds!*1000).toISOString()},coverage:{state:"covered",regionIds:[n.regionId],support:"administrative_area",geographicPrecision:n.precision,geometryRef:null,boundaryVersion:null},supersedesId:n.supersedesVersion?identity(n.supersedesVersion):null,limitations:["Saved synthetic fixture metadata only; source rights and clinical use are not approved.","Exact region identifiers do not prove geometry, exposure, entailment, patient eligibility or source independence.","Generated read view is not a persisted world ledger or a clinical evidence card."],payload:{parameter:"SYN-AIR",quantity:{value:n.value,unit:n.unit},method:n.parserVersion,measurementBasis:"measured"}});
  // Research is absent from this fixture's declared uses; excluded above.
  const fit=assessWorldEvidence(record,{tenantId:context.principal.tenantId,dataEnvironment:context.dataEnvironment,regionId:query.regionId,use:query.use as "regional_briefing"|"case_context",asOf:evaluatedAt,windowStart:query.windowStart,windowEnd:query.windowEnd});
  if(fit.usableAsContext)throw Error("source_world_unreviewed_admission_conflict");
  rows.push({pin,record,fit:{usableAsContext:false,reasons:fit.reasons,clinicalUseAllowed:false}});
 }
 assertWorldDraftAccess(context);return sourceWorldOverviewSchema.parse({sourceMode:"saved_fixture_inbox_derived_world",evaluatedAt,query,inboxSequence:inbox.lastSequence,persistenceApplied:false,sourceAdmissionAllowed:false,liveFetchAllowed:false,clinicalUseAllowed:false,publicRecordsImported:0,rows,excluded,reasons:["fixture_derived_world_only_rights_unreviewed",...(rows.length?[]:["no_current_matching_source_record"])]});
}
