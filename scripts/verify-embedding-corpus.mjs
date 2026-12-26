import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { sql } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { embedBatch, EMBED_MODEL } from "../server/embedding-client.ts";

// Execute the actual corpus job with real transport code and fake DB/provider.
// No configured database, corpus import, network request or paid model call.
const source=ts.createSourceFile("embeddings.ts",readFileSync("server/embeddings.ts","utf8"),ts.ScriptTarget.Latest,true);
const job=source.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text==="computeCaseEmbeddings");
const status=source.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text==="getEmbeddingStatus");
const text=source.statements.find(n=>ts.isVariableStatement(n)&&n.getText(source).startsWith("const CASE_DOCUMENT_TEXT"));
assert.ok(job);assert.ok(status);assert.ok(text);
const code="let embeddingProgress=0,embeddingTotal=0,embeddingRunning=false;\n"+
 [text,job,status].map(n=>n.getText(source).replace(/^export /,"")).join("\n")+"\nreturn {run:computeCaseEmbeddings,status:getEmbeddingStatus};";
const js=ts.transpileModule(code,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const dialect=new PgDialect(),previousKey=process.env.VOYAGE_API_KEY;
process.env.VOYAGE_API_KEY="synthetic-fixture-only";
try{
 const input="A".repeat(31999)+"🧬 No prior snakebite.\nT+35m 0.05 mcg/kg/min. لا حمى。";
 for(const scenario of ["success","rejected","missing-row","duplicate-index","invalid-json"]){
  const requests=[],writes=[];
  const database={execute:async query=>{
   const q=dialect.sqlToQuery(query);
   if(q.sql.includes("SELECT id,"))return{rows:[{id:"SYN-CORPUS-1",doc_text:input},{id:"SYN-CORPUS-2",doc_text:" No allergy. 2 mg/kg. "}]};
   assert.match(q.sql,/UPDATE cases SET embedding/);writes.push(q);return{rows:[]};
  }};
  const runBatch=(texts,mode)=>embedBatch(texts,mode,{apiKey:"synthetic-fixture-only",fetch:async(_url,init)=>{
   const body=JSON.parse(init.body);requests.push(body);
   if(scenario==="rejected")return new Response("Synthetic confidential provider body",{status:400});
   if(scenario==="invalid-json")return new Response("Synthetic confidential non-JSON body",{status:200});
   let data=[{index:1,embedding:[3,4]},{index:0,embedding:[1,2]}];
   if(scenario==="missing-row")data=data.slice(0,1);
   if(scenario==="duplicate-index")data=[{index:0,embedding:[1,2]},{index:0,embedding:[3,4]}];
   return new Response(JSON.stringify({data}));
  }});
  const messages=[];
  const quietConsole={log:()=>{},warn:()=>{},error:(...args)=>messages.push(args.join(" "))};
  const run=new Function("db","sql","embedBatch","EMBED_MODEL","BATCH_SIZE","console",js)(database,sql,runBatch,EMBED_MODEL,96,quietConsole);
  await run.run();assert.equal(requests.length,1);assert.deepEqual(requests[0].input,[input," No allergy. 2 mg/kg. "]);
  assert.equal(requests[0].truncation,false);assert.equal(requests[0].input_type,"document");
  assert.equal(run.status().running,false);assert.equal(run.status().total,2);
  if(scenario==="success"){
   assert.equal(writes.length,2);assert.equal(run.status().done,2);
   assert.deepEqual(writes.map(q=>q.params),[["[1,2]","SYN-CORPUS-1"],["[3,4]","SYN-CORPUS-2"]]);
  }else{
   assert.equal(writes.length,0,"No partial/ambiguous provider result may be persisted against a case");
   assert.equal(run.status().done,0);assert.equal(messages.length,1);
   assert.doesNotMatch(messages.join(" "),/confidential|snakebite|allergy/);
  }
 }
}finally{if(previousKey===undefined)delete process.env.VOYAGE_API_KEY;else process.env.VOYAGE_API_KEY=previousKey;}
console.log("Actual corpus job passed complete Unicode/negative/timeline/unit documents, provider no-truncation and explicit rejection, response alignment and zero writes on partial/invalid responses (fake DB/transport; no import/network).");
