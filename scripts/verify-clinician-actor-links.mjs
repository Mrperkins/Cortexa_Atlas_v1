import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { ZodError } from "zod";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PgDialect } from "drizzle-orm/pg-core";
import { prepareClinicianActorLink, readClinicianActorLinks } from "../server/command/clinician-actor-links.ts";
import { clinicianActorLinkInputSchema } from "../shared/clinician-actor-links.ts";
import { reduceCanonicalEvent, emptyCanonicalProjectionState } from "../server/command/reducer.ts";
import { ClinicianActorLinksView } from "../client/src/components/command/clinician-actor-links.tsx";

const context = { dataEnvironment: "synthetic_validation", principal: {
  actorId: "synthetic-admin", actorType: "synthetic", synthetic: true, tenantId: "fixture",
  organizationId: "fixture-org", roles: ["administrator"], purposeOfUse: "healthcare_operations",
  facilityIds: [], regionIds: [], patientIds: [], investigationIds: [],
}};
const input = { actorId: "synthetic-author", contributionId: "SYN-C", clinicianId: "SYN-CLINICIAN",
  state: "linked", reason: "Reviewed synthetic account evidence", expectedSequence: 0, idempotencyKey: "fixture-link-1" };
let calls = 0;
const database = { execute: async () => { calls++; return { rows: [{ eventId: "SYN-SOURCE", id: "SYN-CLINICIAN" }] }; } };
const command = await prepareClinicianActorLink(database, context, input);
assert.deepEqual(await prepareClinicianActorLink(database, context, input), command);
assert.equal(command.payload.reviewerActorId, context.principal.actorId);
assert.equal(command.payload.contributionEventId, "SYN-SOURCE");
assert.equal(command.expectedStreamSequence, 0);
assert.equal(command.occurredAt, undefined, "event store assigns server time; retry payload stays stable");
for (const dataEnvironment of ["production","staging"]) {
  const before = calls;
  await assert.rejects(prepareClinicianActorLink(database, { ...context, dataEnvironment }, input), /requires_synthetic/);
  assert.equal(calls, before);
}
for (const principal of [
  { ...context.principal, roles: ["clinician"] },
  { ...context.principal, purposeOfUse: "research" },
  { ...context.principal, synthetic: false, actorType: "human" },
]) {
  const before = calls;
  await assert.rejects(prepareClinicianActorLink(database, { ...context, principal }, input), /access_denied|requires_synthetic/);
  assert.equal(calls, before);
}
await assert.rejects(prepareClinicianActorLink({ execute: async () => ({ rows: [] }) }, context, input), /source_not_ready/);
assert.equal(clinicianActorLinkInputSchema.safeParse({ ...input, state: "revoked" }).success, false);
assert.equal(clinicianActorLinkInputSchema.safeParse({ ...input, expectedSequence: Number.MAX_SAFE_INTEGER + 1 }).success, false);
const payload = { ...command.payload, synthetic: true };
const raw = { payload, stream_id: "clinician_actor_link:" + command.aggregateId, actor_id: context.principal.actorId,
  event_id: "SYN-LINK-EVENT", stream_sequence: 1, recorded_at: new Date("2026-01-01T00:00:00.125Z"),
  targetId: input.clinicianId };
