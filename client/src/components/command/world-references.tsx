import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "../../lib/queryClient";
import { worldReferenceAuditSchema, type WorldReferenceAudit } from "../../../../shared/world-references.ts";

export function WorldReferenceView({data,failed,busy}:{data?:WorldReferenceAudit;failed:boolean;busy:boolean}){
  const visible=!failed&&!busy?data:undefined;
  return <section aria-label="World reference audit" style={{overflowWrap:"anywhere"}}>
    <h4>World reference audit</h4>
    <p>An object ID match does not authorize evidence, resolve geography or confirm an exposure. Source admission and clinical use: blocked.</p>
    {failed?<p role="alert">Reference audit unavailable or snapshot changed. Reload the draft ledger; no previous audit is shown.</p>:!visible?<p role="status">Loading pinned reference audit…</p>:<>
      <p>Snapshot version {visible.snapshot.sequence}: {visible.snapshot.eventId}. Evaluated {visible.evaluatedAt}.</p>
      <p>{visible.edges.filter(e=>e.state==="snapshot_match").length} structural snapshot matches; {visible.edges.filter(e=>e.state==="registry_match_unversioned").length} unversioned registry matches. References remain incompletely resolved.</p>
      <details><summary>Inspect reference evidence and gaps</summary><ul>{visible.edges.map((edge,i)=><li key={i}>
        {edge.fromId} → {edge.relation.replaceAll("_"," ")} → {edge.targetId??"unknown"}: {edge.state.replaceAll("_"," ")}
        <div>{edge.reasons.map(r=>r.replaceAll("_"," ")).join("; ")}</div>
        {edge.declarationPin&&<div>Unreviewed declaration version {edge.declarationPin.sequence}: {edge.declarationPin.eventId}. This does not authorize source use.</div>}
        {edge.targetVersion&&<div>Bound to snapshot {edge.targetVersion.sequence}, source version {edge.targetVersion.sourceVersion}, raw hash {edge.targetVersion.rawSnapshotHash}.</div>}
      </li>)}</ul></details>
      {visible.limitations.map(s=><p key={s}>{s}</p>)}
    </>}
  </section>;
}
export function WorldReferencePanel({eventId,sequence}:{eventId:string;sequence:number}){
  const [instance]=useState(()=>crypto.randomUUID());
  const endpoint="/api/v1/command/world-drafts/references";
  const query=useQuery({queryKey:[endpoint,eventId,sequence,instance],gcTime:0,staleTime:0,retry:false,refetchOnMount:"always",queryFn:async()=>{
    const params=new URLSearchParams({eventId,sequence:String(sequence)});
    const audit=worldReferenceAuditSchema.parse(await(await apiRequest("GET",`${endpoint}?${params}`)).json());
    if(audit.snapshot.eventId!==eventId||audit.snapshot.sequence!==sequence)throw Error("world_reference_snapshot_conflict");
    return audit;
  }});
  return <WorldReferenceView data={query.data} failed={query.isError} busy={query.isFetching}/>;
}
