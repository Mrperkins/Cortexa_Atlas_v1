import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { ZodError } from "zod";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PgDialect } from "drizzle-orm/pg-core";
import { workflowFingerprint } from "../shared/continuous-workflow.ts";
import { CONTRIBUTION_USEFULNESS_EVENT, prepareContributionUsefulness, readContributionUsefulness } from "../server/command/contribution-usefulness.ts";
import { contributionUsefulnessInputSchema, usefulnessBlockers } from "../shared/contribution-usefulness.ts";
import { projectSyntheticContributionExpertise } from "../shared/synthetic-contribution-expertise.ts";
import { CLINICIAN_ACTOR_LINK_EVENT } from "../server/command/clinician-actor-links.ts";
import { ContributionUsefulnessView } from "../client/src/components/command/contribution-usefulness.tsx";
import { reduceCanonicalEvent, emptyCanonicalProjectionState } from "../server/command/reducer.ts";

const context = { dataEnvironment:"synthetic_validation",principal:{
  actorId:"synthetic-admin",actorType:"synthetic",synthetic:true,tenantId:"fixture",organizationId:"fixture-org",
  roles:["administrator"],purposeOfUse:"healthcare_operations",facilityIds:[],regionIds:[],patientIds:[],investigationIds:[],
}};
const input = {investigationId:"SYN-INV",outcomeId:"SYN-OUTCOME",contributionId:"SYN-C",verdict:"useful",
  reason:"Independent reviewed contribution usefulness",expectedSequence:0,idempotencyKey:"fixture-useful-1"};
const attribution = {policy:"outcome_attribution_v1",reviewerActorId:"synthetic-admin",reviewedAt:"2026-01-01T00:00:00Z",
  contributions:[{contributionId:"SYN-C",authorId:"synthetic-author",sourceEventId:"SYN-CONTRIBUTION-EVENT"}]};
let certainty="clinician_confirmed", outcomeEventId="SYN-OUTCOME-EVENT", sourceAvailable=true, linkActive=true;
let reviews=[], calls=0, outage=false;
let linkRecordedAt="2026-01-01T00:00:00.125Z";
const linkId="SYN-CLINK-"+workflowFingerprint({actorId:"synthetic-author"});
const dialect=new PgDialect();
const database={execute:async query=>{
  calls++;if(outage)throw new Error("fixture_database_outage");
  const compiled=dialect.sqlToQuery(query);
  if(compiled.sql.includes("FROM investigation_outcomes AS outcome"))return{rows:sourceAvailable?[{outcomeEventId,certainty,review:attribution}]:[]};
  if(compiled.sql.includes("FROM investigation_contributions AS contribution"))return{rows:sourceAvailable?attribution.contributions:[]};
  if(compiled.params.includes(CONTRIBUTION_USEFULNESS_EVENT))return{rows:reviews};
  if(compiled.params.includes(CLINICIAN_ACTOR_LINK_EVENT))return{rows:linkActive?[{
    stream_id:"clinician_actor_link:"+linkId,event_id:"SYN-LINK-EVENT",stream_sequence:1,actor_id:"synthetic-admin",
    recorded_at:linkRecordedAt,targetId:"SYN-CLINICIAN",payload:{policy:"synthetic_actor_link_v1",
      linkId,actorId:"synthetic-author",clinicianId:"SYN-CLINICIAN",state:"linked",reason:"Reviewed synthetic identity link",
      contributionId:"SYN-C",contributionEventId:"SYN-CONTRIBUTION-EVENT",reviewerActorId:"synthetic-admin",synthetic:true},
  }]:[]};
  return {rows:[]};
}};
const command=await prepareContributionUsefulness(database,context,input);
assert.deepEqual(await prepareContributionUsefulness(database,context,input),command);
assert.equal(command.payload.certainty,undefined,"mutable eligibility is not frozen into the review payload");
assert.equal(command.payload.reviewerActorId,context.principal.actorId);
assert.equal(command.payload.contributionEventId,"SYN-CONTRIBUTION-EVENT");
assert.equal(command.occurredAt,undefined);
reviews=[{stream_id:"contribution_usefulness:"+command.aggregateId,event_id:"SYN-REVIEW-EVENT",stream_sequence:1,
  actor_id:"synthetic-admin",recorded_at:new Date("2026-01-01T00:00:00.125Z"),payload:{...command.payload,synthetic:true}}];
