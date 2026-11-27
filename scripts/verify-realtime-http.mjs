import assert from "node:assert/strict";
import express from "express";
import { createServer } from "node:http";
import ts from "typescript";
import { RealtimeHub } from "../server/realtime-hub.ts";
import { getDeploymentScope } from "../server/security/deployment-scope.ts";
import { parseSource, compileNode, createAuthHarness, configuredFixtureEnvironment } from "./fixtures/realtime-auth.mjs";

const restore=configuredFixtureEnvironment(), auth=createAuthHarness();
const hub=new RealtimeHub(getDeploymentScope), app=express(), server=createServer(app);
const source=parseSource("server/routes.ts"); let route;
function visit(node) { if (ts.isCallExpression(node) && node.arguments[0]?.text === "/api/events") route=node;ts.forEachChild(node,visit); }visit(source);assert.ok(route);
const actual=compileNode(route.arguments.at(-1),source,{getAtlasContext:req=>req.atlasContext,registerSseClient:(res,ctx)=>hub.register(res,ctx),removeSseClient:res=>hub.remove(res)});
app.get("/api/events",auth.middleware,auth.requirePermission("event:subscribe",{allowedPurposes:["treatment","healthcare_operations","public_health","research","system_operations"],resourceType:"event_stream"}),actual);
const streams=[], controllers=[];
async function open(claims) {
 const controller=new AbortController();controllers.push(controller);
 const response=await fetch(`http://127.0.0.1:${server.address().port}/api/events`,{signal:controller.signal,headers:{authorization:"Bearer "+auth.sign(claims)}});
 assert.equal(response.status,200);assert.equal(response.headers.get("cache-control"),"private, no-store");assert.match(response.headers.get("content-type"),/text\/event-stream/);
 const reader=response.body.getReader();streams.push(reader);const chunk=new TextDecoder().decode((await reader.read()).value);assert.match(chunk,/"connected"/);assert.match(chunk,/refreshAt/);return reader;
}
try {
 await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve)});
 const denied=await fetch(`http://127.0.0.1:${server.address().port}/api/events`,{headers:{authorization:"Bearer "+auth.sign({tenant_id:"SYN-OTHER"})}});assert.equal(denied.status,401);assert.doesNotMatch(await denied.text(),/SYN-OTHER/);
 const clinician=await open(), researcher=await open({roles:["researcher"],purpose_of_use:"research"});
 const payload={tenantId:getDeploymentScope().tenantId,dataEnvironment:"development",id:"SYN-PRIVATE",symptoms:"SYN-PRIVATE-CONTENT",count:123};
 hub.publish("case:new",payload);hub.publish("signal:update",payload);
 const first=new TextDecoder().decode((await clinician.read()).value);assert.match(first,/case:new/);assert.doesNotMatch(first,/SYN-PRIVATE|symptoms|count|tenantId/);
 const second=new TextDecoder().decode((await researcher.read()).value);assert.match(second,/signal:update/);assert.doesNotMatch(second,/case:new|SYN-PRIVATE/);
 const expiring=await open({exp:Math.floor(Date.now()/1000)+2});
 // SSE comments/chunks may arrive before expiry. Require the actual terminal
 // and EOF within a bound; never assume the next network chunk is the event.
 let terminal="",expiryEnded=false;const expiryDeadline=Date.now()+4000;
 while(Date.now()<expiryDeadline){
  const remaining=expiryDeadline-Date.now();let timer;
  const frame=await Promise.race([expiring.read(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error("expiry_terminal_deadline_exceeded")),remaining)})]).finally(()=>clearTimeout(timer));
  if(frame.done){expiryEnded=true;break}
  terminal+=new TextDecoder().decode(frame.value);
 }
 assert.match(terminal,/session:expired/);assert.equal(expiryEnded,true,"expiry must close the real stream");assert.doesNotMatch(terminal,/SYN-PRIVATE|symptoms|tenantId/);
 for(const reader of streams)await reader.cancel();for(const controller of controllers)controller.abort();
 const deadline=Date.now()+2000;while(hub.clients.size && Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,10));
 assert.equal(hub.clients.size,0);assert.ok(auth.counts.audits>=3);
 console.log("Realtime HTTP passed actual Express route callback, actual signed-JWT authentication and permission middleware, pre-stream tenant denial, private/no-store, real loopback SSE delivery, researcher case-event denial, sanitized invalidations, credential-expiry terminal/EOF and disconnect cleanup. Governance, consent and audit stores are explicit fakes; no browser/production identity or clinical authorization claimed.");
} finally {for(const reader of streams){try{await reader.cancel()}catch{}}server.closeAllConnections();await new Promise(resolve=>server.close(resolve));restore();}
