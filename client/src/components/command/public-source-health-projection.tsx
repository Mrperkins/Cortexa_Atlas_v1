import React,{useEffect,useRef,useState} from 'react';
import {apiRequest} from '../../lib/queryClient';
import type {PublicJobOverview} from '../../../../shared/public-source-jobs.ts';
import {publicHealthProjectionViewSchema,type PublicHealthProjectionView} from '../../../../shared/public-source-health-projection.ts';
export function PublicSourceHealthProjectionPanel({enabled,blocked,current}:{enabled:boolean,blocked:boolean,current?:PublicJobOverview}){
 const [data,setData]=useState<PublicHealthProjectionView>(),[loaded,setLoaded]=useState(''),[status,setStatus]=useState<'idle'|'busy'|'ready'|'failed'>('idle');
 const key=JSON.stringify({enabled,blocked,current}),generation=useRef({key,token:0});if(generation.current.key!==key){generation.current.key=key;generation.current.token++;}
 useEffect(()=>{generation.current.token++;setData(undefined);setLoaded('');setStatus('idle');return()=>{generation.current.token++;};},[key]);
 const visible=enabled&&!blocked&&loaded===key+':'+generation.current.token?data:undefined;
 async function request(rebuild=false){if(!enabled||blocked||!current?.dispatchAllowed||status==='busy'||rebuild&&!current.state)return;const token=++generation.current.token,k=key,live=()=>generation.current.key===k&&generation.current.token===token;setData(undefined);setLoaded('');setStatus('busy');
  try{const response=await apiRequest(rebuild?'POST':'GET','/api/v1/command/public-source-jobs/health-projection',rebuild?{expectedVersion:current.state!.version}:undefined);if(response.status!==200)throw Error('projection_response');const value=publicHealthProjectionViewSchema.parse(await response.json());
   if(value.adapter!==current.adapter||value.manifestHash!==current.manifestHash||value.parserVersion!==current.parserVersion||value.admission!==current.admission||value.state==='no_job'&&!!current.state||value.pin&&(value.pin.jobVersion!==current.state?.version||value.pin.headReceiptId!==(current.lastReceipt?.id??null)))throw Error('projection_pin_mismatch');
   if(live()){setData(value);setLoaded(k+':'+token);setStatus('ready');}
  }catch{if(live())setStatus('failed');}
 }
 if(!enabled)return null;
 return <section aria-label="Durable source attempt totals"><h5>Durable source attempt totals</h5><p>Separately enabled immutable operational projection. Each tracked receipt advances totals in the same transaction. These are attempts, not distinct reports, disease counts, publisher freshness, coverage or independent clinical evidence. This projection supplies no lineage or dispatch authority; existing history limits remain.</p>
 <button disabled={blocked||!current?.dispatchAllowed||status==='busy'} onClick={()=>request()}>Read durable attempt totals</button>
 {visible?.state==='needs_rebuild'&&<button disabled={blocked||!current?.state||status==='busy'} onClick={()=>request(true)}>Seed verified attempt totals</button>}
 {status==='busy'&&<p role="status">Reading or seeding operational totals…</p>}{status==='failed'&&<p role="alert">Attempt projection unavailable or changed. Prior totals hidden. A seed may have committed; reload the same canonical job before retrying. This endpoint does not fetch the publisher.</p>}
 {visible&&status==='ready'&&<>{visible.state==='current'?<><p>{visible.projection!.body.counts.attempts} projected attempts; successful {visible.projection!.body.counts.successfulAttempts}; failed {visible.projection!.body.counts.failedAttempts}; rejected record occurrences {visible.projection!.body.counts.rejectedRecords}; schema drift attempts {visible.projection!.body.counts.schemaDriftAttempts}.</p><p>Fixture attempts {visible.projection!.body.counts.recordedFixtureAttempts}; public-network attempts {visible.projection!.body.counts.publicNetworkAttempts}. Projection {visible.projection!.id}; receipt {visible.projection!.body.headReceiptId}; completed {visible.projection!.body.latestCompletedAt}. As-of job version {visible.pin!.jobVersion}; source freshness remains unassessed.</p></>:<p role="status">Attempt projection: {visible.state.replaceAll('_',' ')}. Totals withheld. {visible.state==='needs_rebuild'?'An untracked prefix or gap requires a complete verified audit before a seed can be committed.':visible.state==='rebuild_limit'?'The bounded seed audit was incomplete ('+visible.rebuildLimit?.replaceAll('_',' ')+'); no partial seed was written. Use explicit paged attempt-total recovery to verify a larger retained history.':''}</p>}</>}
 </section>;
}
