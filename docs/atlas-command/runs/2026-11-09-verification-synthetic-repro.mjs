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
import { parseDdxStreamEvent } from "../../../client/src/lib/ddx-stream-event.ts";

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

const routes = source("../../../server/routes.ts", ts.ScriptKind.TS);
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
const cache = new Map();
let upstreamMode = "outage";
let upstreamCalls = 0;
const broadcasts = [];
const sqlCalls = [];
const app = express();
app.get(phenotype, route("get", phenotype, {
  crypto,
  storage: {
    getKV: async key => cache.get(key),
    setKV: async (key, value) => cache.set(key, value),
  },
  fetch: async () => {
    upstreamCalls++;
    if (upstreamMode === "outage") return new Response("", { status: 503 });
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
      return { rows: [], rowCount: query.params[0] === "SYN-SCOPED" ? 1 : 0 };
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
  const cachedOutage = [...cache.values()].some(value => JSON.parse(value).data?.length === 0);
  upstreamMode = "match";
  const recovered = await request(`${phenotype}?symptoms=synthetic-recovery`);
  const recoveryCalls = upstreamCalls - 1;
  const matchControl = await request(`${phenotype}?symptoms=synthetic-match`);
  upstreamMode = "empty";
  const emptyControl = await request(`${phenotype}?symptoms=synthetic-empty`);
  assert.equal(matchControl.data[0]?.ORPHAcode, "SYN-1");
  assert.deepEqual(emptyControl, { status: 200, data: [] });
  rare = { outage, cachedOutage, recovered, recoveryCalls, matchControl, emptyControl };

  const matched = await request("/api/alerts/SYN-SCOPED/confirm", { method: "POST" });
  assert.deepEqual(matched, { status: 200, data: { ok: true } });
  assert.equal(broadcasts.length, 1);
  const missing = await request("/api/alerts/SYN-OUTSIDE-SCOPE/confirm", { method: "POST" });
  assert.match(sqlCalls[1].statement, /tenant_id\s*=\s*\?[\s\S]*data_environment\s*=\s*\?/);
  assert.deepEqual(sqlCalls[1].params, ["SYN-OUTSIDE-SCOPE", "synthetic-tenant-a", "synthetic_validation"]);
  alert = { matched, missing, zeroRowBroadcasts: broadcasts.slice(1).map(event => event.type) };
} finally {
  await new Promise((resolve, reject) => listener.close(error => error ? reject(error) : resolve()));
}

const ddx = source("../../../client/src/pages/ddx.tsx", ts.ScriptKind.TSX);
const component = ddx.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === "DDxResult");
let generate;
function visitDdx(node) {
  if (ts.isVariableDeclaration(node) && node.name.getText(ddx) === "handleGenerate") generate = node.initializer;
  ts.forEachChild(node, visitDdx);
}
visitDdx(ddx);
const slot = ({ children }) => React.createElement("span", {}, children);
const theme = new Proxy({}, { get: () => "#123456" });
const resultView = execute(component, ddx, { React, G: theme, G2: theme, Mono: slot, Label: slot, Tag: slot });
function render(result) {
  return renderToStaticMarkup(React.createElement(resultView, { result, loading: false, onOpenCase() {} }));
}
assert.match(render({ differential: [{ diagnosis: "Synthetic valid control", confidence: 23 }] }), /23%/);
async function streamResult(payload) {
  const state = { result: null, error: "" };
  const run = execute(generate, ddx, {
    input: "Synthetic clinical presentation", loading: false, mode: "quick",
    setResult: result => { state.result = result; },
    setError: error => { state.error = error; },
    setLoading() {}, setPanelResult() {}, setGrounding() {}, setStreamingText() {},
    parseDdxStreamEvent,
    fetch: async () => new Response(`data: ${JSON.stringify({ delta: JSON.stringify(payload) })}\n\ndata: {"done":true}\n\n`),
  });
  await run();
  return state;
}
const unscored = await streamResult({ differential: [{ diagnosis: "Synthetic unscored result" }] });
const malformed = await streamResult({ differential: [null] });
const displaysInvented90 = /90%/.test(render(unscored.result));
let malformedRenderFailure = null;
try { render(malformed.result); }
catch (error) { malformedRenderFailure = error.name; }

console.log(JSON.stringify({ rare, alert, ddx: { unscored, malformed, displaysInvented90, malformedRenderFailure }, outboundRequests: 0, realDatabaseWrites: 0 }, null, 2));
const failures = [
  [rare.outage.status >= 400 && !rare.cachedOutage && rare.recoveryCalls === 1 && rare.recovered.data[0]?.ORPHAcode === "SYN-1",
    "V-05: distinguish unavailable from empty and retry a recovered source"],
  [alert.missing.status >= 400 && alert.zeroRowBroadcasts.length === 0,
    "V-06: do not acknowledge or broadcast a zero-row confirmation"],
  [!displaysInvented90 && malformedRenderFailure === null,
    "V-07: do not invent a clinical percentage or crash on an invalid entry"],
];
for (const [passed, description] of failures) if (!passed) console.error(description);
assert.ok(failures.every(([passed]) => passed), "One or more audited safety expectations failed");
