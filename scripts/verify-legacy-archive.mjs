import * as ddxContract from "../server/ddx-contract.ts";
import { describeExposures, exposureRecordSchema, exposuresFromExtraction, historyGaps } from "../shared/exposure-record.ts";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { summarizeCaseRetrieval } from "../shared/retrieval.ts";
import { assertLegacyModelInvocation } from "../server/inference/policy.ts";
import express from "express";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { createArchiveAwareQueryCache } from "../client/src/lib/archive-cache.ts";
import { ArchiveAccessMessage } from "../client/src/components/archive-access-notice.tsx";
import { LEGACY_ARCHIVE_UNAVAILABLE_CODE, isLegacyArchiveQuery } from "../shared/archive-access.ts";
import { runLegacyArchiveRequest, assertLegacyArchiveAccess, composeLegacyArchivePermission, requireLegacyArchiveAccess } from "../server/security/legacy-archive.ts";
import { actualArchiveStorage, ARCHIVE_METHODS } from "./fixtures/legacy-archive.mjs";
import { createAuthHarness, configuredFixtureEnvironment, parseSource, compileNode, request } from "./fixtures/realtime-auth.mjs";

const restore=configuredFixtureEnvironment(), auth=createAuthHarness();
const app=express(), server=createServer(app);let queries=0;
const record={id:"SYN-UNRESOLVED",flag:"XX",loc:"Synthetic place",country:"Synthetic country",symptoms:"Fictional evidence",tags:[],resolved:true,origin:"literature",license:"CC0-1.0",sourceProvenance:null};
const db={select(){queries++;const chain={from(){return this},where(){return this},orderBy(){return this},limit:async()=>[record]};return chain},execute:async()=>{queries++;return {rows:[record]}}};
const archive=actualArchiveStorage(db), methods={getCases:[],getCase:["SYN-ID"],getCasesPaginated:[{page:1,limit:10}],getCasesForMap:[],getCasesForTicker:[3],getRecentCases:[3],getCasesByTag:["synthetic",3],getSimilarCases:["SYN-ID",3],searchCasesByText:["synthetic",3],getCaseStudies:[],getAlerts:[],getAlertsWithCases:[],getUserProfile:[],searchCasesByVector:["[1,0,0]",3]};
const source=parseSource("server/routes.ts");let mapNode, ddxNode;
const routes=new Map();
function visit(n){if(ts.isCallExpression(n)&&ts.isPropertyAccessExpression(n.expression)&&n.expression.expression.getText(source)==="app"&&n.expression.name.text==="get"&&typeof n.arguments[0]?.text==="string")routes.set(n.arguments[0].text,n);if(ts.isCallExpression(n)&&n.arguments[0]?.text==="/api/cases/map")mapNode=n;if(ts.isCallExpression(n)&&n.arguments[0]?.text==="/api/ddx/generate")ddxNode=n;ts.forEachChild(n,visit)}visit(source);assert.ok(mapNode);
const handler=compileNode(mapNode.arguments.at(-1),source,{storage:archive});
const bindings={requireAtlasPermission:auth.requirePermission,clinicalPurposes:["treatment","healthcare_operations"],routeParam:x=>Array.isArray(x)?x[0]:x,composeLegacyArchivePermission,requireLegacyArchiveAccess};
for(const statement of source.statements.filter(ts.isVariableStatement))for(const declaration of statement.declarationList.declarations){
 if(["requireCaseRead","requireCaseWrite","requireLegacyCaseRead","requireLegacyCaseWrite","requireAtlasRead","requireSignalRead","requireAdministration"].includes(declaration.name.getText(source)))bindings[declaration.name.getText(source)]=compileNode(declaration.initializer,source,bindings);
}
for(const path of["/api/cases/map","/api/case-studies","/api/alerts","/api/profile"]){
 const node=routes.get(path);assert.ok(node);const guards=node.arguments.slice(1,-1).map(n=>compileNode(n,source,bindings));
 const callback=compileNode(node.arguments.at(-1),source,{storage:archive});app.get(path,auth.middleware,...guards,callback);
}
let importHandlers=0;
app.post("/api/sourcer/import",auth.middleware,auth.requirePermission("administration:manage",{allowedPurposes:["healthcare_operations","system_operations"]}),requireLegacyArchiveAccess("administration:manage"),(_req,res)=>{importHandlers++;res.json({syntheticFixture:true})});
try{
 const principal=await auth.principal(request(auth.sign()));
 const context=(overrides={})=>({requestId:"SYN-REQUEST",correlationId:"SYN-CORRELATION",dataEnvironment:"development",principal:{...structuredClone(principal),...overrides},authenticatedAt:new Date().toISOString(),authMode:"jwt"});
 for(const override of [{patientIds:["SYN-PATIENT"]},{facilityIds:["SYN-FACILITY"]},{regionIds:["SYN-REGION"]},{investigationIds:["SYN-INVESTIGATION"]},{roles:["researcher"],purposeOfUse:"research"},{purposeOfUse:"public_health"},{tenantId:"SYN-OTHER"},{organizationId:"SYN-OTHER"},{expiresAt:"2000-01-01T00:00:00Z"}]){
  for(const name of ARCHIVE_METHODS){const before=queries;await assert.rejects(runLegacyArchiveRequest(context(override),()=>archive[name](...methods[name])));assert.equal(queries,before,`${name} denial must precede rows/count/vector SQL`)}
 }
 // Origin/license declarations never bypass the unresolved clinical subject guard.
 assert.equal(record.origin,"literature");assert.equal(record.license,"CC0-1.0");
 const immutable=context();await runLegacyArchiveRequest(immutable,async()=>{immutable.principal.patientIds.push("SYN-MUTATION");await Promise.resolve();assert.equal(assertLegacyArchiveAccess().tenantId,"synthetic-tenant")});
 await Promise.all([runLegacyArchiveRequest(context(),async()=>{await new Promise(r=>setTimeout(r,5));assert.equal((await archive.getCasesForMap())[0].id,record.id)}),runLegacyArchiveRequest(context({patientIds:["SYN-DENIED"]}),async()=>{await Promise.resolve();await assert.rejects(archive.getCasesForMap())})]);
 await runLegacyArchiveRequest(context({expiresAt:new Date(Date.now()+10).toISOString()}),async()=>{await new Promise(r=>setTimeout(r,20));await assert.rejects(archive.getCasesForMap())});
 const delayed=actualArchiveStorage({execute:async()=>{await new Promise(r=>setTimeout(r,150));return {rows:[record]}}});
 await assert.rejects(runLegacyArchiveRequest(context({expiresAt:new Date(Date.now()+100).toISOString()}),()=>delayed.searchCasesByText("synthetic")),/Case evidence/);
 process.env.ATLAS_TENANT_ID="synthetic-tenant";process.env.ATLAS_ORGANIZATION_ID="synthetic-organization";process.env.ATLAS_DATA_ENVIRONMENT="production";
 assert.throws(()=>assertLegacyArchiveAccess(),/Case evidence/);delete process.env.ATLAS_DATA_ENVIRONMENT;delete process.env.ATLAS_TENANT_ID;delete process.env.ATLAS_ORGANIZATION_ID;
 assert.equal(assertLegacyArchiveAccess().tenantId,"synthetic-tenant","unadmitted development jobs retain canonical scope");
 await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve)});
 const url=`http://127.0.0.1:${server.address().port}/api/cases/map`;
 for(const claims of [{patient_ids:["SYN-ONLY"]},{facility_ids:["SYN-ONLY"]},{region_ids:["SYN-ONLY"]},{investigation_ids:["SYN-ONLY"]}])for(const path of ["/api/cases/map","/api/case-studies","/api/alerts","/api/profile"]){
  const before=queries,response=await fetch(`http://127.0.0.1:${server.address().port}${path}`,{headers:{authorization:"Bearer "+auth.sign(claims)}});assert.equal(response.status,403);assert.equal(response.headers.get("cache-control"),"private, no-store");assert.deepEqual(await response.json(),{code:LEGACY_ARCHIVE_UNAVAILABLE_CODE,message:"Case evidence is unavailable for this access scope."});assert.equal(queries,before)
 }
 const beforeImport=importHandlers;
 const deniedImport=await fetch(`http://127.0.0.1:${server.address().port}/api/sourcer/import`,{method:"POST",headers:{authorization:"Bearer "+auth.sign({roles:["administrator"],purpose_of_use:"system_operations",patient_ids:["SYN-ONLY"]})}});
 assert.equal(deniedImport.status,403);assert.equal(importHandlers,beforeImport);
 const admittedImport=await fetch(`http://127.0.0.1:${server.address().port}/api/sourcer/import`,{method:"POST",headers:{authorization:"Bearer "+auth.sign({roles:["administrator"],purpose_of_use:"system_operations"})}});
 assert.equal(admittedImport.status,200);assert.equal(importHandlers,beforeImport+1);
 const valid=await fetch(url,{headers:{authorization:"Bearer "+auth.sign()}});assert.equal(valid.status,200);assert.equal((await valid.json())[0].id,record.id);
 const foreign=await fetch(url,{headers:{authorization:"Bearer "+auth.sign({tenant_id:"SYN-OTHER"})}});assert.equal(foreign.status,401);
 // A scoped difficult-case workflow keeps its admitted narrative path, while
 // actual archive methods deny all grounding before SQL and report unavailable.
 const prompts=[];let ddxResult;const beforeDdx=queries;
 const ddx=compileNode(ddxNode.arguments.at(-1),source,{...ddxContract, describeExposures, exposureRecordSchema, historyGaps, assertLegacyModelInvocation,summarizeCaseRetrieval,storage:archive,
  getEmbeddingStatus:()=>({running:false,done:1}),embedText:async()=>[1,0,0],fetchLiteratureContext:async()=>"",
  callClaude:async messages=>{prompts.push(messages[0].content);return JSON.stringify({differential:[]})},repairJson:x=>x});
 const ddxRes={status(){return this},json(value){ddxResult=value;return this}};
 await runLegacyArchiveRequest(context({patientIds:["SYN-ONLY"]}),()=>ddx({body:{presentation:"A fictional synthetic difficult-case presentation"}},ddxRes));
 assert.equal(queries,beforeDdx);assert.equal(ddxResult.grounding.status,"unavailable");assert.equal(ddxResult.grounding.text,"failed");assert.equal(ddxResult.grounding.vector,"failed");assert.deepEqual(ddxResult.similarTrajectories,[]);assert.equal(prompts.length,1);assert.doesNotMatch(prompts[0],/SYN-UNRESOLVED|Fictional evidence/);
 // Real query-cache/observer behavior: a failed refresh removes prior evidence,
 // including when the cause is network/server failure rather than an empty list.
 const client=new QueryClient({queryCache:createArchiveAwareQueryCache(),defaultOptions:{queries:{retry:false}}});
 client.setQueryData(["/api/cases/map"],[{id:"SYN-OLD-PRIVATE"}]);client.setQueryData(["/unrelated"],"preserved");
 const observer=new QueryObserver(client,{queryKey:["/api/cases/map"],enabled:false});const unsubscribe=observer.subscribe(()=>{});
 for(const error of [Error("scope denied"),new TypeError("network unavailable")]){
  await assert.rejects(client.fetchQuery({queryKey:["/api/cases/map"],queryFn:async()=>{throw error},retry:false}));
  assert.equal(client.getQueryData(["/api/cases/map"]),undefined);assert.equal(observer.getCurrentResult().data,undefined);assert.equal(observer.getCurrentResult().dataUpdatedAt,0);
 }
 assert.equal(client.getQueryData(["/unrelated"]),"preserved");
 await client.fetchQuery({queryKey:["/api/cases/map"],queryFn:async()=>[]});assert.deepEqual(client.getQueryData(["/api/cases/map"]),[]);
 await client.fetchQuery({queryKey:["/api/cases/map"],queryFn:async()=>[{id:"SYN-FRESH"}]});assert.equal(client.getQueryData(["/api/cases/map"])[0].id,"SYN-FRESH");
 const notice=renderToStaticMarkup(React.createElement(ArchiveAccessMessage,{unavailable:true}));assert.match(notice,/role="alert"/);assert.match(notice,/does not mean the archive is empty/);assert.doesNotMatch(notice,/SYN-OLD|SYN-FRESH/);
 assert.equal(renderToStaticMarkup(React.createElement(ArchiveAccessMessage,{unavailable:false})),"");assert.equal(isLegacyArchiveQuery(["/api/cases-malicious"]),false);
 unsubscribe();client.clear();
 console.log("Legacy archive passed actual signed HTTP/auth/permission/domain/query boundaries; all14 covered methods deny unresolved patient/facility/region/investigation scope, wrong purpose/role/expiry/deployment before SQL; immutable async context/concurrency and post-read expiry denial; no origin/license bypass; valid map DTO; real QueryClient/observer failed-refresh removal, empty vs unavailable and recovery, and notice SSR. Fake identity/DB/audit/consent in HTTP; no live source/model, browser E2E or clinical admission.");
}finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));restore();}
