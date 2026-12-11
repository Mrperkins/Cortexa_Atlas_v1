import {publicHealthRebuildStepInputSchema,publicHealthRebuildCheckpointSchema,publicHealthRebuildStepViewSchema,PUBLIC_HEALTH_REBUILD_PAGE_BYTES} from '../../shared/public-source-health-rebuild.ts';
import {publicHealthCountsSchema,publicHealthSnapshotSchema,publicHealthProjectionViewSchema,publicHealthRebuildInputSchema,type PublicHealthSnapshot,type PublicHealthProjectionView} from "../../shared/public-source-health-projection.ts";
import {PUBLIC_AUDIT_PAYLOAD_BUDGET,publicHistoryAuditSchema,publicHistoryAuditQuerySchema,type PublicHistoryAudit} from "../../shared/public-source-history-audit.ts";
import {auditPublicProbeHealth} from "./public-probe-health.ts";
import {auditPublicMessageLineage} from "./public-message-lineage.ts";
import {auditPublicMessageRevisions} from "./public-message-revisions.ts";
import {publicJournalQuerySchema,publicJournalCursorSchema,publicJournalReceiptSchema,publicJournalViewSchema,type PublicJournalView,type PublicJournalPin} from "../../shared/public-source-journal.ts";
import {assessPublicProbeHealth} from "./public-probe-health.ts";
import {previewPublicMessageRevisions} from "./public-message-revisions.ts";
import {resolvePublicMessageLineage} from "./public-message-lineage.ts";
import {randomUUID} from "node:crypto";
import {sql,type SQL} from "drizzle-orm";
import {z} from "zod";
import type {AtlasRequestContext} from "../../shared/security.ts";
import {PUBLIC_ADAPTER,publicControlResultSchema,publicAdmissionSchema,publicJobInputSchema,publicCheckpointSchema,publicProbeResultSchema,publicJobOverviewSchema,publicJobStateSchema,type PublicJobOverview,type PublicProbeResult} from "../../shared/public-source-jobs.ts";
import {publicSourceServiceDecision} from "./public-source-service.ts";
import {PUBLIC_MANIFEST_HASH,supportedPublicCheckpoint,assertCurrentPublicCheckpoint,assertCurrentPublicResult,publicFingerprint,fetchNwsAlerts} from "./nws-alerts.ts";
type Reader={execute(q:SQL):Promise<{rows:unknown[]}>};
type Database=Reader&{transaction<T>(f:(tx:Reader)=>Promise<T>,config?:{isolationLevel:"repeatable read",accessMode:"read only"}):Promise<T>};
function stored<T>(schema:z.ZodType<T>,value:unknown):T{const p=schema.safeParse(value);if(!p.success)throw Error("public_probe_history_not_ready");return p.data;}
const iso=(value:unknown)=>{const n=value instanceof Date?value.getTime():typeof value==="string"?Date.parse(value):NaN;if(!Number.isFinite(n))throw Error("public_probe_history_not_ready");return new Date(n).toISOString();};
export function publicAdmission(context:AtlasRequestContext,now=Date.now()){
 const serviceDecision=publicSourceServiceDecision(context,now);
 if(process.env.ATLAS_PUBLIC_SOURCE_PROBE_ENABLED!=="true")return{state:"disabled",grant:null} as const;
 let raw;try{raw=JSON.parse(process.env.ATLAS_PUBLIC_SOURCE_ADMISSION_JSON??"null");}catch{return{state:"missing_or_invalid",grant:null} as const;}
 const parsed=publicAdmissionSchema.safeParse(raw);if(!parsed.success)return{state:"missing_or_invalid",grant:null} as const;const g=parsed.data;
 if(context.dataEnvironment!=="development"||g.tenantId!==context.principal.tenantId||g.organizationId!==context.principal.organizationId||g.manifestHash!==PUBLIC_MANIFEST_HASH||Date.parse(g.approvedAt)>now||Date.parse(g.expiresAt)<=now||Date.parse(g.expiresAt)<=Date.parse(g.approvedAt))return{state:"expired_or_scope_mismatch",grant:null} as const;
 return{state:"configured_external_evidence",grant:g,serviceDecision} as const;
}
function admitted(context:AtlasRequestContext,now:number){const a=publicAdmission(context,now);if(!a.grant)throw Error("public_probe_not_enabled");return{...a.grant,hash:publicFingerprint(a.serviceDecision?{sourceGrant:a.grant,serviceDecision:a.serviceDecision}:a.grant)};}
async function clock(tx:Reader){const r=await tx.execute(sql`SELECT clock_timestamp() AS "now"`);if(r.rows.length!==1)throw Error("public_probe_clock_not_ready");return Date.parse(iso((r.rows[0] as any).now));}
function scope(c:AtlasRequestContext){return sql`tenant_id=${c.principal.tenantId} AND organization_id=${c.principal.organizationId} AND data_environment=${c.dataEnvironment} AND adapter_id=${PUBLIC_ADAPTER.id}`;}
async function job(tx:Reader,c:AtlasRequestContext,lock=false){const r=await tx.execute(sql`SELECT * FROM public_source_probe_jobs WHERE ${scope(c)} ${lock?sql`FOR UPDATE`:sql``}`);if(r.rows.length>1)throw Error("public_probe_history_not_ready");const j=r.rows[0] as any;if(!j)return null;
 if(!Number.isSafeInteger(j.fence)||j.fence<0||!/^public-probe-/.test(j.request_key)||!/^[a-f0-9]{64}$/.test(j.admission_hash))throw Error("public_probe_history_not_ready");
 stored(publicJobStateSchema,{version:j.version,status:j.status,attempt:j.attempt,nextAttemptAt:iso(j.next_attempt_at),leaseExpiresAt:j.lease_expires_at?iso(j.lease_expires_at):null,lastOutcome:null});
 if((j.status==="leased")!==!!(j.lease_token&&j.lease_expires_at))throw Error("public_probe_history_not_ready");if(j.checkpoint){const p=stored(publicCheckpointSchema,j.checkpoint);try{supportedPublicCheckpoint(p);}catch{throw Error("public_probe_history_not_ready");}if(!j.checkpoint_receipt_id)throw Error("public_probe_history_not_ready");const r=await receipt(tx,c,sql`id=${j.checkpoint_receipt_id}::uuid`);if(!r||r.admissionHash!==j.admission_hash||publicFingerprint(r.result.checkpoint)!==publicFingerprint(p))throw Error("public_probe_history_not_ready");}else if(j.checkpoint_receipt_id)throw Error("public_probe_history_not_ready");
 if(j.control_receipt_id){const control=await controlReceipt(tx,c,sql`id=${j.control_receipt_id}::uuid`);if(!control||control.admissionHash!==j.admission_hash||control.result.version>j.version||control.result.fence>j.fence||Date.parse(control.result.nextAttemptAt)>Date.parse(iso(j.next_attempt_at)))throw Error("public_probe_history_not_ready");if(j.status==="retired"&&(j.version!==control.result.version||j.fence!==control.result.fence||j.queued_by_actor!==control.actorId||j.request_version!==control.requestVersion||j.request_key!==control.requestKey||j.checkpoint||j.last_receipt_id))throw Error("public_probe_history_not_ready");}else if(j.status==="retired")throw Error("public_probe_history_not_ready");return j;
}
async function receipt(tx:Reader,c:AtlasRequestContext,where:SQL){const r=await tx.execute(sql`SELECT * FROM public_source_probe_receipts WHERE ${scope(c)} AND ${where}`);if(r.rows.length>1)throw Error("public_probe_history_not_ready");const row=r.rows[0] as any;if(!row)return null;return decodeProbeReceipt(row);}
function decodeProbeReceipt(row:any){const result=stored(publicProbeResultSchema,row.result);if(result.checkpoint){try{supportedPublicCheckpoint(result.checkpoint);}catch{throw Error("public_probe_history_not_ready");}}if(row.result_hash!==publicFingerprint(result))throw Error("public_probe_history_not_ready");return{id:String(row.id),transport:row.transport,result,completedAt:iso(row.completed_at),admissionHash:row.admission_hash,actorId:row.actor_id,requestVersion:row.request_version};}
async function controlReceipt(tx:Reader,c:AtlasRequestContext,where:SQL){
 const r=await tx.execute(sql`SELECT * FROM public_source_probe_controls WHERE ${scope(c)} AND ${where}`);if(r.rows.length>1)throw Error("public_probe_history_not_ready");const row=r.rows[0] as any;if(!row)return null;
 const result=stored(publicControlResultSchema,row.result);for(const pair of [[result.priorManifestHash,result.priorParserVersion],[result.targetManifestHash,result.targetParserVersion]]){if(pair[0])try{supportedPublicCheckpoint({manifestHash:pair[0],parserVersion:pair[1],rawHash:"0".repeat(64),etag:null,lastModified:null,fetchedAt:iso(row.completed_at)});}catch{throw Error("public_probe_history_not_ready");}}if(Date.parse(iso(row.completed_at))>await clock(tx))throw Error("public_probe_history_not_ready");if(row.result_hash!==publicFingerprint(result)||row.admission_hash!==result.targetAdmissionHash||row.request_version!==result.priorVersion)throw Error("public_probe_history_not_ready");
 return{id:stored(z.string().uuid(),row.id),result,admissionHash:row.admission_hash,actorId:stored(z.string().min(1).max(100),row.actor_id),requestKey:stored(z.string().regex(/^public-probe-[A-Za-z0-9-]{8,100}$/),row.request_key),requestVersion:row.request_version,completedAt:iso(row.completed_at)};
}
function recovery(j:any,g:{hash:string}){
 if(!j||j.status==="retired"&&j.admission_hash===g.hash)return null;
 const reason=j.admission_hash!==g.hash?"admission_changed":["dead_letter","leased"].includes(j.status)?"recover_failed_job":null;
 return reason?{version:j.version,status:j.status,nextAttemptAt:iso(j.next_attempt_at),leaseExpiresAt:j.lease_expires_at?iso(j.lease_expires_at):null,reason,checkpointParserVersion:j.checkpoint?.parserVersion??null}:null;
}
export async function readPublicSourceJob(db:Database,c:AtlasRequestContext):Promise<PublicJobOverview>{
 const a=publicAdmission(c),base={adapter:PUBLIC_ADAPTER.id,manifestHash:PUBLIC_MANIFEST_HASH,parserVersion:PUBLIC_ADAPTER.parserVersion,evaluatedAt:new Date().toISOString(),admission:a.state,dispatchAllowed:!!a.grant,clinicalUseAllowed:false,publicRecordsImported:0,publisherContentRetained:false,messageIdentityPolicy:PUBLIC_ADAPTER.normalizationIdentity,checkpointCompatibility:"none",lineage:null,revisionPreview:null,health:null} as const;
 if(!a.grant)return publicJobOverviewSchema.parse({...base,state:null,recovery:null,lastControl:null,lastReceipt:null,sourceHealth:"unconfigured"});
 return db.transaction(async tx=>{const now=await clock(tx),g=admitted(c,now),j=await job(tx,c);const found=j?.last_receipt_id?await receipt(tx,c,sql`id=${j.last_receipt_id}::uuid`):null;const last=found?.admissionHash===g.hash?found:null;if(last){try{assertCurrentPublicResult(last.result);}catch{throw Error("public_probe_history_not_ready");}}if(last&&(Date.parse(last.completedAt)>now||last.result.checkpoint&&Date.parse(last.result.checkpoint.fetchedAt)>Date.parse(last.completedAt)))throw Error("public_probe_history_not_ready");
 const finished=await clock(tx);if(admitted(c,finished).hash!==g.hash)throw Error("public_probe_admission_conflict");
 if(j&&j.admission_hash!==g.hash)return publicJobOverviewSchema.parse({...base,evaluatedAt:new Date(now).toISOString(),admission:"expired_or_scope_mismatch",dispatchAllowed:false,checkpointCompatibility:j.checkpoint?(j.checkpoint.parserVersion===PUBLIC_ADAPTER.parserVersion?"current":"retained"):"none",state:null,recovery:recovery(j,g),lastControl:null,lastReceipt:null,sourceHealth:"unconfigured"});
 const control=j?.control_receipt_id?await controlReceipt(tx,c,sql`id=${j.control_receipt_id}::uuid`):null;if(control&&Date.parse(control.completedAt)>now)throw Error("public_probe_history_not_ready");
 // Bounded current-grant history in the same read snapshot. No cross-admission ancestry.
 // Missing/out-of-scope mutable job means unavailable health, not an
 // observed zero journal. Preserve the existing parent/scope denial before scan.
 const rows=j?await tx.execute(sql`SELECT * FROM public_source_probe_receipts WHERE ${scope(c)} AND admission_hash=${g.hash} ORDER BY completed_at DESC,id DESC LIMIT 101`):{rows:[]};
 const history=rows.rows.map(row=>{const r=decodeProbeReceipt(row);if(r.admissionHash!==g.hash||Date.parse(r.completedAt)>now||r.result.records.some(v=>Date.parse(v.publishedAt)>Date.parse(r.result.checkpoint?.fetchedAt??r.completedAt))||r.result.checkpoint&&Date.parse(r.result.checkpoint.fetchedAt)>Date.parse(r.completedAt))throw Error("public_probe_history_not_ready");return r;});
 let lineage,revisionPreview;try{lineage=j?resolvePublicMessageLineage(history):null;revisionPreview=j?previewPublicMessageRevisions(history):null;}catch{throw Error("public_probe_history_not_ready");}
 const state=j?{version:j.version,status:j.status,attempt:j.attempt,nextAttemptAt:iso(j.next_attempt_at),leaseExpiresAt:j.lease_expires_at?iso(j.lease_expires_at):null,lastOutcome:last?.result.outcome??null}:null;
 const health=j?assessPublicProbeHealth(history,state,new Date(now).toISOString(),last?.id??null):null;
 const finalRead=await clock(tx);if(admitted(c,finalRead).hash!==g.hash)throw Error("public_probe_admission_conflict");
 return publicJobOverviewSchema.parse({...base,lineage,revisionPreview,health,evaluatedAt:new Date(now).toISOString(),checkpointCompatibility:j?.checkpoint?"current":"none",state,recovery:recovery(j,g),lastControl:control?{id:control.id,result:control.result,completedAt:control.completedAt}:null,lastReceipt:last?{id:last.id,transport:last.transport,result:last.result,completedAt:last.completedAt}:null,sourceHealth:!j?"never_attempted":j.status==="leased"&&Date.parse(iso(j.lease_expires_at))>now?"lease_active":["leased","retry_wait","dead_letter","retired"].includes(j.status)?"degraded":last&&["data","empty","not_modified"].includes(last.result.outcome)?"last_attempt_succeeded":j.attempt?"degraded":"never_attempted"});},{isolationLevel:"repeatable read",accessMode:"read only"});
}
// Read-only receipt inspection is independent of the bounded health/lineage view.
// Pagination never certifies complete history or relaxes the dispatcher stop.
export async function readPublicSourceJournal(db:Database,c:AtlasRequestContext,query:unknown):Promise<PublicJournalView>{
 const a=publicAdmission(c),input=publicJournalQuerySchema.parse(query);let cursor:z.infer<typeof publicJournalCursorSchema>|undefined;
 if(input.cursor){try{cursor=publicJournalCursorSchema.parse(JSON.parse(Buffer.from(input.cursor,'base64url').toString('utf8')));}catch{throw Error("public_journal_cursor_conflict");}}
 const base={policy:"public_source_receipt_journal_v1",adapter:PUBLIC_ADAPTER.id,manifestHash:PUBLIC_MANIFEST_HASH,parserVersion:PUBLIC_ADAPTER.parserVersion,dataEnvironment:c.dataEnvironment,evaluatedAt:new Date().toISOString(),admission:a.state,pageSize:25,sourceFreshness:"unassessed",sourceIndependence:"unassessed",publicRecordsImported:0,publisherContentRetained:false,clinicalUseAllowed:false} as const;
 const empty=(state:"no_job"|"admission_unavailable",extra:Record<string,unknown>={})=>publicJournalViewSchema.parse({...base,state,pin:null,rows:[],hasMore:false,nextCursor:null,...extra});
 if(!a.grant)return empty("admission_unavailable");
 return db.transaction(async tx=>{
  const now=await clock(tx),g=admitted(c,now),j=await job(tx,c),evaluatedAt=new Date(now).toISOString();
  const recheck=async()=>{if(admitted(c,await clock(tx)).hash!==g.hash)throw Error("public_probe_admission_conflict");};
  if(!j){await recheck();return empty("no_job",{evaluatedAt});}
  if(j.admission_hash!==g.hash){await recheck();return empty("admission_unavailable",{evaluatedAt,admission:"expired_or_scope_mismatch"});}
  const pin:PublicJournalPin={admissionHash:g.hash,jobVersion:j.version,headFence:j.fence,headReceiptId:j.last_receipt_id?String(j.last_receipt_id):null};
  if(cursor&&publicFingerprint(cursor.pin)!==publicFingerprint(pin))throw Error("public_journal_head_conflict");
  const summarize=(row:any)=>{
   if(row.tenant_id!==c.principal.tenantId||row.organization_id!==c.principal.organizationId||row.data_environment!==c.dataEnvironment||row.adapter_id!==PUBLIC_ADAPTER.id||row.admission_hash!==g.hash)throw Error("public_probe_history_not_ready");
   const r=decodeProbeReceipt(row);assertCurrentPublicResult(r.result);
   if(Date.parse(r.completedAt)>now||r.result.checkpoint&&Date.parse(r.result.checkpoint.fetchedAt)>Date.parse(r.completedAt)||r.result.records.some(v=>Date.parse(v.publishedAt)>Date.parse(r.result.checkpoint?.fetchedAt??r.completedAt)))throw Error("public_probe_history_not_ready");
   return stored(publicJournalReceiptSchema,{id:r.id,fence:row.fence,actorId:r.actorId,requestVersion:r.requestVersion,completedAt:r.completedAt,transport:r.transport,outcome:r.result.outcome,received:r.result.received,accepted:r.result.accepted,rejected:r.result.rejected,duplicates:r.result.duplicates,rawSnapshotHash:r.result.rawSnapshotHash,checkpoint:r.result.checkpoint,recordedNextAttemptAt:r.result.nextAttemptAt});
  };
  // Validate the canonical receipt pointer independently of the selected page.
  const latest=await tx.execute(sql`SELECT * FROM public_source_probe_receipts WHERE ${scope(c)} AND admission_hash=${g.hash} ORDER BY fence DESC LIMIT 1`);
  if(latest.rows.length>1)throw Error("public_probe_history_not_ready");const head=latest.rows.length?summarize(latest.rows[0]):null;
  if(head&&head.fence>pin.headFence||j.status!=="retired"&&(head?.id??null)!==pin.headReceiptId||pin.headReceiptId&&(!head||["completed","retry_wait","dead_letter"].includes(j.status)&&head.fence!==pin.headFence))throw Error("public_probe_history_not_ready");
  const found=await tx.execute(sql`SELECT * FROM public_source_probe_receipts WHERE ${scope(c)} AND admission_hash=${g.hash} AND fence<=${pin.headFence} AND ${cursor?sql`fence<${cursor.afterFence}`:sql`true`} ORDER BY fence DESC LIMIT 26`);
  if(found.rows.length>26)throw Error("public_probe_history_not_ready");const scanned=found.rows.map(summarize);
  if(scanned.some((r,i)=>r.fence>pin.headFence||cursor&&r.fence>=cursor.afterFence||i>0&&r.fence>=scanned[i-1].fence))throw Error("public_probe_history_not_ready");
  const rows=scanned.slice(0,25),hasMore=scanned.length>25,nextCursor=hasMore?Buffer.from(JSON.stringify({pin,afterFence:rows.at(-1)!.fence})).toString('base64url'):null;
  await recheck();return publicJournalViewSchema.parse({...base,evaluatedAt,state:"available",pin,rows,hasMore,nextCursor});
 },{isolationLevel:"repeatable read",accessMode:"read only"});
}
// Complete current-admission metadata audit, independently bounded from the legacy overview.
// Exhaustion, not a page count, establishes completeness. It does not authorize dispatch.
export async function readPublicSourceHistoryAudit(db:Database,c:AtlasRequestContext,query:unknown):Promise<PublicHistoryAudit>{
 const a=publicAdmission(c);publicHistoryAuditQuerySchema.parse(query);
 const base={policy:"public_source_history_audit_v2",adapter:PUBLIC_ADAPTER.id,manifestHash:PUBLIC_MANIFEST_HASH,parserVersion:PUBLIC_ADAPTER.parserVersion,dataEnvironment:c.dataEnvironment,evaluatedAt:new Date().toISOString(),admission:a.state,pageSize:25,receiptBudget:1000,recordBudget:25000,sourceFreshness:"unassessed",sourceIndependence:"unassessed",publicRecordsImported:0,publisherContentRetained:false,clinicalUseAllowed:false,dispatchAuthorized:false} as const;
 const empty=(state:"no_job"|"admission_unavailable",extra:Record<string,unknown>={})=>publicHistoryAuditSchema.parse({...base,state,pin:null,job:null,receiptsScanned:0,recordsScanned:0,pagesRead:0,resources:{payloadByteBudget:PUBLIC_AUDIT_PAYLOAD_BUDGET,payloadBytesRead:0,preflightQueries:0},complete:false,limitReason:null,health:null,lineage:null,revisionPreview:null,...extra});
 if(!a.grant)return empty("admission_unavailable");
 return db.transaction(async tx=>{
  const now=await clock(tx),g=admitted(c,now),j=await job(tx,c),evaluatedAt=new Date(now).toISOString();
  const recheck=async()=>{if(admitted(c,await clock(tx)).hash!==g.hash)throw Error("public_probe_admission_conflict");};
  if(!j){await recheck();return empty("no_job",{evaluatedAt});}
  if(j.admission_hash!==g.hash){await recheck();return empty("admission_unavailable",{evaluatedAt,admission:"expired_or_scope_mismatch"});}
  const pin={admissionHash:g.hash,jobVersion:j.version,headFence:j.fence,headReceiptId:j.last_receipt_id?String(j.last_receipt_id):null},state={version:j.version,status:j.status,attempt:j.attempt,nextAttemptAt:iso(j.next_attempt_at),leaseExpiresAt:j.lease_expires_at?iso(j.lease_expires_at):null,lastOutcome:null as PublicProbeResult["outcome"]|null};
  const newest=await tx.execute(sql`SELECT * FROM public_source_probe_receipts WHERE ${scope(c)} AND admission_hash=${g.hash} ORDER BY fence DESC LIMIT 1`);
  const head=newest.rows[0] as any;
  if(newest.rows.length>1||head&&(!Number.isSafeInteger(head.fence)||head.fence<=0||head.fence>pin.headFence)||j.status!=="retired"&&(head?.id??null)!==pin.headReceiptId||pin.headReceiptId&&["completed","retry_wait","dead_letter"].includes(j.status)&&head?.fence!==pin.headFence)throw Error("public_probe_history_not_ready");
  const history:ReturnType<typeof decodeProbeReceipt>[]=[],ids=new Set<string>();let after:number|null=null,pagesRead=0,recordsScanned=0,priorTime=Infinity,payloadBytesRead=0,preflightQueries=0,limitReason:"receipt_limit"|"record_limit"|"graph_limit"|"payload_limit"|null=null;
  while(true){
   // Same scoped repeatable-read snapshot and keyset as the payload SELECT.
   // PostgreSQL measures stored JSON text without sending that JSON to Node.
   const budget=await tx.execute(sql`SELECT count(*)::integer AS receipt_count,coalesce(sum(payload_bytes),0)::text AS payload_bytes FROM (SELECT octet_length(result::text) AS payload_bytes FROM public_source_probe_receipts WHERE ${scope(c)} AND admission_hash=${g.hash} AND fence<=${pin.headFence} AND ${after===null?sql`true`:sql`fence<${after}`} ORDER BY fence DESC LIMIT 25) AS public_probe_audit_page_budget`);preflightQueries++;
   const page=budget.rows[0] as any,bytes=typeof page?.payload_bytes==="string"&&/^(0|[1-9][0-9]*)$/.test(page.payload_bytes)?Number(page.payload_bytes):NaN;
   if(budget.rows.length!==1||!Number.isSafeInteger(page.receipt_count)||page.receipt_count<0||page.receipt_count>25||!Number.isSafeInteger(bytes)||bytes<0||bytes>page.receipt_count*1048576||(page.receipt_count===0)!==(bytes===0))throw Error("public_probe_history_not_ready");
   if(payloadBytesRead+bytes>PUBLIC_AUDIT_PAYLOAD_BUDGET){limitReason="payload_limit";break;}
   const rows=await tx.execute(sql`SELECT * FROM public_source_probe_receipts WHERE ${scope(c)} AND admission_hash=${g.hash} AND fence<=${pin.headFence} AND ${after===null?sql`true`:sql`fence<${after}`} ORDER BY fence DESC LIMIT 25`);pagesRead++;
   if(rows.rows.length>25||rows.rows.length!==page.receipt_count)throw Error("public_probe_history_not_ready");payloadBytesRead+=bytes;
   for(const raw of rows.rows){const row=raw as any;
    if(row.tenant_id!==c.principal.tenantId||row.organization_id!==c.principal.organizationId||row.data_environment!==c.dataEnvironment||row.adapter_id!==PUBLIC_ADAPTER.id||row.admission_hash!==g.hash||!Number.isSafeInteger(row.fence)||row.fence<=0||row.fence>pin.headFence||after!==null&&row.fence>=after)throw Error("public_probe_history_not_ready");
    const r=decodeProbeReceipt(row);assertCurrentPublicResult(r.result);const at=Date.parse(r.completedAt);
    if(!z.string().uuid().safeParse(r.id).success||ids.has(r.id)||!z.string().min(1).max(100).safeParse(r.actorId).success||!Number.isSafeInteger(r.requestVersion)||r.requestVersion<0||r.requestVersion>=j.version||!/^public-probe-[A-Za-z0-9-]{8,100}$/.test(row.request_key)||!["recorded_fixture","public_network"].includes(r.transport)||at>now||at>priorTime||r.result.checkpoint&&Date.parse(r.result.checkpoint.fetchedAt)>at||r.result.records.some(v=>Date.parse(v.publishedAt)>Date.parse(r.result.checkpoint?.fetchedAt??r.completedAt)))throw Error("public_probe_history_not_ready");
    ids.add(r.id);history.push(r);recordsScanned+=r.result.records.length;after=row.fence;priorTime=at;
    if(recordsScanned>25000){limitReason="record_limit";break;}
    if(history.length===1001){limitReason="receipt_limit";break;}
   }
   if(limitReason||rows.rows.length<25)break;
  }
  // The first receipt must be the canonical head even when inspecting older pages.
  // Retirement clears its pointer; it does not erase same-admission retained history.
  if(j.status!=="retired"&&(history[0]?.id??null)!==pin.headReceiptId||pin.headReceiptId&&(!history.length||["completed","retry_wait","dead_letter"].includes(j.status)&&history[0].id!==pin.headReceiptId))throw Error("public_probe_history_not_ready");
  const latest=pin.headReceiptId?history.find(r=>r.id===pin.headReceiptId):undefined;state.lastOutcome=latest?.result.outcome??null;
  let health=null,lineage=null,revisionPreview=null;
  if(!limitReason){const h=auditPublicProbeHealth(history,state,evaluatedAt,pin.headReceiptId),l=auditPublicMessageLineage(history),v=auditPublicMessageRevisions(history);if(!h.historyComplete||l.state!=="available"||v.state!=="available")limitReason="graph_limit";else{health=h;lineage=l;revisionPreview=v;}}
  await recheck();return publicHistoryAuditSchema.parse({...base,evaluatedAt,state:limitReason?"history_limit":"available",pin,job:state,receiptsScanned:history.length,recordsScanned,pagesRead,resources:{payloadByteBudget:PUBLIC_AUDIT_PAYLOAD_BUDGET,payloadBytesRead,preflightQueries},complete:!limitReason,limitReason,health,lineage,revisionPreview});
 },{isolationLevel:"repeatable read",accessMode:"read only"});
}
// Immutable operational totals. This projection never authorizes source dispatch,
// supplies lineage, or promotes attempts into clinical/source observations.
function healthProjectionEnabled(){return process.env.ATLAS_PUBLIC_SOURCE_HEALTH_PROJECTION_ENABLED==='true';}
async function healthSnapshot(tx:Reader,c:AtlasRequestContext,admissionHash:string,now:number){
 const rows=await tx.execute(sql`SELECT * FROM public_source_health_snapshots WHERE ${scope(c)} AND admission_hash=${admissionHash} ORDER BY head_fence DESC LIMIT 1`);
 if(rows.rows.length>1)throw Error('public_probe_history_not_ready');const row=rows.rows[0] as any;if(!row)return null;
 const body=stored(publicHealthSnapshotSchema,row.body),id=stored(z.string().uuid(),row.id),createdAt=iso(row.created_at);
 if(row.tenant_id!==c.principal.tenantId||row.organization_id!==c.principal.organizationId||row.data_environment!==c.dataEnvironment||row.adapter_id!==PUBLIC_ADAPTER.id||row.admission_hash!==admissionHash||body.admissionHash!==admissionHash||body.manifestHash!==PUBLIC_MANIFEST_HASH||row.body_hash!==publicFingerprint(body)||body.headReceiptId!==row.head_receipt_id||body.headFence!==row.head_fence||body.previousSnapshotId!==row.previous_snapshot_id||!z.string().min(1).max(100).safeParse(row.actor_id).success||Date.parse(createdAt)>now||Date.parse(body.latestCompletedAt)>Date.parse(createdAt))throw Error('public_probe_history_not_ready');
 return{id,hash:row.body_hash as string,body};
}
async function saveHealthSnapshot(tx:Reader,c:AtlasRequestContext,body:PublicHealthSnapshot,now:number){
 const checked=publicHealthSnapshotSchema.parse(body),id=randomUUID(),hash=publicFingerprint(checked);
 await tx.execute(sql`INSERT INTO public_source_health_snapshots(id,tenant_id,organization_id,data_environment,adapter_id,admission_hash,actor_id,head_receipt_id,head_fence,previous_snapshot_id,body,body_hash,created_at) VALUES(${id}::uuid,${c.principal.tenantId},${c.principal.organizationId},${c.dataEnvironment},${PUBLIC_ADAPTER.id},${checked.admissionHash},${c.principal.actorId},${checked.headReceiptId}::uuid,${checked.headFence},${checked.previousSnapshotId}::uuid,${JSON.stringify(checked)}::jsonb,${hash},${new Date(now).toISOString()}::timestamptz)`);
 return{id,hash,body:checked};
}
async function appendHealthSnapshot(tx:Reader,c:AtlasRequestContext,g:{hash:string},j:any,id:string,result:PublicProbeResult,transport:'recorded_fixture'|'public_network',now:number){
 if(!healthProjectionEnabled())return;
 const prior=await healthSnapshot(tx,c,g.hash,now);
 // A missed prefix is withheld, never replaced by a partial total. Source receipt
 // recording may continue; only an explicit verified rebuild can repair the gap.
 const older=await tx.execute(sql`SELECT * FROM public_source_probe_receipts WHERE ${scope(c)} AND admission_hash=${g.hash} AND id<>${id}::uuid ORDER BY fence DESC LIMIT 1`);
 if(older.rows.length>1)throw Error('public_probe_history_not_ready');
 const oldRow=older.rows[0] as any,oldId=oldRow?.id??null;
 if(oldId!==(j.last_receipt_id??null)||prior&&prior.body.headReceiptId!==oldId||!prior&&oldId!==null)return;
 if(oldRow){const previous=decodeProbeReceipt(oldRow);assertCurrentPublicResult(previous.result);if(oldRow.tenant_id!==c.principal.tenantId||oldRow.organization_id!==c.principal.organizationId||oldRow.data_environment!==c.dataEnvironment||oldRow.admission_hash!==g.hash||oldRow.adapter_id!==PUBLIC_ADAPTER.id||!Number.isSafeInteger(oldRow.fence)||oldRow.fence<=0||oldRow.fence>=j.fence||previous.admissionHash!==g.hash||Date.parse(previous.completedAt)>now||prior&&prior.body.headFence!==oldRow.fence)throw Error('public_probe_history_not_ready');}
 if(prior&&(prior.body.headFence>=j.fence||Date.parse(prior.body.latestCompletedAt)>now))throw Error('public_probe_history_not_ready');
 const n=prior?.body.counts??{attempts:0,successfulAttempts:0,failedAttempts:0,rejectedRecords:0,schemaDriftAttempts:0,recordedFixtureAttempts:0,publicNetworkAttempts:0},success=['data','empty','not_modified'].includes(result.outcome);
 const counts=publicHealthCountsSchema.parse({attempts:n.attempts+1,successfulAttempts:n.successfulAttempts+Number(success),failedAttempts:n.failedAttempts+Number(!success),rejectedRecords:n.rejectedRecords+result.rejected,schemaDriftAttempts:n.schemaDriftAttempts+Number(result.outcome==='schema_drift'),recordedFixtureAttempts:n.recordedFixtureAttempts+Number(transport==='recorded_fixture'),publicNetworkAttempts:n.publicNetworkAttempts+Number(transport==='public_network')});
 await saveHealthSnapshot(tx,c,{version:'public_source_health_snapshot_v1',adapter:PUBLIC_ADAPTER.id,manifestHash:PUBLIC_MANIFEST_HASH,parserVersion:PUBLIC_ADAPTER.parserVersion,admissionHash:g.hash,headReceiptId:id,headFence:j.fence,latestCompletedAt:new Date(now).toISOString(),origin:prior?'incremental':'fresh',previousSnapshotId:prior?.id??null,previousSnapshotHash:prior?.hash??null,counts,sourceFreshness:'unassessed',coverage:'unassessed',sourceIndependence:'unassessed',clinicalUseAllowed:false,publicRecordsImported:0},now);
}
export async function readPublicSourceHealthProjection(db:Database,c:AtlasRequestContext,query:unknown={}):Promise<PublicHealthProjectionView>{
 z.object({}).strict().parse(query);const a=publicAdmission(c),base={policy:'public_source_incremental_health_v1',adapter:PUBLIC_ADAPTER.id,manifestHash:PUBLIC_MANIFEST_HASH,parserVersion:PUBLIC_ADAPTER.parserVersion,dataEnvironment:c.dataEnvironment,evaluatedAt:new Date().toISOString(),admission:a.state,sourceFreshness:'unassessed',coverage:'unassessed',sourceIndependence:'unassessed',lineageAvailable:false,clinicalUseAllowed:false,publicRecordsImported:0,dispatchAuthorized:false} as const;
 const empty=(state:'mode_disabled'|'admission_unavailable'|'no_job',extra:Record<string,unknown>={})=>publicHealthProjectionViewSchema.parse({...base,state,pin:null,projection:null,rebuildLimit:null,...extra});
 if(!healthProjectionEnabled())return empty('mode_disabled');if(!a.grant)return empty('admission_unavailable');
 return db.transaction(async tx=>{
  const now=await clock(tx),g=admitted(c,now),j=await job(tx,c),evaluatedAt=new Date(now).toISOString();
  const finish=async(v:unknown)=>{if(admitted(c,await clock(tx)).hash!==g.hash)throw Error('public_probe_admission_conflict');if(!healthProjectionEnabled())return empty('mode_disabled',{evaluatedAt});return publicHealthProjectionViewSchema.parse(v);};
  if(!j)return finish({...base,evaluatedAt,state:'no_job',pin:null,projection:null,rebuildLimit:null});
  if(j.admission_hash!==g.hash)return finish({...base,evaluatedAt,admission:'expired_or_scope_mismatch',state:'admission_unavailable',pin:null,projection:null,rebuildLimit:null});
  const pin={admissionHash:g.hash,jobVersion:j.version,headFence:j.fence,headReceiptId:j.last_receipt_id?String(j.last_receipt_id):null};
  const view=(state:'not_observed'|'needs_rebuild'|'current',projection:Awaited<ReturnType<typeof healthSnapshot>>=null)=>({...base,evaluatedAt,state,pin,projection,rebuildLimit:null});
  if(!j.last_receipt_id)return finish(view('not_observed'));
  const newest=await tx.execute(sql`SELECT * FROM public_source_probe_receipts WHERE ${scope(c)} AND admission_hash=${g.hash} ORDER BY fence DESC LIMIT 1`),raw=newest.rows[0] as any;
  if(newest.rows.length!==1||raw.id!==j.last_receipt_id||raw.tenant_id!==c.principal.tenantId||raw.organization_id!==c.principal.organizationId||raw.data_environment!==c.dataEnvironment||raw.adapter_id!==PUBLIC_ADAPTER.id||!Number.isSafeInteger(raw.fence)||raw.fence<=0||raw.fence>j.fence||!Number.isSafeInteger(raw.request_version)||raw.request_version<0||raw.request_version>=j.version||!z.string().min(1).max(100).safeParse(raw.actor_id).success||!/^public-probe-[A-Za-z0-9-]{8,100}$/.test(raw.request_key)||!['recorded_fixture','public_network'].includes(raw.transport))throw Error('public_probe_history_not_ready');const head=decodeProbeReceipt(raw);assertCurrentPublicResult(head.result);
  if(head.admissionHash!==g.hash||Date.parse(head.completedAt)>now||head.result.checkpoint&&Date.parse(head.result.checkpoint.fetchedAt)>Date.parse(head.completedAt)||head.result.records.some(v=>Date.parse(v.publishedAt)>Date.parse(head.result.checkpoint?.fetchedAt??head.completedAt)))throw Error('public_probe_history_not_ready');
  const projected=await healthSnapshot(tx,c,g.hash,now);if(!projected||projected.body.headReceiptId!==head.id)return finish(view('needs_rebuild'));
  if(projected.body.headFence!==raw.fence||projected.body.latestCompletedAt!==head.completedAt)throw Error('public_probe_history_not_ready');
  return finish(view('current',projected));
 },{isolationLevel:'repeatable read',accessMode:'read only'});
}
export async function rebuildPublicSourceHealthProjection(db:Database,c:AtlasRequestContext,query:unknown):Promise<PublicHealthProjectionView>{
 const input=publicHealthRebuildInputSchema.parse(query),a=publicAdmission(c);
 if(!healthProjectionEnabled()||!a.grant)return readPublicSourceHealthProjection(db,c);
 const audit=await readPublicSourceHistoryAudit(db,c,{});
 if(!audit.pin||!audit.job)return readPublicSourceHealthProjection(db,c);
 if(audit.pin.jobVersion!==input.expectedVersion)throw Error('public_health_projection_sequence_conflict');
 if(!audit.complete)return publicHealthProjectionViewSchema.parse({policy:'public_source_incremental_health_v1',adapter:audit.adapter,manifestHash:audit.manifestHash,parserVersion:audit.parserVersion,dataEnvironment:audit.dataEnvironment,evaluatedAt:audit.evaluatedAt,admission:audit.admission,state:'rebuild_limit',pin:audit.pin,projection:null,rebuildLimit:audit.limitReason,sourceFreshness:'unassessed',coverage:'unassessed',sourceIndependence:'unassessed',lineageAvailable:false,clinicalUseAllowed:false,publicRecordsImported:0,dispatchAuthorized:false});
 if(!audit.pin.headReceiptId)return readPublicSourceHealthProjection(db,c);
 await db.transaction(async tx=>{
  const j=await job(tx,c,true),now=await clock(tx),g=admitted(c,now);if(!healthProjectionEnabled())throw Error('public_health_projection_not_enabled');
  if(!j||j.version!==input.expectedVersion||j.admission_hash!==g.hash||g.hash!==audit.pin!.admissionHash||j.last_receipt_id!==audit.pin!.headReceiptId||j.fence!==audit.pin!.headFence)throw Error('public_health_projection_sequence_conflict');
  const headRows=await tx.execute(sql`SELECT * FROM public_source_probe_receipts WHERE ${scope(c)} AND admission_hash=${g.hash} AND id=${j.last_receipt_id}::uuid`),headRow=headRows.rows[0] as any;
  if(headRows.rows.length!==1||!Number.isSafeInteger(headRow.fence)||headRow.fence<=0||headRow.fence>j.fence)throw Error('public_probe_history_not_ready');const decodedHead=decodeProbeReceipt(headRow);assertCurrentPublicResult(decodedHead.result);if(decodedHead.completedAt!==audit.health!.latestCompletedAt)throw Error('public_probe_history_not_ready');
  const prior=await healthSnapshot(tx,c,g.hash,now);if(prior&&prior.body.headReceiptId===j.last_receipt_id){if(prior.body.headFence!==headRow.fence||publicFingerprint(prior.body.counts)!==publicFingerprint(audit.health!.counts))throw Error('public_health_projection_rebuild_conflict');return;}
  await saveHealthSnapshot(tx,c,{version:'public_source_health_snapshot_v1',adapter:PUBLIC_ADAPTER.id,manifestHash:PUBLIC_MANIFEST_HASH,parserVersion:PUBLIC_ADAPTER.parserVersion,admissionHash:g.hash,headReceiptId:j.last_receipt_id,headFence:headRow.fence,latestCompletedAt:audit.health!.latestCompletedAt!,origin:'rebuild',previousSnapshotId:null,previousSnapshotHash:null,counts:publicHealthCountsSchema.parse(audit.health!.counts),sourceFreshness:'unassessed',coverage:'unassessed',sourceIndependence:'unassessed',clinicalUseAllowed:false,publicRecordsImported:0},now);
  if(admitted(c,await clock(tx)).hash!==g.hash)throw Error('public_probe_admission_conflict');if(!healthProjectionEnabled())throw Error('public_health_projection_not_enabled');
 });
 return readPublicSourceHealthProjection(db,c);
}

