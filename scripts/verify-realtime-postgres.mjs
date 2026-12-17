import { assertLegacyArchiveAccess } from "../server/security/legacy-archive.ts";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { readFileSync } from "node:fs";
import pg from "pg";
import ts from "typescript";
import { drizzle } from "drizzle-orm/node-postgres";
import * as orm from "drizzle-orm";
import * as tables from "../shared/schema.ts";
import { getDeploymentScope } from "../server/security/deployment-scope.ts";
import { RealtimeHub } from "../server/realtime-hub.ts";
import { createAuthHarness, actualGovernanceResolver, configuredFixtureEnvironment, parseSource, compileNode, request } from "./fixtures/realtime-auth.mjs";

if(process.env.ATLAS_POSTGIS_TEST_DATABASE!=="true"||!process.env.DATABASE_URL)throw Error("Explicit disposable realtime database required");
const restore=configuredFixtureEnvironment();
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:2}), client=await pool.connect(), listener=await pool.connect();
const suffix=crypto.randomUUID().replaceAll("-",""), schema="atlas_realtime_"+suffix, role="atlas_realtime_reader_"+suffix, channel="atlas_rt_"+suffix;
const db=drizzle(client), resolve=actualGovernanceResolver(db,orm,tables), auth=createAuthHarness(resolve);
const source=parseSource("server/storage.ts");let mapMethod;
function visit(n){if(ts.isMethodDeclaration(n)&&n.name?.getText(source)==="getCasesForMap")mapMethod=n;ts.forEachChild(n,visit)}visit(source);assert.ok(mapMethod);
const method=ts.transpileModule("(async function "+mapMethod.getText(source).replace(/^async /,"")+")",{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText;
const map=new Function("db","casesTable","desc","and","eq","assertLegacyArchiveAccess","return "+method)(db,tables.casesTable,orm.desc,orm.and,orm.eq,assertLegacyArchiveAccess);
async function session(tenant="synthetic-tenant",environment="development",organization="synthetic-organization"){
 await client.query(`SET ROLE ${role}`);await client.query("SELECT set_config('atlas.tenant_id',$1,false),set_config('atlas.data_environment',$2,false),set_config('atlas.organization_id',$3,false)",[tenant,environment,organization]);
}
async function admin(sql,params=[]){await client.query("RESET ROLE");return client.query(sql,params)}
try{
 await client.query(`CREATE SCHEMA ${schema}`);await client.query(`SET search_path TO ${schema}, public`);
 const columns=Object.values(orm.getTableColumns(tables.casesTable)).map(col=>`"${col.name}" ${col.getSQLType()}${col.notNull?" NOT NULL":""}`);
 await client.query(`CREATE TABLE cases (${columns.join(",")})`);
 for(const name of ["alerts","case_studies","specialists","trending_vectors","kv_store","similarity_index","case_promotion_scores"])await client.query(`CREATE TABLE ${name}(id text PRIMARY KEY)`);
 await client.query(readFileSync("migrations/0001_atlas_command_foundation.sql","utf8"));
 await client.query(readFileSync("migrations/0002_atlas_command_governance.sql","utf8"));
 await client.query("INSERT INTO organizations(id,data_environment,name) VALUES('synthetic-organization','development','Synthetic organization')");
 await client.query("INSERT INTO tenants(id,organization_id,name,data_environment) VALUES('synthetic-tenant','synthetic-organization','Synthetic tenant','development')");
 await client.query("INSERT INTO principals(id,tenant_id,data_environment,external_subject,actor_type) VALUES('SYN-ACTOR','synthetic-tenant','development','SYN-SUBJECT','human')");
 await client.query("INSERT INTO tenant_memberships(id,tenant_id,data_environment,principal_id,roles,permitted_purposes) VALUES('SYN-MEMBERSHIP','synthetic-tenant','development','SYN-ACTOR','[\"clinician\"]','[\"treatment\"]')");
 for(const [id,tenant,env]of[["SYN-CASE-A","synthetic-tenant","development"],["SYN-CASE-B","SYN-OTHER","development"],["SYN-CASE-PRODUCTION","synthetic-tenant","production"]])await client.query("INSERT INTO cases(id,tenant_id,data_environment,flag,loc,country,symptoms,tags,resolved,experts,timeline) VALUES($1,$2,$3,'XX','Synthetic','Synthetic','Fictional source evidence','[]',false,'[]','[]')",[id,tenant,env]);
 await client.query(`CREATE ROLE ${role} NOLOGIN NOSUPERUSER NOBYPASSRLS`);await client.query(`GRANT USAGE ON SCHEMA ${schema} TO ${role}`);await client.query(`GRANT SELECT ON ALL TABLES IN SCHEMA ${schema} TO ${role}`);await client.query(`GRANT UPDATE(last_authenticated_at) ON principals TO ${role}`);
 await session();assert.deepEqual((await client.query("SELECT rolsuper,rolbypassrls FROM pg_roles WHERE rolname=current_user")).rows[0],{rolsuper:false,rolbypassrls:false});
 const token=auth.sign(), principal=await auth.principal(request(token));assert.equal(principal.actorId,"SYN-ACTOR");assert.deepEqual((await map()).map(x=>x.id),["SYN-CASE-A"]);
 for(const claims of [{tenant_id:"SYN-OTHER"},{organization_id:"SYN-OTHER-ORG"},{data_environment:"production"}])await assert.rejects(auth.principal(request(auth.sign(claims))));
 // Actual governance intersection for every resource dimension; disjoint sets
 // must reject rather than produce the policy's unrestricted empty sentinel.
 for(const [column,claim]of[["facility_ids","facility_ids"],["region_ids","region_ids"],["patient_ids","patient_ids"],["investigation_ids","investigation_ids"]]){
  await admin(`UPDATE tenant_memberships SET ${column}='["SYN-ALLOWED"]'::jsonb`);await session();
  await assert.rejects(auth.principal(request(auth.sign({[claim]:["SYN-DENIED"]}))),/resource_scope_intersection_empty/);
  const admitted=await auth.principal(request(auth.sign({[claim]:["SYN-ALLOWED","SYN-DENIED"]})));
  const property={facility_ids:"facilityIds",region_ids:"regionIds",patient_ids:"patientIds",investigation_ids:"investigationIds"}[claim];assert.deepEqual(admitted[property],["SYN-ALLOWED"]);
  await admin(`UPDATE tenant_memberships SET ${column}='[]'::jsonb`);await session();
 }
 await session("SYN-OTHER");await assert.rejects(auth.principal(request(token)),/tenant_not_active/);assert.deepEqual((await map()).map(x=>x.id),[],"explicit query scope also denies drifted session rows");
 await session("synthetic-tenant","production");await assert.rejects(auth.principal(request(token)),/tenant_not_active/);
 await session("", "", "");await assert.rejects(auth.principal(request(token)),/tenant_not_active/);assert.equal((await map()).length,0);
 await session();assert.equal((await auth.principal(request(token))).actorId,"SYN-ACTOR");
 await admin("UPDATE tenant_memberships SET valid_until=NOW()-INTERVAL '1 minute'");await session();await assert.rejects(auth.principal(request(token)),/tenant_membership_not_active/);
 await admin("UPDATE tenant_memberships SET valid_until=NULL");await session();
 const jti=JSON.parse(Buffer.from(token.split(".")[1],"base64url").toString()).jti;
 await admin("INSERT INTO credential_revocations(id,tenant_id,data_environment,token_id,reason,revoked_by) VALUES('SYN-REVOKE','synthetic-tenant','development',$1,'Synthetic revocation','SYN-REVIEWER')",[jti]);await session();await assert.rejects(auth.principal(request(token)),/credential_revoked/);
 await admin("DELETE FROM credential_revocations WHERE id='SYN-REVOKE'");await session();
 // A resolver's earlier application timestamp must not mask a revocation
 // committed before the actual revocation read. No sleeps or clock luck.
 const earlierApplicationTime=new Date(Date.now()-60_000);
 await admin("INSERT INTO credential_revocations(id,tenant_id,data_environment,token_id,reason,revoked_by) VALUES('SYN-READ-CLOCK','synthetic-tenant','development',$1,'Synthetic read-clock boundary','SYN-REVIEWER')",[jti]);await session();
 await assert.rejects(resolve(principal,"development",earlierApplicationTime),/credential_revoked/);
 await admin("UPDATE credential_revocations SET revoked_at=NOW()+INTERVAL '1 day' WHERE id='SYN-READ-CLOCK'");await session();
 assert.equal((await resolve(principal,"development")).actorId,"SYN-ACTOR","future revocation is not yet effective");
 await admin("UPDATE credential_revocations SET revoked_at=NOW()-INTERVAL '1 day',expires_at=NOW()-INTERVAL '1 minute' WHERE id='SYN-READ-CLOCK'");await session();
 assert.equal((await resolve(principal,"development",earlierApplicationTime)).actorId,"SYN-ACTOR","expired revocation follows the database read clock");
 await admin("DELETE FROM credential_revocations WHERE id='SYN-READ-CLOCK'");await session();
 // Actual LISTEN/NOTIFY and actual listener callback through the new hub. The
 // trusted DB event remains intact internally; browser frames are projected.
 const hub=new RealtimeHub(getDeploymentScope), frames=[];
 const ctx={requestId:"SYN-REQUEST",correlationId:"SYN-CORRELATION",dataEnvironment:"development",principal:await auth.principal(request(token)),authenticatedAt:new Date().toISOString(),authMode:"jwt"};
 const response={write:x=>{frames.push(x);return true},end(){}};hub.register(response,ctx);
 const sse=parseSource("server/sse.ts");let notification;
 function find(n){if(ts.isCallExpression(n)&&n.arguments[0]?.text==="notification")notification=n.arguments[1];ts.forEachChild(n,find)}find(sse);assert.ok(notification);
 const handler=compileNode(notification,sse,{CHANNEL:channel,INSTANCE_ID:"SYN-INSTANCE-A",fanOut:(type,payload)=>hub.publish(type,payload)});
 const receipt=new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error("notification deadline")),5000);listener.once("notification",msg=>{clearTimeout(timeout);handler(msg);resolve()})});
 await listener.query(`LISTEN ${channel}`);
 await client.query("SELECT pg_notify($1,$2)",[channel,JSON.stringify({type:"case:new",_src:"SYN-INSTANCE-B",tenantId:"synthetic-tenant",dataEnvironment:"development",id:"SYN-PRIVATE-ID",symptoms:"SYN-PRIVATE-TEXT"})]);await receipt;
 assert.equal(frames.length,1);assert.match(frames[0],/"kind":"invalidation"/);assert.doesNotMatch(frames[0],/PRIVATE|symptoms|tenantId/);hub.remove(response);
 console.log("Realtime PostgreSQL passed actual foundation/governance migrations, signed JWT plus real governance tenant/organization/principal/membership/revocation queries, all four constrained-scope intersections, preserved legacy map query under forced RLS/NOSUPERUSER/NOBYPASSRLS, reused connection scope switches/unknown scope, and actual LISTEN/NOTIFY -> production listener callback -> sanitized hub. Disposable fictional fixtures only; no production identity, browser, live source or clinical activation.");
}finally{await listener.query("UNLISTEN *");await client.query("RESET ROLE");await client.query("SET search_path TO public");await client.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);await client.query(`DROP ROLE IF EXISTS ${role}`);client.release();listener.release();await pool.end();restore();}
