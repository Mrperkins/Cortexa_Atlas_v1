import {publicMessageLineageSchema} from "./public-message-lineage.ts";
import {z} from "zod";
export const RETAINED_PUBLIC_ADAPTER_V1 = {
 id:"nws-alerts-tx-v1", parserVersion:"nws-cap-metadata-v1", endpoint:"https://api.weather.gov/alerts/active?area=TX",
 publisher:"National Weather Service", auth:"none", evidenceKind:"reported", coverage:"Texas alert service area; no patient exposure or county containment inferred",
 terms:["https://www.weather.gov/documentation/services-web-api","https://www.weather.gov/documentation/services-web-alerts","https://www.weather.gov/disclaimer"],
 minimumIntervalSeconds:300, timeoutMs:10000, maximumBytes:1048576, maximumFeatures:250, rawRetention:"hash_and_metadata_only", clinicalUseAllowed:false,
} as const;
export const PUBLIC_ADAPTER={...RETAINED_PUBLIC_ADAPTER_V1,parserVersion:"nws-cap-metadata-v2",lineagePolicy:"cap_sender_identifier_sent"} as const;
export const publicParserVersionSchema=z.enum([RETAINED_PUBLIC_ADAPTER_V1.parserVersion,PUBLIC_ADAPTER.parserVersion]);
const stamp=z.string().datetime({offset:true}),hash=z.string().regex(/^[a-f0-9]{64}$/),id=z.string().min(1).max(200).regex(/^[A-Za-z0-9:._/-]+$/);
// This is deployment-owner evidence, never a request-body assertion or a source declaration.
export const publicAdmissionSchema=z.object({version:z.literal(1),adapterId:z.literal(PUBLIC_ADAPTER.id),manifestHash:hash,tenantId:id,organizationId:id,environment:z.literal("development"),decisionId:id,reviewerId:id,termsSnapshotHash:hash,approvedAt:stamp,expiresAt:stamp,permission:z.literal("metadata_probe_only"),userAgent:z.string().min(10).max(200).regex(/^[\x20-\x7e]+$/)}).strict();
export const publicMessageReferenceSchema=z.object({identifier:z.string().min(1).max(200).regex(/^[A-Za-z0-9:._/-]+$/),sender:z.string().min(1).max(200).regex(/^[A-Za-z0-9:._/@+-]+$/),sent:stamp}).strict();
const jobRequest={expectedVersion:z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),requestKey:z.string().regex(/^public-probe-[A-Za-z0-9-]{8,100}$/)};
export const publicRecoveryReasonSchema=z.enum(["admission_changed","recover_failed_job"]);
export const publicJobInputSchema=z.discriminatedUnion("operation",[
 z.object({...jobRequest,operation:z.literal("enqueue")}).strict(),
 z.object({...jobRequest,operation:z.literal("run")}).strict(),
 z.object({...jobRequest,operation:z.literal("retire"),reason:publicRecoveryReasonSchema}).strict(),
]);
export type PublicJobInput=z.infer<typeof publicJobInputSchema>;
export const publicControlResultSchema=z.object({operation:z.literal("retire"),reason:publicRecoveryReasonSchema,priorVersion:z.number().int().positive(),version:z.number().int().positive(),priorFence:z.number().int().min(0),fence:z.number().int().positive(),priorStatus:z.enum(["queued","leased","retry_wait","completed","dead_letter","retired"]),priorAdmissionHash:hash,targetAdmissionHash:hash,priorControlReceiptId:z.string().uuid().nullable().optional(),priorManifestHash:hash.nullable().optional(),priorParserVersion:publicParserVersionSchema.nullable().optional(),targetManifestHash:hash.optional(),targetParserVersion:publicParserVersionSchema.optional(),priorCheckpointReceiptId:z.string().uuid().nullable(),priorProbeReceiptId:z.string().uuid().nullable(),nextAttemptAt:stamp,clinicalUseAllowed:z.literal(false),networkDispatched:z.literal(false)}).strict().superRefine((v,c)=>{if((v.priorManifestHash===undefined)!==(v.priorParserVersion===undefined)||(v.priorManifestHash===null)!==(v.priorParserVersion===null)||(v.targetManifestHash===undefined)!==(v.targetParserVersion===undefined)||v.priorStatus==="retired"&&(v.reason!=="admission_changed"||!v.priorControlReceiptId)||v.version!==v.priorVersion+1||v.fence!==v.priorFence+1||(v.reason==="admission_changed")!==(v.priorAdmissionHash!==v.targetAdmissionHash))c.addIssue({code:"custom",message:"Control version/fence/admission binding invalid"});});
export const publicRecoverySchema=z.object({version:z.number().int().positive(),status:z.string().max(20),nextAttemptAt:stamp,leaseExpiresAt:stamp.nullable(),reason:publicRecoveryReasonSchema,checkpointParserVersion:publicParserVersionSchema.nullable().optional()}).strict();

