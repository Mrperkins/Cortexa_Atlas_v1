import {SourceInboxPanel} from "./source-inbox";
import React,{useState} from "react";
import {SourceWorkerPanel} from "./source-worker";
import {SourceNormalizationPanel} from "./source-normalization";
import {NormalizationReceiptPanel} from "./source-normalization-receipts";
import {useQuery} from "@tanstack/react-query";
import {apiRequest} from "../../lib/queryClient";
import {sourceManifestSchema,sourceManifestOverviewSchema,type SourceManifest,type SourceManifestInput,type SourceManifestOverview} from "../../../../shared/source-manifests.ts";

export function SourceManifestView({data,failed,busy}:{data?:SourceManifestOverview;failed:boolean;busy:boolean}){
 const visible=!failed&&!busy?data:undefined;
 return <section aria-label="Source manifest declarations" style={{overflowWrap:"anywhere"}}><h3>Source manifest declarations</h3>
  <p>Declarations are unreviewed proposals. Saving one does not approve rights, enable a fetch, establish coverage or authorize clinical use. No credentials or patient data belong here.</p>
  {failed?<p role="alert">Source declarations unavailable. No previous results are shown. Reload to reconcile a conflict.</p>:!visible?<p role="status">Loading source declarations…</p>:<>
   <p>Source: {visible.selectedSourceId??"select a registered source"}. Binding: {visible.bindingState.replaceAll("_"," ")}. Live fetch and clinical use: blocked.</p>
   {!visible.current&&<p>No declaration recorded. Missing metadata is unknown.</p>}
   {visible.current&&<><p>Version {visible.current.sequence}: {visible.current.operation}; saved {visible.current.recordedAt}. Hash {visible.current.manifestHash}.</p>
    {visible.current.manifest&&<p>Declared publisher version: {visible.current.manifest.publisherVersion??"unknown"}; parser: {visible.current.manifest.parserVersion??"unknown"}; endpoints: {visible.current.manifest.endpoints.join(", ")}; retention: {visible.current.manifest.rawRetention}.</p>}</>}
   <details><summary>Declaration history</summary><ul>{visible.history.map(h=><li key={h.eventId}>Version {h.sequence}: {h.operation} · {h.eventId} · {h.recordedAt}</li>)}</ul></details>
   {visible.historyTruncated&&<p>Latest20 versions shown; earlier immutable events remain stored.</p>}{visible.sourcesTruncated&&<p>Source picker shows100 entries; a known source ID can be loaded directly.</p>}
  </>}
 </section>;
}
export function SourceManifestEditor({disabled,submit}:{disabled:boolean;submit:(m:SourceManifest)=>void}){
 const [values,setValues]=useState<Record<string,string>>({endpoints:"",publisherVersion:"",parserVersion:"",termsUrl:"",poll:"",lag:"",stale:"",budget:"",regions:"",precision:"county",auth:"unknown",kind:"unknown",externalId:"",versionField:"",eventTime:"",publicationTime:"",unit:""});
 const [error,setError]=useState(false);const change=(name:string)=>(e:React.ChangeEvent<HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement>)=>setValues(v=>({...v,[name]:e.target.value}));
 const input=(key:string,label:string)=><label key={key} style={{display:"block"}}>{label}<input value={values[key]} onChange={change(key)} disabled={disabled}/></label>;
 function save(e:React.FormEvent){e.preventDefault();const nullable=(v:string)=>v.trim()||null,num=(v:string)=>v.trim()?Number(v):null;const regions=values.regions.split(',').map(s=>s.trim()).filter(Boolean);
  const result=sourceManifestSchema.safeParse({declarationVersion:1,publisherVersion:nullable(values.publisherVersion),parserVersion:nullable(values.parserVersion),endpoints:values.endpoints.split('\n').map(s=>s.trim()).filter(Boolean),authMode:values.auth,evidenceKind:values.kind,
   cadence:{pollIntervalSeconds:num(values.poll),expectedLagSeconds:num(values.lag),staleAfterSeconds:num(values.stale),requestsPerDay:num(values.budget)},coverage:{state:regions.length?"declared":"unknown",regionIds:regions,precision:regions.length?values.precision:"unknown"},intendedUses:["regional_briefing","case_context"],termsUrl:nullable(values.termsUrl),rawRetention:"metadata_only",recordFields:{externalId:nullable(values.externalId),publisherVersion:nullable(values.versionField),eventTime:nullable(values.eventTime),publicationTime:nullable(values.publicationTime),unit:nullable(values.unit)}});
  setError(!result.success);if(result.success)submit(result.data);
 }
 return <form onSubmit={save}><fieldset disabled={disabled}><legend>New unreviewed declaration</legend>
  <label>HTTPS endpoints, one per line<textarea value={values.endpoints} onChange={change("endpoints")}/></label>
  {[['publisherVersion','Publisher version (blank means unknown)'],['parserVersion','Parser version (blank means unknown)'],['termsUrl','Terms URL (optional)'],['poll','Proposed poll interval, seconds'],['lag','Expected lag, seconds (optional)'],['stale','Proposed stale threshold, seconds'],['budget','Proposed requests per day'],['regions','Declared region IDs, comma-separated'],['externalId','External record ID field'],['versionField','Publisher version field'],['eventTime','Event time field'],['publicationTime','Publication time field'],['unit','Unit field']].map(([key,label])=>input(key,label))}
  <label>Coverage precision<select value={values.precision} onChange={change('precision')}>{['county','state','country','grid'].map(v=><option key={v}>{v}</option>)}</select></label>
  <label>Authentication<select value={values.auth} onChange={change('auth')}><option>unknown</option><option>none</option><option>credential_required</option></select></label>
  <label>Evidence kind<select value={values.kind} onChange={change('kind')}>{['unknown','observed','reported','modeled','forecast'].map(v=><option key={v}>{v}</option>)}</select></label>
  <p>Requested briefing/case-context uses are proposals; retention remains metadata only until separately reviewed.</p>
  {error&&<p role="alert">Check public HTTPS URLs, numeric cadence/budget, coverage and field names. Leave unknown optional values blank.</p>}<button type="submit">Record unreviewed declaration</button>
 </fieldset></form>;
}
export function SourceManifestPanel({enabled}:{enabled:boolean}){
 const endpoint="/api/v1/command/source-manifests";const [instance]=useState(()=>crypto.randomUUID());const [sourceId,setSourceId]=useState(''),[draftId,setDraftId]=useState(''),[pending,setPending]=useState<SourceManifestInput|null>(null),[writing,setWriting]=useState(false),[failed,setFailed]=useState(false);
 const query=useQuery({queryKey:[endpoint,sourceId,instance],enabled,retry:false,gcTime:0,staleTime:0,refetchOnMount:"always",queryFn:async()=>sourceManifestOverviewSchema.parse(await(await apiRequest('GET',endpoint+(sourceId?'?'+new URLSearchParams({sourceId}):''))).json())});
 async function send(input:SourceManifestInput){setPending(input);setWriting(true);setFailed(false);try{await apiRequest('POST',endpoint,input);setPending(null);await query.refetch({throwOnError:true});}catch{setFailed(true);}finally{setWriting(false);}}
 function declare(manifest:SourceManifest){if(!query.data?.registry||!sourceId)return;send({operation:'declare',sourceId,manifest,expectedSequence:query.data.current?.sequence??0,expectedRegistryUpdatedAt:query.data.registry.updatedAt,expectedRegistryFingerprint:query.data.registry.fingerprint,idempotencyKey:'source-manifest-'+crypto.randomUUID()});}
 function withdraw(){const c=query.data?.current;if(!c||c.operation!=='declare')return;send({operation:'withdraw',sourceId,expectedSequence:c.sequence,withdrawsEventId:c.eventId,reason:'operator_withdrawal',idempotencyKey:'source-manifest-'+crypto.randomUUID()});}
 if(!enabled)return null;const busy=writing||query.isFetching,unavailable=failed||query.isError,visible=!busy&&!unavailable?query.data:undefined;
 return <section><SourceManifestView data={query.data} failed={unavailable} busy={busy}/>
  <label>Registered or previously declared source ID<input list={'source-ids-'+instance} value={draftId} onChange={e=>setDraftId(e.target.value)} disabled={busy}/></label><datalist id={'source-ids-'+instance}>{visible?.sources.map(s=><option key={s.id} value={s.id}/>)}</datalist>
  <button disabled={busy} onClick={()=>{setPending(null);setFailed(false);const next=draftId.trim();setSourceId(next);if(next===sourceId)query.refetch();}}>Load or reload source</button>
  {pending&&<button disabled={busy} onClick={()=>send(pending)}>Retry same declaration request</button>}
  <SourceManifestEditor key={sourceId} disabled={busy||unavailable||!!pending||!visible?.writeEnabled||!visible.registry} submit={declare}/>
  <button disabled={busy||unavailable||!!pending||!visible?.writeEnabled||visible.current?.operation!=='declare'} onClick={withdraw}>Withdraw declaration</button>
  {visible?.selectedSourceId&&(visible.current?.operation==='declare'?<SourceNormalizationPanel key={visible.selectedSourceId+visible.current.eventId+visible.bindingState} pin={{sourceId:visible.selectedSourceId,eventId:visible.current.eventId,sequence:visible.current.sequence,manifestHash:visible.current.manifestHash}}/>:<NormalizationReceiptPanel key={visible.selectedSourceId} sourceId={visible.selectedSourceId}/>)}
  {visible?.selectedSourceId&&<SourceInboxPanel key={visible.selectedSourceId+(visible.current?.eventId??"")+visible.bindingState} sourceId={visible.selectedSourceId}/>}
  {visible?.selectedSourceId&&<SourceWorkerPanel key={visible.selectedSourceId+(visible.current?.eventId??"")+visible.bindingState} sourceId={visible.selectedSourceId} pin={visible.current?.operation==='declare'?{sourceId:visible.selectedSourceId,eventId:visible.current.eventId,sequence:visible.current.sequence,manifestHash:visible.current.manifestHash}:undefined}/>}
 </section>;
}
