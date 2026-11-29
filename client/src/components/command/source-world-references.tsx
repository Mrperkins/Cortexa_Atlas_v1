import React,{useState} from "react";
import {apiRequest} from "../../lib/queryClient";
import {sourceWorldReferenceAuditSchema,type SourceWorldReferenceAudit} from "../../../../shared/source-world-references.ts";
export function SourceWorldReferenceView({data,failed,busy}:{data?:SourceWorldReferenceAudit;failed:boolean;busy:boolean}){
 const visible=!failed&&!busy?data:undefined;
 return <section aria-label="Pinned source-world references"><h5>Pinned source-world references</h5><p>Source lineage and registry metadata only. No patient exposure, rare diagnosis, source rights or clinical use is approved.</p>
 {failed?<p role="alert">Reference inspection unavailable; old metadata hidden. Reload the snapshot after a version conflict.</p>:busy?<p role="status">Checking pinned references…</p>:!visible?<p>No reference inspection requested.</p>:<><p>Snapshot {visible.snapshot.eventId}/{visible.snapshot.sequence}; record {visible.snapshot.recordId}. Source current: {visible.sourceCurrent?"yes":"unavailable"}. Clinical use: blocked.</p>
 <p>Source record {visible.sourcePin.externalId}/{visible.sourcePin.recordVersion}; receipt {visible.sourcePin.receiptEventId}/{visible.sourcePin.receiptSequence}; declaration {visible.sourcePin.declarationEventId}; inbox {visible.sourcePin.inboxEventId}.</p>
 <p>Region: {visible.regionReference?visible.regionReference.id+" (unversioned boundary)":"unavailable"}. Case: {visible.caseReference?visible.caseReference.id+" / projection "+visible.caseReference.projectionVersion+" (metadata only)":"unavailable"}.</p><ul>{visible.reasons.map((r,i)=><li key={i}>{r}</li>)}</ul></>}
 </section>;
}
export function SourceWorldReferencePanel({pin}:{pin:{sourceId:string;eventId:string;sequence:number;resultHash:string;recordId:string}}){
 const[caseId,setCaseId]=useState(""),[data,setData]=useState<SourceWorldReferenceAudit>(),[failed,setFailed]=useState(false),[busy,setBusy]=useState(false);
 async function inspect(){setData(undefined);setFailed(false);setBusy(true);try{const params=new URLSearchParams({...pin,sequence:String(pin.sequence),...(caseId?{caseId}:{})});setData(sourceWorldReferenceAuditSchema.parse(await(await apiRequest("GET","/api/v1/command/source-world/references?"+params)).json()));}catch{setFailed(true);}finally{setBusy(false);}}
 return <section><fieldset disabled={busy}><legend>Inspect saved source-world references</legend><label>Optional synthetic deidentified case ID<input value={caseId} onChange={e=>{setCaseId(e.target.value);setData(undefined);setFailed(false);}}/></label><button onClick={inspect}>Inspect pinned source and case references</button></fieldset><SourceWorldReferenceView data={data} failed={failed} busy={busy}/></section>;
}
