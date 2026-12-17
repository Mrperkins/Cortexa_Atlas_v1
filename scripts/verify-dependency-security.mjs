import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PgDialect} from 'drizzle-orm/pg-core';
import proxyaddr from 'proxy-addr';
import {z} from 'zod';
import {color} from 'd3-color';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {ComposableMap,Geography} from 'react-simple-maps';
import sharp from 'sharp';
import express from 'express';
import compression from 'compression';
import multer from 'multer';
import {createServer} from 'node:http';
import {gzipSync} from 'node:zlib';
import {WebSocket,WebSocketServer} from 'ws';
import {once} from 'node:events';
import {isPostgresLockTimeout} from './fixtures/postgres-errors.mjs';

const lock=JSON.parse(readFileSync(new URL('../package-lock.json',import.meta.url),'utf8'));
function atLeast(actual,minimum){
 assert.match(actual,/^\d+\.\d+\.\d+$/,'Only stable tested dependency releases are admitted');
 const a=actual.split('.').map(Number),b=minimum.split('.').map(Number);
 return a.some((n,i)=>a.slice(0,i).every((v,j)=>v===b[j])&&n>b[i])||a.every((n,i)=>n===b[i]);
}
const floors={'proxy-addr':'2.0.8','body-parser':'2.4.0','compression':'1.8.2','multer':'2.5.0','drizzle-orm':'0.45.2','zod':'4.6.6','sharp':'0.35.6','d3-color':'3.1.0','nanoid':'3.3.18','source-map-js':'1.2.2','postcss-selector-parser':'6.1.5','qs':'6.16.1','vite':'7.3.7','ws':'8.23.0'};
for(const[name,minimum]of Object.entries(floors)){
 const copies=Object.entries(lock.packages).filter(([path])=>path.endsWith('/node_modules/'+name)||path==='node_modules/'+name);
 assert(copies.length,name+' missing from locked graph');
 for(const[path,pkg]of copies)assert(atLeast(pkg.version,minimum),path+' resolves a known affected version '+pkg.version);
}
const dialect=new PgDialect();
assert.equal(isPostgresLockTimeout({cause:{code:'55P03'}}),true);
assert.equal(isPostgresLockTimeout({cause:{code:'23505'},message:'lock timeout'}),false);
const circular={message:'lock timeout'};circular.cause=circular;
assert.equal(isPostgresLockTimeout(circular),false);
assert.equal(dialect.escapeName('SYN-"quoted'),'"SYN-""quoted"','Embedded identifier delimiters must be doubled');
assert.equal(proxyaddr.compile('::ffff:10.0.0.0/8')('203.0.113.42'),false,'Unsafe mapped prefix must not trust an unrelated IPv4 client');
for(const range of ['10.0.0.0/8','::ffff:10.0.0.0/104']){
 const trust=proxyaddr.compile(range);assert.equal(trust('10.1.2.3'),true);assert.equal(trust('203.0.113.42'),false);
}
const bad=z.array(z.string()).max(10).safeParse(Array(10000).fill(0));
assert.equal(bad.success,false);assert(bad.error.issues.length<=1000,'Oversized invalid collection must not accumulate one issue per untrusted element');
assert.deepEqual(z.record(z.string(),z.unknown()).parse({zero:0,unknown:null,negative:false}),{zero:0,unknown:null,negative:false});
assert.equal(color('rebeccapurple').formatHex(),'#663399');
assert.equal(color('rgb(255, 0, 0)').formatRgb(),'rgb(255, 0, 0)');
const map=renderToStaticMarkup(React.createElement(ComposableMap,{width:120,height:80},React.createElement(Geography,{geography:{type:'Feature',properties:{},svgPath:'M0,0L0,10L10,10Z'},fill:'rgb(255, 0, 0)'})));
assert.match(map,/viewBox="0 0 120 80"/);assert.match(map,/d="M0,0L0,10L10,10Z"/);assert.match(map,/fill="rgb\(255, 0, 0\)"/);
const png=await sharp({create:{width:2,height:2,channels:4,background:{r:10,g:20,b:30,alpha:1}}}).png().toBuffer();
const metadata=await sharp(png).metadata();assert.equal(metadata.width,2);assert.equal(metadata.height,2);assert.equal(metadata.format,'png');
await assert.rejects(sharp(Buffer.from('SYN-not-an-image')).metadata());

