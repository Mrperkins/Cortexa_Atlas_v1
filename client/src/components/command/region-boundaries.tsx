import React,{useState} from "react";
import {useQuery,useMutation} from "@tanstack/react-query";
import {apiRequest} from "../../lib/queryClient";
import {regionBoundaryOverviewSchema,type RegionBoundaryOverview} from "../../../../shared/region-boundaries.ts";
export function RegionBoundaryView({data,failed,busy}:{data?:RegionBoundaryOverview;failed:boolean;busy:boolean}){
 const visible=!failed&&!busy?data:undefined;
 return <section aria-label="Synthetic boundary versions"><h5>Saved synthetic boundary versions</h5><p>Stored shapes are immutable evidence, not approved source authority, containment or patient exposure. Existing Place captures are not retroactively bound to these versions.</p>
 {failed?<p role="alert">Boundary history unavailable; old details hidden.</p>:busy?<p role="status">Checking boundary versions…</p>:!visible?<p>No boundary history available.</p>:<><p>Current shape {visible.currentFingerprint??"unavailable"}; saved binding matches {String(visible.currentBindingMatches)}. {visible.reasons.join(", ")}.</p><ol>{visible.history.map(v=><li key={v.eventId}>Version {v.sequence}: {v.eventId}; fingerprint {v.boundaryHash}; captured {v.capturedAt}; source declaration {v.source}; CRS {v.srid}; {v.geometryType}. Authority unreviewed.</li>)}</ol>{visible.historyTruncated&&<p>Older boundary versions omitted from this bounded view.</p>}</>}
 </section>;
}
export function RegionBoundaryPanel({regionId}:{regionId:string}){
 const endpoint="/api/v1/command/region-boundaries",[attempt,setAttempt]=useState<{regionId:string;expectedFingerprint:string;expectedSequence:number;idempotencyKey:string}|null>(null);
 const query=useQuery({queryKey:[endpoint,regionId],retry:false,gcTime:0,staleTime:0,refetchOnMount:"always",queryFn:async()=>regionBoundaryOverviewSchema.parse(await(await apiRequest("GET",endpoint+"?"+new URLSearchParams({regionId}))).json())});
 const mutation=useMutation({mutationFn:async(request:NonNullable<typeof attempt>)=>{await apiRequest("POST",endpoint,request);},onSuccess:()=>{setAttempt(null);query.refetch();},onError:()=>{query.refetch();}});
 const visible=!query.isError&&!query.isFetching?query.data:undefined;
 function capture(){if(!visible?.currentFingerprint)return;const request=attempt??{regionId,expectedFingerprint:visible.currentFingerprint,expectedSequence:visible.latest?.sequence??0,idempotencyKey:"region-boundary-"+crypto.randomUUID()};setAttempt(request);mutation.mutate(request);}
 return <><RegionBoundaryView data={query.data} failed={query.isError} busy={query.isFetching}/>
 <button disabled={!visible?.writeEnabled||!visible.currentFingerprint||mutation.isPending} onClick={capture}>{attempt?"Retry identical boundary capture":"Capture current synthetic boundary"}</button>
 <button disabled={mutation.isPending} onClick={()=>{setAttempt(null);mutation.reset();query.refetch();}}>Reload boundary history / reset request</button>
 {mutation.isError&&<p role="alert">Boundary capture failed. An identical retry keeps its key; reload to start from the current version.</p>}
 </>;
}