let overview=await readContributionUsefulness(database,context,"SYN-INV");
assert.equal(overview.reviews[0].syntheticPrerequisitesMet,true);
assert.equal(overview.reviews[0].recordedAt,"2026-01-01T00:00:00.125Z");
assert.equal(overview.creditAwarded,false);assert.equal(overview.realIdentityVerified,false);assert.equal(overview.clinicalUseAuthorized,false);
assert.equal(overview.syntheticExpertise.clinicians[0].score,6);
assert.deepEqual(overview.syntheticExpertise.clinicians[0].cases[0],{
  evidenceId:overview.syntheticExpertise.clinicians[0].cases[0].evidenceId,outcomeId:"SYN-OUTCOME",
  outcomeEventId:"SYN-OUTCOME-EVENT",reviewEventIds:["SYN-REVIEW-EVENT"],
  lastReviewRecordedAt:"2026-01-01T00:00:00.125Z",
  contributionEventIds:["SYN-CONTRIBUTION-EVENT"],clinicianLinkEventIds:["SYN-LINK-EVENT"],
});
assert.deepEqual((await readContributionUsefulness(database,context,"SYN-INV")).syntheticExpertise.clinicians,
  overview.syntheticExpertise.clinicians,"refresh cannot increment a derived score");
const currentReview=overview.reviews[0],asOf="2026-11-24T14:00:00Z";
const score=(values)=>projectSyntheticContributionExpertise(values,asOf,0).clinicians[0]?.score??null;
assert.equal(score([currentReview,currentReview]),6,"replayed reviews count one case");
const secondContribution={...currentReview,reviewId:"SYN-REVIEW-SECOND",contributionId:"SYN-C2",eventId:"SYN-REVIEW-EVENT2",contributionEventId:"SYN-CONTRIBUTION-EVENT2"};
assert.equal(score([currentReview,secondContribution]),6,"two contributions for the same clinician/outcome do not reward volume");
assert.equal(score([currentReview,{...secondContribution,outcomeId:"SYN-OUTCOME2",outcomeEventId:"SYN-OUTCOME-EVENT2"}]),12);
assert.equal(score([{...currentReview,verdict:"withdrawn",syntheticPrerequisitesMet:false,blockers:["review_withdrawn"]}]),null);
assert.equal(score([{...currentReview,recordedAt:"2026-11-25T00:00:00Z"}]),null);
assert.equal(score([currentReview,{...secondContribution,outcomeEventId:"SYN-CONFLICTING-OUTCOME"}]),null);
assert.equal(projectSyntheticContributionExpertise([currentReview],asOf,1).status,"unavailable");
for(const value of ["possible","probable","inconclusive","false_signal",null]){
  assert.ok(usefulnessBlockers("useful",value,true,"SYN-CLINICIAN").includes("outcome_not_confirmed"));
}
for(const verdict of ["uncertain","not_useful","withdrawn"]){
  assert.ok(usefulnessBlockers(verdict,"clinician_confirmed",true,"SYN-CLINICIAN").length>0);
}
outcomeEventId="SYN-CORRECTED-OUTCOME";
overview=await readContributionUsefulness(database,context,"SYN-INV");
assert.ok(overview.reviews[0].blockers.includes("source_unavailable_or_changed"));
assert.equal(overview.syntheticExpertise.clinicians[0].score,null);
outcomeEventId="SYN-OUTCOME-EVENT";linkActive=false;
assert.ok((await readContributionUsefulness(database,context,"SYN-INV")).reviews[0].blockers.includes("clinician_link_unavailable"));
assert.equal((await readContributionUsefulness(database,context,"SYN-INV")).syntheticExpertise.clinicians.length,0);
linkActive=true;linkRecordedAt="2099-01-01T00:00:00Z";
assert.equal((await readContributionUsefulness(database,context,"SYN-INV")).syntheticExpertise.clinicians.length,0,
  "a future identity link cannot support current synthetic points");
