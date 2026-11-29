import {z} from "zod";
import type {SQL} from "drizzle-orm";
import type {AtlasRequestContext} from "../../shared/security.ts";
import {FIXTURE_PARSER,FIXTURE_MAPPING,sourceNormalizationInputSchema,sourceNormalizationPreviewSchema,type SourceNormalizationInput} from "../../shared/source-normalization.ts";
import {readSourceManifest,manifestFingerprint} from "./source-manifests.ts";
import {assertWorldDraftAccess} from "./world-drafts.ts";
type Reader={execute(query:SQL):Promise<{rows:unknown[]}>};
type Database=Reader&{transaction<T>(fn:(tx:Reader)=>Promise<T>,config:{isolationLevel:"repeatable read";accessMode:"read only"}):Promise<T>};
const stamp=z.string().datetime({offset:true});
const rawSchema=z.object({id:z.string().regex(/^SYN-AIR-[0-9]+$/),version:z.literal("fixture_v1"),event_time:stamp,published_at:stamp,evidence_kind:z.literal("observed"),region:z.literal("SYN-REGION"),precision:z.literal("county"),value:z.number().finite().nullable(),record_version:z.enum(["1","2","3"]).optional(),record_operation:z.enum(["upsert","retract"]).optional(),supersedes_version:z.enum(["1","2"]).optional(),unit:z.literal("ug/m3")}).strict();
// This is the sole implemented parser input. No request body, publisher bytes,
// arbitrary URL or patient content is accepted. Zero remains a measured zero.
export function normalizationFixtures(scenario:SourceNormalizationInput["scenario"],recordedAt:string):unknown[]{
 const time=Date.parse(recordedAt),iso=(n:number)=>new Date(n).toISOString();
 const r:Record<string,unknown>={id:"SYN-AIR-1",version:"fixture_v1",event_time:iso(time-120000),published_at:iso(time-60000),evidence_kind:"observed",region:"SYN-REGION",precision:"county",value:0,unit:"ug/m3"};
 switch(scenario){case "correction":Object.assign(r,{record_version:"2",record_operation:"upsert",supersedes_version:"1",value:1,published_at:iso(time-30000)});break;case "retraction":Object.assign(r,{record_version:"3",record_operation:"retract",supersedes_version:"2",value:null,published_at:iso(time-10000)});break;case "version_conflict":r.value=9;break;case "duplicate":return[r,{...r}];case "schema_drift":r.extra_field="SYN-DRIFT";break;case "publisher_mismatch":r.version="fixture_v2";break;case "coverage_mismatch":r.region="SYN-OTHER";break;case "evidence_mismatch":r.evidence_kind="forecast";break;case "unit_mismatch":r.unit="mg/m3";break;case "missing_time":r.event_time=null;break;case "future_publication":r.published_at=iso(time+86400000);break;case "stale":r.published_at=iso(time-31536000000);r.event_time=iso(time-31536060000);break;}
 return[r];
}
export function normalizeSourceFixtures(context:AtlasRequestContext,candidate:unknown,declaration:Awaited<ReturnType<typeof readSourceManifest>>,now=Date.now()){
 assertWorldDraftAccess(context,now);const input=sourceNormalizationInputSchema.parse(candidate),current=declaration.current;
 if(!current||current.eventId!==input.eventId||current.sequence!==input.sequence||current.manifestHash!==input.manifestHash)throw Error("source_normalization_declaration_conflict");
 if(declaration.bindingState!=="unreviewed"||current.operation!=="declare"||!current.manifest)throw Error("source_normalization_declaration_not_ready");
 const m=current.manifest,global:string[]=[];
 if(m.parserVersion!==FIXTURE_PARSER)global.push("parser_version_unsupported");
 if(Object.entries(FIXTURE_MAPPING).some(([key,value])=>m.recordFields[key as keyof typeof FIXTURE_MAPPING]!==value))global.push("parser_mapping_mismatch");
 if(m.publisherVersion!=="fixture_v1")global.push("publisher_version_mismatch");
 if(m.evidenceKind!=="observed")global.push("evidence_kind_mismatch");
 if(m.coverage.state!=="declared"||!m.coverage.regionIds.includes("SYN-REGION")||m.coverage.precision!=="county")global.push("coverage_mismatch");
 const uses=["regional_briefing","case_context"] as const;
 if(uses.some(u=>!m.intendedUses.includes(u)))global.push("requested_use_not_declared");
 if(m.cadence.staleAfterSeconds===null)global.push("staleness_policy_unknown");
 const raw=normalizationFixtures(input.scenario,current.recordedAt),counts=new Map<string,number>();
 for(const r of raw){const id=(r as any).id;counts.set(id,(counts.get(id)??0)+1);}
 const ingestedAt=new Date(now).toISOString();
 const rows=raw.map((r,index)=>{
  const reasons=[...global],parsed=rawSchema.safeParse(r);let normalized=null;
  if(!parsed.success)reasons.push("record_schema_or_semantics_drift");
  if((counts.get((r as any).id)??0)>1)reasons.push("duplicate_external_record_version");
  if(parsed.success){const v=parsed.data;
   if((v.record_operation==="retract")!==(v.value===null))reasons.push("record_operation_value_invalid");
   if(Date.parse(v.event_time)>Date.parse(v.published_at)||Date.parse(v.published_at)>now||Date.parse(v.event_time)>now)reasons.push("record_time_order_invalid");
   if(m.cadence.staleAfterSeconds!==null&&now-Date.parse(v.published_at)>m.cadence.staleAfterSeconds*1000)reasons.push("record_stale");
   if(!reasons.length)normalized={externalId:v.id,publisherVersion:v.version,...(v.record_version?{recordVersion:v.record_version,recordOperation:v.record_operation,supersedesVersion:v.supersedes_version}:{}),eventAt:new Date(v.event_time).toISOString(),publishedAt:new Date(v.published_at).toISOString(),ingestedAt,evidenceKind:v.evidence_kind,regionId:v.region,precision:v.precision,value:v.value,unit:v.unit,requestedUses:[...uses],parserVersion:FIXTURE_PARSER,declarationEventId:current.eventId,declarationHash:current.manifestHash};
  }
  return{index,rawSnapshotHash:manifestFingerprint(r),state:normalized?"normalized_unreviewed":"rejected",reasons,normalized};
 });
 return sourceNormalizationPreviewSchema.parse({policy:"synthetic_normalization_preview_v1",sourceMode:"server_generated_fixture",evaluatedAt:ingestedAt,sourceId:input.sourceId,declarationPin:{eventId:current.eventId,sequence:current.sequence,manifestHash:current.manifestHash,parserVersion:m.parserVersion},fixtureVersion:FIXTURE_PARSER,scenario:input.scenario,sourceAdmissionAllowed:false,liveFetchAllowed:false,clinicalUseAllowed:false,persistenceApplied:false,publicRecordsImported:0,counts:{received:rows.length,normalized:rows.filter(r=>r.normalized).length,rejected:rows.filter(r=>!r.normalized).length},rows,limitations:["Server-generated synthetic air fixtures only; proposed source metadata is unreviewed. No publisher fetch, stored ingestion receipt, rights approval or clinical publication.","Exact region IDs and declared precision do not prove geometry, clinical entailment, patient exposure or source independence. Real adapters require separate rights and versioned parser admission."]});
}
export async function readSourceNormalization(database:Database,context:AtlasRequestContext,candidate:unknown,now=Date.now()){
 assertWorldDraftAccess(context,now);const input=sourceNormalizationInputSchema.parse(candidate);
 const result=await database.transaction(async tx=>normalizeSourceFixtures(context,input,await readSourceManifest(tx,context,input.sourceId,now),now),{isolationLevel:"repeatable read",accessMode:"read only"});
 assertWorldDraftAccess(context);return result;
}
