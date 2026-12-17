import React,{useEffect,useRef,useState} from 'react';
import {apiRequest} from '../../lib/queryClient';
import type {PublicJobOverview} from '../../../../shared/public-source-jobs.ts';
import {publicHealthRebuildStepViewSchema} from '../../../../shared/public-source-health-rebuild.ts';
import type {z} from 'zod';
type View=z.infer<typeof publicHealthRebuildStepViewSchema>;
export function PublicSourceHealthRebuildPanel({enabled,blocked,current}:{enabled:boolean,blocked:boolean,current?:PublicJobOverview}){
 const [data,setData]=useState<View>(),[loaded,setLoaded]=useState(''),[status,setStatus]=useState<'idle'|'busy'|'ready'|'failed'>('idle');
 const key=JSON.stringify({enabled,blocked,current}),generation=useRef({key,token:0});if(generation.current.key!==key){generation.current.key=key;generation.current.token++;}
 useEffect(()=>{generation.current.token++;setData(undefined);setLoaded('');setStatus('idle');return()=>{generation.current.token++;};},[key]);
 const visible=enabled&&!blocked&&loaded===key+':'+generation.current.token?data:undefined;
 async function step(continuePage=false){if(!enabled||blocked||!current?.dispatchAllowed||!current.state||status==='busy')return;const cursor=continuePage&&visible?.checkpoint?{id:visible.checkpoint.id,hash:visible.checkpoint.hash}:undefined,token=++generation.current.token,k=key,live=()=>generation.current.key===k&&generation.current.token===token;setData(undefined);setLoaded('');setStatus('busy');
  try{const response=await apiRequest('POST','/api/v1/command/public-source-jobs/health-rebuild-step',{expectedVersion:current.state.version,...(cursor?{after:cursor}:{})});if(response.status!==200)throw Error('rebuild_response');const value=publicHealthRebuildStepViewSchema.parse(await response.json());
   if(value.adapter!==current.adapter||value.manifestHash!==current.manifestHash||value.parserVersion!==current.parserVersion||value.admission!==current.admission||value.pin&&(value.pin.jobVersion!==current.state.version||value.pin.headReceiptId!==(current.lastReceipt?.id??null)))throw Error('rebuild_pin_mismatch');
   if(live()){setData(value);setLoaded(k+':'+token);setStatus('ready');}
  }catch{if(live())setStatus('failed');}
 }
 if(!enabled)return null;
 return <section aria-label="Paged attempt-total recovery"><h5>Paged attempt-total recovery</h5><p>Explicitly verify retained receipts in pages of 25. A saved prefix is incomplete and supplies no global totals, lineage, source freshness or dispatch authority. The source job and admission must stay unchanged; changed heads require a new rebuild. No publisher fetch occurs.</p>
 <button disabled={blocked||!current?.dispatchAllowed||!current.state||status==='busy'} onClick={()=>step()}>Start or resume paged rebuild</button>
 {visible?.state==='progress'&&<button disabled={blocked||status==='busy'} onClick={()=>step(true)}>Verify next receipt page</button>}
 {status==='busy'&&<p role="status">Verifying one retained receipt page…</p>}{status==='failed'&&<p role="alert">Rebuild unavailable or source head changed. Prior progress hidden. A page may have committed; start or resume against the current canonical job to recover its checkpoint.</p>}
 {visible&&status==='ready'&&<p role="status">{visible.state==='progress'?`Verified prefix: ${visible.checkpoint!.body.counts.attempts} receipts; incomplete, global totals withheld.`:visible.state==='complete'?`Rebuild complete: ${visible.checkpoint!.body.counts.attempts} committed attempts. Read durable attempt totals to check the current head.`:`Paged rebuild: ${visible.state.replaceAll('_',' ')}.`}</p>}
 </section>;
}
