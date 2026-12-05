import React,{useEffect,useRef,useState} from "react";
import {apiRequest} from "@/lib/queryClient";
import type {InvestigationCasePlace} from "../../../../shared/investigation-case-place.ts";
import {contextReferenceAckSchema,contextReferenceViewSchema,type ContextReferenceView} from "../../../../shared/investigation-context-references.ts";
import {InvestigationCasePlaceView} from "./investigation-case-place";
export type ContextReferenceOperation={id:string,pending?:any};
export function ContextReferenceView({data,busy,failed}:{data?:ContextReferenceView,busy:boolean,failed:boolean}){
 const v=!busy&&!failed?data:undefined;
 return <section aria-label="Saved investigation context reference"><h4>Saved unreviewed context reference</h4>
  <p>A saved reference retains receipt identity and hashes. It creates no hypothesis support, outcome credit or clinical permission. Content eligibility is checked again when reopened.</p>
  {failed?<p role="alert">Saved context unavailable. Prior content hidden.</p>:busy?<p role="status">Checking saved reference…</p>:v?<><p>Reference {v.referenceId}; saved event {v.savedEventId}, recorded {v.savedAt}; original observation {v.observedAt}; saved investigation version {v.savedInvestigationSequence}. State: {v.state}.</p>{v.current?<InvestigationCasePlaceView data={v.current} busy={false} failed={false}/>:<p>Reference withdrawn. Saved content hidden.</p>}</>:<p>No saved reference reopened.</p>}
 </section>;
}
export function InvestigationContextReferences({enabled,investigationId,investigationEventId,investigationSequence,caseIds,current,operation,onOperation}:{enabled:boolean,investigationId:string,investigationEventId?:string,investigationSequence?:number,caseIds:string[],current?:InvestigationCasePlace,operation:ContextReferenceOperation,onOperation:(v:ContextReferenceOperation)=>void}){
 const[data,setData]=useState<ContextReferenceView>(),[busy,setBusy]=useState(false),[failed,setFailed]=useState(false),[loadedKey,setLoadedKey]=useState("");const generation=useRef(0),pins=JSON.stringify({investigationId,investigationEventId,investigationSequence,caseIds}),key=pins+operation.id;
 useEffect(()=>{generation.current++;setData(undefined);setBusy(false);setFailed(false);setLoadedKey("");return()=>{generation.current++;};},[pins,enabled]);
 const perform=async(candidate?:any)=>{
  const id=candidate?.referenceId??operation.id,token=++generation.current,requestKey=pins+id;setData(undefined);setLoadedKey("");setFailed(false);setBusy(true);
  if(candidate)onOperation({id,pending:candidate});
  try{
   if(candidate){const ack=contextReferenceAckSchema.parse(await(await apiRequest("POST","/api/v1/command/workspaces/investigations/"+encodeURIComponent(investigationId)+"/context-references",candidate)).json());if(ack.referenceId!==id||ack.investigationId!==investigationId||ack.operation!==candidate.operation||candidate.operation==="withdraw"&&!ack.withdrawn)throw Error("reference_ack_mismatch");if(token===generation.current)onOperation({id});}
   const query=new URLSearchParams({referenceId:id,investigationEventId:investigationEventId??"",investigationSequence:String(investigationSequence)}),view=contextReferenceViewSchema.parse(await(await apiRequest("GET","/api/v1/command/workspaces/investigations/"+encodeURIComponent(investigationId)+"/context-references?"+query)).json());
   if(view.referenceId!==id||view.investigationId!==investigationId||!caseIds.includes(view.caseId)||view.current&&(view.current.query.investigationEventId!==investigationEventId||view.current.query.investigationSequence!==investigationSequence)||candidate?.operation==="save"&&(view.caseId!==candidate.query.caseId||view.snapshotId!==candidate.query.snapshotId)||candidate?.operation==="withdraw"&&view.state!=="withdrawn")throw Error("reference_response_mismatch");
   if(token===generation.current){setData(view);setLoadedKey(requestKey);onOperation({id});}
  }catch{if(token===generation.current){setData(undefined);setFailed(true);}}
  finally{if(token===generation.current)setBusy(false);}
 };
 if(!enabled)return null;
 const canSave=!!current?.observation.context&&current.query.investigationId===investigationId&&current.query.investigationEventId===investigationEventId&&current.query.investigationSequence===investigationSequence&&!operation.pending;
 return <div><fieldset disabled={busy}><legend>Save or reopen context reference</legend>
  <label>Reference ID<input value={operation.id} disabled={!!operation.pending} onChange={e=>{generation.current++;onOperation({id:e.target.value});setData(undefined);setLoadedKey("");setFailed(false);}}/></label>
  <button type="button" disabled={!canSave} onClick={()=>{if(current)void perform({operation:"save",referenceId:"SYN-CONTEXT-REF-"+crypto.randomUUID(),investigationId,query:current.query,observationHash:current.observation.observationHash});}}>Save inspected context reference</button>
  <button type="button" disabled={!operation.id||!!operation.pending} onClick={()=>perform()}>Reopen saved reference</button>
  <button type="button" disabled={!operation.id||!!operation.pending} onClick={()=>perform({operation:"withdraw",referenceId:operation.id,investigationId,reason:"operator_withdrawal"})}>Withdraw reference</button>
  {operation.pending&&<button type="button" onClick={()=>perform(operation.pending)}>Retry identical reference operation</button>}
  {operation.id&&<p>Keep reference ID {operation.id} to reopen it later. Withdrawal preserves the audit history.</p>}
 </fieldset>{operation.pending&&<button type="button" onClick={()=>{generation.current++;onOperation({id:operation.id});setData(undefined);setLoadedKey("");setBusy(false);setFailed(false);}}>Stop retrying; keep reference ID</button>}
  <p>Stopping a retry does not remove a saved reference. Reopen its ID to check the recorded state.</p>
  <ContextReferenceView data={loadedKey===key?data:undefined} busy={busy} failed={failed}/></div>;
}
