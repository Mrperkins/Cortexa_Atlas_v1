import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { ZodError } from "zod";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { assessWorldEvidence, worldRecordSchema, worldPreviewResponseSchema } from "../shared/world-evidence.ts";
import { previewWorldEvidence, worldEvidenceFixtures } from "../server/command/world-evidence-preview.ts";
import { WorldEvidencePreviewView } from "../client/src/components/command/world-evidence-preview.tsx";
import { facilityRegisteredCommandSchema } from "../server/command/contracts.ts";

const asOf="2026-11-25T18:00:00Z";
const context={dataEnvironment:"synthetic_validation",principal:{actorId:"SYN-ADMIN",actorType:"synthetic",synthetic:true,
 tenantId:"SYN-TENANT",organizationId:"SYN-ORG",roles:["administrator"],purposeOfUse:"healthcare_operations"}};
const scope={tenantId:"SYN-TENANT",dataEnvironment:"synthetic_validation",regionId:"SYN-REGION",asOf,
 windowStart:"2026-11-25T17:00:00Z",windowEnd:asOf,use:"regional_briefing"};
const records=worldEvidenceFixtures(scope.tenantId,scope.dataEnvironment,asOf),copy=v=>JSON.parse(JSON.stringify(v));
assert.equal(records.length,10);assert.equal(new Set(records.map(r=>r.kind)).size,10);
// BASE-01.world_contract_baseline: reuse the existing verification vocabulary
// without making source verification an observation/clinical confirmation.
for(const verification of ["unverified","source_verified","clinician_verified","system_verified"]){
 assert.equal(facilityRegisteredCommandSchema.parse({idempotencyKey:"synthetic-world-baseline",facilityId:"SYN-FAC",displayName:"Fictional facility",facilityType:"ems_agency",verification}).verification,verification);
 const forecast=JSON.parse(JSON.stringify(records.find(r=>r.kind==="forecast_artifact")));forecast.verification=verification;
 assert.equal(worldRecordSchema.parse(forecast).evidenceState,"forecast");
}
const by=kind=>copy(records.find(r=>r.kind===kind));
const reject=(kind,change)=>{const r=by(kind);change(r);assert.equal(worldRecordSchema.safeParse(r).success,false,kind);};
reject("environmental_observation",r=>r.evidenceState="forecast");
reject("environmental_observation",r=>r.payload.measurementBasis="modeled");
reject("environmental_observation",r=>r.payload.quantity.unit=null);
reject("environmental_observation",r=>r.payload.quantity.value=NaN);
reject("environmental_observation",r=>r.coverage.state="not_covered"); // known zero cannot mean missing
reject("environmental_observation",r=>r.times.event.start="2026-11-25T19:00:00Z");
reject("environmental_observation",r=>r.times.event.end="2026-11-25T19:00:00Z");
reject("forecast_artifact",r=>r.evidenceState="observed");
reject("forecast_artifact",r=>r.payload.interval.lower=11);
reject("forecast_artifact",r=>r.payload.quantity.unit=null);
reject("forecast_artifact",r=>r.payload.validPeriod.end="2026-11-24T18:00:00Z");
reject("briefing_card",r=>r.payload.claimState="forecast");
reject("industrial_asset",r=>r.payload.releaseStatus="reported_release");
reject("industrial_asset",r=>r.payload.measuredDose={value:5,unit:"mg"});
reject("vector_observation",r=>r.payload.count=0);
reject("vector_observation",r=>r.payload.pathogenId="SYN-VIRUS");
reject("vector_observation",r=>{r.payload.evidenceLevel="pathogen_detected";r.payload.pathogenId="SYN-VIRUS";});
reject("vector_observation",r=>{r.evidenceState="observed";r.payload.evidenceLevel="abundance";r.payload.count=0;});
reject("population_series",r=>{r.payload.denominator=100;r.payload.denominatorUnit=null;});
reject("exposure_context",r=>r.payload.assertion="confirmed_cause");
reject("hazard",r=>r.source.rightsReviewRef=null);
reject("hazard",r=>r.times.publishedAt="2026-11-25T20:00:00Z");
reject("hazard",r=>r.supersedesId=r.id);
reject("hazard",r=>r.times.event.end="2026-11-23T20:00:00Z");
reject("hazard",r=>r.source.rawSnapshotHash="unknown");
reject("hazard",r=>r.payload.extraDiagnosis="model conclusion");
reject("hazard",r=>r.dataEnvironment="production");
reject("hazard",r=>r.dataEnvironment="staging");

const air=by("environmental_observation");
assert.equal(assessWorldEvidence(air,scope).usableAsContext,true);
assert.equal(air.payload.quantity.value,0,"known zero survives");
for(const [change,reason] of [
 [r=>{r.source.rightsState="unknown";r.source.licenseId=null;r.source.rightsReviewRef=null;},"rights_unavailable_for_use"],
 [r=>r.source.rightsState="withdrawn","rights_unavailable_for_use"],
 [r=>r.source.permittedUses=["research"],"rights_unavailable_for_use"],
 [r=>r.coverage.state="unknown","coverage_unavailable_for_region"],
 [r=>r.coverage.state="partial","coverage_unavailable_for_region"],
 [r=>r.coverage.regionIds=["SYN-OTHER"],"coverage_unavailable_for_region"],
 [r=>r.times.publishedAt=null,"publication_time_unknown"],
 [r=>r.times.expiresAt=asOf,"expired"],
 [r=>r.times.ingestedAt="2026-11-25T19:00:00Z","not_available_at_as_of"],
 [r=>r.verification="unverified","source_unverified"],
 [r=>r.dataQualityState="conflicting","data_quality_not_complete"],
 [r=>r.payload.quantity.value=null,"value_unknown"],
 [r=>r.times.event.start=null,"event_time_unknown"],
 [r=>{r.times.event.start="2026-11-23T18:00:00Z";r.times.event.end="2026-11-24T18:00:00Z";},"outside_requested_window"],
 ]) { const r=copy(air);change(r);const fit=assessWorldEvidence(r,scope);assert.equal(fit.usableAsContext,false);assert.ok(fit.reasons.includes(reason),reason);assert.equal(fit.clinicalUseAllowed,false); }
