import React,{useEffect,useRef,useState} from 'react';
import {apiRequest} from '../../lib/queryClient';
import type {PublicJobOverview} from '../../../../shared/public-source-jobs.ts';
import {publicHistoryAuditSchema,type PublicHistoryAudit} from '../../../../shared/public-source-history-audit.ts';
export function PublicSourceHistoryAuditPanel({enabled,blocked,current}:{enabled:boolean,blocked:boolean,current?:PublicJobOverview}){
 const [data,setData]=useState<PublicHistoryAudit>(),[loaded,setLoaded]=useState(''),[status,setStatus]=useState<'idle'|'busy'|'failed'|'ready'>('idle');
 const key=JSON.stringify({enabled,blocked,current}),generation=useRef({key,token:0});if(generation.current.key!==key){generation.current.key=key;generation.current.token++;}
 useEffect(()=>{generation.current.token++;setData(undefined);setLoaded('');setStatus('idle');return()=>{generation.current.token++;};},[key]);
 const visible=enabled&&!blocked&&loaded===key+':'+generation.current.token?data:undefined;
 async function inspect(){if(!enabled||blocked||!current?.dispatchAllowed||status==='busy')return;const token=++generation.current.token,k=key,live=()=>generation.current.token===token&&generation.current.key===k;setData(undefined);setLoaded('');setStatus('busy');
  try{const response=await apiRequest('GET','/api/v1/command/public-source-jobs/history-audit');if(response.status!==200)throw Error('audit_status');const value=publicHistoryAuditSchema.parse(await response.json());
   if(value.adapter!==current.adapter||value.manifestHash!==current.manifestHash||value.parserVersion!==current.parserVersion||value.admission!==current.admission||value.pin&&(value.pin.jobVersion!==current.state?.version||value.pin.headReceiptId!==(current.lastReceipt?.id??null)))throw Error('audit_pin_mismatch');
   if(live()){setData(value);setLoaded(k+':'+token);setStatus('ready');}
  }catch{if(live())setStatus('failed');}
 }
 if(!enabled)return null;
 return <section aria-label="Public source complete history audit"><h5>Complete admitted history audit</h5><p>Read-only snapshot audit: 25 receipts per query, at most 1000 receipts, 25000 record occurrences and 1000 message versions or reference edges. Counts and ancestry require exhausted, validated history. This audit does not authorize dispatch or prove publisher freshness, coverage, independent evidence, exposure or clinical validity.</p><button disabled={blocked||!current?.dispatchAllowed||status==='busy'} onClick={inspect}>Audit complete attempt history</button>
 {status==='busy'&&<p role="status">Auditing immutable history…</p>}{status==='failed'&&<p role="alert">History audit unavailable or changed. Prior results hidden. Reload canonical probe state and audit again.</p>}
 {visible&&status==='ready'&&<>{visible.state==='history_limit'?<p role="alert">Audit work limit reached: {visible.limitReason?.replaceAll('_',' ')}. All counts and ancestry withheld. Existing dispatch controls remain enforced.</p>:visible.state!=='available'?<p role="status">Audit unavailable: {visible.state.replaceAll('_',' ')}.</p>:<><p>Complete admitted attempt history at {visible.evaluatedAt}; job version {visible.pin!.jobVersion}. {visible.receiptsScanned} validated receipts across {visible.pagesRead} queries. This is an as-of snapshot, not current source truth.</p><p>Attempt counts: {visible.health!.counts!.attempts}; succeeded {visible.health!.counts!.successfulAttempts}; failed {visible.health!.counts!.failedAttempts}; rejected metadata records {visible.health!.counts!.rejectedRecords}; recorded fixture attempts {visible.health!.counts!.recordedFixtureAttempts}; public network attempts {visible.health!.counts!.publicNetworkAttempts}.</p><p>Message versions {visible.lineage!.messageVersionsExamined}; reference edges {visible.lineage!.edges.length}; resolved metadata components {visible.revisionPreview!.components.filter(x=>x.state==='resolved').length}; withheld metadata components {visible.revisionPreview!.components.filter(x=>x.state==='withheld').length}. Corrections are previews only; no warning, patient link or clinical conclusion is applied.</p></>}</>}
 </section>;
}
