import {z} from "zod";
export const PUBLIC_ADAPTER = {
 id:"nws-alerts-tx-v1", parserVersion:"nws-cap-metadata-v1", endpoint:"https://api.weather.gov/alerts/active?area=TX",
 publisher:"National Weather Service", auth:"none", evidenceKind:"reported", coverage:"Texas alert service area; no patient exposure or county containment inferred",
 terms:["https://www.weather.gov/documentation/services-web-api","https://www.weather.gov/documentation/services-web-alerts","https://www.weather.gov/disclaimer"],
 minimumIntervalSeconds:300, timeoutMs:10000, maximumBytes:1048576, maximumFeatures:250, rawRetention:"hash_and_metadata_only", clinicalUseAllowed:false,
} as const;
const stamp=z.string().datetime({offset:true}),hash=z.string().regex(/^[a-f0-9]{64}$/),id=z.string().min(1).max(200).regex(/^[A-Za-z0-9:._/-]+$/);
// This is deployment-owner evidence, never a request-body assertion or a source declaration.
export const publicAdmissionSchema=z.object({version:z.literal(1),adapterId:z.literal(PUBLIC_ADAPTER.id),manifestHash:hash,tenantId:id,organizationId:id,environment:z.literal("development"),decisionId:id,reviewerId:id,termsSnapshotHash:hash,approvedAt:stamp,expiresAt:stamp,permission:z.literal("metadata_probe_only"),userAgent:z.string().min(10).max(200).regex(/^[\x20-\x7e]+$/)}).strict();
export const publicJobInputSchema=z.object({operation:z.enum(["enqueue","run"]),expectedVersion:z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),requestKey:z.string().regex(/^public-probe-[A-Za-z0-9-]{8,100}$/)}).strict();
export const publicCheckpointSchema=z.object({manifestHash:hash,parserVersion:z.literal(PUBLIC_ADAPTER.parserVersion),rawHash:hash,etag:z.string().max(200).regex(/^[\x20-\x7e]*$/).nullable(),lastModified:stamp.nullable(),fetchedAt:stamp}).strict();
export const publicRecordSchema=z.object({externalId:id,recordHash:hash,publishedAt:stamp,effectiveAt:stamp,expiresAt:stamp,messageType:z.enum(["Alert","Update","Cancel"]),event:z.string().min(1).max(150),zoneCodes:z.array(z.string().regex(/^[A-Z]{2}[CZ][0-9]{3}$/)).max(100),references:z.array(id).max(100),evidenceKind:z.literal("reported"),sourceIndependence:z.literal("unassessed")}).strict();
export const publicProbeResultSchema=z.object({rawSnapshotHash:hash.nullable(),outcome:z.enum(["data","empty","not_modified","rejected","schema_drift","rate_limited","unavailable"]),received:z.number().int().min(0).max(250),accepted:z.number().int().min(0).max(250),rejected:z.number().int().min(0).max(250),duplicates:z.number().int().min(0).max(250),rejections:z.array(z.object({index:z.number().int().min(0),reason:z.enum(["invalid_record","duplicate_conflict","future_or_expired","unsupported_status"])}).strict()).max(250),records:z.array(publicRecordSchema).max(250),checkpoint:publicCheckpointSchema.nullable(),nextAttemptAt:stamp,diagnostic:z.enum(["parsed_metadata","no_active_alerts_not_zero_hazards","conditional_unchanged","invalid_envelope","record_rejections","http_rate_limit","transport_unavailable"])}).strict().superRefine((r,ctx)=>{
 const good=r.accepted===r.records.length&&r.rejected===r.rejections.length&&r.received===r.accepted+r.rejected+r.duplicates&&new Set(r.records.map(v=>v.externalId)).size===r.records.length&&new Set(r.rejections.map(v=>v.index)).size===r.rejections.length&&r.rejections.every(v=>v.index<r.received);
 const shape=r.outcome==="data"?r.accepted>0&&r.rejected===0&&!!r.checkpoint&&r.rawSnapshotHash===r.checkpoint.rawHash:r.outcome==="empty"?r.received===0&&!!r.checkpoint&&r.rawSnapshotHash===r.checkpoint.rawHash:r.outcome==="not_modified"?r.received===0&&!!r.checkpoint&&r.rawSnapshotHash===null:r.outcome==="rejected"?r.rejected>0&&r.checkpoint===null&&!!r.rawSnapshotHash:r.received===0&&r.checkpoint===null;
 if(!good||!shape)ctx.addIssue({code:"custom",message:"Probe counts, outcome and immutable checkpoint must agree"});
});
export const publicJobStateSchema=z.object({version:z.number().int().positive(),status:z.enum(["queued","leased","retry_wait","completed","dead_letter"]),attempt:z.number().int().min(0).max(3),nextAttemptAt:stamp,leaseExpiresAt:stamp.nullable(),lastOutcome:z.string().max(40).nullable()}).strict();
export const publicJobOverviewSchema=z.object({adapter:z.literal(PUBLIC_ADAPTER.id),manifestHash:hash,parserVersion:z.literal(PUBLIC_ADAPTER.parserVersion),evaluatedAt:stamp,admission:z.enum(["disabled","missing_or_invalid","expired_or_scope_mismatch","configured_external_evidence"]),dispatchAllowed:z.boolean(),state:publicJobStateSchema.nullable(),lastReceipt:z.object({id:z.string(),transport:z.enum(["public_network","recorded_fixture"]),result:publicProbeResultSchema,completedAt:stamp}).strict().nullable(),sourceHealth:z.enum(["unconfigured","never_attempted","lease_active","last_attempt_succeeded","degraded"]),clinicalUseAllowed:z.literal(false),publicRecordsImported:z.literal(0),publisherContentRetained:z.literal(false)}).strict();
export type PublicCheckpoint=z.infer<typeof publicCheckpointSchema>;
export type PublicProbeResult=z.infer<typeof publicProbeResultSchema>;
export type PublicJobOverview=z.infer<typeof publicJobOverviewSchema>;
// Use the server's evaluated clock; browser clock skew cannot enable dispatch.
// Reload is required when a deadline passes. The server always rechecks under lock.
export function publicJobControls(view:PublicJobOverview|undefined){
 const state=view?.state,now=Date.parse(view?.evaluatedAt??""),due=!!state&&Date.parse(state.nextAttemptAt)<=now;
 const admitted=!!view?.dispatchAllowed&&Number.isFinite(now);
 return{enqueue:admitted&&(!state||due&&["completed","dead_letter"].includes(state.status)),run:admitted&&due&&!!state&&(["queued","retry_wait"].includes(state.status)||state.status==="leased"&&!!state.leaseExpiresAt&&Date.parse(state.leaseExpiresAt)<=now)};
}
