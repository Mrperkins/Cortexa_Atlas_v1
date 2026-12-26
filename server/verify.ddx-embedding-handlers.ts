import { assertLegacyArchiveAccess } from "./security/legacy-archive.ts";
import assert from "node:assert/strict";
import { assertLegacyModelInvocation } from "./inference/policy.ts";
import { LEGACY_REASONING_MODEL } from "../shared/model-policy.ts";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { embedText } from "./embedding-client.ts";
import { summarizeCaseRetrieval } from "../shared/retrieval.ts";
import { describeExposures, exposureRecordSchema, historyGaps } from "../shared/exposure-record.ts";
import { DDX_EVIDENCE_RULES, DDX_MAX_TOKENS, DDX_STREAM_SYSTEM } from "./ddx-contract.ts";

const contract = { describeExposures, exposureRecordSchema, historyGaps, DDX_EVIDENCE_RULES, DDX_MAX_TOKENS, DDX_STREAM_SYSTEM };

// Execute the actual route callback AST with fake external services. This covers
// handler-to-provider wiring without booting a DB or calling an AI. HTTP/auth/RLS
// integration is a separate gate and is NOT established by these tests.
const source = ts.createSourceFile("routes.ts", readFileSync(new URL("./routes.ts", import.meta.url), "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
function handler(path: string, services: Record<string, unknown>) {
  const callbacks: ts.Expression[] = [];
  function visit(node: ts.Node) {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)
      && node.expression.expression.getText(source) === "app" && node.expression.name.text === "post"
      && node.arguments[0] && ts.isStringLiteral(node.arguments[0]) && node.arguments[0].text === path) {
      assert.equal(node.arguments[1].getText(source), "requireCaseRead", "Existing route admission must remain attached");
      callbacks.push(node.arguments[node.arguments.length - 1]);
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  assert.equal(callbacks.length, 1, `Expected one production callback for ${path}`);
  const js = ts.transpileModule(`(${callbacks[0].getText(source)})`, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  }).outputText;
  return new Function(...Object.keys(services), `return ${js}`)(...Object.values(services));
}

async function exercise(path: string, mode?: string, vectorEnabled = true, failure?: "embedding" | "vector" | "text" | "both" | "empty" | "provider_rejected", action = "Synthetic unrelated action", presentation = "Synthetic clinical presentation for offline handler verification") {
  const provider: any[] = [], vectorQueries: string[] = [], prompts: string[] = [];
  let textQueries = 0;
  const cases = [0, 1, 2].map(i => ({
    id: `SYN-TEST-${i}`, flag: "XX", loc: "Synthetic test location", symptoms: "Synthetic symptoms",
    dx: "Synthetic test diagnosis", cracked: null, pearl: null, tags: [], resolved: true,
    trajectorySteps: [{ action: "Synthetic first step" }, { action: "Synthetic second step" }],
  }));
  const services = {
    ...contract,
    assertLegacyModelInvocation, LEGACY_REASONING_MODEL,
    summarizeCaseRetrieval,
    embedText: async (text: string, inputType: any) => {
      if (failure === "embedding" || failure === "both") throw new Error("synthetic embedding unavailable");
      return embedText(text, inputType, {
      apiKey: "synthetic-test-key-not-a-real-credential",
      fetch: (async (_url, init) => {
        provider.push(JSON.parse(String(init?.body)));
        if (failure === "provider_rejected") return new Response("Synthetic sensitive over-limit input", { status: 400 });
        return new Response(JSON.stringify({ data: [{ index: 0, embedding: [0.25, 0.75] }] }));
      }) as typeof globalThis.fetch,
    }); },
    storage: {
      hasSearchableVectors: async () => vectorEnabled,
      searchCasesByVector: async (vector: string) => { vectorQueries.push(vector); if (failure === "vector") throw new Error("synthetic vector store failure"); return failure === "empty" ? [] : failure === "text" ? cases.slice(0, 1) : cases; },
      searchCasesByText: async () => { textQueries++; if (failure === "text" || failure === "both") throw new Error("synthetic text store failure"); return failure === "empty" ? [] : [...cases, cases[0]]; },
    },
    fetchLiteratureContext: async () => "",
    callClaude: async (messages: any[]) => { prompts.push(messages[0].content); return JSON.stringify({ differential: [] }); },
    repairJson: (value: string) => value,
    anthropic: { messages: { stream: (request: any) => {
      prompts.push(request.messages[0].content);
      return (async function* () { yield { type: "content_block_delta", delta: { type: "text_delta", text: "Synthetic response" } }; })();
    } } },
  };
  const run = handler(path, services);
  const res = {
    statusCode: 200, payload: null as any, chunks: [] as string[], ended: false,
    setHeader(_name: string, _value: string) {},
    status(code: number) { this.statusCode = code; return this; },
    json(body: any) { this.payload = body; return this; },
    write(chunk: string) { this.chunks.push(chunk); },
    end() { this.ended = true; },
  };
  await run({ body: { presentation, mode, trajectory: mode === "trajectory" ? [{ tOffsetMin: 5, tool: "Synthetic tool", action }] : [] } }, res);
  assert.equal(res.statusCode, 200);
  if (failure) {
    assert.equal(provider.length, failure === "embedding" || failure === "both" ? 0 : 1);
    assert.equal(textQueries, 1, "Vector failure must not skip independent text lookup");
  } else if (vectorEnabled) {
    assert.equal(provider.length, 1, `${path} must reach embedding transport exactly once`);
    assert.equal(provider[0].input_type, "query", `${path} must encode the question as a query`);
    assert.equal(provider[0].truncation, false);
    assert.ok(provider[0].input[0].includes(presentation), "The complete presentation reaches embedding transport");
    assert.equal(vectorQueries[0], "[0.25,0.75]");
    assert.equal(textQueries, 0);
    assert.equal(provider[0].input[0].includes(`T+5m [Synthetic tool] ${action}`), mode === "trajectory");
  } else {
    assert.equal(provider.length, 0);
    assert.equal(textQueries, 1, "Text retrieval remains available when vector readiness is absent");
  }
  assert.equal(prompts.length, 1);
  if (failure === "both" || failure === "empty") assert.doesNotMatch(prompts[0], /SYN-TEST-0/);
  else assert.match(prompts[0], /SYN-TEST-0/, "Grounding evidence must reach the downstream model request");
  const status = path.endsWith("stream") ? JSON.parse(res.chunks[0].slice(6)).grounding : res.payload.grounding;
  assert.equal(status.status, failure === "both" ? "unavailable" : failure === "empty" ? "no_matches" : failure || !vectorEnabled ? "degraded" : "available");
  if (failure === "embedding" || failure === "vector" || failure === "provider_rejected") { assert.equal(status.vector, "failed"); assert.equal(status.text, "succeeded"); assert.equal(status.caseCount, 3, "Fallback matches must be deduplicated"); }
  if (failure === "provider_rejected") {
    assert.equal(vectorQueries.length, 0);
    assert.equal(provider[0].input[0], presentation);
    assert.equal(provider[0].truncation, false);
    assert.ok(prompts[0].includes(presentation), "Downstream case context remains complete after embedding rejection");
  }
  if (failure === "text") { assert.equal(status.caseCount, 1); assert.equal(status.text, "failed"); }
  if (path.endsWith("stream")) {
    assert.equal(res.ended, true);
    assert.match(res.chunks.join(""), /"done":true/);
  } else {
    assert.deepEqual(res.payload.differential, []);
    if (failure === "both" || failure === "empty") assert.deepEqual(res.payload.similarTrajectories, []);
    else {
      assert.equal(res.payload.similarTrajectories[0].caseId, "SYN-TEST-0");
      assert.deepEqual(res.payload.similarTrajectories[0].nextActions, []);
      assert.deepEqual(res.payload.similarTrajectories[0].recordedActions, ["Synthetic first step", "Synthetic second step"]);
      assert.equal(res.payload.similarTrajectories[0].alignmentStatus, "not_assessed");
    }
  }
  const calls = provider.length;
  const promptCalls = prompts.length;
  await run({ body: { presentation: "too short" } }, res);
  assert.equal(res.statusCode, 400);
  assert.equal(provider.length, calls);
  assert.equal(prompts.length, promptCalls);
}

await exercise("/api/ddx/generate");
await exercise("/api/ddx/generate", "trajectory");
await exercise("/api/ddx/generate", "trajectory", true, undefined, "Synthetic first step");
await exercise("/api/ddx/stream");
await exercise("/api/ddx/generate", undefined, false);
await exercise("/api/ddx/stream", undefined, false);
for (const path of ["/api/ddx/generate", "/api/ddx/stream"]) {
  for (const failure of ["embedding", "vector", "text", "both", "empty"] as const) await exercise(path, undefined, true, failure);
  const longCase = "A".repeat(31999) + "🧬 No prior snakebite.\nT+35m: 0.05 mcg/kg/min. 無発熱。";
  await exercise(path, undefined, true, undefined, undefined, longCase);
  await exercise(path, undefined, true, "provider_rejected", undefined, longCase);
}
console.log("DDx handler embedding tests passed (generate, trajectory, stream, vector-not-ready text retrieval, validation; fake services, no HTTP/DB/network).");

// Exercise the actual storage methods as well as the route callbacks. A stub
// that throws at the storage interface cannot catch a database error swallowed
// inside the implementation.
const storageSource = ts.createSourceFile("storage.ts", readFileSync(new URL("./storage.ts", import.meta.url), "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
const storageClass = storageSource.statements.filter(ts.isClassDeclaration).find(node => node.name?.text === "DatabaseStorage");
assert.ok(storageClass);

function archiveMethod(name: string, execute: () => Promise<unknown>) {
  const method = storageClass!.members.find(node => ts.isMethodDeclaration(node) && node.name.getText(storageSource) === name);
  assert.ok(method);
  const js = ts.transpileModule(`({${method.getText(storageSource)}})`, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  }).outputText;
  return new Function("db", "sql", "assertLegacyArchiveAccess", `return ${js}`)({ execute }, () => ({}), assertLegacyArchiveAccess)[name];
}

const archiveCase = {
  id: "SYN-ARCHIVE-1", flag: "XX", loc: "Synthetic location", symptoms: "Synthetic findings",
  dx: "Synthetic hypothesis", cracked: null, pearl: null, tags: [], resolved: true,
};
const archiveScenarios = [
  { vector: "empty", text: "empty", expected: { status: "no_matches", vector: "succeeded", text: "succeeded", caseCount: 0 } },
  { vector: "failed", text: "failed", expected: { status: "unavailable", vector: "failed", text: "failed", caseCount: 0 } },
  { vector: "failed", text: "matched", expected: { status: "degraded", vector: "failed", text: "succeeded", caseCount: 1 } },
  { vector: "failed", text: "empty", expected: { status: "degraded", vector: "failed", text: "succeeded", caseCount: 0 } },
  { vector: "matched", text: "failed", expected: { status: "degraded", vector: "succeeded", text: "failed", caseCount: 1 } },
  { vector: "empty", text: "failed", expected: { status: "degraded", vector: "succeeded", text: "failed", caseCount: 0 } },
] as const;

for (const path of ["/api/ddx/generate", "/api/ddx/stream"]) {
  for (const scenario of archiveScenarios) {
    const queries: string[] = [];
    const query = (method: "vector" | "text") => async () => {
      queries.push(method);
      if (scenario[method] === "failed") throw new Error("Synthetic archive transport failed");
      return { rows: scenario[method] === "matched" ? [archiveCase] : [] };
    };
    const run = handler(path, {
      ...contract,
      assertLegacyModelInvocation, LEGACY_REASONING_MODEL,
      summarizeCaseRetrieval,
      embedText: async () => [0.2, 0.3],
      storage: {
        hasSearchableVectors: async () => true,
        searchCasesByVector: archiveMethod("searchCasesByVector", query("vector")),
        searchCasesByText: archiveMethod("searchCasesByText", query("text")),
      },
      fetchLiteratureContext: async () => "",
      callClaude: async () => JSON.stringify({ differential: [] }),
      anthropic: { messages: { stream: async function* () {} } },
    });
    const frames: Array<{ grounding?: unknown; done?: boolean }> = [];
    let payload: { grounding?: unknown } | undefined;
    await run({ body: { presentation: "Synthetic archive transport regression" } }, {
      setHeader() {},
      json(body: typeof payload) { payload = body; },
      write(frame: string) { frames.push(JSON.parse(frame.slice(6))); },
      end() {},
    });
    assert.deepEqual(queries, ["vector", "text"]);
    assert.deepEqual((payload ?? frames[0]).grounding, scenario.expected, `${path}: ${scenario.vector}/${scenario.text}`);
    if (path.endsWith("/stream")) assert.equal(frames.at(-1)?.done, true);
  }
}
console.log("DDx archive transport tests passed (healthy empty, dual outage, partial outage and fallback in JSON/SSE).");

// Exposure history must reach both the search and the model, with unasked questions
// marked unknown, and an invalid history must be refused before any provider call.
for (const path of ["/api/ddx/generate", "/api/ddx/stream"]) {
  const embedded: string[] = [], prompts: string[] = [], frames: any[] = [];
  let payload: any, status = 200;
  const run = handler(path, {
    ...contract, assertLegacyModelInvocation, LEGACY_REASONING_MODEL, summarizeCaseRetrieval,
    embedText: async (text: string) => { embedded.push(text); return [0.1]; },
    storage: { hasSearchableVectors: async () => true, searchCasesByVector: async () => [], searchCasesByText: async () => [] },
    fetchLiteratureContext: async () => "",
    callClaude: async (messages: any[]) => { prompts.push(messages[0].content); return JSON.stringify({ differential: [] }); },
    anthropic: { messages: { stream: (request: any) => { prompts.push(request.messages[0].content); assert.match(request.system, /evidenceAgainst/); return (async function* () {})(); } } },
  });
  const res = { setHeader() {}, status(code: number) { status = code; return this; }, json(body: any) { payload = body; return this; }, write(frame: string) { frames.push(JSON.parse(frame.slice(6))); }, end() {} };
  const exposures = { version: "exposure_record_v1", items: [{ category: "water", state: "present", detail: "Synthetic aquarium cleaning" }, { category: "travel", state: "absent" }] };
  await run({ body: { presentation: "Synthetic hand swelling for two years", exposures } }, res);
  assert.match(embedded[0], /Synthetic aquarium cleaning/);
  assert.match(prompts[0], /Water: Synthetic aquarium cleaning/);
  assert.match(prompts[0], /Asked and denied: Travel/);
  assert.match(prompts[0], /Not asked \(unknown, not negative\): .*Medicines/);
  const gaps = (payload ?? frames[0]).historyGaps.map((gap: any) => gap.category);
  assert.ok(gaps.includes("medication") && !gaps.includes("water") && !gaps.includes("travel"));
  await run({ body: { presentation: "Synthetic hand swelling for two years", exposures: { version: "exposure_record_v1", items: [{ category: "water", state: "present" }] } } }, res);
  assert.equal(status, 400);
  assert.equal(prompts.length, 1);
}
console.log("DDx exposure history tests passed (search and prompt inclusion, unknown versus denied, gaps, invalid refusal).");
