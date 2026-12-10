import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';
import {publicDispatchResultSchema} from '../shared/public-source-dispatch.ts';
export async function runPublicSourceWorker({env=process.env,fetchImpl=fetch}={}){
 if(env.ATLAS_PUBLIC_WORKER_ENABLED!=='true')return{worker:'disabled',networkRequests:0};
 const token=env.ATLAS_PUBLIC_WORKER_BEARER;if(typeof token!=='string'||!/^[-A-Za-z0-9._~]{16,8192}$/.test(token))throw Error('public_source_worker_identity_unavailable');
 let base;try{base=new URL(env.ATLAS_PUBLIC_WORKER_BASE_URL??'');}catch{throw Error('public_source_worker_endpoint_invalid');}
 if(base.protocol!=='http:'||!['127.0.0.1','[::1]'].includes(base.hostname)||base.username||base.password||base.pathname!=='/'||base.search||base.hash)throw Error('public_source_worker_endpoint_invalid');
 let response;try{response=await fetchImpl(new URL('/api/v1/command/public-source-jobs/dispatch',base),{method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:'{}'});}catch{throw Error('public_source_worker_transport_unavailable');}
 if(response.status!==200||!response.headers.get('content-type')?.startsWith('application/json'))throw Error('public_source_worker_response_unavailable');
 const reader=response.body?.getReader();if(!reader)throw Error('public_source_worker_response_invalid');let size=0,parts=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>65536)throw Error('public_source_worker_response_invalid');parts.push(value);}}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
 try{const value=JSON.parse(Buffer.concat(parts).toString('utf8'));return{worker:'completed_pass',result:publicDispatchResultSchema.parse(value)};}catch{throw Error('public_source_worker_response_invalid');}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){try{console.log(JSON.stringify(await runPublicSourceWorker()));}catch(e){const code=e instanceof Error&&/^public_source_worker_[a-z_]+$/.test(e.message)?e.message:'public_source_worker_failed';console.error(code);process.exitCode=1;}}
