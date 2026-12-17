import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import express from 'express';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import ts from 'typescript';
import {sql} from 'drizzle-orm';
import {PgDialect} from 'drizzle-orm/pg-core';
import {ZodError} from 'zod';
import {functions,bind,context} from './fixtures/world-drafts.mjs';
import {configuredFixtureEnvironment,createAuthHarness} from './fixtures/realtime-auth.mjs';

export function investigationServices(db,extras={}){
 const services={db,sql,drainCommandProjector:async()=>{},assertCommandWriteEnabled:()=>{},...extras};
 services.investigationProjection=bind(functions('server/command/workflow.ts',['investigationProjection']),services,'investigationProjection');
 return services;
}
const c=context(),dialect=new PgDialect();let queries=0,appends=0;
const db={execute:async q=>{queries++;const v=dialect.sqlToQuery(q);
 assert.match(v.sql,/organization_id/);assert.ok(v.params.includes(c.principal.organizationId));return{rows:[]};}};
const services=investigationServices(db,{appendSyntheticCommand:async()=>{appends++;},appendSyntheticCommandsTransaction:async()=>{appends++;}});
for(const name of ['getInvestigationWorkspace','addInvestigationHypothesis','addInvestigationContribution','revealHuddleOpinions','recordInvestigationDecision','confirmInvestigationOutcome']){
 const run=bind(functions('server/command/workflow.ts',[name]),services,name);
 await assert.rejects(name==='getInvestigationWorkspace'?run(c,'SYN-INV'):run(c,{investigationId:'SYN-INV'}),/investigation_not_registered/);
}
const open=bind(functions('server/command/workflow.ts',['openInvestigationForSignal']),services,'openInvestigationForSignal');await assert.rejects(open(c,{signalId:'SYN-SIGNAL'}),/signal_not_registered/);assert.equal(appends,0);
for(const name of ['commandQueue','commandEventTimeline'])await bind(functions('server/command/workflow.ts',[name]),services,name)(c);

// Execute the actual component with cached old data, not a lookalike view.
const uf=ts.createSourceFile('ui.tsx',readFileSync('client/src/components/command/investigation-workspace.tsx','utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
const ui=ts.transpileModule(uf.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text==='InvestigationWorkspace').getText(uf).replace(/^export /,''),{compilerOptions:{target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React}}).outputText;
const cached={investigation:{id:'SYN-INV',title:'SYN-PRIVATE-TITLE'},contributions:[{body:'SYN-PRIVATE-BODY'}]};
for(const query of [{data:cached,isError:true},{data:cached,isFetching:true},{data:{...cached,investigation:{id:'SYN-OTHER'}},isError:false,isFetching:false}]){
 const Component=bind(ui,{React,useQueryClient:()=>({}),useState:v=>[v,()=>{}],useEffect:()=>{},useMemo:f=>f(),useQuery:()=>query,useMutation:()=>({}),syntheticId:()=> 'SYN-ID'},'InvestigationWorkspace');
 const html=renderToStaticMarkup(React.createElement(Component,{investigations:[{id:'SYN-INV'}]}));assert.doesNotMatch(html,/SYN-PRIVATE|Confirm outcome|Record contribution/);assert.match(html,/remain hidden/);assert.match(html,/Retry workspace/);
}

// Actual registered GET and real auth middleware; no production app or data.
const restore=configuredFixtureEnvironment();process.env.ATLAS_AUTH_MODE='synthetic';process.env.ATLAS_DATA_ENVIRONMENT='synthetic_validation';process.env.ATLAS_TENANT_ID=c.principal.tenantId;process.env.ATLAS_ORGANIZATION_ID=c.principal.organizationId;
const auth=createAuthHarness(),app=express(),server=createServer(app);app.use(auth.middleware);let calls=0,allowed=false;
const file=ts.createSourceFile('routes',readFileSync('server/command/wave2-routes.ts','utf8'),ts.ScriptTarget.Latest,true),register=file.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text==='registerWave2CommandRoutes');
const route=register.body.statements.filter(n=>n.getText(file).includes('"/api/v1/command/workspaces/investigations/:id"'));assert.equal(route.length,1);
bind('function install(app:any){'+route[0].getText(file)+'}',{requireInvestigationRead:auth.requirePermission('investigation:read',{allowedPurposes:['healthcare_operations']}),getAtlasContext:r=>r.atlasContext,param:v=>v,responseEnvelope:()=>({}),getInvestigationWorkspace:async()=>{calls++;if(!allowed)throw Error('investigation_not_registered');return{investigation:{id:'SYN-INV'}};},wave2Error:bind(functions('server/command/wave2-routes.ts',['wave2Error']),{ZodError},'wave2Error')},'install')(app);
await new Promise(r=>server.listen(0,'127.0.0.1',r));
try{const url='http://127.0.0.1:'+server.address().port+'/api/v1/command/workspaces/investigations/SYN-INV';let r=await fetch(url);assert.equal(r.status,404);assert.doesNotMatch(await r.text(),/SYN-PRIVATE/);allowed=true;r=await fetch(url);assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');process.env.ATLAS_AUTH_MODE='jwt';const before=calls;r=await fetch(url);assert.equal(r.status,401);assert.equal(calls,before);}
finally{server.closeAllConnections();await new Promise(r=>server.close(r));restore();}
console.log(JSON.stringify({suite:'investigation_organization_behavior',parent_denied_mutations:5,signal_open_denied:true,appends,UI_cached_states_hidden:3,API_foreign_or_missing:404,API_unauthenticated:401,no_store:true,queries}));
