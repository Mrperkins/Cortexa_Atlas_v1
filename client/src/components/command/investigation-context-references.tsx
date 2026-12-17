import {ContextDispositionPanel} from "./context-dispositions";
import React,{useEffect,useRef,useState} from "react";
import {apiRequest} from "@/lib/queryClient";
import type {InvestigationCasePlace} from "../../../../shared/investigation-case-place.ts";
import {contextReferenceAckSchema,contextReferenceViewSchema,contextReferenceDiscoverySchema,type ContextReferenceDiscovery,type ContextReferenceView} from "../../../../shared/investigation-context-references.ts";
import {InvestigationCasePlaceView} from "./investigation-case-place";
export type ContextReferenceOperation={id:string,pending?:any,dispositionPending?:any};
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
 return <div><ContextReferenceDiscoveryPanel enabled={enabled} investigationId={investigationId} investigationEventId={investigationEventId} investigationSequence={investigationSequence} caseIds={caseIds} blocked={busy||!!operation.pending||!!operation.dispositionPending} onSelect={id=>{generation.current++;setData(undefined);setLoadedKey("");setFailed(false);onOperation({id});}}/><fieldset disabled={busy||!!operation.dispositionPending}><legend>Save or reopen context reference</legend>
  <label>Reference ID<input value={operation.id} disabled={!!operation.pending} onChange={e=>{generation.current++;onOperation({id:e.target.value});setData(undefined);setLoadedKey("");setFailed(false);}}/></label>
  <button type="button" disabled={!canSave} onClick={()=>{if(current)void perform({operation:"save",referenceId:"SYN-CONTEXT-REF-"+crypto.randomUUID(),investigationId,query:current.query,observationHash:current.observation.observationHash});}}>Save inspected context reference</button>
  <button type="button" disabled={!operation.id||!!operation.pending} onClick={()=>perform()}>Reopen saved reference</button>
  <button type="button" disabled={!operation.id||!!operation.pending} onClick={()=>perform({operation:"withdraw",referenceId:operation.id,investigationId,reason:"operator_withdrawal"})}>Withdraw reference</button>
  {operation.pending&&<button type="button" onClick={()=>perform(operation.pending)}>Retry identical reference operation</button>}
  {operation.id&&<p>Keep reference ID {operation.id} to reopen it later. Withdrawal preserves the audit history.</p>}
 </fieldset>{operation.pending&&<button type="button" onClick={()=>{generation.current++;onOperation({id:operation.id});setData(undefined);setLoadedKey("");setBusy(false);setFailed(false);}}>Stop retrying; keep reference ID</button>}
  <p>Stopping a retry does not remove a saved reference. Reopen its ID to check the recorded state.</p>
  <ContextDispositionPanel enabled={enabled&&!!operation.id&&!!investigationEventId&&!!investigationSequence} blocked={busy||!!operation.pending} query={{referenceId:operation.id,investigationId,investigationEventId:investigationEventId??"",investigationSequence:investigationSequence??0}} reference={loadedKey===key?data:undefined} pending={operation.dispositionPending} onPending={value=>onOperation({...operation,dispositionPending:value})}/>
  <ContextReferenceView data={loadedKey===key?data:undefined} busy={busy} failed={failed}/></div>;
}

export function ContextReferenceDiscoveryPanel({enabled,investigationId,investigationEventId,investigationSequence,caseIds,blocked,onSelect}:{enabled:boolean,investigationId:string,investigationEventId?:string,investigationSequence?:number,caseIds:string[],blocked:boolean,onSelect:(id:string)=>void}){
 const[caseId,setCaseId]=useState(""),[data,setData]=useState<ContextReferenceDiscovery>(),[busy,setBusy]=useState(false),[failed,setFailed]=useState(false),[loadedKey,setLoadedKey]=useState("");
 const generation=useRef(0),selected=caseIds.includes(caseId)?caseId:caseIds[0]??"",pins=JSON.stringify({investigationId,investigationEventId,investigationSequence,caseIds,selected});
 useEffect(()=>{generation.current++;setData(undefined);setBusy(false);setFailed(false);setLoadedKey("");return()=>{generation.current++;};},[pins,enabled,blocked]);
 const load=async(after?:string)=>{
  if(!enabled||blocked||!selected)return;const token=++generation.current;setData(undefined);setLoadedKey("");setFailed(false);setBusy(true);
  try{const query={investigationId,investigationEventId:investigationEventId??"",investigationSequence:investigationSequence??0,caseId:selected,limit:10,...(after?{after}:{})};
   const params=new URLSearchParams(Object.entries(query).filter(([k])=>k!=="investigationId").map(([k,v])=>[k,String(v)]));
   const value=contextReferenceDiscoverySchema.parse(await(await apiRequest("GET","/api/v1/command/workspaces/investigations/"+encodeURIComponent(investigationId)+"/context-reference-discovery?"+params)).json());
   for(const k of ["investigationId","investigationEventId","investigationSequence","caseId","limit","after"] as const)if(value.query[k]!==query[k])throw Error("reference_discovery_response_mismatch");
   if(token===generation.current){setData(value);setLoadedKey(pins);}
  }catch{if(token===generation.current){setData(undefined);setFailed(true);}}finally{if(token===generation.current)setBusy(false);}
 };
 if(!enabled)return null;const visible=loadedKey===pins&&!busy&&!failed&&!blocked?data:undefined;
 return <section aria-label="Find my saved context references"><h4>Find my saved context references</h4><p>Own references for one linked case; current policy is checked again. This list grants no clinical evidence access. Pages reflect current state and are not a historical snapshot.</p>
  <fieldset disabled={busy||blocked}><label>Linked case<select value={selected} onChange={e=>{generation.current++;setCaseId(e.target.value);setData(undefined);setLoadedKey("");setFailed(false);}}>{caseIds.map(id=><option key={id} value={id}>{id}</option>)}</select></label>
  <button type="button" disabled={!selected||!investigationEventId||!investigationSequence} onClick={()=>load()}>Find saved references</button>
  {visible?.nextCursor&&<button type="button" onClick={()=>load(visible.nextCursor!)}>Next reference page</button>}
  {visible?.rows.map(row=><p key={row.referenceId}>{row.referenceId}; saved {row.savedAt}; observation {row.observedAt}; {row.state}. <button type="button" onClick={()=>onSelect(row.referenceId)}>Select reference ID</button></p>)}
  {visible&&visible.rows.length===0&&<p>No currently eligible own references on this page.</p>}</fieldset>
  {failed?<p role="alert">Saved reference discovery unavailable. Prior list hidden.</p>:busy?<p role="status">Checking saved references…</p>:null}
 </section>;
}
