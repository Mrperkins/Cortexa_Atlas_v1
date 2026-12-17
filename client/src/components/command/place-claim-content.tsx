import React,{useState,useEffect} from "react";
import {useQuery} from "@tanstack/react-query";
import {apiRequest} from "../../lib/queryClient";
import {placeClaimContentReceiptSchema,parsePlaceClaimContentResponse,type PlaceClaimContentInput,type PlaceClaimContentOverview} from "../../../../shared/place-claim-content.ts";
type Query={regionId:string;use:"regional_briefing"|"case_context"};
type Pin=Query&{eventId:string;sequence:number;resultHash:string};
export function PlaceClaimContentView({data,failed,busy}:{data?:PlaceClaimContentOverview;failed:boolean;busy:boolean}){
 const deadline=Date.parse(data?.latest?.validUntil??""),expired=data?.latest?.operation==="capture"&&(!Number.isFinite(deadline)||deadline<=Date.now());
 const visible=!failed&&!busy?(expired&&data?{...data,currentRows:[],currentFixtureFit:false,reasons:[...data.reasons,"retained_fixture_expired_locally"]}:data):undefined;
 return <section aria-label="Retained synthetic claim content"><h5>Retained synthetic claim content</h5><p>Retains server-authored fixture documents only. No publisher content, source independence, patient exposure or clinical permission is established.</p>
 {failed?<p role="alert">Retained content unavailable; previous text hidden.</p>:busy?<p role="status">Checking retained content…</p>:!visible?<p>No retained-content state loaded.</p>:<><p>Current retained content: {visible.currentFixtureFit?"eligible fixture":"unavailable"}. {visible.reasons.join(", ")}</p>
 <ul>{visible.currentRows.map(r=><li key={r.recordId}>{r.claim.parameter}: {r.claim.value??"unknown"} {r.claim.unit??"unit unknown"}. Document {r.document?.documentHash}; source version {r.sourcePin.recordVersion}.<pre>{r.span?.quote}</pre></li>)}</ul>
 <details><summary>Retained-content history (metadata only)</summary><ul>{visible.history.map(v=><li key={v.eventId}>Version {v.sequence}: {v.operation}, {v.recordedAt}; {v.documentCount} documents; valid until {v.validUntil??"not applicable"}; content hash {v.contentHash}. {v.documentHashes.join(", ")}</li>)}</ul></details>{visible.historyTruncated?<p>Latest20versions shown; earlier immutable metadata remains retained.</p>:null}</>}
 </section>;
}
export function PlaceClaimContentPanel({scope,pin,parentUnavailable=false}:{scope:Query;pin?:Pin;parentUnavailable?:boolean}){
 const[pending,setPending]=useState<PlaceClaimContentInput|null>(null),[writing,setWriting]=useState(false),[failed,setFailed]=useState(false),endpoint="/api/v1/command/place-drafts/claim-content";
 const query=useQuery({queryKey:[endpoint,scope,pin??null,parentUnavailable],enabled:!parentUnavailable,retry:false,gcTime:0,staleTime:0,refetchOnMount:"always",refetchInterval:q=>q.state.data?.latest?.operation==="capture"?30000:false,refetchIntervalInBackground:false,queryFn:async()=>parsePlaceClaimContentResponse(await(await apiRequest("GET",endpoint+"?"+new URLSearchParams(scope))).json(),scope)});
 useEffect(()=>{const at=Date.parse(query.data?.latest?.validUntil??""),remaining=at-Date.now();if(parentUnavailable||!Number.isFinite(remaining)||remaining<=0)return;const timer=setTimeout(()=>{void query.refetch();},Math.min(remaining+1,2147483647));return()=>clearTimeout(timer);},[parentUnavailable,query.data?.latest?.validUntil,query.data?.evaluatedAt,query.refetch]);
 async function save(request:PlaceClaimContentInput){setPending(request);setWriting(true);setFailed(false);try{const receipt=placeClaimContentReceiptSchema.parse(await(await apiRequest("POST",endpoint,request)).json()),refreshed=await query.refetch({throwOnError:true}),head=refreshed.data?.latest;if(!head||head.sequence<receipt.streamSequence||head.sequence===receipt.streamSequence&&head.eventId!==receipt.eventId)throw Error("retained_content_readback_conflict");setPending(null);}catch{setFailed(true);}finally{setWriting(false);}}
 const busy=parentUnavailable||writing||query.isFetching,unavailable=failed||query.isError,visible=!busy&&!unavailable?query.data:undefined;
 const captured=query.data?.latest?.pin,pinMismatch=!pin||!!captured&&(captured.eventId!==pin.eventId||captured.sequence!==pin.sequence||captured.resultHash!==pin.resultHash||captured.regionId!==pin.regionId||captured.use!==pin.use);
 const display=pinMismatch&&query.data?{...query.data,currentRows:[],currentFixtureFit:false,reasons:[...query.data.reasons,"parent_place_pin_unavailable_or_changed"]}:query.data;
 return <section><PlaceClaimContentView data={display} failed={unavailable} busy={busy}/><fieldset disabled={busy||unavailable||!!pending||!visible?.writeEnabled}><legend>Fixture retention controls</legend>
 <button type="button" disabled={!pin} onClick={()=>{if(pin)void save({operation:"capture",pin,expectedSequence:visible?.latest?.sequence??0,idempotencyKey:"place-claim-content-"+crypto.randomUUID()});}}>Retain current synthetic claim content</button>
 <button type="button" disabled={visible?.latest?.operation!=="capture"} onClick={()=>{if(visible?.latest?.operation==="capture")void save({operation:"withdraw",query:scope,withdrawsEventId:visible.latest.eventId,reason:"operator_withdrawal",expectedSequence:visible.latest.sequence,idempotencyKey:"place-claim-content-"+crypto.randomUUID()});}}>Withdraw retained fixture content</button></fieldset>
 {pending?<button type="button" disabled={busy} onClick={()=>void save(pending)}>Retry identical retained-content request</button>:null}<button type="button" disabled={busy} onClick={()=>{setPending(null);setFailed(false);void query.refetch();}}>Reload retained-content state</button></section>;
}
