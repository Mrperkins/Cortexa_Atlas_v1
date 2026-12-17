import {SourceWorldSnapshotsPanel} from "./source-world-snapshots";
import React,{useState} from "react";
import {apiRequest} from "../../lib/queryClient";
import {sourceWorldOverviewSchema,type SourceWorldOverview} from "../../../../shared/source-world.ts";
export function SourceWorldView({data,failed,busy}:{data?:SourceWorldOverview;failed:boolean;busy:boolean}){
 const visible=!failed&&!busy?data:undefined;
 return <section aria-label="Source-derived world fixture"><h4>Source-derived world fixture</h4><p>Saved fixture metadata only. Source rights, geographic boundaries, patient exposure and clinical entailment remain unverified.</p>
 {failed?<p role="alert">Source-derived view unavailable. Reload the source inbox after a version conflict; old values are hidden.</p>:busy?<p role="status">Checking current source versions…</p>:!visible?<p>No source-derived view requested.</p>:<><p>Inbox version {visible.inboxSequence}. Public imports: 0. {visible.reasons.join(", ")}</p>
 <ul>{visible.rows.map(r=><li key={r.record.id}>{r.pin.externalId} version {r.pin.recordVersion}: {r.record.kind==="environmental_observation"&&<span>Fixture value: {r.record.payload.quantity.value} {r.record.payload.quantity.unit}.</span>} <p>Observed, unverified; unavailable as clinical context. {r.fit.reasons.join(", ")}</p><details><summary>Version and correction lineage</summary><p>Inbox {r.pin.inboxEventId}; receipt {r.pin.receiptEventId}/{r.pin.receiptSequence}; declaration {r.pin.declarationEventId}; raw hash {r.pin.rawSnapshotHash}; supersedes {r.record.supersedesId??"none"}. Published {r.record.times.publishedAt}; ingested {r.record.times.ingestedAt}.</p></details></li>)}</ul>
 <ul>{visible.excluded.map(r=><li key={r.externalId+":"+r.recordVersion}>{r.externalId} version {r.recordVersion}: excluded — {r.reasons.join(", ")}</li>)}</ul></>}
 </section>;
}
export function SourceWorldPanel({sourceId,inboxSequence}:{sourceId:string;inboxSequence:number}){
 const[regionId,setRegionId]=useState("SYN-REGION"),[use,setUse]=useState("regional_briefing"),[windowStart,setWindowStart]=useState(()=>new Date(Date.now()-86400000).toISOString()),[windowEnd,setWindowEnd]=useState(()=>new Date().toISOString()),[data,setData]=useState<SourceWorldOverview>(),[busy,setBusy]=useState(false),[failed,setFailed]=useState(false);
 const clear=()=>{setData(undefined);setFailed(false);};
 async function load(){clear();setBusy(true);try{const q=new URLSearchParams({sourceId,inboxSequence:String(inboxSequence),regionId,use,windowStart,windowEnd});setData(sourceWorldOverviewSchema.parse(await(await apiRequest("GET","/api/v1/command/source-world?"+q)).json()));}catch{setFailed(true);}finally{setBusy(false);}}
 return <section><fieldset disabled={busy}><legend>Source-to-world fixture filters</legend><label>Region ID<input value={regionId} onChange={e=>{clear();setRegionId(e.target.value);}}/></label><label>Intended use<select value={use} onChange={e=>{clear();setUse(e.target.value);}}>{["regional_briefing","case_context","research"].map(u=><option key={u}>{u}</option>)}</select></label><label>Window start (ISO)<input value={windowStart} onChange={e=>{clear();setWindowStart(e.target.value);}}/></label><label>Window end (ISO)<input value={windowEnd} onChange={e=>{clear();setWindowEnd(e.target.value);}}/></label><button onClick={load}>Inspect source-derived world fixture</button></fieldset><SourceWorldView data={data} failed={failed} busy={busy}/>{data&&!failed&&!busy&&<SourceWorldSnapshotsPanel key={JSON.stringify(data.query)} query={data.query}/>}</section>;
}