// Bounded GHSA-37g9-w4hg-h9qr regression: exactly three tiny control frames.
// Corking the owned loopback socket supplies deterministic backpressure without
// flooding, allocating large buffers or targeting the running application.
const wss=new WebSocketServer({host:'127.0.0.1',port:0,maxPendingAutoPongs:2}),peers=[];let stalledClient,healthyClient,stalledPeer,resolveStalled;
const stalledClosed=new Promise(r=>{resolveStalled=r});
const bounded=async p=>{let timer;try{return await Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('SYN-WebSocket-timeout')),3000)})])}finally{clearTimeout(timer)}};
wss.on('connection',(peer,request)=>{peers.push(peer);peer.on('error',()=>{});if(request.url==='/stalled'){stalledPeer=peer;peer.once('close',resolveStalled);peer._socket.cork();}});
try{
 await bounded(once(wss,'listening'));const base='ws://127.0.0.1:'+wss.address().port;
 stalledClient=new WebSocket(base+'/stalled');stalledClient.on('error',()=>{});await bounded(once(stalledClient,'open'));
 for(let i=0;i<3;i++)stalledClient.ping('SYN');await bounded(stalledClosed);assert.equal(stalledPeer.readyState,WebSocket.CLOSED);assert.equal(stalledPeer._maxPendingAutoPongs,2);
 healthyClient=new WebSocket(base+'/healthy');healthyClient.on('error',()=>{});await bounded(once(healthyClient,'open'));const pong=once(healthyClient,'pong');healthyClient.ping('SYN');assert.equal((await bounded(pong))[0].toString(),'SYN','Healthy ping/pong remains available after the bounded stalled peer is terminated');
}finally{stalledClient?.terminate();healthyClient?.terminate();for(const peer of peers)peer.terminate();await new Promise(r=>wss.close(r));}
console.log('WebSocket security passed actual bounded automatic-pong backpressure termination and healthy ping/pong recovery (3tiny loopback frames; no flood/app exploit).');

// Actual patched middleware runs on loopback only, with tiny synthetic bodies.
// This is a bounded failure/recovery test, not a live-app exploit or load test.
const app=express(),server=createServer(app);
app.use(compression());app.use(express.json({limit:'1kb'}));
app.get('/synthetic-ip',(req,res)=>res.json({ip:req.ip}));
app.post('/synthetic-json',(req,res)=>res.json({value:req.body.value}));
const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:16,files:1,fields:2,parts:3}});
app.post('/synthetic-upload',upload.single('document'),(req,res)=>res.json({bytes:req.file?.size??0}));
app.use((error,req,res,next)=>res.status(error.code==='LIMIT_FILE_SIZE'?413:error.status??400).json({error:'invalid_synthetic_request'}));
try{
 await new Promise((ok,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',ok)});
 const base='http://127.0.0.1:'+server.address().port;
 assert.notEqual((await(await fetch(base+'/synthetic-ip',{headers:{'x-forwarded-for':'203.0.113.42'}})).json()).ip,'203.0.113.42','Default Express must not trust spoofed forwarded IP');
 let response=await fetch(base+'/synthetic-json',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({value:'x'.repeat(2048)})});assert.equal(response.status,413);
 response=await fetch(base+'/synthetic-json',{method:'POST',headers:{'content-type':'application/json'},body:'{'});assert.equal(response.status,400);
 response=await fetch(base+'/synthetic-json',{method:'POST',headers:{'content-type':'application/json','content-encoding':'gzip'},body:Buffer.concat([gzipSync(Buffer.from('{"value":0}')),Buffer.from('SYN-trailing-bytes')])});assert.equal(response.status,400);
 response=await fetch(base+'/synthetic-json',{method:'POST',headers:{'content-type':'application/json','content-encoding':'gzip'},body:gzipSync(Buffer.from('{"value":0}'))});assert.equal(response.status,200);assert.deepEqual(await response.json(),{value:0});
 const form=new FormData();form.append('document',new Blob(['SYN-small']),'synthetic.txt');response=await fetch(base+'/synthetic-upload',{method:'POST',body:form});assert.equal(response.status,200);assert.equal((await response.json()).bytes,9);
 const tooLarge=new FormData();tooLarge.append('document',new Blob(['SYN-'.repeat(10)]),'synthetic.txt');assert.equal((await fetch(base+'/synthetic-upload',{method:'POST',body:tooLarge})).status,413);
 assert.equal((await fetch(base+'/synthetic-ip')).status,200,'Middleware remains available after rejected inputs');
}finally{server.closeAllConnections();await new Promise(ok=>server.close(ok));}
console.log('Dependency security passed all locked patch floors, actual SQL identifier/proxy boundaries, bounded invalid collection, map colors/image decoding and loopback compressed/oversized/malformed JSON/upload rejection plus recovery. No PHI/source fetch/clinical activation.');
