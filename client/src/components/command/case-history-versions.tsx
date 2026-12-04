import React,{useEffect,useRef,useState} from "react";
import {apiRequest} from "../../lib/queryClient";
import {caseHistoryVersionsQuerySchema,caseHistoryVersionsSchema,type CaseHistoryVersions} from "../../../../shared/case-history-versions.ts";
import {CaseHistoryView} from "./case-history.tsx";
export function CaseHistoryVersionsView({data,busy,failed}:{data?:CaseHistoryVersions,busy:boolean,failed:boolean}){
 const value=!busy&&!failed?data:undefined;
 return <section aria-label="Recorded history versions"><h5>Recorded history versions</h5><p>Read-only synthetic event history. Recording timestamps do not establish when a transaction became available. This is not an information-time snapshot or a clinical record.</p>{failed?<p role="alert">History versions unavailable or incomplete. Prior details are hidden.</p>:busy?<p role="status">Loading recorded versions…</p>:value?<><p>Complete bounded chain: {value.versions.length} versions. Current event {value.current.eventId}, sequence {value.current.sequence}. Selected recorded version {value.selected.projectionVersion}.</p><ul>{value.versions.map(v=><li key={v.eventId}>Version {v.sequence}; event {v.eventId}; recorded {v.recordedAt}; synthetic actor {v.actorId}. {v.reason?`Reported correction reason: ${v.reason}`:"Original opening"}; {v.availability}.</li>)}</ul><CaseHistoryView data={value.selected} busy={false} failed={false}/></>:<p>No recorded version selected.</p>}<p>Historical reports do not establish exposure, source authority or diagnosis. Corrections can only be made from the current-history editor.</p></section>;
}
export function CaseHistoryVersionsPanel({caseId,enabled}:{caseId:string,enabled:boolean}){
 const[sequence,setSequence]=useState(""),[data,setData]=useState<CaseHistoryVersions>(),[busy,setBusy]=useState(false),[failed,setFailed]=useState(false),generation=useRef(0);
 useEffect(()=>{generation.current++;setSequence("");setData(undefined);setBusy(false);setFailed(false);return()=>{generation.current++;};},[caseId,enabled]);
 async function load(){const version=++generation.current;setBusy(true);setData(undefined);setFailed(false);try{
  const q=caseHistoryVersionsQuerySchema.parse({caseId,...(sequence?{sequence}:{})}),params={caseId:q.caseId,...(q.sequence?{sequence:String(q.sequence)}:{})};
  const result=caseHistoryVersionsSchema.parse(await(await apiRequest("GET","/api/v1/command/case-history/versions?"+new URLSearchParams(params))).json());
  if(result.caseId!==caseId||q.sequence&&result.selected.projectionVersion!==q.sequence)throw Error("case_history_versions_response_mismatch");if(version===generation.current)setData(result);
 }catch{if(version===generation.current)setFailed(true);}finally{if(version===generation.current)setBusy(false);}}
 if(!enabled||!caseId)return null;
 return <section><fieldset disabled={busy}><legend>Inspect an exact recorded version</legend><label>Sequence (blank selects current; complete chains up to 100)<input value={sequence} onChange={e=>{generation.current++;setSequence(e.target.value);setData(undefined);setFailed(false);}}/></label><button onClick={load}>Load recorded versions</button></fieldset><CaseHistoryVersionsView data={data?.caseId===caseId?data:undefined} busy={busy} failed={failed}/></section>;
}
