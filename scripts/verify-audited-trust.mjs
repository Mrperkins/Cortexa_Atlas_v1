// Verification only. Actual route callbacks and render function, synthetic inputs,
// fake DB/provider, no outbound requests, and one disposable loopback HTTP server.
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import express from "express";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { parseDdxStreamEvent } from "../client/src/lib/ddx-stream-event.ts";
import { parseDdxResult } from "../client/src/lib/ddx-result.ts";
import { ddxRefineSchema } from "../shared/schema.ts";

function source(path, kind) {
  return ts.createSourceFile(path, readFileSync(new URL(path, import.meta.url), "utf8"),
    ts.ScriptTarget.Latest, true, kind);
}

function execute(node, file, services) {
  assert.ok(node);
  const js = ts.transpileModule(`(${node.getText(file)})`, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.React },
  }).outputText;
  return new Function(...Object.keys(services), `return ${js}`)(...Object.values(services));
}

const routes = source("../server/routes.ts", ts.ScriptKind.TS);
function route(method, path, services) {
  const matches = [];
  function visit(node) {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)
      && node.expression.expression.getText(routes) === "app"
      && node.expression.name.text === method && node.arguments[0]
      && ts.isStringLiteral(node.arguments[0]) && node.arguments[0].text === path) {
      matches.push(node.arguments.at(-1));
    }
    ts.forEachChild(node, visit);
  }
  visit(routes);
  assert.equal(matches.length, 1);
  return execute(matches[0], routes, services);
}

const phenotype = "/api/rare-disease/phenotype";
const confirm = "/api/alerts/:id/confirm";
const legacyKey = `orphanet:${crypto.createHash("md5").update("synthetic-recovery").digest("hex")}`;
const cache = new Map([[legacyKey, JSON.stringify({ data: [], cachedAt: Date.now() })]]);
let upstreamMode = "outage";
let upstreamCalls = 0;
const broadcasts = [];
const sqlCalls = [];
let confirmed = false;
const app = express();
app.use(express.json());
let generatedConfirmed = false;
app.get(phenotype, route("get", phenotype, {
  crypto,
  storage: {
    getKV: async key => cache.get(key),
    setKV: async (key, value) => cache.set(key, value),
  },
  fetch: async url => {
    upstreamCalls++;
    if (upstreamMode === "outage" || (upstreamMode === "partial" && url.endsWith("/synthetic-second"))) {
      return new Response("", { status: 503 });
    }
    if (upstreamMode === "bad_shape") return Response.json([null]);
    return Response.json(upstreamMode === "empty" ? [] : [{ ORPHAcode: "SYN-1", name: "Synthetic catalog entity" }]);
  },
}));
app.post(confirm, route("post", confirm, {
  getAtlasContext: () => ({ principal: { tenantId: "synthetic-tenant-a" }, dataEnvironment: "synthetic_validation" }),
  routeParam: value => value,
  sql: (strings, ...params) => ({ statement: strings.join("?"), params }),
  db: {
    execute: async query => {
      sqlCalls.push(query);
      const legacyChanged = query.params[0] === "SYN-SCOPED" && !confirmed;
      const generatedChanged = query.params[0] === "MATCH-SYN" && query.params[3] === 2 && !generatedConfirmed;
      if (legacyChanged) confirmed = true;
      if (generatedChanged) generatedConfirmed = true;
      return { rows: [], rowCount: legacyChanged || generatedChanged ? 1 : 0 };
    },
  },
  broadcastEvent: (type, payload) => broadcasts.push({ type, payload }),
}));

const listener = app.listen(0, "127.0.0.1");
await once(listener, "listening");
const origin = `http://127.0.0.1:${listener.address().port}`;
async function request(path, options) {
  const response = await fetch(origin + path, options);
  return { status: response.status, data: await response.json() };
}
let rare, alert;
try {
  const outage = await request(`${phenotype}?symptoms=synthetic-recovery`);
  assert.equal(outage.status, 503);
  assert.equal(cache.size, 1, "Outage must not write a current cache entry");
  assert.equal(upstreamCalls, 1, "Old namespace must be bypassed");
  upstreamMode = "match";
  const recovered = await request(`${phenotype}?symptoms=synthetic-recovery`);
  assert.equal(upstreamCalls, 2);
  assert.equal(recovered.data[0]?.ORPHAcode, "SYN-1");
  const matchControl = await request(`${phenotype}?symptoms=synthetic-match`);
  upstreamMode = "empty";
  const emptyControl = await request(`${phenotype}?symptoms=synthetic-empty`);
  assert.equal(matchControl.data[0]?.ORPHAcode, "SYN-1");
  assert.deepEqual(emptyControl, { status: 200, data: [] });
  const emptyCached = await request(`${phenotype}?symptoms=synthetic-empty`);
  assert.deepEqual(emptyCached, emptyControl);
  assert.equal(upstreamCalls, 4, "A fully covered empty result remains cacheable");
  const beforeFailure = cache.size;
  upstreamMode = "partial";
  const partial = await request(`${phenotype}?symptoms=synthetic-first,synthetic-second`);
  upstreamMode = "bad_shape";
  const invalid = await request(`${phenotype}?symptoms=synthetic-invalid`);
  assert.equal(partial.status, 503);
  assert.equal(invalid.status, 503);
  assert.equal(cache.size, beforeFailure, "Partial and invalid results must not be cached");
  rare = { outage, recovered, emptyControl, partial, invalid, stubbedPublisherCalls: upstreamCalls };

  const matched = await request("/api/alerts/SYN-SCOPED/confirm", { method: "POST" });
  assert.deepEqual(matched, { status: 200, data: { ok: true } });
  assert.equal(broadcasts.length, 1);
  const missing = await request("/api/alerts/SYN-OUTSIDE-SCOPE/confirm", { method: "POST" });
  const repeated = await request("/api/alerts/SYN-SCOPED/confirm", { method: "POST" });
  assert.match(sqlCalls[1].statement, /tenant_id\s*=\s*\?[\s\S]*data_environment\s*=\s*\?/);
  assert.deepEqual(sqlCalls[1].params, ["SYN-OUTSIDE-SCOPE", "synthetic-tenant-a", "synthetic_validation", null]);
  assert.match(sqlCalls[2].statement, /confirmed IS DISTINCT FROM true/);
  assert.equal(missing.status, 404);
  assert.deepEqual(repeated, missing);
  assert.equal(broadcasts.length, 1);
  const review = evidenceRevision => request("/api/alerts/MATCH-SYN/confirm", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ evidenceRevision }),
  });
  assert.equal((await review(1)).status, 404);
  assert.equal((await review(undefined)).status, 404);
  assert.equal((await review("2")).status, 400);
  assert.equal(broadcasts.length, 1);
  assert.match(sqlCalls.at(-1).statement, /evidence_revision = \?/);
  assert.equal((await review(2)).status, 200);
  assert.equal(broadcasts.length, 2);
  alert = { matched, missing, repeated, emittedEvents: broadcasts.length };
} finally {
  await new Promise((resolve, reject) => listener.close(error => error ? reject(error) : resolve()));
}

