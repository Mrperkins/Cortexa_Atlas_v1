import React,{useEffect,useRef,useState} from "react";
import {apiRequest} from "../../lib/queryClient";
import type {CaseHistoryOverview} from "../../../../shared/case-history.ts";
import {caseHistoryRevisionSchema} from "../../../../shared/case-history-revisions.ts";
import {structuredCaseHistorySchema} from "../../../../shared/case-history.ts";
import {CaseHistoryForm} from "./case-history-form.tsx";
// Deliberately synthetic administration only; this is no patient intake/editor.
export function CaseHistoryRevisionEditor({data,enabled}:{data:CaseHistoryOverview,enabled:boolean}){
 const[text,setText]=useState(JSON.stringify(data.history,null,2)),[reason,setReason]=useState(""),[pending,setPending]=useState<ReturnType<typeof caseHistoryRevisionSchema.parse>|null>(null),[status,setStatus]=useState<"idle"|"busy"|"failed"|"accepted">("idle"),generation=useRef(0);
 const[mode,setMode]=useState<"form"|"json">("form");
 const[formInitial,setFormInitial]=useState(data.history);
 useEffect(()=>{generation.current++;setText(JSON.stringify(data.history,null,2));setReason("");setPending(null);setStatus("idle");setMode("form");setFormInitial(data.history);return()=>{generation.current++;};},[data.caseId,data.sourceEventId,enabled]);
 async function save(){const version=++generation.current;setStatus("busy");try{
  const request=pending??caseHistoryRevisionSchema.parse({caseId:data.caseId,prior:{sequence:data.projectionVersion,eventId:data.sourceEventId,historyHash:data.historyHash},history:JSON.parse(text),reason,idempotencyKey:"case-history-revision-"+crypto.randomUUID()});
  setPending(request);const result=await(await apiRequest("POST","/api/v1/command/case-history/revisions",request)).json();
  if(result.projectionStatus!=="pending"||result.event?.streamId!=="case:"+request.caseId||result.event?.streamSequence!==request.prior.sequence+1)throw Error("case_history_revision_response_mismatch");
  if(version===generation.current)setStatus("accepted");
 }catch{if(version===generation.current)setStatus("failed");}}
 if(!enabled||data.availability!=="available"||!data.historyHash)return null;
 const toggle=()=>{if(mode==="form"){setMode("json");return;}try{const value=structuredCaseHistorySchema.parse(JSON.parse(text));setFormInitial(value);setMode("form");}catch{setStatus("failed");}};
 const locked=status==="busy"||status==="accepted"||!!pending;
 return <section aria-label="Correct synthetic history"><h5>Correct synthetic history</h5><p>Creates a new immutable history version pinned to event {data.sourceEventId}, sequence {data.projectionVersion}. Original reports and other capsule fields remain stored. No clinical confirmation is implied.</p><fieldset disabled={locked}>
 {mode==="form"&&formInitial?<CaseHistoryForm initial={formInitial} disabled={locked} onChange={v=>setText(JSON.stringify(v,null,2))}/>:mode==="form"?<p role="alert">Form cannot open an invalid draft. Use JSON to correct it or reload the recorded history.</p>:<label>Structured history JSON<textarea value={text} onChange={e=>setText(e.target.value)}/></label>}
 <label>Correction reason<input value={reason} onChange={e=>setReason(e.target.value)}/></label></fieldset><button disabled={status==="busy"||status==="accepted"} onClick={save}>{pending?"Retry identical correction":"Append history correction"}</button><button type="button" disabled={locked} onClick={toggle}>{mode==="form"?"Use JSON editor":"Use structured form"}</button>{status==="failed"&&<p role="alert">Correction unavailable or conflicting. Reload before a new edit. An uncertain retry keeps the identical body and key.</p>}{status==="accepted"&&<p role="status">Correction event accepted; projection pending. Reload structured history to inspect the projected version.</p>}</section>;
}
