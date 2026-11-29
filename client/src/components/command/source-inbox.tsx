import {SourceWorldPanel} from "./source-world";
import React,{useState} from "react";
import {useQuery} from "@tanstack/react-query";
import {apiRequest} from "../../lib/queryClient";
import {sourceInboxOverviewSchema,type SourceInboxOverview} from "../../../../shared/source-inbox.ts";
export function SourceInboxView({data,failed,busy}:{data?:SourceInboxOverview;failed:boolean;busy:boolean}){
 const visible=!failed&&!busy?data:undefined;
 return <section aria-label="Versioned source fixture inbox"><h4>Versioned source fixture inbox</h4><p>Metadata only; raw content is not retained. Fixture lineage does not establish rights, independent sources, patient exposure or clinical evidence.</p>
 {failed?<p role="alert">Inbox unavailable; old results hidden.</p>:!visible?<p role="status">Loading inbox…</p>:<><p>{visible.counts.receipts} receipts; {visible.counts.duplicates} duplicate versions; {visible.counts.conflicts} conflicts; {visible.counts.rejected} rejected rows. Public imports: 0.</p><p>Current fixture fit: {visible.currentFixtureFit?"matching unreviewed declaration":"unavailable"}. {visible.reasons.join(", ")}</p>
 <ul>{visible.records.map(r=><li key={r.externalId+":"+r.recordVersion}>{r.externalId} version {r.recordVersion}: {r.status.replaceAll("_"," ")} · {r.reason??"unreviewed metadata"}. {r.status==="current_unreviewed"&&visible.currentFixtureFit&&<span>Fixture value: {r.normalized.value} {r.normalized.unit}.</span>} <details><summary>Receipt and correction lineage</summary><p>Receipt {r.receiptEventId}; inbox {r.inboxEventId}; declaration {r.declarationEventId}; raw hash {r.rawSnapshotHash}; supersedes {r.normalized.supersedesVersion??"none"}; published {r.normalized.publishedAt}. Historical values are not current evidence.</p></details></li>)}</ul></>}
 </section>;
}
export function SourceInboxPanel({sourceId}:{sourceId:string}){
 const[instance]=useState(()=>crypto.randomUUID()),endpoint="/api/v1/command/source-inbox";
 const query=useQuery({queryKey:[endpoint,sourceId,instance],retry:false,gcTime:0,staleTime:0,refetchOnMount:"always",queryFn:async()=>sourceInboxOverviewSchema.parse(await(await apiRequest("GET",endpoint+"?"+new URLSearchParams({sourceId}))).json())});
 return <section><SourceInboxView data={query.data} failed={query.isError} busy={query.isFetching}/><button disabled={query.isFetching} onClick={()=>query.refetch()}>Reload source inbox</button>{query.data&&!query.isError&&!query.isFetching&&<SourceWorldPanel key={sourceId+":"+query.data.lastSequence} sourceId={sourceId} inboxSequence={query.data.lastSequence}/>}</section>;
}
