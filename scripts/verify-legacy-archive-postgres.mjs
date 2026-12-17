import assert from "node:assert/strict";
import crypto from "node:crypto";
import { readFileSync } from "node:fs";
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import * as orm from "drizzle-orm";
import * as tables from "../shared/schema.ts";
import { runLegacyArchiveRequest } from "../server/security/legacy-archive.ts";
import { actualArchiveStorage, ARCHIVE_METHODS } from "./fixtures/legacy-archive.mjs";
import { actualGovernanceResolver, createAuthHarness, configuredFixtureEnvironment, request } from "./fixtures/realtime-auth.mjs";

if(process.env.ATLAS_SOURCE_IMPORT_TEST_DATABASE!=="true"||!process.env.DATABASE_URL)throw Error("Explicit disposable legacy archive database required");
const restore=configuredFixtureEnvironment(), pool=new pg.Pool({connectionString:process.env.DATABASE_URL}),client=await pool.connect();
const suffix=crypto.randomUUID().replaceAll("-",""),schema="atlas_archive_"+suffix,role="atlas_archive_reader_"+suffix;
let queryCount=0;const db=drizzle(client,{logger:{logQuery(){queryCount++}}}),archive=actualArchiveStorage(db),auth=createAuthHarness(actualGovernanceResolver(db,orm,tables));
const context=p=>({requestId:"SYN-REQUEST",correlationId:"SYN-CORRELATION",dataEnvironment:"development",principal:p,authenticatedAt:new Date().toISOString(),authMode:"jwt"});
const args={getCases:[],getCase:["SYN-A"],getCasesPaginated:[{page:1,limit:10}],getCasesForMap:[],getCasesForTicker:[10],getRecentCases:[10],getCasesByTag:["SYN-TAG",10],getSimilarCases:["SYN-A",10],searchCasesByText:["synthetic",10],getCaseStudies:[],getAlerts:[],getAlertsWithCases:[],getUserProfile:[],searchCasesByVector:[]};
const vector="["+[1,...Array(1023).fill(0)].join(",")+"]";args.searchCasesByVector=[vector,10];
async function session(tenant="synthetic-tenant",environment="development"){
 await client.query(`SET ROLE ${role}`);await client.query("SELECT set_config('atlas.tenant_id',$1,false),set_config('atlas.data_environment',$2,false),set_config('atlas.organization_id','synthetic-organization',false)",[tenant,environment]);
}
try{
 await client.query("CREATE EXTENSION IF NOT EXISTS vector");await client.query(`CREATE SCHEMA ${schema}`);await client.query(`SET search_path TO ${schema}, public`);
 for(const [name,table]of[["cases",tables.casesTable],["similarity_index",tables.similarityIndexTable],["case_studies",tables.caseStudiesTable],["alerts",tables.alertsTable]]){
  const cols=Object.values(orm.getTableColumns(table)).map(col=>`"${col.name}" ${col.getSQLType()}${col.notNull?" NOT NULL":""}`);await client.query(`CREATE TABLE ${name} (${cols.join(",")})`);
 }
 for(const name of["specialists","trending_vectors","kv_store","case_promotion_scores"])await client.query(`CREATE TABLE ${name}(id text PRIMARY KEY)`);
 await client.query(readFileSync("migrations/0001_atlas_command_foundation.sql","utf8"));await client.query(readFileSync("migrations/0002_atlas_command_governance.sql","utf8"));
 await client.query("ALTER TABLE cases ADD COLUMN search_vec tsvector, ADD COLUMN embedding vector(1024)");
 await client.query("INSERT INTO organizations(id,data_environment,name) VALUES('synthetic-organization','development','Synthetic organization')");
 await client.query("INSERT INTO tenants(id,organization_id,name,data_environment) VALUES('synthetic-tenant','synthetic-organization','Synthetic tenant','development')");
 await client.query("INSERT INTO principals(id,tenant_id,data_environment,external_subject,actor_type) VALUES('SYN-ACTOR','synthetic-tenant','development','SYN-SUBJECT','human')");
 await client.query("INSERT INTO tenant_memberships(id,tenant_id,data_environment,principal_id,roles,permitted_purposes) VALUES('SYN-MEMBERSHIP','synthetic-tenant','development','SYN-ACTOR','[\"clinician\",\"administrator\"]','[\"treatment\",\"healthcare_operations\",\"system_operations\"]')");
 for(const[id,tenant,environment,resolved]of[["SYN-A","synthetic-tenant","development",true],["SYN-A-OPEN","synthetic-tenant","development",false],["SYN-B","SYN-OTHER","development",true],["SYN-PRODUCTION","synthetic-tenant","production",true]]){
  await client.query("INSERT INTO cases(id,tenant_id,data_environment,flag,loc,country,symptoms,tags,resolved,experts,timeline,origin,license,search_vec,embedding) VALUES($1,$2,$3,'XX','Synthetic place','Synthetic country','Synthetic fictional evidence','[\"SYN-TAG\"]',$4,'[\"SC\"]','[]','literature','CC0-1.0',to_tsvector('english','synthetic fictional evidence'),$5::vector)",[id,tenant,environment,resolved,vector]);
 }
 for(const[id,tenant,environment]of[["SYN-STUDY-A","synthetic-tenant","development"],["SYN-STUDY-B","SYN-OTHER","development"],["SYN-STUDY-P","synthetic-tenant","production"]]){
  await client.query("INSERT INTO case_studies(id,tenant_id,data_environment,flag,loc,specialty,title,pivot,author,author_spec,date,emoji,tags) VALUES($1,$2,$3,'XX','Synthetic','Synthetic','Fictional teaching record','Fictional pivot','Synthetic author','Synthetic','Unknown','CS','[]')",[id,tenant,environment]);
 }
 await client.query("INSERT INTO alerts(id,tenant_id,data_environment,loc,flag,ago,case_id,type,matched_case_id,confirmed,review_history) VALUES('SYN-ALERT-A','synthetic-tenant','development','Synthetic','XX','unknown','SYN-A','match','SYN-B',false,'[]'),('SYN-ALERT-B','SYN-OTHER','development','Synthetic','XX','unknown','SYN-B','match',NULL,false,'[]')");
 for(const[similar,tenant,environment]of[["SYN-A-OPEN","synthetic-tenant","development"],["SYN-B","synthetic-tenant","development"],["SYN-A-OPEN","SYN-OTHER","development"],["SYN-PRODUCTION","synthetic-tenant","production"]]){
  await client.query("INSERT INTO similarity_index(case_id,similar_case_id,tenant_id,data_environment,tag_score,dx_score,combined_score) VALUES('SYN-A',$1,$2,$3,1,1,1)",[similar,tenant,environment]);
 }
 await client.query(`CREATE ROLE ${role} NOLOGIN NOSUPERUSER NOBYPASSRLS`);await client.query(`GRANT USAGE ON SCHEMA ${schema} TO ${role}`);await client.query(`GRANT SELECT ON ALL TABLES IN SCHEMA ${schema} TO ${role}`);await client.query(`GRANT UPDATE(last_authenticated_at) ON principals TO ${role}`);
 await session();assert.deepEqual((await client.query("SELECT rolsuper,rolbypassrls FROM pg_roles WHERE rolname=current_user")).rows[0],{rolsuper:false,rolbypassrls:false});
 const principal=await auth.principal(request(auth.sign())),ctx=context(principal);
 const read=(name,...a)=>runLegacyArchiveRequest(ctx,()=>archive[name](...a));
 assert.deepEqual((await read("getCases")).map(x=>x.id).sort(),["SYN-A","SYN-A-OPEN"]);
 assert.equal((await read("getCase","SYN-A")).sourceProvenance,null);assert.equal(await read("getCase","SYN-B"),undefined);
 const page=await read("getCasesPaginated",{page:1,limit:1,status:"resolved",search:"synthetic",region:"Synthetic"});assert.equal(page.total,1);assert.equal(page.items[0].id,"SYN-A");assert.equal(page.pages,1);
 assert.deepEqual((await read("getCasesForMap")).map(x=>x.id).sort(),["SYN-A","SYN-A-OPEN"]);
 assert.deepEqual((await read("getCasesForTicker",10)).map(x=>x.id),["SYN-A-OPEN"]);
 assert.deepEqual((await read("getCaseStudies")).map(x=>x.id),["SYN-STUDY-A"]);
 assert.deepEqual((await read("getAlerts")).map(x=>x.id),["SYN-ALERT-A"]);
 const alerts=await read("getAlertsWithCases");assert.equal(alerts[0].sourceCase.id,"SYN-A");assert.equal(alerts[0].matchedCase,undefined,"foreign linked case must not be disclosed");
 archive.getSpecialists=async()=>[{id:"SC",name:"Synthetic clinician",initials:"SC",specialty:"Synthetic",country:"Synthetic",tier:1,pivots:0}];archive.getKV=async()=>null;archive.getLeaderboard=async()=>[];
 const profile=await read("getUserProfile");assert.deepEqual(profile.casesContributed.map(x=>x.id).sort(),["SYN-A","SYN-A-OPEN"]);
 const operator=await auth.principal(request(auth.sign({roles:["administrator"],purpose_of_use:"system_operations"})));
 assert.deepEqual(await runLegacyArchiveRequest(context(operator),()=>archive.getSourceImportTotals()),{totalCases:2,totalStudies:1});
 await assert.rejects(runLegacyArchiveRequest(context(operator),()=>archive.getCasesForMap()));
 assert.equal((await read("getRecentCases",10)).length,2);assert.equal((await read("getCasesByTag","SYN-TAG",10)).length,2);
 assert.deepEqual((await read("getSimilarCases","SYN-A",10)).map(x=>x.id),["SYN-A-OPEN"]);
 assert.deepEqual((await read("searchCasesByText","synthetic",10)).map(x=>x.id),["SYN-A"]);
 assert.deepEqual((await read("searchCasesByVector",vector,10)).map(x=>x.id),["SYN-A"]);
 for(const claim of["patient_ids","facility_ids","region_ids","investigation_ids"]){
  const restricted=await auth.principal(request(auth.sign({[claim]:["SYN-ONLY"]})));
  for(const name of ARCHIVE_METHODS){const before=queryCount;await assert.rejects(runLegacyArchiveRequest(context(restricted),()=>archive[name](...args[name])));assert.equal(queryCount,before,`${name} scoped denial must precede SQL`)}
 }
 // Explicit query scope is independent of the current role/RLS session: wrong
 // reused scope yields no data, and even the fixture owner cannot cross the WHERE.
 await session("SYN-OTHER");assert.equal((await read("getCasesForMap")).length,0);assert.equal((await read("searchCasesByText","synthetic",10)).length,0);assert.equal((await read("searchCasesByVector",vector,10)).length,0);assert.equal((await read("getCasesPaginated",{page:1,limit:10})).total,0);
 await session("synthetic-tenant","production");assert.equal((await read("getCasesForMap")).length,0);
 await session("","");assert.equal((await read("getCasesForMap")).length,0);
 await client.query("RESET ROLE");assert.deepEqual((await read("getCasesForMap")).map(x=>x.id).sort(),["SYN-A","SYN-A-OPEN"]);
 await session();assert.equal((await read("getCasesForMap")).length,2);
 console.log("Legacy archive PostgreSQL passed actual checked foundation/governance SQL and real signed identity/membership resolution; all14 actual legacy methods and scoped administration-only source totals, explicit row/count/text/vector/similarity-edge scope, preserved filters/DTO/unknown provenance, unresolved constraints denied before queries regardless of declared origin/license, forced RLS under NOSUPERUSER/NOBYPASSRLS, reused foreign/unknown/production session denial and owner-role WHERE defense. Disposable fictional fixtures; no public rights or patient entitlement/clinical/browser/production activation.");
}finally{await client.query("RESET ROLE");await client.query("SET search_path TO public");await client.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);await client.query(`DROP ROLE IF EXISTS ${role}`);client.release();await pool.end();restore();}
