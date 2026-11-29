import React,{useState} from "react";
import {NormalizationReceiptPanel} from "./source-normalization-receipts";
import {apiRequest} from "../../lib/queryClient";
import {normalizationScenarios,sourceNormalizationPreviewSchema,type SourceNormalizationInput,type SourceNormalizationPreview} from "../../../../shared/source-normalization.ts";
export function SourceNormalizationView({data,failed,busy}:{data?:SourceNormalizationPreview;failed:boolean;busy:boolean}){
 const visible=!failed&&!busy?data:undefined;
 return <section aria-label="Source normalization preview"><h4>Source normalization preview</h4><p>Synthetic fixtures only. A preview writes no source records. Synthetic receipts can be recorded separately; fetching and clinical publication remain blocked.</p>
 {failed?<p role="alert">Normalization unavailable. Reload the declaration after a conflict; no previous result is shown.</p>:busy?<p role="status">Checking declaration and fixture semantics…</p>:!visible?<p>No preview run.</p>:<>
 <p>Received {visible.counts.received}; normalized {visible.counts.normalized}; rejected {visible.counts.rejected}. Public imports: 0.</p>
 <p>Declaration {visible.declarationPin.eventId} version {visible.declarationPin.sequence}; parser {visible.declarationPin.parserVersion??"unknown"}; hash {visible.declarationPin.manifestHash}.</p>
 <ul>{visible.rows.map(r=><li key={r.index}>Fixture {r.index+1}: {r.state.replaceAll("_"," ")}; raw hash {r.rawSnapshotHash}. {r.reasons.join(", ")}
 {r.normalized&&<p>{r.normalized.externalId}: {r.normalized.recordOperation==="retract"?"retracted fixture (no current value)":`${r.normalized.value} ${r.normalized.unit}`}; {r.normalized.evidenceKind}; {r.normalized.regionId} / {r.normalized.precision}. Event {r.normalized.eventAt}; published {r.normalized.publishedAt}; ingested {r.normalized.ingestedAt}. Uses: {r.normalized.requestedUses.join(", ")}.</p>}</li>)}</ul>
 {visible.limitations.map(t=><p key={t}>{t}</p>)}</>}
 </section>;
}
export function SourceNormalizationPanel({pin}:{pin:Omit<SourceNormalizationInput,"scenario">}){
 const [scenario,setScenario]=useState<SourceNormalizationInput["scenario"]>("valid"),[data,setData]=useState<SourceNormalizationPreview>(),[busy,setBusy]=useState(false),[failed,setFailed]=useState(false);
 async function preview(){setData(undefined);setBusy(true);setFailed(false);try{setData(sourceNormalizationPreviewSchema.parse(await(await apiRequest("POST","/api/v1/command/source-normalization/preview",{...pin,scenario})).json()));}catch{setFailed(true);}finally{setBusy(false);}}
 return <section><p>Implemented parser: synthetic-air-v1; publisher fixture_v1; observed county SYN-REGION; mappings id, version, event_time, published_at, unit; proposed stale threshold required. Other declarations produce explicit rejections.</p>
 <label>Fixture scenario<select disabled={busy} value={scenario} onChange={e=>{setData(undefined);setFailed(false);setScenario(e.target.value as typeof scenario);}}>{normalizationScenarios.map(s=><option key={s}>{s}</option>)}</select></label><button disabled={busy} onClick={preview}>Preview normalization</button>
 <SourceNormalizationView data={data} failed={failed} busy={busy}/><NormalizationReceiptPanel pin={pin} sourceId={pin.sourceId} scenario={scenario}/></section>;
}
