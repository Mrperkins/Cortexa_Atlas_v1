import { exposuresFromExtraction } from "../shared/exposure-record.ts";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import crypto from "node:crypto";
import { buildManualSourceProvenance, countSourceProvenance } from "../shared/source-provenance.ts";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IMPORT_ADMISSION_POLICY, planLegacyImport, canQueueSourceImport, summarizeSourceImport } from "../shared/import-admission.ts";
import { isCommercialUseOk } from "../server/seed/license.ts";
import { COMMERCIAL_LICENSE_IDS } from "../shared/source-license.ts";
import { demoAdapter } from "../server/seed/sources/demoCases.ts";
import { normalizeCase } from "../server/seed/normalize.ts";
import { SourceImportNotice } from "../client/src/components/source-import-notice.tsx";
import { hasSufficientClinicalContent, buildMetadataOnlyLiteratureRecord } from "../server/safety/truth.ts";

const file=ts.createSourceFile("routes.ts",readFileSync("server/routes.ts","utf8"),ts.ScriptTarget.Latest,true);
function route(path){const out=[];function visit(n){if(ts.isCallExpression(n)&&n.arguments[0]?.text===path)out.push(n);ts.forEachChild(n,visit);}visit(file);assert.equal(out.length,1);return out[0];}
const expression=(node,source=file)=>ts.transpileModule("("+node.getText(source)+")",{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const node=route("/api/sourcer/import");assert.equal(node.arguments[1].getText(file),"requireAdministration");
let environment="development",writes=[],lookups=[],studies=[],events=[],alerts=0,failWrite=false,conflictWrite=false,failStudy=false,failTotals=false;
const stored=new Map();
const storage={
 getCase:async id=>{lookups.push(id);return stored.get(id);},
 importSourceBatch:async entries=>{
  const staged=new Map(stored),newWrites=[],newStudies=[],imported=[];let duplicateCount=0,conflictCount=0;
  for(const {case:row,study} of entries){
   lookups.push(row.id);if(staged.has(row.id)){duplicateCount++;continue;}
   if(failWrite)throw Error("SYN-CONFIDENTIAL-PAYLOAD");
   if(conflictWrite){conflictCount++;continue;}
   staged.set(row.id,row);newWrites.push(row);
   if(study){if(failStudy)throw Error("SYN-CONFIDENTIAL-PAYLOAD");newStudies.push(study);}
   imported.push(row.id);
  }
  stored.clear();for(const [key,row] of staged)stored.set(key,row);writes.push(...newWrites);studies.push(...newStudies);
  return{imported,duplicateCount,conflictCount};
 },
 getSourceImportTotals:async()=>{if(failTotals)throw Error("SYN-CONFIDENTIAL-PAYLOAD");return {totalCases:stored.size,totalStudies:studies.length};},
};
const logs=[];const quiet={error:(...v)=>logs.push(v.join(" ")),log:()=>{}};
const helpers={exposuresFromExtraction,buildManualSourceProvenance,countSourceProvenance,crypto,storage,IMPORT_ADMISSION_POLICY,planLegacyImport,isCommercialUseOk,getRuntimeInfo:()=>({dataEnvironment:environment}),indexNewCases:async()=>{alerts++;},broadcastEvent:(...v)=>events.push(v),ontologyEnrichmentRunning:true,console:quiet};
const handler=new Function(...Object.keys(helpers),"return "+expression(node.arguments.at(-1)))(...Object.values(helpers));
async function invoke(cases){let body,status=200;const res={status:n=>{status=n;return res;},json:v=>{body=v;return res;}};await handler({body:{cases}},res);return{status,body};}
const reset=()=>{stored.clear();writes=[];lookups=[];studies=[];events=[];alerts=0;logs.length=0;failWrite=false;conflictWrite=false;failStudy=false;failTotals=false;environment="development";};
const candidate=(id="SYN-VALID",license="CC0-1.0")=>({id,license,symptoms:"Synthetic fixture only",resolved:false});
const prior=process.env.ATLAS_STRICT_LICENSE;
try{
 for(const flag of [undefined,"false","true"]){
  if(flag===undefined)delete process.env.ATLAS_STRICT_LICENSE;else process.env.ATLAS_STRICT_LICENSE=flag;
  for(const license of [undefined,null,"UNKNOWN","PROPRIETARY","CC-BY-NC-4.0","PHYSIONET-DUA","cc0-1.0",{code:"CC0-1.0"}]){
   reset();const c=candidate("SYN-UNKNOWN",license);if(license===undefined)delete c.license;
   const r=await invoke([c]);assert.equal(r.body.rejectedLicense,1);
   assert.equal(writes.length,0);assert.equal(lookups.length,0);assert.equal(events.length,0);assert.equal(alerts,0);
  }
 }
 reset();const c=candidate();c.license="UNKNOWN";const repaired=await invoke([c]);
 console.log(JSON.stringify({scenario:"UNKNOWN license regardless of flag",imported:repaired.body.count,fakeWrites:writes.length,fakeLookups:lookups.length,externalRequests:0,realDatabaseWrites:0}));
 for(const license of COMMERCIAL_LICENSE_IDS){reset();assert.equal(isCommercialUseOk(license),true);const r=await invoke([candidate("SYN-VALID",license)]);assert.equal(r.body.count,1);assert.equal(writes[0].license,license);assert.equal(alerts,1);assert.equal(events.length,1);}
 reset();const demo=demoAdapter(),sourceCases=Array.from(demo.build()).map(c=>normalizeCase(demo.source,c));
 assert.equal(sourceCases.length,10);assert.ok(sourceCases.some(c=>c.id.length>20));
 let r=await invoke(sourceCases);assert.equal(r.body.count,10);assert.equal(studies.length,10);assert.deepEqual(writes.map(c=>c.id),sourceCases.map(c=>c.id));
 const n=events.length;r=await invoke(sourceCases);assert.equal(r.body.count,0);assert.equal(r.body.duplicateCount,10);assert.equal(events.length,n,"duplicate-only batch emits no new event");assert.equal(writes.length,10);
 reset();conflictWrite=true;r=await invoke([{...candidate(),resolved:true,pivot:"Synthetic pivot"}]);assert.equal(r.body.count,0);assert.equal(r.body.conflictCount,1);assert.equal(r.body.duplicateCount,0);assert.equal(studies.length,0);assert.equal(events.length,0);assert.equal(alerts,0);
 reset();environment="production";r=await invoke([{...candidate(),synthetic:true}]);assert.equal(r.body.rejectedSynthetic,1);assert.equal(writes.length,0);assert.equal(lookups.length,0);
 reset();environment="staging";r=await invoke([{...candidate(),dataEnvironment:"development"}]);assert.equal(r.body.rejectedSynthetic,1);assert.equal(writes.length,0);
 reset();const mixed=[candidate(),{...candidate("SYN-META"),recordType:"metadata_only"},candidate("SYN-UNKNOWN","UNKNOWN"),null,{...candidate("SYN-BAD"),symptoms:42},{...candidate("SYN-RESOLVED"),resolved:undefined},{...candidate("SYN-ENV"),dataEnvironment:"production"}];
 r=await invoke(mixed);assert.equal(r.body.count,1);assert.equal(r.body.rejectedMetadataOnly,1);assert.equal(r.body.rejectedLicense,1);assert.equal(r.body.rejectedMalformed,3);assert.equal(r.body.rejectedSynthetic,1);assert.deepEqual(lookups,["SYN-VALID"]);assert.equal(summarizeSourceImport(r.body).level,"info");
 for(const bad of [null,[],Array(51).fill(candidate())]){reset();assert.equal((await invoke(bad)).status,400);assert.equal(writes.length,0);}
 reset();r=await invoke([{...candidate(),id:"x".repeat(161)}]);assert.equal(r.body.rejectedMalformed,1);assert.equal(lookups.length,0);
 reset();failWrite=true;r=await invoke([candidate()]);assert.equal(r.status,500);assert.doesNotMatch(JSON.stringify(r.body)+logs.join(""),/SYN-CONFIDENTIAL-PAYLOAD/);
 // Execute the actual route with staged storage failure: earlier entries never publish.
 reset();failStudy=true;r=await invoke([candidate("SYN-FIRST"),{...candidate("SYN-STUDY"),resolved:true,pivot:"Synthetic pivot"}]);
 assert.equal(r.status,500);assert.equal(writes.length,0);assert.equal(stored.size,0);assert.equal(studies.length,0);assert.equal(events.length,0);assert.equal(alerts,0);
 failStudy=false;r=await invoke([candidate("SYN-FIRST"),{...candidate("SYN-STUDY"),resolved:true,pivot:"Synthetic pivot"}]);
 assert.equal(r.body.count,2);assert.equal(studies.length,1);assert.match(studies[0].id,/^CS-[a-f0-9]{16}$/);
 r=await invoke([candidate("SYN-FIRST"),{...candidate("SYN-STUDY"),resolved:true,pivot:"Synthetic pivot"}]);assert.equal(r.body.duplicateCount,2);assert.equal(studies.length,1);
 reset();failTotals=true;r=await invoke([candidate()]);assert.equal(r.status,500);assert.equal(stored.size,1,"response failure after commit is unknown, not a rollback claim");assert.equal(events.length,0);assert.doesNotMatch(JSON.stringify(r.body),/rollback|SYN-CONFIDENTIAL/);
 // AUDIT-20261125-PROV-01: exercise the actual route, not only a metadata helper.
 reset();r=await invoke([{...candidate(),resolved:true,pivot:"Synthetic pivot",date:"2026-11-25",importedAt:"1900-01-01",sourceProvenance:{attestation:"source_verified"}}]);
 assert.equal(writes[0].source,undefined);assert.equal(studies[0].source,undefined);
 assert.equal(writes[0].timeline[0].done,false);assert.equal(writes[0].timeline[0].time,"Unknown");assert.equal(studies[0].date,"Unknown");
 assert.equal(writes[0].sourceProvenance.attestation,"unverified");assert.notEqual(writes[0].sourceProvenance.ingestedAt,"1900-01-01");
 assert.equal(writes[0].sourceProvenance.ingestedAt,writes[0].importedAt);assert.equal(r.body.provenance.missingSource,1);assert.equal(r.body.provenance.publicationUnknown,1);
 assert.match(summarizeSourceImport(r.body).message,/Rights not verified: 1/);
 reset();r=await invoke([{...candidate(),resolved:true,pivot:"Synthetic",date:"2026-11-25",sourcePubDate:"2014-01-01"}]);
 assert.equal(writes[0].timeline[0].time,"2014-01-01");assert.equal(studies[0].date,"2014-01-01");assert.equal(writes[0].dxDate,"2026-11-25");
 reset();r=await invoke([{...candidate(),sourcePubDate:"2014-01-01",pubDate:"2025-01-01"}]);
 assert.equal(r.body.provenance.publicationConflicting,1);assert.equal(writes[0].sourcePubDate,undefined);assert.equal(writes[0].sourceProvenance.publication.supplied.pubDate,"2025-01-01");
 r=await invoke([{...candidate(),source:"Other source"}]);assert.equal(r.body.count,0);assert.equal(r.body.provenance.missingSource,0);assert.equal(r.body.provenance.unverifiedRights,0);
 assert.equal(canQueueSourceImport({license:"UNKNOWN"}),false);assert.equal(canQueueSourceImport({license:"CC0-1.0",recordType:"metadata_only"}),false);
 // The extraction callback overwrites a model-supplied license with UNKNOWN.
 const extract=route("/api/sourcer/extract");let modelCalls=0;
 const extractor=new Function("getRuntimeInfo","hasSufficientClinicalContent","buildMetadataOnlyLiteratureRecord","callClaude","EXTRACTION_SYSTEM","exposuresFromExtraction","return "+expression(extract.arguments[2]))(()=>({dataEnvironment:"development"}),hasSufficientClinicalContent,buildMetadataOnlyLiteratureRecord,async()=>{modelCalls++;return JSON.stringify({...candidate("SYN-MODEL","CC0-1.0"),source:"Invented publisher",pubDate:"1900-01-01"});},"synthetic prompt",exposuresFromExtraction);
 let extracted;const res={status:()=>res,json:v=>{extracted=v;return res;}};
 await extractor({body:{article:{title:"Synthetic case",abstract:"A synthetic adult presented with fever, rash, hypotension and abnormal laboratory findings. Examination, laboratory tests, imaging, differential diagnosis, treatment and follow-up are described for this fictional nonpatient fixture only."}}},res);
 assert.equal(modelCalls,1);assert.equal(extracted.source,undefined);assert.equal(extracted.pubDate,undefined);assert.equal(extracted.sourcePubDate,undefined);assert.equal(extracted.license,"UNKNOWN");assert.equal(canQueueSourceImport(extracted),false);
 const html=renderToStaticMarkup(React.createElement(SourceImportNotice,{eligibleCount:0,excludedCount:1}));assert.match(html,/Unknown or restricted licenses/);assert.match(html,/saves new cases and teaching studies together/);assert.match(html,/older incomplete imports require separate review/);assert.match(html,/minimum import check: 0/);
 // Execute the production sourcer callback; fake HTTP service, no browser/network.
 const ui=ts.createSourceFile("case-sourcer.tsx",readFileSync("client/src/pages/case-sourcer.tsx","utf8"),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 let importNode;function find(n){if(ts.isVariableDeclaration(n)&&n.name.getText(ui)==="importToCortexa")importNode=n.initializer;ts.forEachChild(n,find);}find(ui);assert.ok(importNode);
 const makeResult=(change={})=>({policyVersion:IMPORT_ADMISSION_POLICY,submittedCount:1,imported:["SYN-VALID"],count:1,duplicateCount:0,conflictCount:0,rejectedLicense:0,rejectedMetadataOnly:0,rejectedSynthetic:0,rejectedMalformed:0,totalCases:1,totalStudies:0,...change});
 async function uiRun(cases,response){const messages=[],invalidations=[];let calls=0;const fn=new Function("extractedCases","canQueueSourceImport","summarizeSourceImport","addLog","apiRequest","queryClient","return "+expression(importNode,ui))(cases,canQueueSourceImport,summarizeSourceImport,(msg,level)=>messages.push({msg,level}),async(_method,_url,body)=>{calls++;assert.ok(body.cases.every(canQueueSourceImport));return{json:async()=>response};},{invalidateQueries:v=>invalidations.push(v)});await fn();return{messages,calls,invalidations};}
 let u=await uiRun([candidate()],makeResult());assert.equal(u.messages.at(-1).level,"success");
 u=await uiRun([candidate()],makeResult({imported:[],count:0,rejectedSynthetic:1,totalCases:0}));assert.equal(u.messages.at(-1).level,"error");assert.match(u.messages.at(-1).msg,/Imported 0 of 1/);
 u=await uiRun([candidate()],makeResult({imported:[],count:0,duplicateCount:1}));assert.equal(u.messages.at(-1).level,"info");
 u=await uiRun([candidate()],makeResult({provenance:{missingSource:1,publicationUnknown:1,publicationUnparsed:0,publicationConflicting:0,publicationFuture:0,unverifiedRights:1}}));assert.match(u.messages.at(-1).msg,/Source declarations are unverified/);
 u=await uiRun([candidate()],makeResult({provenance:{missingSource:2,publicationUnknown:1,publicationUnparsed:0,publicationConflicting:0,publicationFuture:0,unverifiedRights:1}}));assert.equal(u.messages.at(-1).level,"error");assert.equal(u.invalidations.length,0);
 u=await uiRun([candidate()],makeResult({count:2}));assert.equal(u.messages.at(-1).level,"error");assert.equal(u.invalidations.length,0);
 u=await uiRun([candidate("SYN-UNKNOWN","UNKNOWN")],null);assert.equal(u.calls,0);assert.match(u.messages.at(-1).msg,/unknown\/restricted licenses/);
 console.log("Source import passed mandatory declared-license guard for all flag states, seed-license parity/all10 original IDs, rejection before lookup/write, duplicate-only no-event behavior, metadata/environment/malformed boundaries, model-license denial, sanitized failure, count-consistent actual API/UI callbacks and notice SSR (fake services; no public import or live rights approval).");
}finally{if(prior===undefined)delete process.env.ATLAS_STRICT_LICENSE;else process.env.ATLAS_STRICT_LICENSE=prior;}
