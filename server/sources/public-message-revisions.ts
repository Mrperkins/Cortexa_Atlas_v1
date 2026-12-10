import {publicRevisionPreviewSchema,publicRevisionPreviewAuditSchema,type PublicRevisionPreview,type PublicRevisionPreviewAudit} from "../../shared/public-message-revisions.ts";
import {publicMessageIdentity,publicProbeResultSchema,type PublicProbeResult} from "../../shared/public-source-jobs.ts";
import {assertCurrentPublicResult} from "./nws-alerts.ts";
type Receipt={id:string,result:PublicProbeResult,completedAt:string,transport:"public_network"|"recorded_fixture"};
type Component=PublicRevisionPreview["components"][number];
type Pin=Component["members"][number];
// A metadata-chain preview is not a current warning, source approval or applied correction.
// Every known connected member is withheld if any ancestor/branch is unresolved.
function calculate(receipts:Receipt[],extended:boolean){
 const limit=extended?1000:100,parse=(v:any)=>extended?publicRevisionPreviewAuditSchema.parse({...v,version:"public_revision_preview_audit_v2"}):publicRevisionPreviewSchema.parse(v);
 const base={version:"public_revision_preview_v1",state:"available",scope:"current_admission_only",components:[],previewOnly:true,correctionsApplied:false,clinicalUseAllowed:false,patientLinkAllowed:false} as const;
 const limited=()=>parse({...base,state:"history_limit"});
 if(receipts.length>limit)return limited();
 const groups=new Map<string,Map<string,{record:PublicProbeResult["records"][number],pin:Pin}>>();let count=0,edges=0;
 // Canonical repeat pin is deterministic, independent of query/receipt input order.
 const ordered=[...receipts].sort((a,b)=>Date.parse(a.completedAt)-Date.parse(b.completedAt)||a.id.localeCompare(b.id));
 for(const receipt of ordered){const r=publicProbeResultSchema.parse(receipt.result);assertCurrentPublicResult(r);if(r.outcome!=="data")continue;
  for(const record of r.records){const key=publicMessageIdentity(record.sourceSender!,record.externalId,record.publishedAt),group=groups.get(key)??new Map();
   if(!group.has(record.recordHash)){if(++count>1000)return limited();edges+=record.referenceMessages!.length;if(edges>1000)return limited();group.set(record.recordHash,{record,pin:{sender:record.sourceSender!,identifier:record.externalId,sent:record.publishedAt,recordHash:record.recordHash,receiptId:receipt.id,transport:receipt.transport,messageType:record.messageType}});}groups.set(key,group);
  }
 }
 const adjacent=new Map<string,Set<string>>(),parents=new Map<string,Set<string>>(),children=new Map<string,Set<string>>(),issues=new Map<string,Set<Component["diagnostics"][number]>>();
 for(const key of groups.keys()){adjacent.set(key,new Set());parents.set(key,new Set());children.set(key,new Set());issues.set(key,new Set());}
 for(const [key,group] of groups){if(group.size>1)issues.get(key)!.add("conflicting_identity");
  for(const {record} of group.values()){
   if(record.messageType==="Alert"&&record.referenceMessages!.length)issues.get(key)!.add("unsupported_reference");
   if(record.messageType!=="Alert"&&!record.referenceMessages!.length)issues.get(key)!.add("missing_ancestor");
   for(const ref of record.referenceMessages!){const target=publicMessageIdentity(ref.sender,ref.identifier,ref.sent),prior=groups.get(target);
    if(!prior){issues.get(key)!.add("missing_ancestor");continue;}
    adjacent.get(key)!.add(target);adjacent.get(target)!.add(key);parents.get(key)!.add(target);children.get(target)!.add(key);
    if(Date.parse(ref.sent)>=Date.parse(record.publishedAt))issues.get(key)!.add("non_earlier");
    if([...prior.values()].some(v=>v.record.messageType==="Cancel"))issues.get(key)!.add("revision_after_cancel");
   }
  }
 }
 const visited=new Set<string>(),components:Component[]=[];
 for(const start of [...groups.keys()].sort()){if(visited.has(start))continue;const keys:string[]=[],todo=[start];visited.add(start);
  while(todo.length){const key=todo.pop()!;keys.push(key);for(const k of adjacent.get(key)!){if(!visited.has(k)){visited.add(k);todo.push(k);}}}
  keys.sort();const reasons=new Set<Component["diagnostics"][number]>(),members:Pin[]=[];
  for(const key of keys){for(const reason of issues.get(key)!)reasons.add(reason);members.push(...[...groups.get(key)!.values()].map(v=>v.pin).sort((a,b)=>a.recordHash.localeCompare(b.recordHash)));}
  const terminalKeys=keys.filter(k=>children.get(k)!.size===0),rootKeys=keys.filter(k=>parents.get(k)!.size===0);
  // Count terminal branches rather than immediate children: a later message may
  // legitimately reference both its parent and earlier ancestors.
  if(terminalKeys.length>1)reasons.add("competing_revisions");
  // Kahn's algorithm bounds work and detects even a cycle with an attached leaf.
  const degree=new Map(keys.map(k=>[k,parents.get(k)!.size])),queue=[...rootKeys];let consumed=0;
  while(queue.length){const k=queue.pop()!;consumed++;for(const child of children.get(k)!){degree.set(child,degree.get(child)!-1);if(degree.get(child)===0)queue.push(child);}}
  if(consumed!==keys.length||terminalKeys.length===0)reasons.add("cycle");
  if(reasons.size){components.push({state:"withheld",effect:"unknown",diagnostics:[...reasons].sort(),members,roots:[],terminal:null});continue;}
  const terminal=groups.get(terminalKeys[0])!.values().next().value!.pin;
  components.push({state:"resolved",effect:terminal.messageType==="Cancel"?"cancel_chain":terminal.messageType==="Update"?"update_chain":"unrevised_report",diagnostics:[],members,roots:rootKeys.map(k=>groups.get(k)!.values().next().value!.pin),terminal});
 }
 return parse({...base,components});
}

export function previewPublicMessageRevisions(receipts:Receipt[]):PublicRevisionPreview{return calculate(receipts,false) as PublicRevisionPreview;}
export function auditPublicMessageRevisions(receipts:Receipt[]):PublicRevisionPreviewAudit{return calculate(receipts,true) as PublicRevisionPreviewAudit;}
