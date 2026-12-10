import {publicMessageLineageSchema,publicMessageLineageAuditSchema,type PublicMessageLineage,type PublicMessageLineageAudit} from "../../shared/public-message-lineage.ts";
import {publicMessageIdentity,publicProbeResultSchema,type PublicProbeResult} from "../../shared/public-source-jobs.ts";
import {assertCurrentPublicResult} from "./nws-alerts.ts";
type Receipt={id:string,result:PublicProbeResult,completedAt:string,transport:"public_network"|"recorded_fixture"};
const identity=publicMessageIdentity;
// Keep source timestamp text exact: Date.parse truncates sub-millisecond digits.
// Differing timestamp formats remain unresolved, not presumed equivalent.
// Metadata ancestry only. No graph edge publishes a correction, warning or patient link.
function calculate(receipts:Receipt[],extended:boolean){
 const limit=extended?1000:100,parse=(v:any)=>extended?publicMessageLineageAuditSchema.parse({...v,version:"public_message_lineage_audit_v2"}):publicMessageLineageSchema.parse(v);
 const base={version:"public_message_lineage_v1",state:"available",scope:"current_admission_only",receiptsExamined:Math.min(receipts.length,limit+1),messageVersionsExamined:0,edges:[],clinicalUseAllowed:false,correctionsApplied:false,patientLinkAllowed:false} as const;
 const limited=()=>parse({...base,state:"history_limit"});
 if(receipts.length>limit)return limited();
 const messages=new Map<string,Map<string,{record:PublicProbeResult["records"][number],receiptId:string,transport:"public_network"|"recorded_fixture"}>>();let versions=0;
 const ordered=[...receipts].sort((a,b)=>Date.parse(a.completedAt)-Date.parse(b.completedAt)||a.id.localeCompare(b.id));
 for(const receipt of ordered){const result=publicProbeResultSchema.parse(receipt.result);assertCurrentPublicResult(result);
  // A rejected/partial envelope cannot establish a revision ancestor.
  if(result.outcome!=="data")continue;
  for(const record of result.records){const key=identity(record.sourceSender!,record.externalId,record.publishedAt),group=messages.get(key)??new Map();
   if(!group.has(record.recordHash)){group.set(record.recordHash,{record,receiptId:receipt.id,transport:receipt.transport});if(++versions>1000)return limited();}messages.set(key,group);
  }
 }
 const edges:PublicMessageLineage["edges"]=[];
 for(const group of messages.values())for(const {record,receiptId,transport} of group.values()){
  if(record.messageType==="Alert")continue;
  for(const target of record.referenceMessages!){
   if(edges.length===1000)return limited();
   const ancestors=messages.get(identity(target.sender,target.identifier,target.sent));
   const resolution=group.size>1?"source_conflicting":Date.parse(target.sent)>=Date.parse(record.publishedAt)?"not_earlier":!ancestors?"missing":ancestors.size>1?"conflicting":"resolved";
   const matched=resolution==="resolved"?ancestors!.values().next().value:undefined;
   edges.push({sourceReceiptId:receiptId,sourceTransport:transport,sourceRecordHash:record.recordHash,sourceSender:record.sourceSender!,sourceIdentifier:record.externalId,sourceSent:record.publishedAt,messageType:record.messageType,target,resolution,targetReceiptId:matched?.receiptId??null,targetTransport:matched?.transport??null,targetRecordHash:matched?.record.recordHash??null});
  }
 }
 return parse({...base,messageVersionsExamined:versions,edges});
}

export function resolvePublicMessageLineage(receipts:Receipt[]):PublicMessageLineage{return calculate(receipts,false) as PublicMessageLineage;}
export function auditPublicMessageLineage(receipts:Receipt[]):PublicMessageLineageAudit{return calculate(receipts,true) as PublicMessageLineageAudit;}
