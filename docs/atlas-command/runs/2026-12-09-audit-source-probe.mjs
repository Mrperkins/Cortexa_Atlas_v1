// Audit-only supported interfaces. No importer, real credentials, DB or source HTTP.
import {readPublicSourceJob,executePublicSourceJob} from '../../../server/sources/public-source-jobs.ts';
import {dispatchDuePublicSourceJob} from '../../../server/sources/public-source-dispatch.ts';
import {runPublicSourceWorker} from '../../../scripts/run-public-source-dispatch.mjs';
import {context} from '../../../scripts/fixtures/world-drafts.mjs';
const c={...context(),dataEnvironment:'development'};let SQL=0,workerHTTP=0;const db={execute(){SQL++;throw Error('AUDIT_STORAGE_UNAVAILABLE')},transaction(){SQL++;throw Error('AUDIT_STORAGE_UNAVAILABLE')}};
const readiness=await readPublicSourceJob(db,c);let manual_error=null;try{await executePublicSourceJob(db,c,{operation:'run',expectedVersion:0,requestKey:'public-probe-SYN-AUDIT-DEC9'});}catch(e){manual_error=e.message;}
const due=await dispatchDuePublicSourceJob(db,c),worker=await runPublicSourceWorker({fetchImpl:async()=>{workerHTTP++;throw Error('AUDIT_NETWORK_DISABLED')}});
console.log(JSON.stringify({suite:'independent_supported_source_readiness',observed_at:new Date().toISOString(),readiness,manual_error,due,worker,SQL,workerHTTP,publisher_calls:0,public_imports:0,actual_source_version:null,operational_checkpoint:null,freshness_lag_rejections_deadletters_drift:'unknown; approved admitted runtime unavailable',raw_snapshots:'no live body or hash observed',source_independence_coverage_license:'unverified activation evidence; code manifest is not legal approval'}));