// Network dispatch stays outside database transactions; durable claim/fence is checked
// again before the atomic immutable receipt + conditional checkpoint commit.
export async function executePublicSourceJob(db:Database,c:AtlasRequestContext,candidate:unknown,options:{transport?:typeof fetch,transportKind?:"recorded_fixture",now?:()=>number,beforeDispatch?:()=>void}={}){
 admitted(c,Date.now());const input=publicJobInputSchema.parse(candidate);const kind=options.transport?"recorded_fixture":"public_network";
 if(options.transportKind&&!options.transport)throw Error("public_probe_fixture_transport_required");
 if(input.operation==="retire")return db.transaction(async tx=>{
  const j=await job(tx,c,true),now=await clock(tx),g=admitted(c,now),prior=await controlReceipt(tx,c,sql`request_key=${input.requestKey}`);
  if(prior){if(prior.admissionHash!==g.hash||prior.actorId!==c.principal.actorId||prior.requestVersion!==input.expectedVersion||prior.result.reason!==input.reason||admitted(c,await clock(tx)).hash!==g.hash)throw Error("public_probe_admission_conflict");return{replayed:true,controlReceiptId:prior.id,version:prior.result.version,status:"retired"};}
  if(!j)throw Error("public_probe_job_not_found");if(j.version!==input.expectedVersion)throw Error("public_probe_sequence_conflict");
  if(j.request_key===input.requestKey||await receipt(tx,c,sql`request_key=${input.requestKey}`))throw Error("public_probe_request_conflict");
  if(j.status==="retired"&&j.admission_hash===g.hash)throw Error("public_probe_retirement_conflict");
  if(j.status==="leased"&&Date.parse(iso(j.lease_expires_at))>now)throw Error("public_probe_lease_conflict");
  const changed=j.admission_hash!==g.hash;if((input.reason==="admission_changed")!==changed||!changed&&!["dead_letter","leased"].includes(j.status))throw Error("public_probe_retirement_conflict");
  // Controls never dispatch. For expired older claims also reserve a conservative
  // interval after lease expiry: old binaries did not persist a start budget.
  const next=Math.max(Date.parse(iso(j.next_attempt_at)),j.status==="leased"?Date.parse(iso(j.lease_expires_at))+PUBLIC_ADAPTER.minimumIntervalSeconds*1000:0),id=randomUUID();
  const result=publicControlResultSchema.parse({operation:"retire",reason:input.reason,priorVersion:j.version,version:j.version+1,priorFence:j.fence,fence:j.fence+1,priorStatus:j.status,priorManifestHash:j.checkpoint?.manifestHash??(j.admission_hash===g.hash?PUBLIC_MANIFEST_HASH:null),priorParserVersion:j.checkpoint?.parserVersion??(j.admission_hash===g.hash?PUBLIC_ADAPTER.parserVersion:null),targetManifestHash:PUBLIC_MANIFEST_HASH,targetParserVersion:PUBLIC_ADAPTER.parserVersion,priorControlReceiptId:j.control_receipt_id??null,priorAdmissionHash:j.admission_hash,targetAdmissionHash:g.hash,priorCheckpointReceiptId:j.checkpoint_receipt_id??null,priorProbeReceiptId:j.last_receipt_id??null,nextAttemptAt:new Date(next).toISOString(),clinicalUseAllowed:false,networkDispatched:false});
  await tx.execute(sql`INSERT INTO public_source_probe_controls(id,tenant_id,organization_id,data_environment,adapter_id,actor_id,request_version,request_key,admission_hash,result,result_hash,completed_at) VALUES(${id}::uuid,${c.principal.tenantId},${c.principal.organizationId},${c.dataEnvironment},${PUBLIC_ADAPTER.id},${c.principal.actorId},${input.expectedVersion},${input.requestKey},${g.hash},${JSON.stringify(result)}::jsonb,${publicFingerprint(result)},${new Date(now).toISOString()}::timestamptz)`);
  await tx.execute(sql`UPDATE public_source_probe_jobs SET status='retired',version=version+1,fence=fence+1,queued_by_actor=${c.principal.actorId},request_version=${input.expectedVersion},request_key=${input.requestKey},admission_hash=${g.hash},control_receipt_id=${id}::uuid,lease_token=NULL,lease_expires_at=NULL,checkpoint=NULL,checkpoint_receipt_id=NULL,last_receipt_id=NULL,next_attempt_at=${result.nextAttemptAt}::timestamptz WHERE ${scope(c)}`);
  if(admitted(c,await clock(tx)).hash!==g.hash)throw Error("public_probe_admission_conflict");return{replayed:false,controlReceiptId:id,version:result.version,status:"retired",networkDispatched:false};
 });
 if(input.operation==="enqueue")return db.transaction(async tx=>{
  // Serialize first-row creation too. Scoped string, not a caller SQL identifier.
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${"public-probe:"+c.principal.tenantId+":"+c.principal.organizationId+":"+c.dataEnvironment},0))`);
  const j=await job(tx,c,true),now=await clock(tx),g=admitted(c,now);
  if(await controlReceipt(tx,c,sql`request_key=${input.requestKey}`))throw Error("public_probe_request_conflict");
  if(j?.request_key===input.requestKey){if(j.admission_hash!==g.hash||j.queued_by_actor!==c.principal.actorId||j.request_version!==input.expectedVersion)throw Error("public_probe_admission_conflict");return{replayed:true,version:j.version,status:j.status};}
  if((j?.version??0)!==input.expectedVersion)throw Error("public_probe_sequence_conflict");
  if(j&&(j.status==="queued"||j.status==="leased"||j.status==="retry_wait"||Date.parse(iso(j.next_attempt_at))>now))throw Error("public_probe_not_due_conflict");
  if(j&&j.admission_hash!==g.hash)throw Error("public_probe_admission_conflict");
  const prior=await receipt(tx,c,sql`request_key=${input.requestKey}`);if(prior)throw Error("public_probe_request_conflict");
  const checkpoint=j?.admission_hash===g.hash?j.checkpoint:null,checkpointReceiptId=checkpoint?j.checkpoint_receipt_id:null;
  await tx.execute(sql`INSERT INTO public_source_probe_jobs(tenant_id,organization_id,data_environment,adapter_id,queued_by_actor,request_version,version,request_key,admission_hash,status,attempt,fence,next_attempt_at,checkpoint,checkpoint_receipt_id) VALUES(${c.principal.tenantId},${c.principal.organizationId},${c.dataEnvironment},${PUBLIC_ADAPTER.id},${c.principal.actorId},${input.expectedVersion},${(j?.version??0)+1},${input.requestKey},${g.hash},'queued',0,${j?.fence??0},${new Date(now).toISOString()}::timestamptz,${checkpoint?JSON.stringify(checkpoint):null}::jsonb,${checkpointReceiptId}::uuid) ON CONFLICT(tenant_id,organization_id,data_environment,adapter_id) DO UPDATE SET version=EXCLUDED.version,queued_by_actor=EXCLUDED.queued_by_actor,request_version=EXCLUDED.request_version,request_key=EXCLUDED.request_key,admission_hash=EXCLUDED.admission_hash,status='queued',attempt=0,next_attempt_at=EXCLUDED.next_attempt_at,checkpoint=EXCLUDED.checkpoint,checkpoint_receipt_id=EXCLUDED.checkpoint_receipt_id,lease_token=NULL,lease_expires_at=NULL,control_receipt_id=${j?.admission_hash===g.hash?j.control_receipt_id??null:null}::uuid`);
  if(admitted(c,await clock(tx)).hash!==g.hash)throw Error("public_probe_admission_conflict");return{replayed:false,version:(j?.version??0)+1,status:"queued"};
 });
 const claim=await db.transaction(async tx=>{
  const j=await job(tx,c,true),now=await clock(tx),g=admitted(c,now),prior=await receipt(tx,c,sql`request_key=${input.requestKey}`);
  if(await controlReceipt(tx,c,sql`request_key=${input.requestKey}`))throw Error("public_probe_request_conflict");
  if(prior){if(prior.admissionHash!==g.hash||prior.actorId!==c.principal.actorId||prior.requestVersion!==input.expectedVersion)throw Error("public_probe_admission_conflict");assertCurrentPublicResult(prior.result);return{replayed:true,receiptId:prior.id};}
  if(!j)throw Error("public_probe_job_not_found");if(j.version!==input.expectedVersion)throw Error("public_probe_sequence_conflict");if(j.admission_hash!==g.hash)throw Error("public_probe_admission_conflict");
  if(j.checkpoint)assertCurrentPublicCheckpoint(j.checkpoint);
  if(Date.parse(iso(j.next_attempt_at))>now||!(["queued","retry_wait"].includes(j.status)||j.status==="leased"&&Date.parse(iso(j.lease_expires_at))<=now))throw Error("public_probe_not_due_conflict");
  if(j.attempt>=3){await tx.execute(sql`UPDATE public_source_probe_jobs SET status='dead_letter',version=version+1,lease_token=NULL,lease_expires_at=NULL WHERE ${scope(c)}`);return{exhausted:true};}
  // Reserve the next dispatch budget in the committed claim, not only on finish.
  // A lost HTTP result/rolled-back receipt must not erase cadence or retry backoff.
  const token=randomUUID(),fence=j.fence+1,next=now+PUBLIC_ADAPTER.minimumIntervalSeconds*1000*Math.pow(2,j.attempt);
  await tx.execute(sql`UPDATE public_source_probe_jobs SET status='leased',version=version+1,attempt=attempt+1,fence=${fence},lease_token=${token}::uuid,lease_expires_at=${new Date(now+30000).toISOString()}::timestamptz,next_attempt_at=${new Date(next).toISOString()}::timestamptz WHERE ${scope(c)}`);
  const end=await clock(tx);if(admitted(c,end).hash!==g.hash)throw Error("public_probe_admission_conflict");if(end>=now+30000)throw Error("public_probe_lease_conflict");
  return{token,fence,attempt:j.attempt+1,checkpoint:j.checkpoint,grant:g,expires:now+30000};
 });
 if("replayed" in claim||"exhausted" in claim)return claim;
 // A process may resume long after its claim transaction committed. Retirement
 // cannot preempt an active lease, but a resumed expired owner must not start HTTP.
 const dispatchNow=(options.now??Date.now)();
 if(dispatchNow>=claim.expires)throw Error("public_probe_lease_conflict");
 if(admitted(c,dispatchNow).hash!==claim.grant.hash)throw Error("public_probe_admission_conflict");
 options.beforeDispatch?.();
 const result=await fetchNwsAlerts(claim.grant.userAgent,claim.checkpoint,options.now??Date.now,options.transport);assertCurrentPublicResult(result);
 return db.transaction(async tx=>{
  const j=await job(tx,c,true),now=await clock(tx),g=admitted(c,now);
  if(!j||j.status!=="leased"||j.lease_token!==claim.token||j.fence!==claim.fence||Date.parse(iso(j.lease_expires_at))<=now)throw Error("public_probe_lease_conflict");
  if(g.hash!==claim.grant.hash||j.admission_hash!==g.hash)throw Error("public_probe_admission_conflict");
  const success=["data","empty","not_modified"].includes(result.outcome),next=Math.max(Date.parse(iso(j.next_attempt_at)),Date.parse(result.nextAttemptAt),now+PUBLIC_ADAPTER.minimumIntervalSeconds*1000*Math.pow(2,claim.attempt-1)),status=success?"completed":claim.attempt>=3?"dead_letter":"retry_wait",id=randomUUID();
  await tx.execute(sql`INSERT INTO public_source_probe_receipts(id,tenant_id,organization_id,data_environment,adapter_id,actor_id,request_version,fence,request_key,admission_hash,transport,result,result_hash,completed_at) VALUES(${id}::uuid,${c.principal.tenantId},${c.principal.organizationId},${c.dataEnvironment},${PUBLIC_ADAPTER.id},${c.principal.actorId},${input.expectedVersion},${claim.fence},${input.requestKey},${g.hash},${kind},${JSON.stringify(result)}::jsonb,${publicFingerprint(result)},${new Date(now).toISOString()}::timestamptz)`);
  if(process.env.ATLAS_PUBLIC_SOURCE_HEALTH_PROJECTION_ENABLED==='true')await appendHealthSnapshot(tx,c,g,j,id,result,kind,now);
  await tx.execute(sql`UPDATE public_source_probe_jobs SET status=${status},version=version+1,lease_token=NULL,lease_expires_at=NULL,next_attempt_at=${new Date(next).toISOString()}::timestamptz,last_receipt_id=${id}::uuid,checkpoint_receipt_id=${success&&result.checkpoint?id:j.checkpoint_receipt_id}::uuid,checkpoint=${success&&result.checkpoint?JSON.stringify(result.checkpoint):j.checkpoint?JSON.stringify(j.checkpoint):null}::jsonb WHERE ${scope(c)}`);
  const end=await clock(tx);if(admitted(c,end).hash!==g.hash)throw Error("public_probe_admission_conflict");if(end>=claim.expires)throw Error("public_probe_lease_conflict");return{replayed:false,receiptId:id,status,publicRecordsImported:0,clinicalUseAllowed:false};
 });
}

// A durable prefix, not a global health projection. The canonical job lock orders
// rebuild requests with source finishes; it is held for one bounded page only.
export async function stepPublicSourceHealthRebuild(db:Database,c:AtlasRequestContext,candidate:unknown){
 const input=publicHealthRebuildStepInputSchema.parse(candidate),a=publicAdmission(c);
 const view=(state:'mode_disabled'|'admission_unavailable'|'no_history'|'progress'|'complete',pin:PublicJournalPin|null=null,checkpoint:any=null)=>publicHealthRebuildStepViewSchema.parse({policy:'public_health_paged_rebuild_v1',adapter:PUBLIC_ADAPTER.id,manifestHash:PUBLIC_MANIFEST_HASH,parserVersion:PUBLIC_ADAPTER.parserVersion,dataEnvironment:c.dataEnvironment,admission:a.state,state,pin,checkpoint,pageSize:25,pageByteBudget:PUBLIC_HEALTH_REBUILD_PAGE_BYTES,sourceFreshness:'unassessed',lineageAvailable:false,dispatchAuthorized:false,publicRecordsImported:0,clinicalUseAllowed:false});
 if(!healthProjectionEnabled())return view('mode_disabled');if(!a.grant)return view('admission_unavailable');
 return db.transaction(async tx=>{
  const j=await job(tx,c,true),now=await clock(tx),g=admitted(c,now);
  const finish=async(v:ReturnType<typeof view>)=>{if(!healthProjectionEnabled())throw Error('public_health_projection_not_enabled');if(admitted(c,await clock(tx)).hash!==g.hash)throw Error('public_probe_admission_conflict');return v;};
  if(!j||j.admission_hash!==g.hash||j.version!==input.expectedVersion)throw Error('public_health_rebuild_sequence_conflict');
  if(!j.last_receipt_id)return finish(view('no_history'));
  const pin:PublicJournalPin={admissionHash:g.hash,jobVersion:j.version,headFence:j.fence,headReceiptId:String(j.last_receipt_id)};
  const headRows=await tx.execute(sql`SELECT * FROM public_source_probe_receipts WHERE ${scope(c)} AND admission_hash=${g.hash} ORDER BY fence DESC LIMIT 1`);
  // Validate the canonical head even when the next page is an older prefix.
  const checked=(raw:any,previous:{fence:number,time:number,requestVersion:number}|null)=>{
   if(!raw||raw.tenant_id!==c.principal.tenantId||raw.organization_id!==c.principal.organizationId||raw.data_environment!==c.dataEnvironment||raw.adapter_id!==PUBLIC_ADAPTER.id||raw.admission_hash!==g.hash||!z.string().uuid().safeParse(raw.id).success||!Number.isSafeInteger(raw.fence)||raw.fence<=0||raw.fence>pin.headFence||!Number.isSafeInteger(raw.request_version)||raw.request_version<0||raw.request_version>=pin.jobVersion||!z.string().min(1).max(100).safeParse(raw.actor_id).success||!/^public-probe-[A-Za-z0-9-]{8,100}$/.test(raw.request_key)||!['recorded_fixture','public_network'].includes(raw.transport))throw Error('public_probe_history_not_ready');
   const r=decodeProbeReceipt(raw);assertCurrentPublicResult(r.result);const at=Date.parse(r.completedAt);
   if(at>now||previous&&(raw.fence<=previous.fence||at<previous.time||raw.request_version<=previous.requestVersion)||r.result.checkpoint&&Date.parse(r.result.checkpoint.fetchedAt)>at||r.result.records.some(v=>Date.parse(v.publishedAt)>Date.parse(r.result.checkpoint?.fetchedAt??r.completedAt)))throw Error('public_probe_history_not_ready');
   return r;
  };
  if(headRows.rows.length!==1)throw Error('public_probe_history_not_ready');const headRaw=headRows.rows[0] as any,head=checked(headRaw,null);
  if(head.id!==pin.headReceiptId||['completed','retry_wait','dead_letter'].includes(j.status)&&headRaw.fence!==j.fence)throw Error('public_probe_history_not_ready');
  const pageScope=sql`${scope(c)} AND admission_hash=${g.hash} AND job_version=${pin.jobVersion} AND head_receipt_id=${pin.headReceiptId}::uuid`;
  const decodePage=(raw:any)=>{
   const body=stored(publicHealthRebuildCheckpointSchema,raw.body),id=stored(z.string().uuid(),raw.id),createdAt=iso(raw.created_at);
   if(raw.tenant_id!==c.principal.tenantId||raw.organization_id!==c.principal.organizationId||raw.data_environment!==c.dataEnvironment||raw.adapter_id!==PUBLIC_ADAPTER.id||raw.admission_hash!==g.hash||raw.job_version!==pin.jobVersion||raw.head_receipt_id!==pin.headReceiptId||body.step!==raw.step||body.previous?.id!==(raw.previous_id??undefined)||raw.body_hash!==publicFingerprint(body)||publicFingerprint(body.pin)!==publicFingerprint(pin)||!z.string().min(1).max(100).safeParse(raw.actor_id).success||Date.parse(createdAt)>now||Date.parse(body.lastCompletedAt)>Date.parse(createdAt))throw Error('public_probe_history_not_ready');
   return{id,hash:String(raw.body_hash),body};
  };
  const latest=await tx.execute(sql`SELECT * FROM public_source_health_rebuild_pages WHERE ${pageScope} ORDER BY step DESC LIMIT 1`);
  if(latest.rows.length>1)throw Error('public_probe_history_not_ready');const prior=latest.rows.length?decodePage(latest.rows[0]):null;
  const resume=async()=>{
   if(!prior)throw Error('public_probe_history_not_ready');
   if(prior.body.complete){const projected=await healthSnapshot(tx,c,g.hash,now);if(!projected||projected.body.headReceiptId!==head.id||projected.body.headFence!==headRaw.fence||projected.body.latestCompletedAt!==head.completedAt||publicFingerprint(projected.body.counts)!==publicFingerprint(prior.body.counts))throw Error('public_probe_history_not_ready');}
   return finish(view(prior.body.complete?'complete':'progress',pin,prior));
  };
  if(input.after){
   const known=await tx.execute(sql`SELECT * FROM public_source_health_rebuild_pages WHERE ${pageScope} AND id=${input.after.id}::uuid`);
   if(known.rows.length!==1||decodePage(known.rows[0]).hash!==input.after.hash)throw Error('public_health_rebuild_cursor_conflict');
   if(!prior)throw Error('public_probe_history_not_ready');
   // A lost reply or concurrent same cursor never counts another page twice.
   if(prior.id!==input.after.id)return resume();
  }else if(prior)return resume();
  if(prior){
   const saved=await tx.execute(sql`SELECT * FROM public_source_probe_receipts WHERE ${scope(c)} AND admission_hash=${g.hash} AND id=${prior.body.lastReceiptId}::uuid`);
   if(saved.rows.length!==1)throw Error('public_probe_history_not_ready');const raw=saved.rows[0] as any,r=checked(raw,null);
   if(raw.fence!==prior.body.afterFence||r.completedAt!==prior.body.lastCompletedAt||raw.request_version!==prior.body.lastRequestVersion)throw Error('public_probe_history_not_ready');
  }
  if(prior?.body.complete)return resume();
  const after=prior?.body.afterFence??0;
  const filter=sql`${scope(c)} AND admission_hash=${g.hash} AND fence>${after} AND fence<=${headRaw.fence}`;
  const budget=await tx.execute(sql`SELECT coalesce(sum(octet_length(result::text)),0)::text AS bytes FROM (SELECT result FROM public_source_probe_receipts WHERE ${filter} ORDER BY fence ASC LIMIT 25) public_health_rebuild_page_budget`);
  const bytes=Number((budget.rows[0] as any)?.bytes);if(!Number.isSafeInteger(bytes)||bytes<0||bytes>PUBLIC_HEALTH_REBUILD_PAGE_BYTES)throw Error('public_health_rebuild_payload_limit');
  const rows=await tx.execute(sql`SELECT * FROM public_source_probe_receipts WHERE ${filter} ORDER BY fence ASC LIMIT 25`);
  if(!rows.rows.length||rows.rows.length>25)throw Error('public_probe_history_not_ready');
  let counts=prior?.body.counts??{attempts:0,successfulAttempts:0,failedAttempts:0,rejectedRecords:0,schemaDriftAttempts:0,recordedFixtureAttempts:0,publicNetworkAttempts:0};
  let previous=prior?{fence:prior.body.afterFence,time:Date.parse(prior.body.lastCompletedAt),requestVersion:prior.body.lastRequestVersion}:null,last:any;
  for(const raw of rows.rows as any[]){const r=checked(raw,previous),success=['data','empty','not_modified'].includes(r.result.outcome);counts=publicHealthCountsSchema.parse({attempts:counts.attempts+1,successfulAttempts:counts.successfulAttempts+Number(success),failedAttempts:counts.failedAttempts+Number(!success),rejectedRecords:counts.rejectedRecords+r.result.rejected,schemaDriftAttempts:counts.schemaDriftAttempts+Number(r.result.outcome==='schema_drift'),recordedFixtureAttempts:counts.recordedFixtureAttempts+Number(r.transport==='recorded_fixture'),publicNetworkAttempts:counts.publicNetworkAttempts+Number(r.transport==='public_network')});previous={fence:raw.fence,time:Date.parse(r.completedAt),requestVersion:raw.request_version};last={raw,r};}
  const complete=last.r.id===head.id;if(!complete&&rows.rows.length<25)throw Error('public_probe_history_not_ready');
  const body=publicHealthRebuildCheckpointSchema.parse({version:'public_health_rebuild_checkpoint_v1',pin,step:(prior?.body.step??0)+1,previous:prior?{id:prior.id,hash:prior.hash}:null,afterFence:last.raw.fence,lastReceiptId:last.r.id,lastCompletedAt:last.r.completedAt,lastRequestVersion:last.raw.request_version,counts,complete,payloadBytes:bytes}),id=randomUUID(),hash=publicFingerprint(body);
  // The immutable prefix and its final published health root are one transaction.
  await tx.execute(sql`INSERT INTO public_source_health_rebuild_pages(id,tenant_id,organization_id,data_environment,adapter_id,admission_hash,job_version,head_receipt_id,step,previous_id,actor_id,body,body_hash,created_at) VALUES(${id}::uuid,${c.principal.tenantId},${c.principal.organizationId},${c.dataEnvironment},${PUBLIC_ADAPTER.id},${g.hash},${pin.jobVersion},${pin.headReceiptId}::uuid,${body.step},${prior?.id??null}::uuid,${c.principal.actorId},${JSON.stringify(body)}::jsonb,${hash},${new Date(now).toISOString()}::timestamptz)`);
  if(complete){
   const existing=await healthSnapshot(tx,c,g.hash,now);
   if(existing?.body.headReceiptId===head.id){if(existing.body.headFence!==headRaw.fence||publicFingerprint(existing.body.counts)!==publicFingerprint(counts))throw Error('public_health_projection_rebuild_conflict');}
   else await saveHealthSnapshot(tx,c,{version:'public_source_health_snapshot_v1',adapter:PUBLIC_ADAPTER.id,manifestHash:PUBLIC_MANIFEST_HASH,parserVersion:PUBLIC_ADAPTER.parserVersion,admissionHash:g.hash,headReceiptId:head.id,headFence:headRaw.fence,latestCompletedAt:head.completedAt,origin:'rebuild',previousSnapshotId:null,previousSnapshotHash:null,counts,sourceFreshness:'unassessed',coverage:'unassessed',sourceIndependence:'unassessed',clinicalUseAllowed:false,publicRecordsImported:0},now);
  }
  return finish(view(complete?'complete':'progress',pin,{id,hash,body}));
 });
}
