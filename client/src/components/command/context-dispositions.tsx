import React,{useState,useEffect,useRef} from "react";
import {apiRequest} from "@/lib/queryClient";
import {contextDispositionAckSchema,contextDispositionViewSchema,type ContextDispositionView} from "../../../../shared/investigation-context-dispositions.ts";
import type {ContextReferenceView} from "../../../../shared/investigation-context-references.ts";
export function ContextDispositionView({value,busy,failed}:{value?:ContextDispositionView,busy:boolean,failed:boolean}){
 return <section aria-label="Unreviewed context disposition"><h4>Context disposition</h4><p>This is your administrative context selection, not an independent clinical review, evidence confirmation or hypothesis support.</p>
 {failed?<p role="alert">Context disposition unavailable. Prior disposition hidden.</p>:busy?<p role="status">Checking context disposition…</p>:value?<><p>Version {value.sequence}; state {value.state}; last event {value.latestEventId??"none"}.</p>{value.state==="current"?<p>{value.disposition}; reason {value.reason}.</p>:<p>No current disposition is asserted.</p>}</>:<p>No disposition inspected.</p>}</section>;
}
export function ContextDispositionPanel({enabled,blocked,query,reference,pending,onPending}:{enabled:boolean,blocked:boolean,query:{referenceId:string,investigationId:string,investigationEventId:string,investigationSequence:number},reference?:ContextReferenceView,pending?:any,onPending:(v:any)=>void}){
 const[value,setValue]=useState<ContextDispositionView>(),[busy,setBusy]=useState(false),[failed,setFailed]=useState(false),[loaded,setLoaded]=useState(""),[choice,setChoice]=useState("retain_as_unreviewed_context"),[reason,setReason]=useState("unreviewed_context_only");
 const identity=JSON.stringify({query,enabled,blocked,reference:reference?{id:reference.referenceId,hash:reference.referenceHash,savedEventId:reference.savedEventId,state:reference.state,evaluatedAt:reference.current?.evaluatedAt}:null}),generation=useRef({token:0,key:identity});generation.current.key=identity;
 useEffect(()=>{generation.current.token++;setValue(undefined);setBusy(false);setFailed(false);setLoaded("");return()=>{generation.current.token++;};},[identity]);
 const run=async(candidate?:any)=>{
  if(!enabled||blocked)return;const token=++generation.current.token,key=identity;setValue(undefined);setLoaded("");setFailed(false);setBusy(true);if(candidate)onPending(candidate);
  const live=()=>token===generation.current.token&&key===generation.current.key;
  try{
   if(candidate){const ack=contextDispositionAckSchema.parse(await(await apiRequest("POST","/api/v1/command/workspaces/investigations/"+encodeURIComponent(query.investigationId)+"/context-dispositions",candidate)).json());
    if(ack.operationId!==candidate.operationId||ack.referenceId!==query.referenceId||ack.investigationId!==query.investigationId||ack.sequence!==candidate.expectedSequence+1)throw Error("context_disposition_ack_mismatch");if(live())onPending(undefined);
   }
   const {investigationId,...params}=query,search=new URLSearchParams(Object.entries(params).map(([k,v])=>[k,String(v)]));const result=contextDispositionViewSchema.parse(await(await apiRequest("GET","/api/v1/command/workspaces/investigations/"+encodeURIComponent(investigationId)+"/context-dispositions?"+search)).json());
   for(const k of ["referenceId","investigationId","investigationEventId","investigationSequence"] as const)if(result.query[k]!==query[k])throw Error("context_disposition_response_mismatch");
   if(live()){setValue(result);setLoaded(key);}
  }catch{if(live()){setValue(undefined);setFailed(true);}}finally{if(live())setBusy(false);}
 };
 if(!enabled)return null;const visible=loaded===identity&&!busy&&!failed&&!blocked?value:undefined;
 const writable=!!visible&&!pending&&visible.sequence<50,canSet=writable&&reference?.state==="current_context_available"&&reference.referenceId===query.referenceId&&reference.referenceHash===visible.referenceHash&&reference.savedEventId===visible.referenceSavedEventId;
 const record=(operation:"set"|"clear")=>{if(!visible)return;void run({operation,operationId:"SYN-CONTEXT-DISP-"+crypto.randomUUID(),query,referenceHash:visible.referenceHash,expectedSequence:visible.sequence,...(operation==="set"?{disposition:choice,reason}:{reason:"operator_reset"})});};
 return <div><fieldset disabled={busy||blocked}><legend>Record unreviewed context selection</legend><button type="button" disabled={!query.referenceId||!!pending} onClick={()=>run()}>Inspect context disposition</button>
 <label>Selection<select disabled={!!pending} value={choice} onChange={e=>{setChoice(e.target.value);setReason(e.target.value==="retain_as_unreviewed_context"?"unreviewed_context_only":"needs_source_review");}}><option value="retain_as_unreviewed_context">Retain as unreviewed context</option><option value="exclude_from_context">Exclude from this context</option></select></label>
 <label>Reason<select disabled={!!pending||choice==="retain_as_unreviewed_context"} value={reason} onChange={e=>setReason(e.target.value)}>{(choice==="retain_as_unreviewed_context"?["unreviewed_context_only"]:["needs_source_review","not_helpful_to_this_investigation","temporal_fit_uncertain","geographic_fit_uncertain"]).map(r=><option key={r} value={r}>{r}</option>)}</select></label>
 <button type="button" disabled={!canSet} onClick={()=>record("set")}>Record context disposition</button><button type="button" disabled={!writable||!visible?.sequence} onClick={()=>record("clear")}>Clear context disposition</button>
 {pending&&<button type="button" onClick={()=>run(pending)}>Retry identical disposition operation</button>}
 {visible?.sequence===50&&<p>Disposition history reached its bounded limit. No further mutation is available.</p>}
 </fieldset>{pending&&<><p>Unconfirmed operation {pending.operationId}. Its outcome is unknown until read back.</p><button type="button" onClick={()=>{generation.current.token++;onPending(undefined);setValue(undefined);setLoaded("");setFailed(false);setBusy(false);}}>Stop disposition retry; keep reference ID</button></>}
 <p>Stopping a retry does not undo a server write. Inspect the reference again to see its recorded state.</p><ContextDispositionView value={visible} busy={busy} failed={failed}/></div>;
}