export const publicCheckpointSchema=z.object({manifestHash:hash,parserVersion:publicParserVersionSchema,rawHash:hash,etag:z.string().max(200).regex(/^[\x20-\x7e]*$/).nullable(),lastModified:stamp.nullable(),fetchedAt:stamp}).strict();
export const publicRecordSchema=z.object({externalId:id,recordHash:hash,publishedAt:stamp,effectiveAt:stamp,expiresAt:stamp,messageType:z.enum(["Alert","Update","Cancel"]),event:z.string().min(1).max(150),zoneCodes:z.array(z.string().regex(/^[A-Z]{2}[CZ][0-9]{3}$/)).max(100),references:z.array(id).max(100),evidenceKind:z.literal("reported"),sourceIndependence:z.literal("unassessed"),sourceSender:publicMessageReferenceSchema.shape.sender.optional(),referenceMessages:z.array(publicMessageReferenceSchema).max(100).optional()}).strict().superRefine((r,c)=>{if((r.sourceSender===undefined)!==(r.referenceMessages===undefined)||r.referenceMessages&&(r.references.length!==r.referenceMessages.length||r.referenceMessages.some((v,i)=>v.identifier!==r.references[i]||Date.parse(v.sent)>Date.parse(r.publishedAt)||v.sender===r.sourceSender&&v.identifier===r.externalId&&Date.parse(v.sent)===Date.parse(r.publishedAt))||new Set(r.referenceMessages.map(v=>JSON.stringify([v.sender,v.identifier,Date.parse(v.sent)]))).size!==r.referenceMessages.length))c.addIssue({code:"custom",message:"Invalid CAP message lineage"});});
export const publicProbeResultSchema=z.object({rawSnapshotHash:hash.nullable(),outcome:z.enum(["data","empty","not_modified","rejected","schema_drift","rate_limited","unavailable"]),received:z.number().int().min(0).max(250),accepted:z.number().int().min(0).max(250),rejected:z.number().int().min(0).max(250),duplicates:z.number().int().min(0).max(250),rejections:z.array(z.object({index:z.number().int().min(0),reason:z.enum(["invalid_record","duplicate_conflict","future_or_expired","unsupported_status"])}).strict()).max(250),records:z.array(publicRecordSchema).max(250),checkpoint:publicCheckpointSchema.nullable(),nextAttemptAt:stamp,diagnostic:z.enum(["parsed_metadata","no_active_alerts_not_zero_hazards","conditional_unchanged","invalid_envelope","record_rejections","http_rate_limit","transport_unavailable"])}).strict().superRefine((r,ctx)=>{
 const good=r.accepted===r.records.length&&r.rejected===r.rejections.length&&r.received===r.accepted+r.rejected+r.duplicates&&new Set(r.records.map(v=>v.externalId)).size===r.records.length&&new Set(r.rejections.map(v=>v.index)).size===r.rejections.length&&r.rejections.every(v=>v.index<r.received);
 const shape=r.outcome==="data"?r.accepted>0&&r.rejected===0&&!!r.checkpoint&&r.rawSnapshotHash===r.checkpoint.rawHash:r.outcome==="empty"?r.received===0&&!!r.checkpoint&&r.rawSnapshotHash===r.checkpoint.rawHash:r.outcome==="not_modified"?r.received===0&&!!r.checkpoint&&r.rawSnapshotHash===null:r.outcome==="rejected"?r.rejected>0&&r.checkpoint===null&&!!r.rawSnapshotHash:r.received===0&&r.checkpoint===null;
 const versioned=!r.checkpoint?true:r.checkpoint.parserVersion===PUBLIC_ADAPTER.parserVersion?r.records.every(v=>!!v.sourceSender&&!!v.referenceMessages):r.records.every(v=>v.sourceSender===undefined&&v.referenceMessages===undefined);
 if(!good||!shape||!versioned)ctx.addIssue({code:"custom",message:"Probe counts, outcome and immutable checkpoint must agree"});
});
export const publicJobStateSchema=z.object({version:z.number().int().positive(),status:z.enum(["queued","leased","retry_wait","completed","dead_letter","retired"]),attempt:z.number().int().min(0).max(3),nextAttemptAt:stamp,leaseExpiresAt:stamp.nullable(),lastOutcome:z.string().max(40).nullable()}).strict();
export const publicJobOverviewSchema=z.object({adapter:z.literal(PUBLIC_ADAPTER.id),manifestHash:hash,parserVersion:z.literal(PUBLIC_ADAPTER.parserVersion),evaluatedAt:stamp,lineage:publicMessageLineageSchema.nullable().optional(),checkpointCompatibility:z.enum(["none","current","retained"]).optional(),admission:z.enum(["disabled","missing_or_invalid","expired_or_scope_mismatch","configured_external_evidence"]),dispatchAllowed:z.boolean(),state:publicJobStateSchema.nullable(),recovery:publicRecoverySchema.nullable().optional(),lastControl:z.object({id:z.string().uuid(),result:publicControlResultSchema,completedAt:stamp}).strict().nullable().optional(),lastReceipt:z.object({id:z.string(),transport:z.enum(["public_network","recorded_fixture"]),result:publicProbeResultSchema,completedAt:stamp}).strict().nullable(),sourceHealth:z.enum(["unconfigured","never_attempted","lease_active","last_attempt_succeeded","degraded"]),clinicalUseAllowed:z.literal(false),publicRecordsImported:z.literal(0),publisherContentRetained:z.literal(false)}).strict();
export type PublicCheckpoint=z.infer<typeof publicCheckpointSchema>;
export type PublicProbeResult=z.infer<typeof publicProbeResultSchema>;
export type PublicJobOverview=z.infer<typeof publicJobOverviewSchema>;
// Use the server's evaluated clock; browser clock skew cannot enable dispatch.
// Reload is required when a deadline passes. The server always rechecks under lock.
export function publicJobControls(view:PublicJobOverview|undefined){
 const state=view?.state,now=Date.parse(view?.evaluatedAt??""),due=!!state&&Date.parse(state.nextAttemptAt)<=now;
 const admitted=!!view?.dispatchAllowed&&Number.isFinite(now);
 return{enqueue:admitted&&(!state||due&&["completed","dead_letter","retired"].includes(state.status)),run:admitted&&due&&!!state&&(["queued","retry_wait"].includes(state.status)||state.status==="leased"&&!!state.leaseExpiresAt&&Date.parse(state.leaseExpiresAt)<=now)};
}

export function publicRecoveryAllowed(view:PublicJobOverview|undefined){
 const r=view?.recovery,now=Date.parse(view?.evaluatedAt??"");
 return !!r&&Number.isFinite(now)&&(!r.leaseExpiresAt||Date.parse(r.leaseExpiresAt)<=now);
}
