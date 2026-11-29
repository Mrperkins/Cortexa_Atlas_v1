import {SourceWorldReferencePanel} from "./source-world-references";
import React,{useState} from "react";
import {useQuery} from "@tanstack/react-query";
import {apiRequest} from "../../lib/queryClient";
import type {SourceWorldQuery} from "../../../../shared/source-world.ts";
import {sourceWorldSnapshotOverviewSchema,type SourceWorldSnapshotOverview,type SourceWorldSnapshotInput} from "../../../../shared/source-world-snapshots.ts";
export function SourceWorldSnapshotsView({data,failed,busy}:{data?:SourceWorldSnapshotOverview;failed:boolean;busy:boolean}){
 const visible=!failed&&!busy?data:undefined;
 return <section aria-label="Saved source-world snapshots"><h4>Saved source-world snapshots</h4><p>Immutable synthetic history is separate from current source fit. No rights or clinical use is approved.</p>
 {failed?<p role="alert">Snapshot history unavailable; old values hidden. Reload the source inbox and inspect a fresh view after a version conflict.</p>:!visible?<p role="status">Loading snapshot state…</p>:<><p>Checked {visible.evaluatedAt}. Current fixture fit: {visible.currentFixtureFit?"matching saved source bindings":"unavailable"}. {visible.reasons.join(", ")}. Public imports: 0.</p>
 {!visible.latestSnapshot?<p>No snapshot saved.</p>:<p>Latest snapshot {visible.latestSnapshot.sequence}: {visible.latestSnapshot.view.query.regionId} / {visible.latestSnapshot.view.query.use}; window {visible.latestSnapshot.view.query.windowStart} to {visible.latestSnapshot.view.query.windowEnd}.</p>}
 <ul>{visible.currentRows.map(r=><li key={r.record.id}>{r.pin.externalId} version {r.pin.recordVersion}: {r.record.kind==="environmental_observation"&&<span>Saved fixture value: {r.record.payload.quantity.value} {r.record.payload.quantity.unit}.</span>} Receipt {r.pin.receiptEventId}; declaration {r.pin.declarationEventId}; inbox {r.pin.inboxSequence}. Unverified and nonclinical.</li>)}</ul>
 <details><summary>Immutable snapshot history</summary><ul>{visible.history.map(v=><li key={v.eventId}>{v.sequence}: {v.eventId}; {v.recordedAt}; source inbox {v.inboxSequence}; saved rows {v.rowCount}; hash {v.resultHash}.</li>)}</ul></details>{visible.historyTruncated&&<p>Latest20 snapshots shown; earlier immutable events remain stored.</p>}</>}
 </section>;
}
export function SourceWorldSnapshotsPanel({query:input}:{query:SourceWorldQuery}){
 const endpoint="/api/v1/command/source-world/snapshots",[instance]=useState(()=>crypto.randomUUID()),[pending,setPending]=useState<SourceWorldSnapshotInput|null>(null),[writing,setWriting]=useState(false),[failed,setFailed]=useState(false);
 const query=useQuery({queryKey:[endpoint,input.sourceId,instance],retry:false,gcTime:0,staleTime:0,refetchOnMount:"always",queryFn:async()=>sourceWorldSnapshotOverviewSchema.parse(await(await apiRequest("GET",endpoint+"?"+new URLSearchParams({sourceId:input.sourceId}))).json())});
 async function save(request:SourceWorldSnapshotInput){setPending(request);setWriting(true);setFailed(false);try{await apiRequest("POST",endpoint,request);setPending(null);await query.refetch({throwOnError:true});}catch{setFailed(true);}finally{setWriting(false);}}
 const busy=writing||query.isFetching,unavailable=failed||query.isError,visible=!busy&&!unavailable?query.data:undefined;
 return <section><SourceWorldSnapshotsView data={query.data} failed={unavailable} busy={busy}/>{visible?.latestSnapshot&&visible.currentRows.map(r=><SourceWorldReferencePanel key={visible.latestSnapshot!.eventId+":"+r.record.id} pin={{sourceId:input.sourceId,eventId:visible.latestSnapshot!.eventId,sequence:visible.latestSnapshot!.sequence,resultHash:visible.latestSnapshot!.resultHash,recordId:r.record.id}}/>)}<button disabled={busy||unavailable||!!pending||!visible?.writeEnabled} onClick={()=>save({query:input,expectedSequence:visible?.latestSnapshot?.sequence??0,idempotencyKey:"source-world-snapshot-"+crypto.randomUUID()})}>Save source-world fixture snapshot</button>{pending&&<button disabled={busy} onClick={()=>save(pending)}>Retry identical snapshot request</button>}<button disabled={busy} onClick={()=>{setPending(null);setFailed(false);query.refetch();}}>Reload snapshots</button></section>;
}