const dialect = new PgDialect();
let rows = [raw];
const readDb = { execute: async query => ({ rows: dialect.sqlToQuery(query).sql.includes("WITH latest") ? rows : [] }) };
const overview = await readClinicianActorLinks(readDb, context);
assert.equal(overview.links[0].recordedAt, "2026-01-01T00:00:00.125Z");
assert.equal(overview.realIdentityVerified, false); assert.equal(overview.credentialsVerified, false);
assert.equal(overview.clinicalRoutingAllowed, false);
rows = [{ ...raw, payload: { ...payload, reviewerActorId: "forged" } }];
assert.equal((await readClinicianActorLinks(readDb, context)).unavailableCount, 1);
rows = [{ ...raw, recorded_at: "invalid" }];
assert.equal((await readClinicianActorLinks(readDb, context)).links.length, 0);
const state = emptyCanonicalProjectionState();
assert.equal(reduceCanonicalEvent(state, { eventType: command.eventType }), state, "identity ledger never becomes clinical projection");
const markup = renderToStaticMarkup(React.createElement(ClinicianActorLinksView, {
  data: overview, pending: false, failed: false, onSave: () => {},
}));
assert.match(markup, /does not verify a real identity/); assert.match(markup, /synthetic-author/);
assert.match(markup, /Revoke account link/);
assert.match(markup, /SYN-SOURCE/); assert.match(markup, /2026-01-01T00:00:00.125Z/);
const revokedMarkup = renderToStaticMarkup(React.createElement(ClinicianActorLinksView, {
  data: { ...overview, links: [{...overview.links[0],state:"revoked",clinicianId:null}] },
  pending: false, failed: false, onSave: () => {},
}));
assert.match(revokedMarkup,/Link revoked/); assert.doesNotMatch(revokedMarkup,/Revoke account link/);
assert.match(renderToStaticMarkup(React.createElement(ClinicianActorLinksView, {
  pending: false, failed: true, onSave: () => {},
})), /Account-link data unavailable/);
const routes = ts.createSourceFile("wave2-routes.ts", readFileSync("server/command/wave2-routes.ts","utf8"), ts.ScriptTarget.Latest,true);
const protectedRoutes = [];
function visit(node) {
  if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) &&
      node.expression.expression.getText(routes) === "app" &&
      node.arguments[0]?.text === "/api/v1/command/clinician-actor-links") protectedRoutes.push(node);
  ts.forEachChild(node, visit);
}
visit(routes); assert.equal(protectedRoutes.length, 2);
assert.ok(protectedRoutes.every(node => node.arguments[1].getText(routes) === "requireAdministration"));
// Execute the real registered handlers with synthetic services. This proves HTTP
// validation/status/envelope behavior; middleware execution remains a runtime gate.
const errorFunction = routes.statements.find(n => ts.isFunctionDeclaration(n) && n.name?.text === "wave2Error");
const errorJs = ts.transpileModule("(" + errorFunction.getText(routes) + ")", {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText;
const errorHandler = new Function("ZodError", "return " + errorJs)(ZodError);
rows = [raw];
const services = {
  db: readDb, getAtlasContext: req => req.context,
  responseEnvelope: () => ({ synthetic: true, productionActivation: "blocked" }),
  readClinicianActorLinks, clinicianActorLinkInputSchema,
  recordSyntheticClinicianActorLink: (ctx, body) => prepareClinicianActorLink(database,ctx,body),
  wave2Error: errorHandler,
};
async function invoke(method, body, ctx = context) {
  const route = protectedRoutes.find(n => n.expression.name.text === method);
  const js = ts.transpileModule("(" + route.arguments[2].getText(routes) + ")", {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  }).outputText;
  const handler = new Function(...Object.keys(services), "return " + js)(...Object.values(services));
  let status = 200, payload;
  const response = { status: value => { status = value; return response; },
    json: value => { payload = value; return response; } };
  await handler({body,context:ctx},response); return {status,payload};
}
assert.equal((await invoke("get")).payload.links[0].actorId,input.actorId);
assert.equal((await invoke("post",input)).status,202);
assert.equal((await invoke("post",{...input,synthetic:true})).status,400,"unknown fields rejected");
assert.equal((await invoke("post",{...input,expectedSequence:-1})).status,400);
assert.equal((await invoke("get",undefined,{...context,principal:{...context.principal,roles:["clinician"]}})).status,403);
assert.equal((await invoke("post",input,{...context,dataEnvironment:"production"})).status,503);
assert.equal((await invoke("get")).payload.productionActivation,"blocked");
console.log("Clinician actor links passed stable command/reviewer lineage, role/purpose/environment denial, malformed latest fail-closed, clinical projection separation, registered HTTP handler behavior and SSR (fake DB/services; no middleware/network).");