linkRecordedAt="2026-01-01T00:00:00.125Z";
linkActive=true;sourceAvailable=false;
assert.equal((await readContributionUsefulness(database,context,"SYN-INV")).reviews[0].syntheticPrerequisitesMet,false);
const withdrawal=await prepareContributionUsefulness(database,context,{...input,verdict:"withdrawn",expectedSequence:1});
assert.equal(withdrawal.payload.contributionEventId,"SYN-CONTRIBUTION-EVENT","withdrawal retains lineage without source availability");
sourceAvailable=true;
for(const ctx of [
  {...context,dataEnvironment:"production"},{...context,dataEnvironment:"staging"},
  {...context,principal:{...context.principal,roles:["clinician"]}},
  {...context,principal:{...context.principal,purposeOfUse:"research"}},
  {...context,principal:{...context.principal,synthetic:false,actorType:"human"}},
  {...context,principal:{...context.principal,investigationIds:["SYN-OTHER"]}},
]){
  const before=calls;await assert.rejects(prepareContributionUsefulness(database,ctx,input),/access_denied|requires_synthetic/);assert.equal(calls,before);
}
await assert.rejects(prepareContributionUsefulness(database,{...context,principal:{...context.principal,actorId:"synthetic-author"}},input),/self_review_access_denied/);
assert.equal(contributionUsefulnessInputSchema.safeParse({...input,reviewerActorId:"forged"}).success,false);
const saved=reviews[0];reviews=[{...saved,payload:{...saved.payload,policy:"invalid"}}];
overview=await readContributionUsefulness(database,context,"SYN-INV");assert.equal(overview.reviews.length,0);assert.equal(overview.unavailableCount,1);
assert.equal(overview.syntheticExpertise.status,"unavailable");assert.deepEqual(overview.syntheticExpertise.clinicians,[]);
await assert.rejects(prepareContributionUsefulness(database,context,{...input,verdict:"withdrawn"}),/source_not_ready/);
reviews=[saved];outage=true;
await assert.rejects(readContributionUsefulness(database,context,"SYN-INV"),/fixture_database_outage/);
outage=false;overview=await readContributionUsefulness(database,context,"SYN-INV");
const state=emptyCanonicalProjectionState();assert.equal(reduceCanonicalEvent(state,{eventType:command.eventType}),state);
const html=renderToStaticMarkup(React.createElement(ContributionUsefulnessView,{
  investigationId:"SYN-INV",outcome:{id:"SYN-OUTCOME",decisiveContributionReview:attribution},data:overview,pending:false,failed:false,onSave:()=>{},
}));
assert.match(html,/No reputation credit/);assert.match(html,/SYN-CONTRIBUTION-EVENT/);assert.match(html,/Withdraw usefulness review/);
assert.match(html,/6 synthetic points/);assert.match(html,/This investigation only/);assert.match(html,/SYN-LINK-EVENT/);
const invalidated=renderToStaticMarkup(React.createElement(ContributionUsefulnessView,{
  investigationId:"SYN-INV",outcome:null,data:{...overview,syntheticExpertise:projectSyntheticContributionExpertise([currentReview],asOf,1)},pending:false,failed:false,onSave:()=>{},
}));
assert.match(invalidated,/Expertise calculation unavailable/);assert.doesNotMatch(invalidated,/6 synthetic points/);
assert.match(renderToStaticMarkup(React.createElement(ContributionUsefulnessView,{
  investigationId:"SYN-INV",outcome:null,pending:false,failed:true,onSave:()=>{},
})),/Usefulness review data unavailable/);

const routes=ts.createSourceFile("wave2-routes.ts",readFileSync("server/command/wave2-routes.ts","utf8"),ts.ScriptTarget.Latest,true);
const registered=[];
function visit(node){if(ts.isCallExpression(node)&&ts.isPropertyAccessExpression(node.expression)&&node.expression.expression.getText(routes)==="app"&&node.arguments[0]?.text?.endsWith("/contribution-usefulness"))registered.push(node);ts.forEachChild(node,visit);}
visit(routes);assert.equal(registered.length,2);assert.ok(registered.every(n=>n.arguments[1].getText(routes)==="requireAdministration"));
function expression(node){return ts.transpileModule("("+node.getText(routes)+")",{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;}
const errorFn=routes.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text==="wave2Error");
const wave2Error=new Function("ZodError","return "+expression(errorFn))(ZodError);
const services={db:database,getAtlasContext:req=>req.context,param:x=>x,responseEnvelope:()=>({productionActivation:"blocked"}),
  contributionUsefulnessInputSchema,readContributionUsefulness,recordSyntheticContributionUsefulness:(ctx,i)=>prepareContributionUsefulness(database,ctx,i),wave2Error};
async function invoke(method,body,ctx=context){
 const node=registered.find(n=>n.expression.name.text===method);
 const handler=new Function(...Object.keys(services),"return "+expression(node.arguments[2]))(...Object.values(services));
 let status=200,payload;const res={status:x=>{status=x;return res;},json:x=>{payload=x;return res;}};
 await handler({body,context:ctx,params:{id:"SYN-INV"}},res);return{status,payload};
}
assert.equal((await invoke("get")).payload.reviews.length,1);
assert.equal((await invoke("get")).payload.syntheticExpertise.clinicians[0].score,6);
assert.equal((await invoke("post",input)).status,202);
assert.equal((await invoke("post",{...input,creditAwarded:true})).status,400);
assert.equal((await invoke("post",input,{...context,principal:{...context.principal,actorId:"synthetic-author"}})).status,403);
sourceAvailable=false;assert.equal((await invoke("post",input)).status,409);
console.log("Contribution usefulness passed source-derived 6-point synthetic expertise, replay/volume deduplication, 12-point distinct-outcome case, source/link/withdrawal invalidation, malformed-latest/outage handling, scope denial, actual HTTP handlers and SSR (fake DB/services; no real credit/network).");