assert.throws(()=>assessWorldEvidence(air,{...scope,tenantId:"OTHER"}),/scope_denied/);
assert.throws(()=>assessWorldEvidence(air,{...scope,dataEnvironment:"production"}),/scope_denied/);
assert.throws(()=>assessWorldEvidence(air,{...scope,windowStart:"2026-12-01T00:00:00Z"}),/window_invalid/);
const exposure=by("exposure_context");
assert.ok(assessWorldEvidence(exposure,scope).reasons.includes("case_context_scope_unavailable"));
const caseFit=assessWorldEvidence(exposure,{...scope,use:"case_context",caseId:"SYN-CASE"});
assert.ok(!caseFit.reasons.includes("case_context_scope_unavailable"));assert.ok(caseFit.reasons.includes("linked_evidence_not_resolved"));
assert.ok(assessWorldEvidence(by("forecast_artifact"),scope).reasons.includes("linked_evidence_not_resolved"));
const before=JSON.stringify(records);records.forEach(r=>assessWorldEvidence(r,scope));assert.equal(JSON.stringify(records),before,"preflight does not mutate source/version truth");
for(const ctx of [{...context,dataEnvironment:"production"},{...context,dataEnvironment:"staging"},
 {...context,principal:{...context.principal,roles:["clinician"]}},
 {...context,principal:{...context.principal,purposeOfUse:"research"}},
 {...context,principal:{...context.principal,synthetic:false}},
 {...context,principal:{...context.principal,actorType:"human"}}]) assert.throws(()=>previewWorldEvidence(ctx,asOf),/requires_synthetic|access_denied/);
const report=previewWorldEvidence(context,asOf);assert.equal(report.rows.length,10);assert.equal(report.persistenceApplied,false);
assert.deepEqual(previewWorldEvidence(context,asOf),report,"repeat same fixture/as-of is deterministic");
assert.equal(report.publicRecordsImported,0);assert.equal(report.clinicalUseAllowed,false);
assert.throws(()=>worldPreviewResponseSchema.parse({...report,clinicalUseAllowed:true}));
assert.throws(()=>worldPreviewResponseSchema.parse({...report,sourceMode:"live"}));
const html=renderToStaticMarkup(React.createElement(WorldEvidencePreviewView,{data:report,failed:false}));
assert.match(html,/forecast/);assert.match(html,/0 ug\/m3/);assert.match(html,/unknown or not applicable/);assert.match(html,/context for review|linked evidence not resolved/);assert.match(html,/Clinical use: blocked/);
const failed=renderToStaticMarkup(React.createElement(WorldEvidencePreviewView,{data:report,failed:true}));
assert.match(failed,/unavailable/);assert.doesNotMatch(failed,/SYN-WORLD-AIR/);
const empty=renderToStaticMarkup(React.createElement(WorldEvidencePreviewView,{data:{...report,rows:[]},failed:false}));assert.match(empty,/does not establish absence/);

// Execute the actual registered callback and error mapping; this is not a full
// authenticated middleware, HTTP server or browser test.
const file=ts.createSourceFile("wave2-routes.ts",readFileSync("server/command/wave2-routes.ts","utf8"),ts.ScriptTarget.Latest,true);
const nodes=[];function visit(n){if(ts.isCallExpression(n)&&n.arguments[0]?.text==="/api/v1/command/world-evidence-preview")nodes.push(n);ts.forEachChild(n,visit);}visit(file);
assert.equal(nodes.length,1);assert.equal(nodes[0].expression.name.text,"get");assert.equal(nodes[0].arguments[1].getText(file),"requireAdministration");
const expression=n=>ts.transpileModule("("+n.getText(file)+")",{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const err=file.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text==="wave2Error");
const wave2Error=new Function("ZodError","return "+expression(err))(ZodError);
const handler=new Function("previewWorldEvidence","getAtlasContext","wave2Error","return "+expression(nodes[0].arguments[2]))(ctx=>previewWorldEvidence(ctx,asOf),req=>req.context,wave2Error);
function invoke(ctx){let status=200,body;const res={setHeader:(k,v)=>{assert.equal(k,"Cache-Control");assert.equal(v,"no-store");},status:s=>{status=s;return res;},json:v=>{body=v;return res;}};handler({context:ctx},res);return{status,body};}
assert.equal(invoke(context).body.rows.length,10);
assert.equal(invoke({...context,dataEnvironment:"production"}).status,503);
assert.equal(invoke({...context,principal:{...context.principal,roles:["clinician"]}}).status,403);
console.log("World evidence preflight passed 10 object contracts, evidence/verification separation, units/zero/missing coverage, source rights, temporal/geographic/case fit, no inferred release/infection/dose, unresolved-link exclusion, scoped synthetic-only API callback and failed/empty SSR. No DB, public ingestion, provider or clinical validation.");
