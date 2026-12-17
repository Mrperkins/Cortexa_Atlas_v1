import assert from "node:assert/strict";
import {createServer} from "node:http";
import {spawn,spawnSync} from "node:child_process";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";import {join} from "node:path";
const candidates=[process.env.ATLAS_BROWSER_EXECUTABLE,"google-chrome","google-chrome-stable","chromium","chromium-browser"].filter(Boolean);
let executable,version;for(const candidate of candidates){const r=spawnSync(candidate,["--version"],{encoding:"utf8"});if(r.status===0){executable=candidate;version=r.stdout.trim();break;}}
if(!executable)throw Error("ATLAS_BROWSER_UNAVAILABLE: install an approved Chrome/Chromium executable; browser check not passed");
const worker=readFileSync("client/public/sw.js","utf8");assert.equal(readFileSync("dist/public/sw.js","utf8"),worker,"packaged worker differs from checked source");const cacheName=worker.match(/const CACHE_NAME = "([^"]+)"/)?.[1];assert.ok(cacheName);
let apiOffline=false,staticOffline=false,resolveResult,rejectResult;const rootRequests=[],apiRequests=[];
const result=new Promise((resolve,reject)=>{resolveResult=resolve;rejectResult=reject});
const pageScript=async function(currentCache){
 const check=(condition,message)=>{if(!condition)throw Error(message)};
 const old=await caches.open("syndex-v1");await old.put("/api/cases",new Response("SYN-OLD-PRIVATE",{headers:{"cache-control":"private, no-store","content-type":"application/json"}}));
 const retained=await caches.open("atlas-static-v1");await retained.put("/api/alerts",new Response("SYN-OLD-PRIVATE"));
 const own=await caches.open(currentCache);await own.put("/api/cases",new Response("SYN-CURRENT-POISON",{headers:{"cache-control":"private, no-store","content-type":"application/json"}}));await own.put("/assets/poison-SYN.js",new Response("SYN-PRIVATE",{headers:{"cache-control":"private","content-type":"text/javascript"}}));
 await (await caches.open("unrelated-owner")).put("/unrelated",new Response("SYN-OTHER"));
 const changed=new Promise(resolve=>navigator.serviceWorker.addEventListener("controllerchange",resolve,{once:true}));
 await navigator.serviceWorker.register("/sw.js",{updateViaCache:"none"});await navigator.serviceWorker.ready;
 if(!navigator.serviceWorker.controller)await changed;
 const names=await caches.keys();check(!names.includes("syndex-v1")&&!names.includes("atlas-static-v1"),"legacy caches not purged");check(names.includes("unrelated-owner"),"unrelated cache deleted");
 const cache=await caches.open(currentCache);const keys=await cache.keys();check(!keys.some(k=>k.url.includes("/api/")||k.url.includes("poison-SYN")),"unsafe current entry survived");check(!!await cache.match("/"),"anonymous shell not precached");
 const a=await fetch("/api/cases",{headers:{authorization:"Bearer SYN-A"}});check(a.status===200,"online data unavailable");check((await a.json()).scope==="Bearer SYN-A","online header changed");
 const unauthorized=await fetch("/api/cases",{headers:{authorization:"Bearer SYN-DENIED"}});check(unauthorized.status===401,"401 not preserved");
 await fetch("/assets/verified-SYN.js");check(!!await cache.match("/assets/verified-SYN.js"),"public asset not cached");
 await fetch("/assets/private-SYN.js");check(!await cache.match("/assets/private-SYN.js"),"private static response cached");
 await (await caches.open("syndex-v1")).put("/api/cases",new Response("SYN-LATE-PRIVATE"));
 await fetch("/__fixture/mode",{method:"POST",body:JSON.stringify({apiOffline:true,staticOffline:true})});
 const b=await fetch("/api/cases",{headers:{authorization:"Bearer SYN-B"}});check(b.status===503,"offline API did not fail unavailable");const body=await b.json();check(body.code==="ATLAS_OFFLINE_API_UNAVAILABLE"&&!JSON.stringify(body).includes("SYN-PRIVATE"),"private offline replay");
 check(!(await caches.keys()).includes("syndex-v1"),"late cache recreation survived");check((await fetch("/assets/verified-SYN.js")).status===200,"offline public asset lost");check((await fetch("/assets/private-SYN.js")).status===503,"private asset offline fallback");
 const frame=document.createElement("iframe");const loaded=new Promise(resolve=>frame.onload=resolve);frame.src="/offline-navigation";document.body.append(frame);await loaded;check(frame.contentDocument.body.textContent.includes("SYN-STATIC-SHELL"),"anonymous offline navigation failed");frame.remove();
 check(!(await cache.keys()).some(k=>new URL(k.url).pathname.startsWith("/api/")),"API persisted in current static cache");
 return {suite:"private_service_worker_browser",legacy_upgrade_cleanup:true,current_cache_poison_removed:true,late_legacy_recreation_purged:true,unrelated_cache_preserved:true,online_API_and401_preserved:true,offline_changed_authorization_503:true,private_no_store_persisted:false,public_static_and_navigation_offline_preserved:true,real_CacheStorage_and_service_worker:true,fixture_only:true,clinical_activation:false};
};
const html="<!doctype html><meta charset=utf-8><title>Atlas synthetic worker check</title><body>Worker check<script>("+pageScript.toString()+")("+JSON.stringify(cacheName)+").then(r=>fetch('/__fixture/result',{method:'POST',body:JSON.stringify({ok:true,result:r})})).catch(e=>fetch('/__fixture/result',{method:'POST',body:JSON.stringify({ok:false,error:String(e.stack||e)})}));</script>";
const server=createServer(async(req,res)=>{
 if(req.url==="/__fixture/result"){let s="";for await(const b of req)s+=b;res.writeHead(200).end("ok");resolveResult(JSON.parse(s));return;}
 if(req.url==="/__fixture/mode"){let s="";for await(const b of req)s+=b;const v=JSON.parse(s);apiOffline=v.apiOffline;staticOffline=v.staticOffline;res.writeHead(200).end("ok");return;}
 if(req.url==="/api/cases"){apiRequests.push(req.headers.authorization);if(apiOffline){req.socket.destroy();return;}res.setHeader("Content-Type","application/json");res.setHeader("Cache-Control","private, no-store");res.statusCode=req.headers.authorization==="Bearer SYN-DENIED"?401:200;res.end(JSON.stringify({scope:req.headers.authorization}));return;}
 if(req.url==="/offline-navigation"||staticOffline&&req.url?.startsWith("/assets/")){req.socket.destroy();return;}
 if(req.url==="/sw.js"){res.setHeader("Content-Type","text/javascript");res.setHeader("Cache-Control","no-store");res.end(worker);return;}
 if(req.url==="/test"){res.setHeader("Set-Cookie","SYN_COOKIE=SYN_PRIVATE; Path=/; SameSite=Lax");res.setHeader("Content-Type","text/html");res.setHeader("Cache-Control","no-store");res.end(html);return;}
 res.setHeader("Cache-Control","public, max-age=3600");
 if(req.url==="/"){rootRequests.push(req.headers.cookie??null);res.setHeader("Content-Type","text/html");res.end("<!doctype html><body>SYN-STATIC-SHELL</body>");return;}
 if(req.url==="/manifest.json"){res.setHeader("Content-Type","application/manifest+json");res.end("{}");return;}
 if(req.url?.endsWith(".js")){res.setHeader("Content-Type","text/javascript");if(req.url.includes("private"))res.setHeader("Cache-Control","private, no-store");res.end("/* SYN-PUBLIC-FILE */");return;}
 res.setHeader("Content-Type","image/png");res.end(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+cCioAAAAASUVORK5CYII=","base64"));
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));const profile=mkdtempSync(join(tmpdir(),"atlas-worker-browser-"));let browser,errors="",timer;
try{
 browser=spawn(executable,["--headless=new","--no-sandbox","--disable-gpu","--disable-dev-shm-usage","--disable-background-networking","--disable-component-update","--disable-sync","--no-first-run","--no-default-browser-check","--disable-extensions","--disable-features=MediaRouter,OptimizationHints","--user-data-dir="+profile,"http://127.0.0.1:"+server.address().port+"/test"],{stdio:["ignore","ignore","pipe"]});
 browser.stderr.on("data",b=>{errors=(errors+b.toString()).slice(-4000)});browser.on("error",rejectResult);browser.on("exit",code=>{if(code)rejectResult(Error("Browser exited"+code+": "+errors))});timer=setTimeout(()=>rejectResult(Error("Browser fixture timed out: "+errors)),45000);
 const r=await result;assert.equal(r.ok,true,r.error);assert.ok(rootRequests.length>0&&rootRequests.every(v=>v===null),"public precache inherited cookies");assert.ok(apiRequests.includes("Bearer SYN-A")&&apiRequests.includes("Bearer SYN-DENIED"));console.log(JSON.stringify({...r.result,browser_version:version,anonymous_shell_cookie_requests:rootRequests,api_requests:apiRequests.length,publisher_imports:0}));
}finally{clearTimeout(timer);browser?.kill("SIGTERM");server.closeAllConnections();await new Promise(r=>server.close(r));await new Promise(r=>setTimeout(r,200));rmSync(profile,{recursive:true,force:true,maxRetries:5,retryDelay:100});}
