import {createHash} from "node:crypto";
import {z} from "zod";
import {PUBLIC_ADAPTER,RETAINED_PUBLIC_ADAPTER_V1,RETAINED_PUBLIC_ADAPTER_V2,publicMessageIdentity,publicMessageReferenceSchema,publicCheckpointSchema,publicProbeResultSchema,publicCurrentRecordSchema,type PublicCheckpoint,type PublicProbeResult} from "../../shared/public-source-jobs.ts";
import {stableWorkflowJson} from "../../shared/continuous-workflow.ts";
export const publicFingerprint=(v:unknown)=>createHash("sha256").update(stableWorkflowJson(v)).digest("hex");
export const PUBLIC_MANIFEST_HASH=publicFingerprint(PUBLIC_ADAPTER);
export const RETAINED_PUBLIC_MANIFEST_HASH_V2=publicFingerprint(RETAINED_PUBLIC_ADAPTER_V2);
export const RETAINED_PUBLIC_MANIFEST_HASH_V1=publicFingerprint(RETAINED_PUBLIC_ADAPTER_V1);
// Retained manifests decode immutable history only. New dispatch uses the active pair.
export function supportedPublicCheckpoint(value:unknown){
 const p=publicCheckpointSchema.parse(value);
 const current=p.manifestHash===PUBLIC_MANIFEST_HASH&&p.parserVersion===PUBLIC_ADAPTER.parserVersion;
 const retained=p.manifestHash===RETAINED_PUBLIC_MANIFEST_HASH_V1&&p.parserVersion===RETAINED_PUBLIC_ADAPTER_V1.parserVersion;
 if(!current&&!retained&&!(p.manifestHash===RETAINED_PUBLIC_MANIFEST_HASH_V2&&p.parserVersion===RETAINED_PUBLIC_ADAPTER_V2.parserVersion))throw Error("public_probe_history_not_ready");
 return p;
}
export function assertCurrentPublicCheckpoint(checkpoint:PublicCheckpoint){if(checkpoint.manifestHash!==PUBLIC_MANIFEST_HASH||checkpoint.parserVersion!==PUBLIC_ADAPTER.parserVersion)throw Error("public_probe_checkpoint_conflict");}
export function assertCurrentPublicResult(result:PublicProbeResult){
 if(result.normalizationVersion!==PUBLIC_ADAPTER.parserVersion||result.records.some(v=>!v.sourceSender||!v.referenceMessages))throw Error("public_probe_checkpoint_conflict");
 if(result.checkpoint)assertCurrentPublicCheckpoint(result.checkpoint);
}

