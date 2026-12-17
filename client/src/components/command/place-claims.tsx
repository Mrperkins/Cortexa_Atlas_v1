import React,{useState} from "react";
import {useQuery} from "@tanstack/react-query";
import {apiRequest} from "../../lib/queryClient";
import {claimScenarioSchema,parsePlaceClaimResponse,type PlaceClaimPreview} from "../../../../shared/place-claims.ts";

export function PlaceClaimView({data,failed,busy}:{data?:PlaceClaimPreview;failed:boolean;busy:boolean}){
 const visible=!failed&&!busy?data:undefined;
 return <section aria-label="Synthetic claim support"><h5>Synthetic claim support</h5><p>Policy exercise using server-authored fixture text. Actual publisher spans and clinical entailment remain unavailable.</p>
 {failed?<p role="alert">Claim inspection unavailable; old evidence hidden. Reload the Place draft after a conflict.</p>:busy?<p role="status">Checking claim support…</p>:!visible?<p>No claim preview requested.</p>:<><p>Current fixture fit: {String(visible.currentFixtureFit)}. Clinical and patient use blocked.</p>
 <ul>{visible.rows.map(r=><li key={r.recordId}><strong>{r.state}</strong>: {r.claim.parameter}, {r.claim.value??"unknown"} {r.claim.unit??"unit unknown"}. {r.reasons.join(", ")}
 {r.document&&r.span?<details><summary>Inspect synthetic span</summary><p>Document {r.document.documentHash}; {r.document.hashMethod}. Source raw snapshot {r.sourcePin.rawSnapshotHash}; these are distinct hashes.</p><p>Version {r.sourcePin.recordVersion}; offset {r.span.start}–{r.span.end} ({r.span.offsetUnit}).</p><pre>{r.span.quote}</pre></details>:<p>Content unavailable or not permitted.</p>}</li>)}</ul>
 {!visible.rows.length?<p>No current eligible Place cards; no stale claim support returned.</p>:null}<ul>{visible.limitations.map(s=><li key={s}>{s}</li>)}</ul></>}
 </section>;
}

export function PlaceClaimPanel({pin}:{pin:{regionId:string;use:"regional_briefing"|"case_context";eventId:string;sequence:number;resultHash:string}}){
 const[scenario,setScenario]=useState<ReturnType<typeof claimScenarioSchema.parse>>("exact"),[enabled,setEnabled]=useState(false);
 const endpoint="/api/v1/command/place-drafts/claim-preview",query=useQuery({queryKey:[endpoint,pin,scenario],enabled,retry:false,gcTime:0,staleTime:0,refetchOnMount:"always",queryFn:async()=>parsePlaceClaimResponse(await(await apiRequest("GET",endpoint+"?"+new URLSearchParams({...pin,sequence:String(pin.sequence),scenario}))).json(),{...pin,scenario})});
 return <><label>Synthetic claim scenario <select value={scenario} onChange={e=>{setEnabled(false);setScenario(claimScenarioSchema.parse(e.target.value));}}>{claimScenarioSchema.options.map(s=><option key={s} value={s}>{s.replaceAll("_"," ")}</option>)}</select></label><button type="button" disabled={query.isFetching} onClick={()=>{if(enabled)void query.refetch();else setEnabled(true);}}>Inspect synthetic claim support</button><PlaceClaimView data={enabled?query.data:undefined} failed={enabled&&query.isError} busy={enabled&&query.isFetching}/></>;
}
