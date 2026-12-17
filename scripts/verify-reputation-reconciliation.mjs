import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { ZodError } from "zod";
import { PgDialect } from "drizzle-orm/pg-core";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readReputationReconciliation } from "../server/command/reputation-reconciliation.ts";
import { ReputationReconciliationView } from "../client/src/components/command/reputation-reconciliation.tsx";

const context={dataEnvironment:"synthetic_validation",principal:{actorId:"synthetic-admin",actorType:"synthetic",synthetic:true,
  tenantId:"fixture",organizationId:"fixture-org",roles:["administrator"],purposeOfUse:"healthcare_operations",
  facilityIds:[],regionIds:[],patientIds:[],investigationIds:[]}};
let rows=[{id:"SYN-SAME-ID",reputation_score:12400},{id:"ZERO",reputation_score:0},{id:"INVALID",reputation_score:-1}];
let current=[{clinicianId:"SYN-SAME-ID",synthetic:true,reputation:{policy:"verified_outcomes_v1",score:6,evidenceIds:["SYN-E"],sourceEventIds:["SYN-EVENT"]}}];
let outage=false,canonicalOutage=false,calls=0,canonicalCalls=0;
const dialect=new PgDialect();
const database={execute:async query=>{
  calls++;if(outage)throw new Error("fixture_database_outage");
  const value=dialect.sqlToQuery(query);
  assert.match(value.sql,/SELECT id, reputation_score FROM specialists/);
  assert.match(value.sql,/WHERE tenant_id = \$1/);assert.match(value.sql,/data_environment = \$2/);
  assert.deepEqual(value.params,[context.principal.tenantId,context.dataEnvironment]);
  assert.doesNotMatch(value.sql,/UPDATE|DELETE|INSERT/i);
  return{rows};
}};
const reader=async(ctx,asOf)=>{canonicalCalls++;assert.equal(ctx,context);assert.ok(Number.isFinite(Date.parse(asOf)));
  if(canonicalOutage)throw new Error("fixture_canonical_outage");return current;};
const read=()=>readReputationReconciliation(database,context,reader);
const before=JSON.stringify(rows);let report=await read();
assert.equal(report.legacy[0].storedScore,12400);assert.equal(report.legacy[0].replacementScore,null);
assert.equal(report.legacy[1].storedScore,0);assert.equal(report.legacy[1].valueState,"recorded_unverified");
assert.equal(report.legacy[2].storedScore,null);assert.equal(report.legacy[2].valueState,"invalid_unavailable");
assert.equal(report.currentSyntheticEvidence[0].score,6);assert.equal(report.identityMappingEstablished,false,
  "even identical IDs cannot join legacy history to a canonical identity");
assert.equal(report.changesApplied,false);assert.equal(report.clinicalRoutingAllowed,false);
assert.deepEqual((await read()).legacy,report.legacy);assert.equal(JSON.stringify(rows),before);
for(const ctx of [{...context,dataEnvironment:"production"},{...context,dataEnvironment:"staging"},
  {...context,principal:{...context.principal,roles:["clinician"]}},
  {...context,principal:{...context.principal,purposeOfUse:"research"}},
  {...context,principal:{...context.principal,synthetic:false,actorType:"human"}}]){
  const n=calls+canonicalCalls;await assert.rejects(readReputationReconciliation(database,ctx,reader),/access_denied|requires_synthetic/);
  assert.equal(calls+canonicalCalls,n,"denied before legacy or canonical reads");
}
outage=true;await assert.rejects(read(),/fixture_database_outage/);outage=false;
canonicalOutage=true;await assert.rejects(read(),/fixture_canonical_outage/);canonicalOutage=false;
const savedCurrent=current;current=[{...current[0],reputation:{...current[0].reputation,sourceEventIds:[]}}];
await assert.rejects(read(),/source_unavailable/);current=savedCurrent;
const savedRows=rows;rows=Array.from({length:201},(_,i)=>({id:"LEGACY-"+i,reputation_score:i}));
report=await read();assert.equal(report.legacy.length,200);assert.equal(report.truncated.legacy,true);
rows=savedRows;report=await read();
const html=renderToStaticMarkup(React.createElement(ReputationReconciliationView,{data:report,failed:false}));
assert.match(html,/12400/);assert.match(html,/stored unverified total: 0/);assert.match(html,/SYN-EVENT/);assert.match(html,/preserved unchanged/);
const failed=renderToStaticMarkup(React.createElement(ReputationReconciliationView,{data:report,failed:true}));
assert.match(failed,/Reconciliation unavailable/);assert.doesNotMatch(failed,/12400|SYN-EVENT/);

const file=ts.createSourceFile("routes.ts",readFileSync("server/command/wave2-routes.ts","utf8"),ts.ScriptTarget.Latest,true);
const nodes=[];function visit(node){if(ts.isCallExpression(node)&&node.arguments[0]?.text==="/api/v1/command/reputation-reconciliation")nodes.push(node);ts.forEachChild(node,visit);}visit(file);
assert.equal(nodes.length,1,"read-only route; no write endpoint");assert.equal(nodes[0].expression.name.text,"get");
assert.equal(nodes[0].arguments[1].getText(file),"requireAdministration");
function expression(node){return ts.transpileModule("("+node.getText(file)+")",{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;}
const errorNode=file.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text==="wave2Error");
const wave2Error=new Function("ZodError","return "+expression(errorNode))(ZodError);
const services={db:database,getAtlasContext:r=>r.context,responseEnvelope:()=>({productionActivation:"blocked"}),
 readReputationReconciliation,explainClinicianMatches:async(ctx,request)=>{
   assert.deepEqual(request.diseaseConceptIds,[]);assert.deepEqual(request.phenotypeConceptIds,[]);return reader(ctx,request.asOf);
 },wave2Error};
const handler=new Function(...Object.keys(services),"return "+expression(nodes[0].arguments[2]))(...Object.values(services));
async function invoke(ctx=context){let status=200,body;const res={setHeader:(key,value)=>{assert.equal(key,"Cache-Control");assert.equal(value,"no-store");},status:x=>{status=x;return res;},json:x=>{body=x;return res;}};
 await handler({context:ctx},res);return{status,body};}
assert.equal((await invoke()).body.legacy[0].storedScore,12400);
assert.equal((await invoke({...context,principal:{...context.principal,roles:["clinician"]}})).status,403);
outage=true;assert.equal((await invoke()).status,500);outage=false;
console.log("Reputation reconciliation passed preserved legacy totals/zero/invalid values, no guessed identity/replacement/write, current lineage, stable reads, admission denial, truncation, outages, registered read-only HTTP handler and SSR (fake DB/services; no historical reconstruction or clinical credit).");
