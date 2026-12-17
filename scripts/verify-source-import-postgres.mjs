import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { drizzle } from "drizzle-orm/node-postgres";
import { getTableColumns } from "drizzle-orm";
import { caseInsertValues } from "../server/source-import-storage.ts";
import { casesTable } from "../shared/schema.ts";
import { applyLegacyCaseIdCapacity, LegacyCaseIdCapacityError } from "../server/db/case-id-capacity.ts";
import { planLegacyImport } from "../shared/import-admission.ts";
import { demoAdapter } from "../server/seed/sources/demoCases.ts";
import { normalizeCase } from "../server/seed/normalize.ts";
if(process.env.ATLAS_SOURCE_IMPORT_TEST_DATABASE!=="true"||!process.env.DATABASE_URL)throw Error("Explicit disposable source-import database required");
const source=ts.createSourceFile("storage.ts",readFileSync("server/storage.ts","utf8"),ts.ScriptTarget.Latest,true);
let method;function visit(n){if(ts.isMethodDeclaration(n)&&n.name?.getText(source)==="insertCaseIfAbsent")method=n;ts.forEachChild(n,visit);}visit(source);assert.ok(method);
const code=ts.transpileModule("(async function "+method.getText(source).replace(/^async /,"")+")",{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const writer=connection=>new Function("db","casesTable","caseInsertValues","return "+code)(drizzle(connection),casesTable,caseInsertValues);
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL}),client=await pool.connect(),schemas=[];
try{
 for(const fixture of ["legacy","text","wider","failure"]){
  const schema="atlas_source_"+randomUUID().replaceAll("-","");schemas.push(schema);await client.query(`CREATE SCHEMA ${schema}`);await client.query(`SET search_path TO ${schema}, public`);
  const type=fixture==="text"?"text":fixture==="wider"?"varchar(200)":"varchar(20)";
  const columns=Object.values(getTableColumns(casesTable)).map(c=>`"${c.name}" ${c.name==="id"?type+" PRIMARY KEY":c.getSQLType()}`).join(",");
  await client.query(`CREATE TABLE cases(${columns})`);
  await client.query("INSERT INTO cases(id,license,resolved) VALUES('SYN-PRESERVED','UNKNOWN',false)");
  if(fixture==="legacy"){
   await client.query("CREATE TABLE similarity_index(case_id varchar(20) REFERENCES cases(id),similar_case_id varchar(20) REFERENCES cases(id))");
   await client.query("CREATE TABLE case_promotion_scores(case_id varchar(20) PRIMARY KEY REFERENCES cases(id))");
   await client.query("INSERT INTO similarity_index VALUES('SYN-PRESERVED','SYN-PRESERVED')");
   await client.query("INSERT INTO case_promotion_scores VALUES('SYN-PRESERVED')");
  }
  if(fixture==="failure"){
   await client.query("CREATE TABLE similarity_index(case_id integer,similar_case_id varchar(20))");
   await assert.rejects(applyLegacyCaseIdCapacity(client),error=>error instanceof LegacyCaseIdCapacityError && /legacy_case_id_type_requires_review/.test(error.cause?.message));
   const cap=(await client.query("SELECT character_maximum_length AS n FROM information_schema.columns WHERE table_schema=current_schema() AND table_name='cases' AND column_name='id'")).rows[0].n;
   assert.equal(cap,20,"failed checked migration rolls back earlier widening");
   assert.equal((await client.query("SELECT count(*)::int AS n FROM atlas_schema_migrations")).rows[0].n,0);
  }else{
   assert.equal(await applyLegacyCaseIdCapacity(client),"applied");
   assert.equal(await applyLegacyCaseIdCapacity(client),"already_applied");
   const expected=fixture==="legacy"?160:fixture==="text"?null:200;
   const cap=(await client.query("SELECT character_maximum_length AS n FROM information_schema.columns WHERE table_schema=current_schema() AND table_name='cases' AND column_name='id'")).rows[0].n;
   assert.equal(cap,expected,"text and wider columns never shrink");
   assert.equal((await client.query("SELECT count(*)::int AS n FROM atlas_schema_migrations")).rows[0].n,1);
   if(fixture==="legacy"){
    const adapter=demoAdapter(),rows=Array.from(adapter.build()).map(c=>normalizeCase(adapter.source,c));
    const plan=planLegacyImport(rows,"synthetic_validation");assert.equal(plan.accepted.length,10);
    const insert=writer(client),ids=[];for(const row of plan.accepted){assert.equal((await insert({...row,experts:[],timeline:[]})).inserted,true);ids.push(row.id);}
    assert.equal((await insert({...plan.accepted[0],experts:[],timeline:[]})).inserted,false,"actual ON CONFLICT result distinguishes duplicates");
    assert.deepEqual((await client.query("SELECT id FROM cases WHERE id != 'SYN-PRESERVED' ORDER BY id")).rows.map(r=>r.id),[...ids].sort());
    const longest=ids.reduce((a,b)=>a.length>b.length?a:b);
    await client.query("INSERT INTO similarity_index VALUES($1,$1)",[longest]);await client.query("INSERT INTO case_promotion_scores VALUES($1)",[longest]);
    assert.equal((await client.query("SELECT count(*)::int AS n FROM cases")).rows[0].n,11);
    const rejected=planLegacyImport([{id:"SYN-RESTRICTED",license:"CC-BY-NC-4.0",resolved:false}],"synthetic_validation");assert.equal(rejected.accepted.length,0);assert.equal(rejected.rejectedLicense,1);
    assert.equal((await client.query("SELECT count(*)::int AS n FROM cases WHERE id='SYN-RESTRICTED'")).rows[0].n,0);
    const second=await pool.connect();
    try{
     await second.query(`SET search_path TO ${schema}, public`);
     const row={...plan.accepted[0],id:"SYN-CONCURRENT",experts:[],timeline:[]};
     const results=await Promise.all([insert(row),writer(second)(row)]);
     assert.equal(results.filter(r=>r.inserted).length,1,"only one concurrent insert can be counted");
     assert.equal((await client.query("SELECT count(*)::int AS n FROM cases WHERE id='SYN-CONCURRENT'")).rows[0].n,1);
    }finally{await second.query("SET search_path TO public");second.release();}
    // Application rollback retains widened columns and long source identifiers;
    // an older <=20-character writer/reader still works without narrowing data.
    await client.query("INSERT INTO cases(id,license,resolved) VALUES('SYN-OLD-CLIENT','CC0-1.0',false)");
    assert.equal((await client.query("SELECT id FROM cases WHERE id=$1",[longest])).rows[0].id,longest);
   }
  }
  assert.deepEqual((await client.query("SELECT id,license,resolved FROM cases WHERE id='SYN-PRESERVED'")).rows,[{id:"SYN-PRESERVED",license:"UNKNOWN",resolved:false}]);
 }
 console.log("Source import PostgreSQL passed checked additive key widening, all10 unchanged seed IDs, actual Drizzle insert/conflict/concurrency results, dependent-key/FK preservation, repeat/history, text/wider no-shrink, transactional failure rollback and older-client compatibility. Synthetic disposable records only; no publisher/production import.");
}finally{await client.query("SET search_path TO public");for(const schema of schemas)await client.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);client.release();await pool.end();}
