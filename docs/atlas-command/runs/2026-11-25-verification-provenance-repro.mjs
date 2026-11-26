// Audit-only, fake storage/model/events; exit0 means the documented defect was reproduced.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import crypto from 'node:crypto';
import { planLegacyImport, IMPORT_ADMISSION_POLICY } from '../../../shared/import-admission.ts';
const source=ts.createSourceFile('routes',readFileSync(new URL('../../../server/routes.ts',import.meta.url),'utf8'),ts.ScriptTarget.Latest,true);
let call;function find(n){if(ts.isCallExpression(n)&&n.arguments[0]?.text==='/api/sourcer/import')call=n;ts.forEachChild(n,find)}find(source);assert.ok(call);
let captured=[];const storage={importSourceBatch:async entries=>{captured=entries;return{imported:entries.map(e=>e.case.id),duplicateCount:0,conflictCount:0}},getCaseCount:async()=>captured.length,getCaseStudies:async()=>[]};
const deps={storage,crypto,planLegacyImport,IMPORT_ADMISSION_POLICY,getRuntimeInfo:()=>({dataEnvironment:'synthetic_validation'}),generateCaseAlerts:async()=>{},broadcastEvent:()=>{},ontologyEnrichmentRunning:true,console:{error:()=>{}}};
const expression=ts.transpileModule('('+call.arguments[2].getText(source)+')',{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const callback=new Function(...Object.keys(deps),'return '+expression)(...Object.values(deps));
async function invoke(candidate){let status=200;const res={status:n=>{status=n;return res},json:()=>res};await callback({body:{cases:[candidate]}},res);assert.equal(status,200);return captured[0]}
const base={id:'SYN-PROVENANCE-AUDIT',license:'CC0-1.0',resolved:true,pivot:'Fictional pivot only',synthetic:true,dataEnvironment:'synthetic_validation'};
const absent=await invoke(base);assert.equal(absent.case.source,'PubMed');assert.deepEqual(absent.case.timeline[0],{label:'Published',time:'Imported',done:true});assert.equal(absent.case.sourcePubDate,undefined);
const mismatch=await invoke({...base,id:'SYN-PROVENANCE-DATE',source:'Synthetic repository',date:'2026-11-25',sourcePubDate:'2014-01-01'});
assert.equal(mismatch.case.timeline[0].time,'2026-11-25');assert.equal(mismatch.case.sourcePubDate,'2014-01-01');
console.log(JSON.stringify({testedSHA:'2948c91baf6a29b48e1db6d9d9df434f0a2f3c56',sourceAttributionDefectReproduced:true,invariantSatisfied:false,unknownSource:absent.case.source,unknownPublication:absent.case.timeline[0],knownPubDate:mismatch.case.sourcePubDate,displayedPublication:mismatch.case.timeline[0],actualDBWrites:0,publicRequests:0,modelCalls:0}));
