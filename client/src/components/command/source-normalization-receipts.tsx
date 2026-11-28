import React,{useState} from "react";
import {useQuery} from "@tanstack/react-query";
import {apiRequest} from "../../lib/queryClient";
import {normalizationReceiptOverviewSchema,type NormalizationReceiptOverview,type NormalizationReceiptInput} from "../../../../shared/source-normalization-receipts.ts";
import type {SourceNormalizationInput} from "../../../../shared/source-normalization.ts";
export function NormalizationReceiptView({data,failed,busy}:{data?:NormalizationReceiptOverview;failed:boolean;busy:boolean}){
 const visible=!failed&&!busy?data:undefined;
 return <section aria-label="Saved normalization receipts"><h4>Saved normalization receipts</h4><p>Immutable synthetic receipts preserve successes and rejections. They never approve source rights or clinical publication.</p>
 {failed?<p role="alert">Receipt history unavailable; no previous results shown. Reload to reconcile a conflict.</p>:!visible?<p role="status">Loading receipts…</p>:<>
 <p>Current fixture review fit: {visible.currentFixtureFit?"matching unreviewed declaration":"unavailable"}. {visible.reasons.join(", ")}. Public imports: 0.</p>
 {!visible.current&&<p>No receipt recorded.</p>}<ul>{visible.history.map(v=><li key={v.eventId}>Receipt {v.sequence} · {v.eventId} · {v.recordedAt}. Declaration {v.preview.declarationPin.eventId}; parser {v.preview.declarationPin.parserVersion??"unknown"}; result hash {v.resultHash}. Scenario {v.preview.scenario}; received {v.preview.counts.received}, normalized {v.preview.counts.normalized}, rejected {v.preview.counts.rejected}. {v.preview.rows.flatMap(r=>r.reasons).join(", ")}</li>)}</ul>{visible.historyTruncated&&<p>Latest20 receipts shown; earlier immutable history remains stored.</p>}
 </>}
 </section>;
}
export function NormalizationReceiptPanel({pin,sourceId,scenario="valid"}:{pin?:Omit<SourceNormalizationInput,"scenario">;sourceId:string;scenario?:SourceNormalizationInput["scenario"]}){
 const endpoint="/api/v1/command/source-normalization/receipts",[instance]=useState(()=>crypto.randomUUID()),[pending,setPending]=useState<NormalizationReceiptInput|null>(null),[writing,setWriting]=useState(false),[failed,setFailed]=useState(false);
 const query=useQuery({queryKey:[endpoint,sourceId,instance],retry:false,gcTime:0,staleTime:0,refetchOnMount:"always",queryFn:async()=>normalizationReceiptOverviewSchema.parse(await(await apiRequest("GET",endpoint+"?"+new URLSearchParams({sourceId}))).json())});
 async function send(input:NormalizationReceiptInput){setPending(input);setWriting(true);setFailed(false);try{await apiRequest("POST",endpoint,input);setPending(null);await query.refetch({throwOnError:true});}catch{setFailed(true);}finally{setWriting(false);}}
 const busy=writing||query.isFetching,unavailable=failed||query.isError,visible=!busy&&!unavailable?query.data:undefined;
 return <section><NormalizationReceiptView data={query.data} failed={unavailable} busy={busy}/><button disabled={!pin||busy||unavailable||!!pending||!visible?.writeEnabled} onClick={()=>{if(pin)send({...pin,scenario,expectedReceiptSequence:visible?.current?.sequence??0,idempotencyKey:"source-normalization-"+crypto.randomUUID()});}}>Record synthetic normalization receipt</button>
 {pending&&<button disabled={busy} onClick={()=>send(pending)}>Retry identical receipt request</button>}<button disabled={busy} onClick={()=>{setPending(null);setFailed(false);query.refetch();}}>Reload receipt history</button></section>;
}
