import assert from 'node:assert/strict';
import express from 'express';
import {createServer} from 'node:http';
import ts from 'typescript';
import * as orm from 'drizzle-orm';
import {PgDialect} from 'drizzle-orm/pg-core';
import {QueryClient,QueryObserver} from '@tanstack/react-query';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {actualArchiveStorage,DERIVED_METHODS} from './fixtures/legacy-archive.mjs';
import {createAuthHarness,configuredFixtureEnvironment,parseSource,compileNode,request} from './fixtures/realtime-auth.mjs';
import {assertLegacyDerivedAccess,requireLegacyDerivedAccess,runLegacyArchiveRequest} from '../server/security/legacy-archive.ts';
import {createArchiveAwareQueryCache} from '../client/src/lib/archive-cache.ts';
import {ArchiveAccessMessage,ArchiveAggregateSummary,formatArchiveCount,formatArchiveResolution} from '../client/src/components/archive-access-notice.tsx';
import {isLegacyDerivedQuery} from '../shared/archive-access.ts';
const restore=configuredFixtureEnvironment(),auth=createAuthHarness(),queries=[],transactions=[],kv=[],events=[];
let outage=false,delay=0;
const db={transaction:async(fn,config)=>{transactions.push(config);return fn(db)},execute:async statement=>{
 const q=new PgDialect().sqlToQuery(statement);queries.push(q);if(delay)await new Promise(r=>setTimeout(r,delay));if(outage)throw Error('SYN-QUERY-OUTAGE');
 if(q.sql.includes('WITH all_time'))return{rows:[{tag:'SYN_TAG',total_cnt:'6',recent_cnt:'6',delta_pct:0}]};
 if(q.sql.includes('COUNT(DISTINCT cases.id)'))return{rows:[{tag:'SYN_TAG',record_count:'6',unresolved_record_count:'2',countries:['Synthetic A','Synthetic B']}]};
 if(q.sql.includes('SELECT UPPER(TRIM'))return{rows:[{tag:'SYN_TAG',cnt:'6'}]};
 if(q.sql.includes('platform_suggested_dx'))return{rows:[{total:'1',hits:'1'}]};
 if(q.sql.includes('COUNT(*) AS total'))return{rows:[{total:'6',resolved:'4',countries:'2',specialties:'1',journals:'1',sources:'1',avg_dx_time:'2.0',dx_measured:'4'}]};
 return{rows:[]};
},select(){return{from(){return this},where:async()=>{queries.push({sql:'actual scoped Drizzle select',params:[]});if(outage)throw Error('SYN-COUNT-OUTAGE');return[{count:2}]}}}};
const storage=actualArchiveStorage(db);storage.getKV=async key=>{kv.push(key);if(key==='bulkQueryIndex')return'0';throw Error('Unadmitted cache must never be read')};storage.setKV=async()=>{throw Error('No derivative cache writes')};
const routes=parseSource('server/routes.ts'),nodes=new Map(),local=new Map();
function visit(n){if(ts.isCallExpression(n)&&ts.isPropertyAccessExpression(n.expression)&&n.expression.expression.getText(routes)==='app'&&typeof n.arguments[0]?.text==='string')nodes.set(n.expression.name.text+' '+n.arguments[0].text,n);if(ts.isVariableDeclaration(n)&&['sendSignalPatterns','refreshSignalPatterns'].includes(n.name.getText(routes)))local.set(n.name.getText(routes),n.initializer);ts.forEachChild(n,visit)}visit(routes);
const bindings={requireAtlasPermission:auth.requirePermission,clinicalPurposes:['treatment','healthcare_operations'],routeParam:x=>Array.isArray(x)?x[0]:x,requireLegacyDerivedAccess,assertLegacyDerivedAccess,storage,broadcastEvent:(...args)=>events.push(args)};
for(const statement of routes.statements.filter(ts.isVariableStatement))for(const d of statement.declarationList.declarations)if(['requireAtlasRead','requireSignalRead','requireSignalReview','requireAdministration'].includes(d.name.getText(routes)))bindings[d.name.getText(routes)]=compileNode(d.initializer,routes,bindings);
for(const [name,node]of local)bindings[name]=compileNode(node,routes,bindings);
Object.assign(bindings,{ingestionState:{target:100,status:'idle'}});
const paths=['/api/stats/aggregate','/api/stats/accuracy','/api/vectors','/api/signals','/api/outbreaks','/api/stats/ingestion'];
const app=express(),server=createServer(app);
for(const [method,path]of[...paths.map(p=>['get',p]),['post','/api/signals/refresh'],['post','/api/outbreaks/refresh']]){
 const n=nodes.get(method+' '+path);assert.ok(n,path);app[method](path,auth.middleware,...n.arguments.slice(1).map(x=>compileNode(x,routes,bindings)));
}
try{
 const principal=await auth.principal(request(auth.sign())),context=(overrides={})=>({requestId:'SYN-R',correlationId:'SYN-C',dataEnvironment:'development',authenticatedAt:new Date().toISOString(),authMode:'jwt',principal:{...structuredClone(principal),...overrides}});
 for(const overrides of[{patientIds:['SYN-ONLY']},{facilityIds:['SYN-ONLY']},{regionIds:['SYN-ONLY']},{investigationIds:['SYN-ONLY']},{purposeOfUse:'research',roles:['researcher']},{purposeOfUse:'public_health',roles:['public_health']},{expiresAt:'2000-01-01T00:00:00Z'},{tenantId:'SYN-OTHER'}])for(const method of DERIVED_METHODS){const before=queries.length;await assert.rejects(runLegacyArchiveRequest(context(overrides),()=>storage[method]()));assert.equal(queries.length,before,method+' rejects before SQL')}
 const stats=await runLegacyArchiveRequest(context(),()=>storage.getAggregateStats());assert.equal(stats.totalCases,6);assert.equal(kv.length,0);assert.deepEqual(transactions.at(-1),{isolationLevel:'repeatable read',accessMode:'read only'});
 const vectors=await runLegacyArchiveRequest(context(),()=>storage.getVectors());assert.equal(vectors[0].code,'V-01');assert.equal(vectors[0].count,'6');assert.equal(vectors[0].delta,'+0%');
 assert.equal((await runLegacyArchiveRequest(context(),()=>storage.getTagCountsSQL())).get('SYN_TAG'),6);
 assert.equal((await runLegacyArchiveRequest(context(),()=>storage.getSignalPatterns()))[0].observedCount,6);
 // Actual compiled SQL includes canonical scope in every raw aggregate component.
 for(const q of queries.filter(q=>q.sql!=='actual scoped Drizzle select')){assert.match(q.sql,/tenant_id/);assert.match(q.sql,/data_environment/);assert.ok(q.params.includes('synthetic-tenant'));assert.ok(q.params.includes('development'))}
 delay=150;await assert.rejects(runLegacyArchiveRequest(context({expiresAt:new Date(Date.now()+100).toISOString()}),()=>storage.getAggregateStats()),/Case evidence/);delay=0;
 outage=true;await assert.rejects(runLegacyArchiveRequest(context(),()=>storage.getPlatformAccuracyStats()));outage=false;
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});const base=`http://127.0.0.1:${server.address().port}`;
 for(const claim of['patient_ids','facility_ids','region_ids','investigation_ids'])for(const path of paths){const before=queries.length;const r=await fetch(base+path,{headers:{authorization:'Bearer '+auth.sign({roles:['clinician','administrator'],purpose_of_use:'healthcare_operations',[claim]:['SYN-ONLY']})}});assert.equal(r.status,403,path);assert.equal(r.headers.get('cache-control'),'private, no-store');assert.equal(queries.length,before);assert.equal((await r.json()).code,'ATLAS_LEGACY_ARCHIVE_SCOPE_UNRESOLVED')}
 for(const claims of[{roles:['researcher'],purpose_of_use:'research'},{roles:['public_health'],purpose_of_use:'public_health'}]){const before=queries.length;const r=await fetch(base+'/api/stats/aggregate',{headers:{authorization:'Bearer '+auth.sign(claims)}});assert.equal(r.status,403);assert.equal(queries.length,before)}
 const headers={authorization:'Bearer '+auth.sign()};assert.equal((await fetch(base+'/api/signals',{headers})).status,200);
 outage=true;const failed=await fetch(base+'/api/signals',{headers});assert.equal(failed.status,503,'no prior cached success on failure');assert.deepEqual(await failed.json(),{error:'Archive patterns are unavailable'});outage=false;
 const alias=await fetch(base+'/api/outbreaks',{headers});assert.equal(alias.status,200);assert.ok(alias.headers.get('warning'));
 const reviewer={authorization:'Bearer '+auth.sign({roles:['command'],purpose_of_use:'healthcare_operations'})};const refreshed=await fetch(base+'/api/signals/refresh',{method:'POST',headers:reviewer});assert.equal(refreshed.status,200);assert.equal(events.length,1);
 const deniedRefresh=await fetch(base+'/api/signals/refresh',{method:'POST',headers});assert.equal(deniedRefresh.status,403);assert.equal(events.length,1);
 const operator={authorization:'Bearer '+auth.sign({roles:['administrator'],purpose_of_use:'system_operations'})};const ingestion=await fetch(base+'/api/stats/ingestion',{headers:operator});assert.equal(ingestion.status,200);assert.equal((await ingestion.json()).caseCount,2);assert.deepEqual(kv,['bulkQueryIndex']);
 const client=new QueryClient({queryCache:createArchiveAwareQueryCache(),defaultOptions:{queries:{retry:false}}});
 for(const path of paths){assert.equal(isLegacyDerivedQuery([path]),true);client.setQueryData([path],{SYN:'old'});const observer=new QueryObserver(client,{queryKey:[path],enabled:false});const stop=observer.subscribe(()=>{});await assert.rejects(client.fetchQuery({queryKey:[path],queryFn:async()=>{throw Error('SYN-FETCH-FAIL')}}));assert.equal(observer.getCurrentResult().data,undefined);assert.equal(observer.getCurrentResult().dataUpdatedAt,0);stop();await client.fetchQuery({queryKey:[path],queryFn:async()=>[]});assert.deepEqual(client.getQueryData([path]),[])}
 assert.equal(isLegacyDerivedQuery(['/api/stats/aggregate-malicious']),false);assert.match(renderToStaticMarkup(React.createElement(ArchiveAccessMessage,{unavailable:true})),/archive-derived evidence is unavailable/);client.clear();
 assert.equal(formatArchiveCount(undefined),'Unavailable');assert.equal(formatArchiveCount(0),'0');assert.equal(formatArchiveResolution(undefined),'Unavailable');assert.equal(formatArchiveResolution({totalCases:0,resolved:0}),'Not measured');
 assert.match(renderToStaticMarkup(React.createElement(ArchiveAggregateSummary,{})),/Archive totals unavailable/);assert.match(renderToStaticMarkup(React.createElement(ArchiveAggregateSummary,{stats:{totalCases:0,countries:0,resolved:0}})),/0 cases -- 0 countries -- Not measured resolution/);

 process.env.ATLAS_DATA_ENVIRONMENT='production';process.env.ATLAS_TENANT_ID='synthetic-tenant';process.env.ATLAS_ORGANIZATION_ID='synthetic-organization';assert.throws(()=>assertLegacyDerivedAccess());delete process.env.ATLAS_DATA_ENVIRONMENT;delete process.env.ATLAS_TENANT_ID;delete process.env.ATLAS_ORGANIZATION_ID;
 console.log('Legacy derived boundary passed8 actual methods, separate derivative permissions, signed HTTP/auth/query/refresh aliases, denied four unresolved dimensions and purpose/expiry before SQL, post-read expiry, scoped raw statements and read-only repeatable snapshot, fresh vector DTO, no cache authority or stale-success/accuracy-zero fallback, actual QueryClient/observer unavailable/empty/recovery and notice SSR. Fake identity/consent/audit/DB; real loopback only. No live source, browser, privacy/clinical or production admission.');
}finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));restore()}
