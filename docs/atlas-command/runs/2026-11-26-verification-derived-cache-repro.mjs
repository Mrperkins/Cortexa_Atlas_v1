// Audit-only reproduction. Runs actual callbacks/methods with fake cache/DB;
// never imports public-source records or changes application/backlog code.
import assert from 'node:assert/strict';
import express from 'express';
import { createServer } from 'node:http';
import ts from 'typescript';
import { QueryClient } from '@tanstack/react-query';
import { createArchiveAwareQueryCache } from '../../../client/src/lib/archive-cache.ts';
import { parseSource,compileNode,createAuthHarness,configuredFixtureEnvironment } from '../../../scripts/fixtures/realtime-auth.mjs';
import { actualArchiveStorage } from '../../../scripts/fixtures/legacy-archive.mjs';
import { composeLegacyArchivePermission } from '../../../server/security/legacy-archive.ts';
const restore=configuredFixtureEnvironment(),auth=createAuthHarness(),keys=[];
let sqlReads=0;const db={execute:async()=>{sqlReads++;throw Error('Synthetic DB must not be read for cache-hit reproduction')}};
const storage=actualArchiveStorage(db),source=parseSource('server/storage.ts');let aggregate;
function visit(n){if(ts.isMethodDeclaration(n)&&n.name?.getText(source)==='getAggregateStats')aggregate=n;ts.forEachChild(n,visit)}visit(source);assert.ok(aggregate);
const code=ts.transpileModule('(async function '+aggregate.getText(source).replace(/^async /,'')+')',{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText;
storage.getAggregateStats=new Function('db','return '+code)(db);
const fictional={totalCases:1,topDiagnoses:[{dx:'SYN-FICTIONAL-DIAGNOSIS',count:1}],_cachedAt:Date.now()};
let cached=fictional;storage.getKV=async key=>{keys.push(key);return JSON.stringify(cached)};
const routesSource=parseSource('server/routes.ts'),bindings={requireAtlasPermission:auth.requirePermission,clinicalPurposes:['treatment','healthcare_operations'],routeParam:x=>Array.isArray(x)?x[0]:x,composeLegacyArchivePermission};
for(const statement of routesSource.statements.filter(ts.isVariableStatement))for(const d of statement.declarationList.declarations)if(['requireCaseRead','requireLegacyCaseRead','requireAtlasRead'].includes(d.name.getText(routesSource)))bindings[d.name.getText(routesSource)]=compileNode(d.initializer,routesSource,bindings);
const app=express(),server=createServer(app),paths=['/api/cases/map','/api/stats/aggregate'];
function wire(n){if(ts.isCallExpression(n)&&ts.isPropertyAccessExpression(n.expression)&&n.expression.expression.getText(routesSource)==='app'&&n.expression.name.text==='get'&&paths.includes(n.arguments[0]?.text)){
 const guards=n.arguments.slice(1,-1).map(x=>compileNode(x,routesSource,bindings));app.get(n.arguments[0].text,auth.middleware,...guards,compileNode(n.arguments.at(-1),routesSource,{storage}));
}ts.forEachChild(n,wire)}wire(routesSource);
try{
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});const base=`http://127.0.0.1:${server.address().port}`;
 const results=[];
 for(const claim of ['patient_ids','facility_ids','region_ids','investigation_ids']){
  const headers={authorization:'Bearer '+auth.sign({[claim]:['SYN-ONLY']})};const denied=await fetch(base+paths[0],{headers});assert.equal(denied.status,403);
  const aggregateResponse=await fetch(base+paths[1],{headers});const body=await aggregateResponse.json();assert.equal(aggregateResponse.status,200);assert.equal(body.topDiagnoses[0].count,1);results.push({constraint:claim,caseStatus:denied.status,aggregateStatus:aggregateResponse.status,totalCases:body.totalCases});
 }
 cached={...fictional,_cachedAt:Date.now()+24*60*60*1000};const response=await fetch(base+paths[1],{headers:{authorization:'Bearer '+auth.sign({patient_ids:['SYN-ONLY']})}});assert.equal(response.status,200);assert.equal((await response.json()).totalCases,1);
 assert.equal(new Set(keys).size,1);assert.equal(keys[0],'aggregate_stats_v3');assert.equal(sqlReads,0);
 const queryClient=new QueryClient({queryCache:createArchiveAwareQueryCache(),defaultOptions:{queries:{retry:false}}});
 queryClient.setQueryData(['/api/stats/aggregate'],{totalCases:1});
 await assert.rejects(queryClient.fetchQuery({queryKey:['/api/stats/aggregate'],queryFn:async()=>{throw Error('Synthetic scope/refresh failure')}}));
 assert.deepEqual(queryClient.getQueryData(['/api/stats/aggregate']),{totalCases:1});queryClient.clear();
 console.log(JSON.stringify({testedSHA:'c410813f159709ff4afd3c9533a18d2df9b26a5f',finding:'AUDIT-20261126-CACHE-01',results,futureCacheTimestampAccepted:true,failedAggregateRefreshRetainsPriorPayload:true,cacheKeys:[...new Set(keys)],sqlReads,realDatabaseWrites:0,publicRequests:0,liveModelCalls:0,limitation:'Fake identity/consent/audit/cache/DB with actual signed auth, permissions, registered callbacks and storage method over real loopback HTTP. Demonstrates unresolved derived-cache admission/currentness, not a real cross-patient or cross-tenant production disclosure.'}));
}finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));restore()}
