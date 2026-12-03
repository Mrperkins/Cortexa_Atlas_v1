import React,{useState} from "react";
import {useQuery} from "@tanstack/react-query";
import {apiRequest} from "../../lib/queryClient";
import {publicJobOverviewSchema,publicJobControls,publicRecoveryAllowed,type PublicJobInput,type PublicJobOverview} from "../../../../shared/public-source-jobs.ts";
export function PublicSourceJobsView({data,busy,failed}:{data?:PublicJobOverview,busy:boolean,failed:boolean}){
 const current=!busy&&!failed?data:undefined;
 return <section aria-label="Public source probe jobs"><h4>Public source probe jobs</h4><p>NWS Texas alert metadata adapter. Public alerts are reports; proximity is not patient exposure. No clinical publication or patient link.</p>
 {failed?<p role="alert">Probe state unavailable. Prior counts are hidden.</p>:!current?<p role="status">Loading probe state…</p>:<>
 <p>Admission: {current.admission.replaceAll("_"," ")}. Server configuration references external review evidence; this panel cannot grant approval.</p>
 <p>Message identity: {current.messageIdentityPolicy??"retained or unavailable"}. Sender, identifier and full original sent timestamp distinguish reports; matching identifiers alone do not establish duplicates.</p>
 <p>Current parser: {current.parserVersion}. Checkpoint compatibility: {current.checkpointCompatibility??"unavailable"}. Retained parser history requires retirement and renewed external admission before current dispatch.</p>
 <p>Last-attempt state: {current.sourceHealth.replaceAll("_"," ")}. This is not continuous source-health certification.</p>
 {current.state?<p>Job version {current.state.version}; {current.state.status.replaceAll("_"," ")}; attempt {current.state.attempt} of 3; due {current.state.nextAttemptAt}. {current.state.leaseExpiresAt&&<>Lease expires {current.state.leaseExpiresAt}.</>}</p>:<p>No available admitted job.</p>}
 {current.recovery&&<p>Recovery metadata only: parser {current.recovery.checkpointParserVersion??"unavailable"}; version {current.recovery.version}; {current.recovery.status.replaceAll("_"," ")}; dispatch not before {current.recovery.nextAttemptAt}. Prior source counts and checkpoint contents are withheld when admission changes. Active leases must expire before retirement.</p>}
 {current.lastControl&&<p>Operator control receipt {current.lastControl.id}; {current.lastControl.result.reason.replaceAll("_"," ")}; {current.lastControl.completedAt}. Prior job retired, checkpoint cleared, dispatch deadline preserved. This control made no network request and grants no source rights.</p>}
 {current.lastReceipt&&<div><p>Receipt {current.lastReceipt.id}; {current.lastReceipt.transport.replaceAll("_"," ")}; {current.lastReceipt.completedAt}.</p><p>Received {current.lastReceipt.result.received}; accepted metadata {current.lastReceipt.result.accepted}; rejected {current.lastReceipt.result.rejected}; duplicates {current.lastReceipt.result.duplicates}. {current.lastReceipt.result.outcome.replaceAll("_"," ")}. Empty alerts do not mean zero hazards.</p><p>Raw snapshot hash: {current.lastReceipt.result.rawSnapshotHash??current.lastReceipt.result.checkpoint?.rawHash??"no new body hash"}. Parser: {current.parserVersion}. Source independence unassessed; publication lag and full coverage remain unverified.</p></div>}
 {current.lineage&&<div aria-label="Reported message lineage"><h5>Reported message lineage</h5>{current.lineage.state==="history_limit"?<p>Lineage unavailable: bounded history limit exceeded. No ancestry or cancellation inferred.</p>:<><p>{current.lineage.receiptsExamined} receipts inspected; {current.lineage.messageVersionsExamined} unique message versions. {current.lineage.edges.filter(e=>e.resolution==="resolved").length} resolved references; {current.lineage.edges.filter(e=>e.resolution!=="resolved").length} unresolved references.</p><ul>{current.lineage.edges.slice(0,50).map((e,i)=><li key={i}>{e.sourceTransport.replaceAll("_"," ")}: {e.messageType} {e.sourceIdentifier} ({e.sourceSender}; {e.sourceSent}) → {e.target.identifier} ({e.target.sender}; {e.target.sent}): {e.resolution.replaceAll("_"," ")}{e.targetReceiptId&&<>; target {e.targetTransport?.replaceAll("_"," ")} receipt {e.targetReceiptId}, record hash {e.targetRecordHash}</>}.</li>)}</ul>{current.lineage.edges.length>50&&<p>First 50 reference edges shown; inspect the API for the bounded remainder.</p>}</>}<p>Historical metadata under current admission only. Resolved means an exact identity match, not a current warning or validated correction. Missing ancestry is unknown. Snapshot omission is not cancellation. No corrections applied, patient link or clinical publication; source independence unassessed.</p></div>}
 <p>Retirement records an immutable operator control and fences the old owner. Requeue still requires the preserved deadline and current external admission.</p>
 <p>Reclaim requires both lease expiry and the persisted dispatch deadline. Reload after the deadline to refresh eligibility; lease expiry alone does not permit another request.</p>
 <p>Public records imported: 0. Raw publisher content retained: no. Clinical use: disabled.</p></>}
 </section>;
}
export function PublicSourceJobsPanel({enabled}:{enabled:boolean}){
 const endpoint="/api/v1/command/public-source-jobs",[instance]=useState(()=>crypto.randomUUID()),[writing,setWriting]=useState(false),[failed,setFailed]=useState(false),[pending,setPending]=useState<PublicJobInput|null>(null);
 const query=useQuery({queryKey:[endpoint,instance],enabled,retry:false,gcTime:0,staleTime:0,refetchOnMount:"always",queryFn:async()=>publicJobOverviewSchema.parse(await(await apiRequest("GET",endpoint)).json())});
 const busy=writing||query.isFetching,error=failed||query.isError,current=!busy&&!error?query.data:undefined;
 async function send(input:NonNullable<typeof pending>){setPending(input);setWriting(true);setFailed(false);try{await apiRequest("POST",endpoint,input);await query.refetch({throwOnError:true});setPending(null);}catch{setFailed(true);}finally{setWriting(false);}}
 if(!enabled)return null;
 const state=current?.state,controls=publicJobControls(current),disabled=busy||error||!!pending;
 const request=(operation:"enqueue"|"run")=>({operation,expectedVersion:state?.version??0,requestKey:"public-probe-"+crypto.randomUUID()});
 return <section><PublicSourceJobsView data={query.data} busy={busy} failed={error}/>
 <button disabled={disabled||!controls.enqueue} onClick={()=>send(request("enqueue"))}>Queue admitted metadata probe</button>
 <button disabled={disabled||!controls.run} onClick={()=>send(request("run"))}>Run or reclaim due probe</button>
 {current?.recovery&&<button disabled={disabled||!publicRecoveryAllowed(current)} onClick={()=>send({operation:"retire",reason:current.recovery!.reason,expectedVersion:current.recovery!.version,requestKey:"public-probe-"+crypto.randomUUID()})}>Retire obsolete or failed job</button>}
 {pending&&<button disabled={busy} onClick={()=>send(pending)}>Retry identical probe request</button>}
 <button disabled={busy} onClick={()=>{setFailed(false);setPending(null);query.refetch();}}>Reload probe state</button></section>;
}
