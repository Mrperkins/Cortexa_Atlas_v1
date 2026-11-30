import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import express from 'express';
import ts from 'typescript';
import {ZodError} from 'zod';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {PgDialect} from 'drizzle-orm/pg-core';
import {prepareRegionBoundary,readRegionBoundaries,REGION_BOUNDARY_EVENT,regionBoundaryAggregate} from '../server/command/region-boundaries.ts';
import {RegionBoundaryView} from '../client/src/components/command/region-boundaries.tsx';
import {manifestFingerprint} from '../server/command/source-manifests.ts';
import {assertWorldDraftAccess} from '../server/command/world-drafts.ts';
import {context,environment,functions,bind} from './fixtures/world-drafts.mjs';
import {createAuthHarness,configuredFixtureEnvironment} from './fixtures/realtime-auth.mjs';
const restore=environment(),ctx=context(),now=Date.now(),dialect=new PgDialect();
let shape={regionId:'SYN-REGION',updatedAt:new Date(now-60000),source:'synthetic',regionType:'custom',srid:4326,geometryType:'ST_MultiPolygon',valid:true,empty:false,byteSize:3,ewkbHex:'010203'},rows=[],prior=[],outage=false,queries=0;
const db={transaction:async(fn,options)=>{if(options)assert.deepEqual(options,{isolationLevel:'repeatable read',accessMode:'read only'});return fn(db);},execute:async query=>{queries++;if(outage)throw Error('SYN-DB-OUTAGE');const q=dialect.sqlToQuery(query);if(q.sql.includes('idempotency_key='))return{rows:prior};if(q.sql.includes('FROM domain_events'))return{rows};if(q.sql.includes('ST_AsEWKB'))return{rows:shape?[shape]:[]};return{rows:[]};}};
const query={regionId:'SYN-REGION'};let serial=0;
function append(c,command){const p=command.payload,row={eventId:'SYN-BOUNDARY-'+(++serial),sequence:p.request.expectedSequence+1,recordedAt:new Date(),eventType:REGION_BOUNDARY_EVENT,sourceSystem:'atlas.synthetic.command',actorType:'synthetic',actorId:c.principal.actorId,organizationId:c.principal.organizationId,payload:p};rows.unshift(row);return{eventId:row.eventId,sequence:row.sequence,replayed:false};}
try{
 const initial=await readRegionBoundaries(db,ctx,query),request={...query,expectedSequence:0,expectedFingerprint:initial.currentFingerprint,idempotencyKey:'region-boundary-SYN-UNIT-FIRST'};
 assert.equal(initial.latest,null);assert.equal(initial.authorityApproved,false);
 const command=await prepareRegionBoundary(db,ctx,request);assert.equal(command.aggregateId,regionBoundaryAggregate(query.regionId));assert.equal(command.payload.boundary.ewkbHex,'010203');append(ctx,command);const saved=await readRegionBoundaries(db,ctx,query);assert.equal(saved.currentBindingMatches,true);assert.equal(saved.history.length,1);assert.doesNotMatch(JSON.stringify(saved),/ewkbHex|010203/);
 prior=[{...rows[0],streamId:'region_boundary:'+regionBoundaryAggregate(query.regionId)}];shape=null;assert.deepEqual((await prepareRegionBoundary(db,ctx,request)).payload,command.payload,'replay does not need current geometry');await assert.rejects(prepareRegionBoundary(db,ctx,{...request,expectedSequence:1}),/idempotency_conflict/);const originalPrior=prior[0];prior=[{...originalPrior,sequence:99}];await assert.rejects(prepareRegionBoundary(db,ctx,request),/history_not_ready/);prior=[];assert.equal((await readRegionBoundaries(db,ctx,query)).history.length,1);
 shape={...command.payload.boundary,ewkbHex:'010204'};assert.equal((await readRegionBoundaries(db,ctx,query)).currentBindingMatches,false);await assert.rejects(prepareRegionBoundary(db,ctx,{...request,expectedSequence:1}),/fingerprint_conflict/);
 for(const change of [{valid:false},{empty:true},{srid:3857},{geometryType:'ST_Point'},{byteSize:65537,ewkbHex:null}]){shape={...command.payload.boundary,...change};const r=await readRegionBoundaries(db,ctx,query);assert.equal(r.currentFingerprint,null);assert.equal(r.history.length,1);await assert.rejects(prepareRegionBoundary(db,ctx,request),/unusable/);}
 shape={...command.payload.boundary,byteSize:4};await assert.rejects(readRegionBoundaries(db,ctx,query),/not_ready/);shape={...command.payload.boundary,updatedAt:new Date(Date.now()+60000)};await assert.rejects(readRegionBoundaries(db,ctx,query),/not_ready/);shape=command.payload.boundary;
 await assert.rejects(prepareRegionBoundary(db,ctx,{...request,ewkbHex:'evil'}));await assert.rejects(readRegionBoundaries(db,ctx,{...query,regionId:['SYN-REGION']}));
 const original=rows[0];rows=[{...original,payload:{...original.payload,boundaryHash:'0'.repeat(64)}}];await assert.rejects(readRegionBoundaries(db,ctx,query),/history_not_ready/);rows=[original];
 const html=(data,failed=false,busy=false)=>renderToStaticMarkup(React.createElement(RegionBoundaryView,{data,failed,busy}));assert.match(html(saved),/SYN-BOUNDARY-1/);assert.match(html(saved),/Authority unreviewed/);assert.doesNotMatch(html(saved,true),/SYN-BOUNDARY-1|Version 1/);assert.doesNotMatch(html(saved,false,true),/SYN-BOUNDARY-1|Version 1/);assert.doesNotMatch(html(saved),/010203/);
 outage=true;await assert.rejects(readRegionBoundaries(db,ctx,query),/DB-OUTAGE/);outage=false;
 const code=readFileSync('server/command/wave2-routes.ts','utf8'),file=ts.createSourceFile('routes',code,ts.ScriptTarget.Latest,true),routes=[];function walk(n){if(ts.isCallExpression(n)&&n.arguments[0]?.text==='/api/v1/command/region-boundaries')routes.push(n);ts.forEachChild(n,walk)}walk(file);assert.equal(routes.length,2);for(const r of routes)assert.equal(r.arguments[1].getText(file),'requireAdministration');
 const authRestore=configuredFixtureEnvironment(),auth=createAuthHarness(),app=express(),server=createServer(app);process.env.ATLAS_DATA_ENVIRONMENT='synthetic_validation';process.env.ATLAS_AUTH_MODE='synthetic';app.use(express.json());app.use(auth.middleware);
 const wave2Error=bind(functions('server/command/wave2-routes.ts',['wave2Error']),{ZodError},'wave2Error');
 const write=bind(functions('server/command/workflow.ts',['recordRegionBoundary']),{db,assertWorldDraftAccess,assertCommandWriteEnabled:()=>{},prepareRegionBoundary,appendSyntheticCommandInTransaction:async(tx,c,input)=>append(c,input)},'recordRegionBoundary');
 for(const route of routes){const handler=bind('const handler='+route.arguments[2].getText(file),{db,readRegionBoundaries,recordRegionBoundary:write,getAtlasContext:r=>r.atlasContext,wave2Error},'handler');app[route.expression.name.text]('/api/v1/command/region-boundaries',auth.requirePermission('administration:manage',{allowedPurposes:['healthcare_operations','system_operations'],resourceType:'atlas_wave2_administration'}),handler);}
 try{await new Promise((ok,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',ok)});const endpoint='http://127.0.0.1:'+server.address().port+'/api/v1/command/region-boundaries',url=endpoint+'?'+new URLSearchParams(query);let r=await fetch(url);assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');assert.equal((await r.json()).authorityApproved,false);assert.equal((await fetch(url+'&claim=true')).status,400);
  const body={...request,expectedSequence:1,idempotencyKey:'region-boundary-SYN-HTTP-CAPTURE'};r=await fetch(endpoint,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});assert.equal(r.status,202);assert.equal(r.headers.get('cache-control'),'no-store');assert.equal((await r.json()).regionBoundaryPersisted,true);
  assert.equal((await fetch(endpoint,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...body,ewkbHex:'client'})})).status,400);
  assert.equal((await fetch(endpoint,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...body,expectedFingerprint:'0'.repeat(64)})})).status,409);
  process.env.ATLAS_AUTH_MODE='jwt';const before=queries;for(const[claims,status]of[[{roles:['administrator'],purpose_of_use:'healthcare_operations'},503],[{roles:['clinician']},403],[{tenant_id:'OTHER'},401]])assert.equal((await fetch(url,{headers:{authorization:'Bearer '+auth.sign({data_environment:'synthetic_validation',...claims})}})).status,status);assert.equal(queries,before);
 }finally{server.closeAllConnections();await new Promise(ok=>server.close(ok));authRestore();}
 console.log('Region boundaries passed server-only capture/schema/pins/hash/current/history/invalid/oversize/future/outage/poison checks, raw geometry exclusion, actual registered HTTP GET/POST/auth/no-store/400/409 and failed/loading SSR hiding. Fake SQL here; actual SQL suite separate; public imports0.');
}finally{restore();}
