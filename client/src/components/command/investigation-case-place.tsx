import {CasePresentationPanel} from "./investigation-case-presentation";
import {InvestigationContextReferences,type ContextReferenceOperation} from "./investigation-context-references";
import React,{useEffect,useRef,useState} from "react";
import {apiRequest} from "@/lib/queryClient";
import {investigationCasePlaceSchema,type InvestigationCasePlace} from "../../../../shared/investigation-case-place.ts";
import {CasePlaceObservationView} from "./case-place-context";

export function InvestigationCasePlaceView({data,busy,failed}:{data?:InvestigationCasePlace,busy:boolean,failed:boolean}){
 const value=!busy&&!failed?data:undefined;
 return <section aria-label="Investigation case and Place context"><h4>Linked case and Place context</h4>
  <p>Inspect your saved joint observation for an explicitly linked synthetic case. This is unreviewed context; inspection does not attach evidence, support a hypothesis, establish exposure or award outcome credit.</p>
  {failed?<p role="alert">Investigation context unavailable. Prior content hidden.</p>:busy?<p role="status">Checking investigation, case and source eligibility…</p>:value?<>
   <p>Investigation {value.query.investigationId}; current event {value.query.investigationEventId}, version {value.query.investigationSequence}; opening {value.openingEventId}; case link {value.caseLinkId}; eligibility checked {value.evaluatedAt}.</p>
   <CasePlaceObservationView data={value.observation} busy={false} failed={false}/>
  </>:<p>No linked context inspected.</p>}
 </section>;
}
export function InvestigationCasePlacePanel({enabled,investigationId,investigationEventId,investigationSequence,caseIds,referenceOperation,onReferenceOperation}:{enabled:boolean,investigationId:string,investigationEventId?:string,investigationSequence?:number,caseIds:string[],referenceOperation?:ContextReferenceOperation,onReferenceOperation?:(v:ContextReferenceOperation)=>void}){
 const [caseId,setCaseId]=useState(caseIds[0]??""),[receiptId,setReceiptId]=useState(""),[data,setData]=useState<InvestigationCasePlace>(),[busy,setBusy]=useState(false),[failed,setFailed]=useState(false),[loadedKey,setLoadedKey]=useState("");
 const generation=useRef(0),pins=JSON.stringify({investigationId,investigationEventId,investigationSequence,caseIds}),key=JSON.stringify({pins,caseId,receiptId});
 useEffect(()=>{generation.current++;setCaseId(caseIds[0]??"");setReceiptId("");setData(undefined);setFailed(false);setBusy(false);setLoadedKey("");return()=>{generation.current++;};},[pins,enabled]);
 const inspect=async()=>{
  const requestKey=key,token=++generation.current;setData(undefined);setLoadedKey("");setFailed(false);setBusy(true);
  try{
   const query={investigationId,investigationEventId,investigationSequence,caseId,snapshotId:receiptId};
   const response=await apiRequest("GET","/api/v1/command/workspaces/investigations/"+encodeURIComponent(investigationId)+"/case-place-context?"+new URLSearchParams({investigationEventId:investigationEventId??"",investigationSequence:String(investigationSequence),caseId,snapshotId:receiptId}));
   const parsed=investigationCasePlaceSchema.parse(await response.json());if(Object.entries(query).some(([k,v])=>parsed.query[k as keyof typeof parsed.query]!==v))throw Error("investigation_context_response_mismatch");
   if(token===generation.current){setData(parsed);setLoadedKey(requestKey);}
  }catch{if(token===generation.current){setData(undefined);setFailed(true);}}
  finally{if(token===generation.current)setBusy(false);}
 };
 if(!enabled)return null;
 const ready=caseIds.includes(caseId)&&!!receiptId&&!!investigationEventId&&Number.isSafeInteger(investigationSequence);
 const change=(update:()=>void)=>{generation.current++;update();setData(undefined);setLoadedKey("");setFailed(false);setBusy(false);};
 return <div><fieldset disabled={busy}><legend>Inspect linked case context</legend>
  <label>Linked case<select value={caseId} onChange={e=>change(()=>setCaseId(e.target.value))}>{caseIds.map(id=><option key={id} value={id}>{id}</option>)}</select></label>
  <label>Your joint observation receipt ID<input value={receiptId} onChange={e=>change(()=>setReceiptId(e.target.value))}/></label>
  <button type="button" disabled={!ready} onClick={inspect}>Inspect case and Place observation</button>
  {!caseIds.length&&<p>No explicitly linked case is available in this investigation.</p>}
 </fieldset><CasePresentationPanel enabled={enabled&&caseIds.includes(caseId)} query={{investigationId,investigationEventId:investigationEventId??"",investigationSequence:investigationSequence??0,caseId}}/><InvestigationCasePlaceView data={loadedKey===key?data:undefined} busy={busy} failed={failed}/>{referenceOperation&&onReferenceOperation&&<InvestigationContextReferences enabled={enabled} investigationId={investigationId} investigationEventId={investigationEventId} investigationSequence={investigationSequence} caseIds={caseIds} current={!busy&&!failed&&loadedKey===key?data:undefined} operation={referenceOperation} onOperation={onReferenceOperation}/>}</div>;
}
