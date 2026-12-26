import * as ddxContract from "../server/ddx-contract.ts";
import { describeExposures, exposureRecordSchema, exposuresFromExtraction, historyGaps } from "../shared/exposure-record.ts";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { assessLegacyModelInvocation, LEGACY_REASONING_MODEL, LEGACY_MODEL_PROFILES } from "../shared/model-policy.ts";
import { buildModelReadiness, modelReadinessSchema } from "../shared/model-readiness.ts";
import { assertLegacyModelInvocation } from "../server/inference/policy.ts";
import { embedBatch, EMBED_MODEL, EMBED_DIM } from "../server/embedding-client.ts";
import { ModelReadinessView } from "../client/src/components/command/model-readiness.tsx";

const file = ts.createSourceFile("routes.ts", readFileSync("server/routes.ts", "utf8"), ts.ScriptTarget.Latest, true);
const expression = (node, f = file) => ts.transpileModule("(" + node.getText(f).replace(/^export\s+/, "") + ")", { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
const callable = file.statements.find(n => ts.isFunctionDeclaration(n) && n.name?.text === "callClaude"); assert.ok(callable);
let providerCalls = 0, lastRequest;
const anthropic = { messages: { create: async request => { providerCalls++; lastRequest = request; return { content: [{ type: "text", text: "Fictional answer" }] }; } } };
const call = new Function("assertLegacyModelInvocation", "LEGACY_REASONING_MODEL", "anthropic", "return " + expression(callable))(assertLegacyModelInvocation, LEGACY_REASONING_MODEL, anthropic);
const prior = process.env.ATLAS_DATA_ENVIRONMENT;
try {
  assert.equal(EMBED_MODEL, "voyage-medical-2"); assert.equal(EMBED_DIM, 1024);
  for (const environment of ["demo", "synthetic_validation", "development", "staging", "production", "unknown"]) {
    for (const workflow of Object.keys(LEGACY_MODEL_PROFILES)) {
      const result = assessLegacyModelInvocation(workflow, environment);
      assert.equal(result.allowed, ["demo", "synthetic_validation", "development"].includes(environment));
      assert.equal(result.registryBound, false); assert.equal(result.productionEligible, false); assert.equal(result.clinicalValidation, false);
    }
  }
  assert.throws(() => assessLegacyModelInvocation("__proto__", "development"));
  for (const environment of ["staging", "production", "invalid-value"]) {
    process.env.ATLAS_DATA_ENVIRONMENT = environment;
    const before = providerCalls;
    await assert.rejects(call([{ role: "user", content: "Synthetic question" }], "Synthetic system"), /model_admission_unavailable/);
    for (const mode of ["query", "document"]) await assert.rejects(embedBatch(["Synthetic fixture"], mode, {
      apiKey: "synthetic-no-credential", fetch: async () => { providerCalls++; throw Error("must not dispatch"); },
    }), /model_admission_unavailable/);
    assert.equal(providerCalls, before, "denial precedes provider I/O even when a credential/transport is supplied");
  }
  process.env.ATLAS_DATA_ENVIRONMENT = "development";
  assert.equal(await call([{ role: "user", content: "Synthetic question" }], "Synthetic system", 123), "Fictional answer");
  assert.equal(lastRequest.model, "claude-sonnet-4-6"); assert.equal(lastRequest.max_tokens, 123);
  anthropic.messages.create = async () => { throw Error("SYN-SENSITIVE-PROVIDER-ECHO"); };
  await assert.rejects(call([], "Synthetic system"), e => e.message === "Model provider unavailable");

  function route(path) {
    const calls = []; function visit(n) { if (ts.isCallExpression(n) && n.arguments[0]?.text === path) calls.push(n); ts.forEachChild(n, visit); } visit(file);
    assert.equal(calls.length, 1); return calls[0];
  }
  // Actual DDx JSON/SSE callbacks deny before corpus, literature, transport or SSE.
  for (const path of ["/api/ddx/generate", "/api/ddx/stream"]) {
    const node = route(path); assert.equal(node.arguments[1].getText(file), "requireCaseRead");
    const run = new Function("assertLegacyModelInvocation", "return " + expression(node.arguments.at(-1)))(assertLegacyModelInvocation);
    for (const environment of ["staging", "production"]) {
      process.env.ATLAS_DATA_ENVIRONMENT = environment;
      let status = 200, body;
      const res = { status: n => { status = n; return res; }, json: x => { body = x; return res; }, setHeader: () => { throw Error("SSE must not open"); } };
      await run({ body: { presentation: "A fictional synthetic presentation with enough characters", model: "research-model", dataEnvironment: "development" } }, res);
      assert.equal(status, 503); assert.deepEqual(body, { message: "Model admission unavailable" });
    }
  }
  process.env.ATLAS_DATA_ENVIRONMENT = "development";
  const streamNode = route("/api/ddx/stream");
  const streamServices = { assertLegacyModelInvocation, LEGACY_REASONING_MODEL,
    getEmbeddingStatus: () => ({ done: 0 }), fetchLiteratureContext: async () => "",
    storage: { searchCasesByText: async () => [] },
    ...ddxContract, describeExposures, exposureRecordSchema, historyGaps, summarizeCaseRetrieval: () => ({ status: "no_matches", caseCount: 0, vector: "not_ready", text: "succeeded" }),
    anthropic: { messages: { stream: async function* (request) {
      assert.equal(request.model, LEGACY_REASONING_MODEL);
      yield { type: "content_block_delta", delta: { type: "text_delta", text: "Synthetic partial" } };
      throw Error("SYN-SENSITIVE-STREAM-ECHO");
    } } },
  };
  const streamHandler = new Function(...Object.keys(streamServices), "return " + expression(streamNode.arguments.at(-1)))(...Object.values(streamServices));
  const frames = []; let ended = false;
  const streamResponse = { headersSent: false, setHeader() {}, write(x) { this.headersSent = true; frames.push(x); }, end() { ended = true; } };
  await streamHandler({ body: { presentation: "A fictional synthetic presentation with enough characters" } }, streamResponse);
  assert.equal(ended, true); assert.match(frames.join(""), /Model stream unavailable/);
  assert.doesNotMatch(frames.join(""), /SYN-SENSITIVE-STREAM-ECHO|"done":true/);
  // The old Replit chat route is not mounted; if used later it also denies before
  // saving a message or opening transport. No route registration is added here.
  const chat = ts.createSourceFile("chat.ts", readFileSync("server/replit_integrations/chat/routes.ts", "utf8"), ts.ScriptTarget.Latest, true);
  let chatNode; function chatVisit(n) { if (ts.isCallExpression(n) && n.arguments[0]?.text === "/api/conversations/:id/messages") chatNode = n; ts.forEachChild(n, chatVisit); } chatVisit(chat);
  assert.ok(chatNode);
  const chatRun = new Function("parseConversationId", "assertLegacyModelInvocation", "return " + expression(chatNode.arguments.at(-1), chat))(() => 1, assertLegacyModelInvocation);
  process.env.ATLAS_DATA_ENVIRONMENT = "production";
  let chatStatus = 200; const chatRes = { status: n => { chatStatus = n; return chatRes; }, json: () => chatRes };
  await chatRun({ params: { id: "1" }, body: { content: "Synthetic only" } }, chatRes); assert.equal(chatStatus, 503);

  const model = { modelId: "SYN-MODEL-SAME-NAME", name: LEGACY_REASONING_MODEL, modelVersion: "1", workflowVersion: "legacy_shared_reasoning_v1",
    intendedUse: "Synthetic evaluation only", prohibitedUses: ["clinical diagnosis"], stage: "approved", outcomeConfirmedLabelsOnly: true, productionEligible: false };
  const approvedName = buildModelReadiness("production", [model], "2026-11-26T18:00:00.000Z");
  assert.ok(approvedName.profiles.every(p => !p.allowed && !p.registryBound)); assert.equal(approvedName.productionModelUse, false);
  const invalid = buildModelReadiness("production", [{ ...model, productionEligible: true }]); assert.equal(invalid.registryState, "invalid"); assert.equal(invalid.registryModels.length, 0);
  for (const [rows, expected] of [[null, "unavailable"], [[], "available"], [Array(101).fill(model), "limited"]]) {
    const report = buildModelReadiness("development", rows); assert.equal(report.registryState, expected);
  }
  assert.equal(modelReadinessSchema.safeParse({ ...approvedName, profiles: approvedName.profiles.map(p => ({ ...p, allowed: true })) }).success, false);
  assert.equal(modelReadinessSchema.safeParse({ ...approvedName, productionModelUse: true }).success, false);

  // Actual reader and registered HTTP callback; fakes isolate SQL/HTTP from any
  // database or model call. Real SQL/RLS tests run separately in disposable CI.
  const readerSource = ts.createSourceFile("model-readiness.ts", readFileSync("server/command/model-readiness.ts", "utf8"), ts.ScriptTarget.Latest, true);
  const declaration = readerSource.statements.find(n => ts.isFunctionDeclaration(n) && n.name?.text === "readModelReadiness"); assert.ok(declaration);
  let registryRows = [], unavailable = false, reads = 0;
  const db = { execute: async () => { reads++; if (unavailable) throw Error("SYN-RAW-REGISTRY-ERROR"); return { rows: registryRows }; } };
  const sql = () => ({});
  const reader = new Function("db", "sql", "buildModelReadiness", "return " + expression(declaration, readerSource))(db, sql, buildModelReadiness);
  const context = { dataEnvironment: "synthetic_validation", principal: { tenantId: "SYN-TENANT", roles: ["administrator"], purposeOfUse: "healthcare_operations" } };
  assert.equal((await reader(context)).registryState, "available");
  for (const principal of [{ ...context.principal, roles: ["clinician"] }, { ...context.principal, purposeOfUse: "research" }, { ...context.principal, tenantId: "" }]) {
    const before = reads; await assert.rejects(reader({ ...context, principal }), /access_denied/); assert.equal(reads, before);
  }
  registryRows = [{ id: model.modelId, name: model.name, model_version: model.modelVersion, workflow_version: model.workflowVersion,
    intended_use: model.intendedUse, prohibited_uses: model.prohibitedUses, lifecycle_stage: model.stage, outcome_confirmed_labels_only: true, production_eligible: false }];
  assert.equal((await reader(context)).registryModels.length, 1);
  unavailable = true; assert.equal((await reader(context)).registryModels.length, 0); assert.equal((await reader(context)).registryState, "unavailable");
  unavailable = false; registryRows[0].model_version = ""; assert.equal((await reader(context)).registryState, "invalid");
  const endpoint = route("/api/v1/command/model-readiness"); assert.equal(endpoint.arguments[1].getText(file), "requireAdministration");
  const handler = new Function("readModelReadiness", "getAtlasContext", "return " + expression(endpoint.arguments.at(-1)))(reader, () => context);
  let response; const headers = {}; const res = { setHeader: (k,v) => headers[k] = v, json: v => { response = v; return res; }, status: () => res };
  await handler({}, res); assert.equal(headers["Cache-Control"], "no-store"); assert.equal(response.registryState, "invalid");
  const render = (data, failed = false) => renderToStaticMarkup(React.createElement(ModelReadinessView, { data, failed }));
  assert.match(render(approvedName), /Remote invocation blocked/); assert.match(render(approvedName), /not assessed here/);
  assert.match(render(buildModelReadiness("development", [])), /No synthetic evaluation model records/);
  const bad = render(undefined, true); assert.match(bad, /Previous registry results are hidden/); assert.doesNotMatch(bad, /SYN-MODEL-SAME-NAME/);
  assert.match(render(buildModelReadiness("development", [{ ...model, name: "<script>synthetic</script>" }])), /&lt;script&gt;/);
  console.log("Legacy model policy passed fixed provider/index identities, development compatibility, production/staging/invalid-env denial before actual shared reasoning/embedding/DDx/chat I/O, sanitized provider failure, synthetic-name/stage non-approval, scoped registry role/purpose/empty/outage/malformed/limited handling, actual HTTP callback and SSR. No live provider calls, clinical approval, real registry binding or source ingestion.");
} finally { if (prior === undefined) delete process.env.ATLAS_DATA_ENVIRONMENT; else process.env.ATLAS_DATA_ENVIRONMENT = prior; }
