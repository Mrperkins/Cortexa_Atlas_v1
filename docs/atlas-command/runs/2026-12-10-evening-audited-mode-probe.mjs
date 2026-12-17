// Supported interfaces only; storage and control-plane transports deliberately unavailable.
import {dispatchAuditedPublicSourceJob} from '../../../server/sources/public-source-audited-dispatch.ts';
import {runPublicSourceWorker} from '../../../scripts/run-public-source-dispatch.mjs';
import {context} from '../../../scripts/fixtures/world-drafts.mjs';
let SQL=0,workerHTTP=0;
const db={execute(){SQL++;throw Error('AUDIT_STORAGE_UNAVAILABLE')},transaction(){SQL++;throw Error('AUDIT_STORAGE_UNAVAILABLE')}};
const result=await dispatchAuditedPublicSourceJob(db,{...context(),dataEnvironment:'development'}),worker=await runPublicSourceWorker({fetchImpl:async()=>{workerHTTP++;throw Error('AUDIT_NETWORK_DISABLED')}});
console.log(JSON.stringify({suite:'supported_audited_dispatch_mode_readiness',observed_at:new Date().toISOString(),audited_mode:process.env.ATLAS_PUBLIC_SOURCE_AUDITED_DISPATCH_ENABLED==='true',worker_opt_in:process.env.ATLAS_PUBLIC_WORKER_AUDITED_HISTORY==='true',result,worker,SQL,workerHTTP,publisher_calls:0,public_imports:0,actual_source_version:null,operational_checkpoint:null,live_source_health:'unknown; approved runtime and rights evidence unavailable'}));
