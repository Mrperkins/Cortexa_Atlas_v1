import React,{useState,useEffect,useRef} from "react";
import {apiRequest} from "@/lib/queryClient";
import {casePresentationSchema,type CasePresentation} from "../../../../shared/investigation-case-presentation.ts";
export function CasePresentationView({value,busy,failed}:{value?:CasePresentation,busy:boolean,failed:boolean}){
 const v=!busy&&!failed?value:undefined,h=v?.case.history,n=v?.inventory;
 return <section aria-label="Reported case presentation"><h4>Reported case presentation</h4><p>Reported findings and history, not confirmed facts or hypothesis support. Missing is not absent. Different reported states may reflect different dates or sources; exact labels are not clinical synonyms.</p>
 {failed?<p role="alert">Reported presentation unavailable. Prior content hidden.</p>:busy?<p role="status">Checking linked case and current history…</p>:v?<><p>Case version {v.case.projectionVersion}; event {v.case.sourceEventId}; checked {v.evaluatedAt}.</p>{h&&n?<>
 <p>Onset age: {h.onsetAge.precision} {h.onsetAge.value===null?"unknown":h.onsetAge.value} {h.onsetAge.unit??"unit unknown"}.</p>
 <p>{n.findings.present} reported present; {n.findings.absent} reported absent; {n.findings.unknown} explicitly unknown. {n.findings.unknownOnset} finding onsets unknown. {n.onsetAgeRecorded?"Onset age recorded":"Onset age not recorded"}.</p>
 {!h.findings.length&&<p>No findings recorded. This is not a negative clinical examination.</p>}
 <ul>{h.findings.map(f=><li key={f.id}>{f.label}: reported {f.state}; onset {f.onset.precision} {f.onset.value??"unknown"}; source {f.report.sourceRef} ({f.report.kind}). Original report: {f.report.originalText}</li>)}</ul>
 <p>Exact-label variations: {n.mixedLabels.length}. These do not establish a contradiction or independent corroboration.</p><ul>{n.mixedLabels.map(g=><li key={g.label}>{g.label}: {g.states.join(", ")}; report IDs {g.ids.join(", ")}; {g.onsetVariants} recorded onset variants.</li>)}</ul>
 <p>{n.investigations.measured} investigations reported measured; {n.investigations.unknown} unknown; {n.investigations.notPerformed} not performed. Zero values remain zero.</p>
 <ul>{h.investigations.map(i=><li key={i.id}>{i.label}: {i.state}; value {i.value===null?"unknown":i.value} {i.unit??"unit unknown"}; at {i.at.precision} {i.at.value??"unknown"}; source {i.report.sourceRef}. Original report: {i.report.originalText}</li>)}</ul>
 <ul>{h.episodes.map(e=><li key={e.id}>{e.label} ({e.kind}); {e.start.precision} {e.start.value??"unknown"} to {e.end.precision} {e.end.value??"unknown"}; place {e.placeRef??"not recorded"}; route {e.route??"not recorded"}; source {e.report.sourceRef}. Original report: {e.report.originalText}</li>)}</ul>
 <ul>{n.episodes.map(e=><li key={e.kind}>{e.kind.replaceAll("_"," ")}: {e.recorded} episodes recorded{e.recorded===0?"; not recorded, not absent":""}.</li>)}</ul>
 </>:<p>Structured history {v.case.availability.replaceAll("_"," ")}. No empty or negative inventory is inferred.</p>}<p>Regional observations are inspected separately. Source withdrawal does not rewrite these original reports; geography cannot exclude a rare, inherited or imported condition. Clinical use, patient linking and outcome credit remain unavailable.</p></>:<p>No reported presentation inspected.</p>}</section>;
}
export function CasePresentationPanel({enabled,query}:{enabled:boolean,query:{investigationId:string,investigationEventId:string,investigationSequence:number,caseId:string}}){
 const[value,setValue]=useState<CasePresentation>(),[busy,setBusy]=useState(false),[failed,setFailed]=useState(false),[loaded,setLoaded]=useState("");const key=JSON.stringify({query,enabled}),generation=useRef({token:0,key});generation.current.key=key;
 useEffect(()=>{generation.current.token++;setValue(undefined);setBusy(false);setFailed(false);setLoaded("");return()=>{generation.current.token++;};},[key]);
 const inspect=async()=>{if(!enabled)return;const token=++generation.current.token,requestKey=key;setValue(undefined);setLoaded("");setFailed(false);setBusy(true);const live=()=>token===generation.current.token&&requestKey===generation.current.key;
 try{const{investigationId,...params}=query,result=casePresentationSchema.parse(await(await apiRequest("GET","/api/v1/command/workspaces/investigations/"+encodeURIComponent(investigationId)+"/case-presentation?"+new URLSearchParams(Object.entries(params).map(([k,v])=>[k,String(v)])))).json());if(Object.entries(query).some(([k,v])=>result.query[k as keyof typeof result.query]!==v))throw Error("case_presentation_response_mismatch");if(live()){setValue(result);setLoaded(requestKey);}}
 catch{if(live()){setValue(undefined);setFailed(true);}}finally{if(live())setBusy(false);}};
 if(!enabled)return null;return <div><button type="button" disabled={busy||!query.caseId||!query.investigationEventId||query.investigationSequence<1} onClick={inspect}>Inspect reported presentation</button><CasePresentationView value={loaded===key?value:undefined} busy={busy} failed={failed}/></div>;
}