const stamp=z.string().datetime({offset:true});
const cap=z.object({id:z.string().min(1).max(200),sent:stamp,effective:stamp,expires:stamp,status:z.string(),messageType:z.string(),event:z.string().min(1).max(150),geocode:z.object({UGC:z.array(z.string()).max(100)}),references:z.array(z.object({identifier:z.string().min(1).max(200)})).max(100)});
const iso=(n:number)=>new Date(n).toISOString();
export function failedProbe(now:number,outcome:PublicProbeResult["outcome"]="unavailable",retrySeconds=300):PublicProbeResult{return publicProbeResultSchema.parse({normalizationVersion:PUBLIC_ADAPTER.parserVersion,rawSnapshotHash:null,outcome,received:0,accepted:0,rejected:0,duplicates:0,rejections:[],records:[],checkpoint:null,nextAttemptAt:iso(now+Math.max(300,retrySeconds)*1000),diagnostic:outcome==="rate_limited"?"http_rate_limit":outcome==="schema_drift"?"invalid_envelope":"transport_unavailable"});}
export function parseNwsAlerts(raw:Uint8Array,now:number,validators:{etag:string|null,lastModified:string|null}={etag:null,lastModified:null}):PublicProbeResult{
 if(!Number.isFinite(now)||raw.byteLength>PUBLIC_ADAPTER.maximumBytes)throw Error("public_probe_invalid_input");
 const rawHash=createHash("sha256").update(raw).digest("hex");
 let body:any;try{body=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(raw));}catch{return {...failedProbe(now,"schema_drift"),rawSnapshotHash:rawHash};}
 if(!body||body.type!=="FeatureCollection"||!Array.isArray(body.features)||body.features.length>PUBLIC_ADAPTER.maximumFeatures||body.pagination?.next)return {...failedProbe(now,"schema_drift"),rawSnapshotHash:rawHash};
 const records:PublicProbeResult["records"]=[],rejections:PublicProbeResult["rejections"]=[],seen=new Map<string,{hash:string,index:number}>();let duplicates=0;
 body.features.forEach((f:any,index:number)=>{
  const parsed=f?.type==="Feature"?cap.safeParse(f.properties):null;
  if(!parsed?.success){rejections.push({index,reason:"invalid_record"});return;}
  const p=parsed.data;
  const sender=publicMessageReferenceSchema.shape.sender.safeParse(f.properties.sender),references=publicMessageReferenceSchema.strip().array().max(100).safeParse(f.properties.references);
  if(!sender.success||!references.success){rejections.push({index,reason:"invalid_record"});return;}
  if(p.status!=="Actual"||!["Alert","Update","Cancel"].includes(p.messageType)){rejections.push({index,reason:"unsupported_status"});return;}
  if(Date.parse(p.sent)>now||Date.parse(p.effective)>Date.parse(p.expires)||Date.parse(p.expires)<=now){rejections.push({index,reason:"future_or_expired"});return;}
  const key=publicMessageIdentity(sender.data,p.id,p.sent),recordHash=publicFingerprint(f),previous=seen.get(key);if(previous){if(previous.hash===recordHash){duplicates++;return;}rejections.push({index,reason:"duplicate_conflict"});if(!rejections.some(r=>r.index===previous.index)){rejections.push({index:previous.index,reason:"duplicate_conflict"});const remove=records.findIndex(r=>publicMessageIdentity(r.sourceSender!,r.externalId,r.publishedAt)===key);if(remove>=0)records.splice(remove,1);}return;}seen.set(key,{hash:recordHash,index});
  const record=publicCurrentRecordSchema.safeParse({externalId:p.id,recordHash,publishedAt:p.sent,effectiveAt:p.effective,expiresAt:p.expires,messageType:p.messageType,event:p.event,zoneCodes:p.geocode.UGC,references:p.references.map(r=>r.identifier),evidenceKind:"reported",sourceIndependence:"unassessed",sourceSender:sender.data,referenceMessages:references.data});
  if(!record.success||((p.messageType==="Update"||p.messageType==="Cancel")&&p.references.length===0)){rejections.push({index,reason:"invalid_record"});return;}records.push(record.data);
 });
 const rejected=rejections.length;
 // A partial/rejected response never advances conditional validators: retry the full response.
 const checkpoint=rejected?null:publicCheckpointSchema.parse({manifestHash:PUBLIC_MANIFEST_HASH,parserVersion:PUBLIC_ADAPTER.parserVersion,rawHash,...validators,fetchedAt:iso(now)});
 return publicProbeResultSchema.parse({normalizationVersion:PUBLIC_ADAPTER.parserVersion,rawSnapshotHash:rawHash,outcome:rejected?"rejected":records.length?"data":"empty",received:body.features.length,accepted:records.length,rejected,duplicates,rejections,records,checkpoint,nextAttemptAt:iso(now+300000),diagnostic:rejected?"record_rejections":records.length?"parsed_metadata":"no_active_alerts_not_zero_hazards"});
}
export async function fetchNwsAlerts(userAgent:string,checkpoint:PublicCheckpoint|null,now:()=>number=Date.now,transport:typeof fetch=fetch):Promise<PublicProbeResult>{
 const start=now(),controller=new AbortController();let timer:ReturnType<typeof setTimeout>|undefined;
 const timeout=new Promise<never>((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error("public_probe_timeout"));},PUBLIC_ADAPTER.timeoutMs);});
 try{return await Promise.race([(async()=>{
  if(checkpoint){publicCheckpointSchema.parse(checkpoint);if(checkpoint.manifestHash!==PUBLIC_MANIFEST_HASH||checkpoint.parserVersion!==PUBLIC_ADAPTER.parserVersion)throw Error("public_probe_checkpoint_conflict");}
  const headers:Record<string,string>={"Accept":"application/geo+json","User-Agent":userAgent};if(checkpoint?.etag)headers["If-None-Match"]=checkpoint.etag;else if(checkpoint?.lastModified)headers["If-Modified-Since"]=new Date(checkpoint.lastModified).toUTCString();
  const response=await transport(PUBLIC_ADAPTER.endpoint,{headers,redirect:"error",credentials:"omit",signal:controller.signal});
  if(response.redirected||response.url&&response.url!==PUBLIC_ADAPTER.endpoint)throw Error("public_probe_endpoint_conflict");
  if(response.status===304){if(!checkpoint||!checkpoint.etag&&!checkpoint.lastModified)throw Error("public_probe_unbound_not_modified");return publicProbeResultSchema.parse({...failedProbe(now()),outcome:"not_modified",diagnostic:"conditional_unchanged",checkpoint:{...checkpoint,fetchedAt:iso(now())}});}
  if(response.status===429||response.status===503){const raw=response.headers.get("retry-after"),seconds=raw&&/^\d+$/.test(raw)?Number(raw):raw?(Date.parse(raw)-now())/1000:300;return failedProbe(now(),response.status===429?"rate_limited":"unavailable",Number.isFinite(seconds)?Math.min((253402300799000-now())/1000,Math.max(300,seconds)):300);}
  if(response.status!==200||!/^application\/(geo\+json|json)(;|$)/i.test(response.headers.get("content-type")??""))throw Error("public_probe_response_unavailable");
  const length=response.headers.get("content-length");if(length&&(!/^\d+$/.test(length)||Number(length)>PUBLIC_ADAPTER.maximumBytes))throw Error("public_probe_size_exceeded");
  if(!response.body)throw Error("public_probe_body_unavailable");const reader=response.body.getReader(),parts:Uint8Array[]=[];let size=0;
  try{while(true){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;if(size>PUBLIC_ADAPTER.maximumBytes)throw Error("public_probe_size_exceeded");parts.push(part.value);}}finally{await reader.cancel().catch(()=>{});}
  const raw=new Uint8Array(size);let offset=0;for(const part of parts){raw.set(part,offset);offset+=part.byteLength;}
  const etag=response.headers.get("etag"),modified=response.headers.get("last-modified"),lastModified=modified&&Number.isFinite(Date.parse(modified))&&Date.parse(modified)<=now()?iso(Date.parse(modified)):null;
  return parseNwsAlerts(raw,now(),{etag:etag&&etag.length<=200&&/^[\x20-\x7e]+$/.test(etag)?etag:null,lastModified});
 })(),timeout]);}catch{return failedProbe(now()>=start?now():start);}finally{clearTimeout(timer);controller.abort();}
}
