import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";
const source=readFileSync("client/public/sw.js","utf8"),origin="https://synthetic.invalid";
function harness({failDelete=false}={}) {
 const stores=new Map(),listeners={},calls=[];let offline=false,claim=false,status=200,control="public, max-age=3600",vary="",typeOverride=null;
 const key=v=>new URL(typeof v==="string"?v:v.url,origin).href;
 const bucket=name=>{if(!stores.has(name))stores.set(name,new Map());const entries=stores.get(name);return {
  keys:async()=>[...entries.keys()].map(u=>new Request(u)),
  match:async req=>{assert.ok(!new URL(key(req)).pathname.startsWith("/api/"),"worker must not open cached API responses even during cleanup");return entries.get(key(req))?.clone()},
  put:async(req,res)=>{entries.set(key(req),res.clone())},
  delete:async req=>entries.delete(key(req))
 };};
 const caches={keys:async()=>[...stores.keys()],open:async name=>bucket(name),delete:async name=>{if(failDelete)throw Error("SYN-STORAGE-DENIED");return stores.delete(name)}};
 const transport=async req=>{calls.push(req);if(offline)throw Error("SYN-OFFLINE");const u=new URL(req.url),api=u.pathname.startsWith("/api");
  const type=typeOverride??(api?"application/json":u.pathname==="/"?"text/html":u.pathname.endsWith(".json")?"application/json":u.pathname.endsWith(".js")?"text/javascript":u.pathname.endsWith(".css")?"text/css":"image/png");
  return new Response(api?JSON.stringify({scope:req.headers.get("authorization")||"SYN-ANONYMOUS"}):"SYN-PUBLIC-APP-FILE",{status,headers:{"content-type":type,"cache-control":control,...(vary?{vary}:{})}});
 };
 const context=vm.createContext({URL,Request,Response,console,self:{location:{origin},addEventListener:(n,f)=>listeners[n]=f,skipWaiting:async()=>{},clients:{claim:async()=>{claim=true}}},caches,fetch:transport});
 vm.runInContext(source,context);const name=vm.runInContext("CACHE_NAME",context);
 const lifecycle=async name=>{let p;listeners[name]({waitUntil:v=>p=v});return await p};
 const request=async(path,options={})=>{const req=options.mode==="navigate"?{url:new URL(path,origin).href,method:"GET",mode:"navigate",headers:new Headers()}:new Request(new URL(path,origin),{method:options.method||"GET",headers:options.authorization?{authorization:options.authorization}:{}});let p;listeners.fetch({request:req,respondWith:v=>p=v});return p?await p:await transport(req)};
 return {stores,calls,caches,bucket,name,lifecycle,request,claimed:()=>claim,set:v=>{if("offline"in v)offline=v.offline;if("status"in v)status=v.status;if("control"in v)control=v.control;if("vary"in v)vary=v.vary;if("type"in v)typeOverride=v.type;}};
}
const h=harness(),privateResponse=new Response("SYN-PRIVATE-FIXTURE",{headers:{"content-type":"application/json","cache-control":"private, no-store"}});
await (await h.caches.open("syndex-v1")).put(origin+"/api/cases",privateResponse);
await (await h.caches.open("atlas-static-v1")).put(origin+"/api/alerts",privateResponse);
await (await h.caches.open("unrelated-cache")).put(origin+"/unrelated",new Response("SYN-OTHER-OWNER"));
await (await h.caches.open(h.name)).put(origin+"/api/cases",privateResponse);
await (await h.caches.open(h.name)).put(origin+"/assets/poison-SYN.js",new Response("SYN-PRIVATE",{headers:{"content-type":"text/javascript","cache-control":"private"}}));
await h.lifecycle("install");await h.lifecycle("activate");assert.equal(h.claimed(),true);
assert.equal(h.stores.has("syndex-v1"),false);assert.equal(h.stores.has("atlas-static-v1"),false);assert.equal(h.stores.has("unrelated-cache"),true);
assert.ok(h.stores.get(h.name).has(origin+"/"));assert.ok(!h.stores.get(h.name).has(origin+"/api/cases"));assert.ok(!h.stores.get(h.name).has(origin+"/assets/poison-SYN.js"));
assert.ok(h.calls.every(r=>r.credentials==="omit"&&r.cache==="no-store"&&r.redirect==="error"&&!r.headers.has("authorization")),"anonymous public precache requests");
for(const path of ["/api/cases","/api/alerts","/api/vectors","/api/specialists","/api/stats/aggregate","/api/case-studies","/api/v1/command/workspaces/investigations/SYN/context-references"]) {
 h.set({control:"private, no-store"});const r=await h.request(path,{authorization:"Bearer SYN-A"});assert.equal((await r.json()).scope,"Bearer SYN-A");
 assert.ok(!h.stores.get(h.name).has(origin+path));
}
h.set({status:401});assert.equal((await h.request("/api/cases",{authorization:"Bearer SYN-B"})).status,401);h.set({status:200,offline:true});
await (await h.caches.open("syndex-v1")).put(origin+"/api/cases",privateResponse);
const denied=await h.request("/api/cases",{authorization:"Bearer SYN-B"});assert.equal(denied.status,503);assert.equal((await denied.json()).code,"ATLAS_OFFLINE_API_UNAVAILABLE");assert.equal(h.stores.has("syndex-v1"),false,"late old cache purged");
assert.equal((await h.request("/offline-route",{mode:"navigate"})).status,200,"anonymous shell preserved offline");
h.set({offline:false,control:"public"});assert.equal((await h.request("/assets/public-SYN.js")).status,200);h.set({offline:true});assert.equal((await h.request("/assets/public-SYN.js")).status,200);
for(const patch of [{control:"PRIVATE"},{control:"max-age=1, no-store"},{vary:"Cookie"},{vary:"Authorization"},{vary:"*"}]) {
 h.set({offline:false,control:"public",vary:"",...patch});const path="/assets/restricted-SYN.js";await h.request(path);assert.equal(h.stores.get(h.name).has(origin+path),false);h.set({offline:true});assert.equal((await h.request(path)).status,503);
}
h.set({offline:false,control:"public",vary:"",type:"application/json"});await h.request("/assets/wrong-SYN.js");assert.equal(h.stores.get(h.name).has(origin+"/assets/wrong-SYN.js"),false);
h.set({type:null});for(const path of ["/assets/query-SYN.js?case=SYN","https://other.invalid/assets/other-SYN.js","/private/SYN.js"])await h.request(path);assert.ok([...h.stores.get(h.name).keys()].every(k=>!k.includes("query-SYN")&&!k.includes("other-SYN")&&!k.includes("/private/")));
await h.request("/assets/auth-SYN.js",{authorization:"Bearer SYN-A"});assert.equal(h.stores.get(h.name).has(origin+"/assets/auth-SYN.js"),false);
const failure=harness({failDelete:true});await (await failure.caches.open("syndex-v1")).put(origin+"/api/cases",privateResponse);await assert.rejects(failure.lifecycle("activate"),/STORAGE-DENIED/);assert.equal(failure.claimed(),false);failure.set({offline:true});assert.equal((await failure.request("/api/cases")).status,503,"cleanup failure never permits private fallback");
console.log(JSON.stringify({suite:"private_service_worker_policy",audit_reproduction_fixed:true,network_only_API:true,private_no_store_cached:false,offline_other_authorization_received_prior_scope:false,legacy_and_late_cache_cleanup:true,poisoned_current_cache_removed:true,unrelated_cache_preserved:true,anonymous_static_offline_preserved:true,credential_vary_query_origin_type_denial:true,storage_failure_no_private_fallback:true,publisher_calls:0,clinical_activation:false,browser:"Node VM policy model; separate browser test required"}));
