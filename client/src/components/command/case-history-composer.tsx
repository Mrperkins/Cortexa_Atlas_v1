import React,{useEffect,useRef,useState} from "react";
import {apiRequest} from "../../lib/queryClient";
import {CaseHistoryForm} from "./case-history-form.tsx";
import {emptyReportedHistory,syntheticCaseAuthoringSchema,assertCaseAuthoringAccepted,type SyntheticCaseAuthoringRequest} from "../../../../shared/case-history-authoring.ts";
export function CaseHistoryComposer({enabled,onAccepted}:{enabled:boolean,onAccepted:(caseId:string)=>void}){
 const[title,setTitle]=useState(""),[question,setQuestion]=useState(""),[story,setStory]=useState(""),[history,setHistory]=useState<unknown>(emptyReportedHistory),[pending,setPending]=useState<SyntheticCaseAuthoringRequest|null>(null),[status,setStatus]=useState<"idle"|"invalid"|"busy"|"uncertain"|"accepted">("idle");
 const generation=useRef({token:0,enabled});generation.current.enabled=enabled;
 useEffect(()=>{generation.current.token++;if(!enabled){setPending(null);setStatus("idle");setTitle("");setQuestion("");setStory("");setHistory(emptyReportedHistory());}return()=>{generation.current.token++;};},[enabled]);
 const locked=status==="busy"||status==="accepted"||!!pending;
 const save=async()=>{if(!enabled||status==="busy"||status==="accepted")return;const token=++generation.current.token,live=()=>token===generation.current.token&&generation.current.enabled;let request:SyntheticCaseAuthoringRequest;
  try{request=pending??syntheticCaseAuthoringSchema.parse({caseId:"SYN-AUTHORED-"+crypto.randomUUID(),idempotencyKey:"case-authoring-"+crypto.randomUUID(),subjectType:"deidentified_subject",title,unresolvedQuestion:question,capsule:{patientStory:story,structuredHistory:history},verification:"unverified"});}catch{if(live())setStatus("invalid");return;}
  setPending(request);setStatus("busy");try{const response=await apiRequest("POST","/api/v1/command/cases",request);if(response.status!==202)throw Error("case_authoring_response_status");assertCaseAuthoringAccepted(await response.json(),request.caseId);if(live()){setStatus("accepted");onAccepted(request.caseId);}}catch{if(live())setStatus("uncertain");}
 };
 if(!enabled)return null;
 return <section aria-label="Author a synthetic reported case"><h4>Author a synthetic reported case</h4><p>Invented synthetic deidentified content only. Do not enter real patient information. Start with no findings or lifetime episodes; missing entries are not negative findings. Reports remain unverified and do not establish a diagnosis, source authority or exposure.</p>
 <fieldset disabled={locked}><label>Synthetic case title<input value={title} onChange={e=>setTitle(e.target.value)}/></label><label>Unresolved question<textarea value={question} onChange={e=>setQuestion(e.target.value)}/></label><label>Synthetic narrative<textarea value={story} onChange={e=>setStory(e.target.value)}/></label></fieldset>
 <CaseHistoryForm purpose="creation" initial={emptyReportedHistory()} disabled={locked} onChange={v=>{if(!locked)setHistory(v);}}/>
 <button type="button" disabled={status==="busy"||status==="accepted"} onClick={save}>{pending?"Retry identical case creation":"Append synthetic case"}</button>
 {status==="invalid"&&<p role="alert">Draft invalid. Supply a title, question of at least 10 characters and narrative; check each report's label, source, original statement, time precision and measurement state.</p>}
 {(status==="busy"||status==="uncertain")&&pending&&<p>Pending case {pending.caseId}. Editing is frozen; retry keeps the identical case ID, body and request key.</p>}
 {status==="uncertain"&&<p role="alert">Case acceptance unavailable or mismatched. The request may have been accepted; retry identically. No projected case is claimed.</p>}
 {status==="accepted"&&pending&&<p role="status">Case event accepted for {pending.caseId}; projection pending. The case is selected below; load history after projection. Reload this page before authoring another case.</p>}
 </section>;
}
