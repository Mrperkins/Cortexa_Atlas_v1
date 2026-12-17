import {publicAuditedDispatchResultSchema} from '../shared/public-source-audited-dispatch.ts';
import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';
import {publicDispatchResultSchema} from '../shared/public-source-dispatch.ts';
export async function runPublicSourceWorker({env=process.env,fetchImpl=fetch}={}){
 if(env.ATLAS_PUBLIC_WORKER_ENABLED!=='true')return{worker:'disabled',networkRequests:0};
 const selection=env.ATLAS_PUBLIC_WORKER_AUDITED_HISTORY;if(selection!==undefined&&!['true','false'].includes(selection))throw Error('public_source_worker_mode_invalid');const audited=selection==='true',schema=audited?publicAuditedDispatchResultSchema:publicDispatchResultSchema;
 const token=env.ATLAS_PUBLIC_WORKER_BEARER;if(typeof token!=='string'||!/^[-A-Za-z0-9._~]{16,8192}$/.test(token))throw Error('public_source_worker_identity_unavailable');
 let base;try{base=new URL(env.ATLAS_PUBLIC_WORKER_BASE_URL??'');}catch{throw Error('public_source_worker_endpoint_invalid');}
 if(base.protocol!=='http:'||!['127.0.0.1','[::1]'].includes(base.hostname)||base.username||base.password||base.pathname!=='/'||base.search||base.hash)throw Error('public_source_worker_endpoint_invalid');
 // Native POST body readers can remain pending after their AbortSignal fires.
 // One independent wall-clock race covers fetch, reads, validation and cleanup.
 const controller=new AbortController();let expired=false,timer,response,reader,cleanupPromise;
 const deadlineError=()=>Error('public_source_worker_deadline_exceeded');
 const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{expired=true;controller.abort();reject(deadlineError());},15000);});
 const cleanup=()=>{
  if(cleanupPromise)return cleanupPromise;
  const target=reader??response?.body;if(!target)return Promise.resolve();
  try{cleanupPromise=Promise.resolve(target.cancel()).catch(()=>{}).then(()=>{try{reader?.releaseLock();}catch{}});}catch{cleanupPromise=Promise.resolve();try{reader?.releaseLock();}catch{}}
  return cleanupPromise;
 };
 const execute=async()=>{
  try{
   try{response=await fetchImpl(new URL(audited?'/api/v1/command/public-source-jobs/audited-dispatch':'/api/v1/command/public-source-jobs/dispatch',base),{method:'POST',redirect:'error',signal:controller.signal,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:'{}'});}catch{throw expired?deadlineError():Error('public_source_worker_transport_unavailable');}
   // A transport that ignored abort can resolve after the caller already failed.
   // Dispose its body, never read/validate it or publish a late success.
   if(expired)throw deadlineError();
   if(response.status!==200||!response.headers.get('content-type')?.startsWith('application/json'))throw Error('public_source_worker_response_unavailable');
   reader=response.body?.getReader();if(!reader)throw Error('public_source_worker_response_invalid');let size=0,parts=[];
   try{for(;;){const {done,value}=await reader.read();if(expired)throw deadlineError();if(done)break;size+=value.byteLength;if(size>65536)throw Error('public_source_worker_response_invalid');parts.push(value);}}catch{throw expired?deadlineError():Error('public_source_worker_response_invalid');}
   try{const value=JSON.parse(Buffer.concat(parts).toString('utf8'));return{worker:'completed_pass',result:schema.parse(value)};}catch{throw Error('public_source_worker_response_invalid');}
  }finally{await cleanup();}
 };
 try{return await Promise.race([execute(),deadline]);}
 finally{clearTimeout(timer);controller.abort();void cleanup().catch(()=>{});}

}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){try{console.log(JSON.stringify(await runPublicSourceWorker()));}catch(e){const code=e instanceof Error&&/^public_source_worker_[a-z_]+$/.test(e.message)?e.message:'public_source_worker_failed';console.error(code);process.exit(1);}}
