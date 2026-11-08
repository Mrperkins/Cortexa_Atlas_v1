import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { embedText } from "./embedding-client.ts";
import { summarizeCaseRetrieval } from "../shared/retrieval.ts";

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

async function exercise(path: string, mode?: string, vectorEnabled = true, failure?: "embedding" | "vector" | "text" | "both" | "empty") {
  const provider: any[] = [], vectorQueries: string[] = [], prompts: string[] = [];
  let textQueries = 0;
  const cases = [0, 1, 2].map(i => ({
    id: `SYN-TEST-${i}`, flag: "XX", loc: "Synthetic test location", symptoms: "Synthetic symptoms",
    dx: "Synthetic test diagnosis", cracked: null, pearl: null, tags: [], resolved: true,
    trajectorySteps: [{ action: "Synthetic first step" }, { action: "Synthetic second step" }],
  }));
  const services = {
    summarizeCaseRetrieval,
    getEmbeddingStatus: () => ({ running: false, done: vectorEnabled ? 1 : 0 }),
    embedText: async (text: string, inputType: any) => {
      if (failure === "embedding" || failure === "both") throw new Error("synthetic embedding unavailable");
      return embedText(text, inputType, {
      apiKey: "synthetic-test-key-not-a-real-credential",
      fetch: (async (_url, init) => {
        provider.push(JSON.parse(String(init?.body)));
        return new Response(JSON.stringify({ data: [{ index: 0, embedding: [0.25, 0.75] }] }));
      }) as typeof globalThis.fetch,
    }); },
    storage: {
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
  const presentation = "Synthetic clinical presentation for offline handler verification";
  await run({ body: { presentation, mode, trajectory: [{ tOffsetMin: 5, tool: "Synthetic tool", action: "Synthetic recorded action" }] } }, res);
  assert.equal(res.statusCode, 200);
  if (failure) {
    assert.equal(provider.length, failure === "embedding" || failure === "both" ? 0 : 1);
    assert.equal(textQueries, 1, "Vector failure must not skip independent text lookup");
  } else if (vectorEnabled) {
    assert.equal(provider.length, 1, `${path} must reach embedding transport exactly once`);
    assert.equal(provider[0].input_type, "query", `${path} must encode the question as a query`);
    assert.equal(vectorQueries[0], "[0.25,0.75]");
    assert.equal(textQueries, 0);
    assert.equal(provider[0].input[0].includes("T+5m [Synthetic tool] Synthetic recorded action"), mode === "trajectory");
  } else {
    assert.equal(provider.length, 0);
    assert.equal(textQueries, 1, "Text retrieval remains available when vector readiness is absent");
  }
  assert.equal(prompts.length, 1);
  if (failure === "both" || failure === "empty") assert.doesNotMatch(prompts[0], /SYN-TEST-0/);
  else assert.match(prompts[0], /SYN-TEST-0/, "Grounding evidence must reach the downstream model request");
  const status = path.endsWith("stream") ? JSON.parse(res.chunks[0].slice(6)).grounding : res.payload.grounding;
  assert.equal(status.status, failure === "both" ? "unavailable" : failure === "empty" ? "no_matches" : failure || !vectorEnabled ? "degraded" : "available");
  if (failure === "embedding" || failure === "vector") { assert.equal(status.vector, "failed"); assert.equal(status.text, "succeeded"); assert.equal(status.caseCount, 3, "Fallback matches must be deduplicated"); }
  if (failure === "text") { assert.equal(status.caseCount, 1); assert.equal(status.text, "failed"); }
  if (path.endsWith("stream")) {
    assert.equal(res.ended, true);
    assert.match(res.chunks.join(""), /"done":true/);
  } else {
    assert.deepEqual(res.payload.differential, []);
    if (failure === "both" || failure === "empty") assert.deepEqual(res.payload.similarTrajectories, []);
    else {
      assert.equal(res.payload.similarTrajectories[0].caseId, "SYN-TEST-0");
      assert.deepEqual(res.payload.similarTrajectories[0].nextActions, ["Synthetic second step"]);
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
await exercise("/api/ddx/stream");
await exercise("/api/ddx/generate", undefined, false);
await exercise("/api/ddx/stream", undefined, false);
for (const path of ["/api/ddx/generate", "/api/ddx/stream"]) {
  for (const failure of ["embedding", "vector", "text", "both", "empty"] as const) await exercise(path, undefined, true, failure);
}
console.log("DDx handler embedding tests passed (generate, trajectory, stream, vector-not-ready text retrieval, validation; fake services, no HTTP/DB/network).");
