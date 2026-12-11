import React,{useEffect,useRef,useState} from 'react';
import {apiRequest} from '../../lib/queryClient';
import type {PublicJobOverview} from '../../../../shared/public-source-jobs.ts';
import {publicAuditedDispatchResultSchema,type PublicAuditedDispatchResult} from '../../../../shared/public-source-audited-dispatch.ts';
export function PublicSourceAuditedDuePanel({enabled,current,blocked,onObserved}:{enabled:boolean,current?:PublicJobOverview,blocked:boolean,onObserved?:()=>void}){
 const [result,setResult]=useState<PublicAuditedDispatchResult>(),[loaded,setLoaded]=useState(''),[status,setStatus]=useState<'idle'|'busy'|'failed'|'ready'>('idle');
 const key=JSON.stringify({enabled,blocked,current}),generation=useRef({key,token:0});if(generation.current.key!==key){generation.current.key=key;generation.current.token++;}
 useEffect(()=>{generation.current.token++;setResult(undefined);setLoaded('');setStatus('idle');return()=>{generation.current.token++;};},[key]);
 const dispatch=async()=>{if(!enabled||blocked||!current?.dispatchAllowed||status==='busy')return;const token=++generation.current.token,k=key,live=()=>token===generation.current.token&&k===generation.current.key;setResult(undefined);setLoaded('');setStatus('busy');
  try{const response=await apiRequest('POST','/api/v1/command/public-source-jobs/audited-dispatch',{});if(response.status!==200)throw Error('audited_dispatch_status');const value=publicAuditedDispatchResultSchema.parse(await response.json());
   if(value.adapter!==current.adapter||value.manifestHash!==current.manifestHash||value.parserVersion!==current.parserVersion||value.admission!==current.admission||value.state==='job_unregistered'&&!!current.state||value.audit&&(value.audit.pin.jobVersion!==current.state?.version||value.audit.pin.headReceiptId!==(current.lastReceipt?.id??null)))throw Error('audited_dispatch_mismatch');
   if(live()){setResult(value);setLoaded(k+':'+token);setStatus('ready');if(value.result?.attemptedRun||value.result?.status==='concurrent_change')onObserved?.();}
  }catch{if(live())setStatus('failed');}
 };
 if(!enabled)return null;const visible=!blocked&&loaded===key+':'+generation.current.token?result:undefined;
 return <section aria-label="Audited due public source dispatch"><h5>Audited due public source dispatch</h5><p>Separately enabled bounded dispatch path. A complete current-admission history audit precedes the existing durable claim and cadence checks. Audit limits remain 1000 receipts, 25000 record occurrences and 1000 message versions or reference edges, plus a 64 MiB receipt JSON transfer budget. Legacy dispatch controls are unchanged. This does not configure a scheduler, approve source rights or establish source freshness or clinical evidence.</p><button type="button" disabled={blocked||!current?.dispatchAllowed||status==='busy'} onClick={dispatch}>Dispatch due job with history audit</button>
 {status==='busy'&&<p role="status">Auditing history and checking the durable due job…</p>}{status==='failed'&&<p role="alert">Audited dispatch unavailable or changed. Prior result hidden. An attempt may have occurred; reload canonical job state before retrying.</p>}
 {visible&&status==='ready'&&<p role="status">Audited dispatch state: {visible.state.replaceAll('_',' ')}. {visible.state==='history_limit'?<>Incomplete audit ({visible.audit?.limitReason?.replaceAll('_',' ')}); no dispatch decision or partial health totals are exposed.</>:visible.result?<>Decision: {visible.result.status.replaceAll('_',' ')}; observed job version {visible.result.observedVersion}. {visible.result.receiptId?<>Receipt {visible.result.receiptId}. </>:null}Network effect is unconfirmed; a receipt can describe failure. Reload canonical outcome and next budget.</>:<>No source attempt was requested by this response.</>} No public import, source freshness or clinical activation is established.</p>}
 </section>;
}
