import React,{useState} from "react";
import {useQuery,useQueryClient} from "@tanstack/react-query";
import {apiRequest} from "../../lib/queryClient";
import {sourceWorkerOverviewSchema,type SourceWorkerOverview,type SourceWorkerInput} from "../../../../shared/source-worker.ts";
import {normalizationScenarios,type SourceNormalizationInput} from "../../../../shared/source-normalization.ts";
export function SourceWorkerView({data,failed,busy}:{data?:SourceWorkerOverview;failed:boolean;busy:boolean}){
 const visible=!failed&&!busy?data:undefined;
 return <section aria-label="Durable source fixture worker"><h4>Durable source fixture worker</h4><p>Fixture steps only. No publisher fetch, operational polling or clinical publication is enabled.</p>
 {failed?<p role="alert">Worker state unavailable; no old results shown. Reload to reconcile ownership or a conflict.</p>:!visible?<p role="status">Loading worker state…</p>:!visible.current?<p>No fixture job queued.</p>:<>
 <p>Version {visible.current.sequence}; {visible.current.state.status.replaceAll("_"," ")}; attempt {visible.current.state.attempt} of 3. Reason: {visible.current.state.reason??"unknown"}.</p>
 {visible.current.state.lease&&<p>Lease owner {visible.current.state.lease.actorId}; fence {visible.current.state.lease.fence}; expires {visible.current.state.lease.expiresAt}. {visible.leaseExpired?"Expired; reclaim required.":"Active lease."}</p>}
 {visible.current.state.nextAttemptAt&&<p>Retry after {visible.current.state.nextAttemptAt}; reload when due.</p>}
 <p>Checkpoint: {visible.current.state.checkpoint?<>receipt {visible.current.state.checkpoint.receiptEventId}, cursor {visible.current.state.checkpoint.receiptSequence}; received {visible.current.state.checkpoint.received}, normalized {visible.current.state.checkpoint.normalized}, rejected {visible.current.state.checkpoint.rejected}</>:"none"}. Public imports: 0.</p>
 <details><summary>Immutable job history</summary><ul>{visible.history.map(v=><li key={v.eventId}>{v.sequence}: {v.state.status} · {v.recordedAt} · {v.stateHash}</li>)}</ul></details>{visible.historyTruncated&&<p>Latest20 transitions shown.</p>}</>}
 </section>;
}
export function SourceWorkerPanel({sourceId,pin}:{sourceId:string;pin?:Omit<SourceNormalizationInput,"scenario">}){
 const queryClient=useQueryClient();
 const endpoint="/api/v1/command/source-worker",[instance]=useState(()=>crypto.randomUUID()),[scenario,setScenario]=useState<SourceNormalizationInput["scenario"]>("valid"),[transport,setTransport]=useState<"fixture"|"fail_once"|"fail_always">("fixture"),[pending,setPending]=useState<SourceWorkerInput|null>(null),[writing,setWriting]=useState(false),[failed,setFailed]=useState(false);
 const query=useQuery({queryKey:[endpoint,sourceId,instance],retry:false,gcTime:0,staleTime:0,refetchOnMount:"always",queryFn:async()=>sourceWorkerOverviewSchema.parse(await(await apiRequest("GET",endpoint+"?"+new URLSearchParams({sourceId}))).json())});
 async function send(input:SourceWorkerInput){setPending(input);setWriting(true);setFailed(false);try{await apiRequest("POST",endpoint,input);setPending(null);await queryClient.invalidateQueries({queryKey:["/api/v1/command/source-inbox"]});await query.refetch({throwOnError:true});}catch{setFailed(true);}finally{setWriting(false);}}
 const busy=writing||query.isFetching,unavailable=failed||query.isError,visible=!busy&&!unavailable?query.data:undefined,state=visible?.current?.state,disabled=busy||unavailable||!!pending||!visible?.writeEnabled;
 const base=()=>({sourceId,expectedSequence:visible?.current?.sequence??0,idempotencyKey:"source-worker-"+crypto.randomUUID()});
 return <section><SourceWorkerView data={query.data} failed={unavailable} busy={busy}/><label>Fixture scenario<select disabled={disabled} value={scenario} onChange={e=>setScenario(e.target.value as typeof scenario)}>{normalizationScenarios.map(s=><option key={s}>{s}</option>)}</select></label><label>Fixture transport<select disabled={disabled} value={transport} onChange={e=>setTransport(e.target.value as typeof transport)}>{["fixture","fail_once","fail_always"].map(s=><option key={s}>{s}</option>)}</select></label>
 <button disabled={disabled||!pin||!!state&&["queued","leased","retry_wait"].includes(state.status)} onClick={()=>{if(pin)send({...base(),operation:"enqueue",target:{...pin,scenario,transport}});}}>Queue fixture job</button>
 <button disabled={disabled||!visible?.readyToClaim} onClick={()=>send({...base(),operation:"claim",leaseSeconds:30})}>Claim or reclaim fixture job</button>
 <button disabled={disabled||state?.status!=="leased"||visible?.leaseExpired} onClick={()=>{if(state?.lease)send({...base(),operation:"run",leaseToken:state.lease.token});}}>Run claimed fixture step</button>
 {pending&&<button disabled={busy} onClick={()=>send(pending)}>Retry identical worker request</button>}<button disabled={busy} onClick={()=>{setPending(null);setFailed(false);query.refetch();}}>Reload worker state</button></section>;
}
