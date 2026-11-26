import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { RealtimeHub } from "../server/realtime-hub.ts";
import { projectRealtimeInvalidation } from "../shared/realtime-policy.ts";
import { getDeploymentScope, assertPrincipalDeploymentScope, postgresScopeOptions } from "../server/security/deployment-scope.ts";
import { QueryClient } from "@tanstack/react-query";
import { createRealtimeConnection, invalidateRealtimeQueries } from "../client/src/lib/realtime-client.ts";
import { parseSource, namedFunction, createAuthHarness, configuredFixtureEnvironment, request } from "./fixtures/realtime-auth.mjs";

const restore = configuredFixtureEnvironment();
try {
  const harness = createAuthHarness();
  const token = harness.sign(); const principal = await harness.principal(request(token));
  assert.equal(principal.tenantId, getDeploymentScope().tenantId);
  for (const overrides of [{ tenant_id: "SYN-OTHER-TENANT" }, { organization_id: "SYN-OTHER-ORG" }, { data_environment: "production" }, { exp: 1, iat: 1 }]) {
    const before = harness.counts.governedReads;
    await assert.rejects(harness.principal(request(harness.sign(overrides))));
    assert.equal(harness.counts.governedReads, before, "scope/signature failures precede governance queries");
  }
  const mutated = token.split("."); mutated[2] = "broken"; await assert.rejects(harness.principal(request(mutated.join("."))));
  const changed = createAuthHarness(async p => ({ ...p, tenantId: "SYN-CHANGED" }));
  await assert.rejects(changed.principal(request(changed.sign())), /cross_tenant/);
  let status = 200, next = 0;
  const req = request(harness.sign({ tenant_id: "SYN-OTHER" })); const res = { setHeader() {}, status(n) { status=n; return this; }, json() {} };
  await harness.middleware(req, res, () => next++); assert.equal(status, 401); assert.equal(next, 0);
  process.env.ATLAS_DATA_ENVIRONMENT = "invalid";
  assert.throws(() => postgresScopeOptions(), /ATLAS_DATA_ENVIRONMENT_invalid/);
  await assert.rejects(harness.principal(request(harness.sign())), /ATLAS_DATA_ENVIRONMENT_invalid/);
  delete process.env.ATLAS_DATA_ENVIRONMENT;
  process.env.ATLAS_TENANT_ID = "SYN-EXPLICIT"; process.env.ATLAS_ORGANIZATION_ID = "SYN-ORG";
  await assert.rejects(harness.principal(request(harness.sign())), /cross_tenant/);
  const explicit = await harness.principal(request(harness.sign({ tenant_id: "SYN-EXPLICIT", organization_id: "SYN-ORG" })));
  assertPrincipalDeploymentScope(explicit, "development");
  delete process.env.ATLAS_TENANT_ID; delete process.env.ATLAS_ORGANIZATION_ID;
  const intersection = namedFunction(parseSource("server/security/governance.ts"), "intersectScope", {});
  assert.deepEqual(intersection([], ["SYN-A"]), ["SYN-A"]); assert.deepEqual(intersection(["SYN-A"], []), ["SYN-A"]);
  assert.deepEqual(intersection(["SYN-A", "SYN-B"], ["SYN-B"]), ["SYN-B"]);
  assert.throws(() => intersection(["SYN-A"], ["SYN-B"]), /resource_scope_intersection_empty/);

  const now = Date.now(); let clock = now, nextTimer = 1; const timers = new Map();
  const schedule = (fn, ms) => { const id = nextTimer++; timers.set(id, { fn, ms }); return id; };
  const cancel = id => { timers.delete(id); };
  const deployment = getDeploymentScope();
  const context = p => ({ requestId: "SYN-REQUEST", correlationId: "SYN-CORRELATION", dataEnvironment: "development", principal: { ...structuredClone(principal), ...p }, authenticatedAt: new Date(now).toISOString(), authMode: "jwt" });
  const response = (behavior = {}) => ({ frames: [], ended: false, write(x) { this.frames.push(x); if (behavior.throw) throw Error("closed"); return !behavior.slow; }, end() { this.ended = true; } });
  const hub = new RealtimeHub(() => deployment, () => clock, schedule, cancel);
  const clinician = response(), researcher = response(), scoped = response(), operator = response();
  hub.register(clinician, context()); hub.register(researcher, context({ roles: ["researcher"], purposeOfUse: "research" }));
  hub.register(scoped, context({ patientIds: ["SYN-PATIENT-A"] })); hub.register(operator, context({ roles: ["administrator"], purposeOfUse: "system_operations" }));
  const payload = { tenantId: deployment.tenantId, dataEnvironment: deployment.dataEnvironment, id: "SYN-PRIVATE-ID", symptoms: "SYN-PRIVATE-TEXT", count: 123, eventId: "12345678-1234-1234-1234-123456789abc", type: "injected" };
  hub.publish("case:new", payload);
  assert.equal(clinician.frames.length, 1); assert.equal(researcher.frames.length, 0); assert.equal(scoped.frames.length, 0); assert.equal(operator.frames.length, 0);
  const delivered = JSON.parse(clinician.frames[0].split("data: ")[1]);
  assert.deepEqual(delivered, { type: "case:new", kind: "invalidation", version: 1, eventId: payload.eventId });
  assert.doesNotMatch(clinician.frames.join(""), /PRIVATE|symptoms|count|injected|tenantId/);
  hub.publish("signal:update", payload); assert.equal(researcher.frames.length, 1);
  hub.publish("ontology_complete", payload); assert.equal(operator.frames.length, 1);
  for (const bad of [{ ...payload, tenantId: "SYN-OTHER" }, { ...payload, dataEnvironment: "production" }, { ...payload, organizationId: "SYN-OTHER" }, { ...payload, audienceRoles: [] }, { ...payload, audienceRoles: ["invalid-role"] }]) {
    assert.equal(projectRealtimeInvalidation(context(), deployment, "case:new", bad, clock), null);
  }
  for (const type of ["__proto__", "constructor", "unknown\nevent: injected"]) assert.equal(projectRealtimeInvalidation(context(), deployment, type, payload, clock), null);
  for (const override of [{ expiresAt: new Date(clock).toISOString() }, { tenantId: "SYN-OTHER" }, { organizationId: "SYN-OTHER" }, { roles: ["patient"] }]) assert.throws(() => hub.register(response(), context(override)));
  const mutatedContext = context(); const immutable = response(); hub.register(immutable, mutatedContext); mutatedContext.principal.roles.length=0;
  hub.publish("case:new", payload); assert.equal(immutable.frames.length, 1, "stored context is not mutable by caller");
  const slow = response({ slow: true }), broken = response({ throw: true }); hub.register(slow, context()); hub.register(broken, context());
  hub.publish("case:new", payload); assert.equal(slow.ended, true); assert.equal(broken.ended, true); assert.equal(hub.clients.has(slow), false);
  const expiring = response(); hub.register(expiring, context({ expiresAt: new Date(now+1000).toISOString() })); clock = now+1000;
  hub.publish("case:new", payload); assert.equal(expiring.ended, true); assert.match(expiring.frames.join(""), /session:expired/); assert.doesNotMatch(expiring.frames.join(""), /case:new/);
  clock=now+60_000; for (const { fn } of [...timers.values()]) fn();
  assert.equal(hub.clients.size, 0); assert.equal(timers.size, 0); assert.match(clinician.frames.at(-1), /session:refresh/);
  const manual = response(); clock=now; hub.register(manual, context()); hub.remove(manual); assert.equal(timers.size, 0);

  // Actual browser controller, deterministic EventSource/timer fakes (not browser E2E).
  const sources=[], statuses=[], keys=[], events=[]; let retry;
  const open = () => { const listeners={}; const s={ closed:false, close(){this.closed=true}, addEventListener(k,fn){listeners[k]=fn}, onmessage:null,onerror:null,
    emit(type,data){ (type === "message" ? this.onmessage : listeners[type])?.({data: JSON.stringify(data)}) } };sources.push(s);return s; };
  const client=createRealtimeConnection({invalidate:k=>keys.push(k),onStatus:s=>statuses.push(s),onEvent:e=>events.push(e)}, {open,schedule:fn=>{retry=fn;return 1},cancel:()=>{retry=null},now:()=>now});
  sources[0].emit("message", {type:"connected",version:1,refreshAt:new Date(now+60000).toISOString()}); assert.equal(statuses.at(-1), "connected"); assert.ok(keys.includes("/api/signals")); keys.length=0;
  sources[0].emit("case:new",delivered); assert.ok(keys.includes("/api/cases")); assert.equal(events.length,1);
  sources[0].emit("case:new",{...delivered,symptoms:"SYN-PRIVATE"}); assert.equal(events.length,1);
  sources[0].emit("alert:new",delivered); assert.equal(events.length,1);
  sources[0].emit("session:expired",{type:"session:expired",version:1}); assert.equal(sources[0].closed,true); assert.equal(statuses.at(-1),"reconnecting");const runRetry=retry;retry=null;runRetry();assert.equal(sources.length,2);
  sources[0].emit("case:new",delivered); assert.equal(events.length,1);client.stop();assert.equal(sources[1].closed,true);assert.equal(retry,null);assert.equal(statuses.at(-1),"disconnected");
  const cache = new QueryClient();
  cache.setQueryData(["/api/v1/command/overview"], { synthetic: true });
  cache.setQueryData(["/api/cases", 1], []); cache.setQueryData(["/unrelated"], "preserved");
  await invalidateRealtimeQueries(cache, "/api/v1/command");
  assert.equal(cache.getQueryState(["/api/v1/command/overview"]).isInvalidated, true);
  assert.equal(cache.getQueryState(["/unrelated"]).isInvalidated, false);
  await invalidateRealtimeQueries(cache, "/api/cases");assert.equal(cache.getQueryState(["/api/cases", 1]).isInvalidated, true);cache.clear();
  console.log("Realtime policy passed actual signed JWT/middleware canonical deployment denial before governance, post-resolution scope guard, disjoint constrained scopes fail-closed, actual hub permission/purpose/tenant/environment/organization/expiry, raw-payload removal, bounded refresh, immutable context, slow/disconnected cleanup and actual browser controller invalidation/reconnect fixtures. Fake identity store/transports only; no DB, browser E2E, publisher, clinical or production acceptance.");
} finally { restore(); }