const ddx = source("../client/src/pages/ddx.tsx", ts.ScriptKind.TSX);
const component = ddx.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === "DDxResult");
const callbacks = new Map();
function visitDdx(node) {
  if (ts.isVariableDeclaration(node)) callbacks.set(node.name.getText(ddx), node.initializer);
  ts.forEachChild(node, visitDdx);
}
visitDdx(ddx);
const slot = ({ children }) => React.createElement("span", {}, children);
const theme = new Proxy({}, { get: () => "#123456" });
const resultView = execute(component, ddx, { React, G: theme, G2: theme, Mono: slot, Label: slot, Tag: slot, DiagnosisEvidence: slot, NextStep: slot });
function render(result) {
  return renderToStaticMarkup(React.createElement(resultView, { result, loading: false, onOpenCase() {} }));
}
async function streamResult(payload) {
  const state = { result: null, error: "" };
  const run = execute(callbacks.get("handleGenerate"), ddx, {
    input: "Synthetic clinical presentation", loading: false, mode: "quick",
    setResult: result => { state.result = result; },
    setError: error => { state.error = error; },
    setLoading() {}, setPanelResult() {}, setGrounding() {}, setStreamingText() {},
    exposures: {}, toExposureRecord: () => undefined,
    parseDdxStreamEvent, parseDdxResult,
    fetch: async () => new Response(`data: ${JSON.stringify({ delta: JSON.stringify(payload) })}\n\ndata: {"done":true}\n\n`),
  });
  await run();
  return state;
}
const scores = [undefined, 0, 23, 101, "90", null];
for (const confidence of scores) {
  const state = await streamResult({ differential: [{ diagnosis: "Synthetic score fixture", confidence }] });
  assert.equal(state.error, "");
  const html = render(state.result);
  if (confidence === 0 || confidence === 23) assert.ok(html.includes(`${confidence}/100`));
  else assert.match(html, /Score unavailable/);
}
const malformed = [
  { differential: [null] },
  { differential: [{ diagnosis: " " }] },
  { differential: [{ diagnosis: "Synthetic", keyTests: "Not a list" }] },
  { differential: [], redFlags: "Not a list" },
  { differential: [], immediateActions: [{ text: "Not a string" }] },
];
for (const payload of malformed) {
  const state = await streamResult(payload);
  assert.equal(state.result, null);
  assert.match(state.error, /Could not complete the differential/);
}

const searchState = { error: "", results: null };
const search = execute(callbacks.get("handleSearch"), ddx, {
  symptoms: ["synthetic-phenotype"], loading: false, setLoading() {},
  setError: error => { searchState.error = error; },
  setResults: results => { searchState.results = results; },
  fetch: async () => Response.json({ message: "Orphanet search temporarily unavailable" }, { status: 503 }),
});
await search();
assert.match(searchState.error, /temporarily unavailable/);
assert.equal(searchState.results, null);

let prior;
let refined;
let refinementError;
const refine = execute(callbacks.get("handleRefine"), ddx, {
  presentation: "Synthetic presentation for refinement",
  newFindings: "Synthetic new findings",
  result: { differential: [{ diagnosis: "Unscored synthetic hypothesis" }, { diagnosis: "Zero-score control", confidence: 0 }] },
  loading: false, setLoading() {}, setNewFindings() {}, setOpen() {},
  setError: error => { refinementError = error; },
  onRefined: result => { refined = result; },
  parseDdxResult,
  fetch: async (_url, options) => {
    prior = ddxRefineSchema.parse(JSON.parse(options.body)).priorDifferential;
    return Response.json({ differential: [{ diagnosis: "Updated synthetic hypothesis" }] });
  },
});
await refine();
assert.equal(refinementError, "");
assert.deepEqual(prior?.map(item => item.confidence), [undefined, 0]);
assert.match(render(refined), /Score unavailable/);
console.log(JSON.stringify({
  rare, alert, ddx: { scoreCases: scores.length, rejectedPayloads: malformed.length },
  rareOutageUi: searchState.error, refinementPreservedUnknownAndZero: true,
  outboundRequests: 0, realDatabaseWrites: 0,
}, null, 2));

await import("./verify-specialist-availability.mjs");

await import("./verify-responder-evidence.mjs");
