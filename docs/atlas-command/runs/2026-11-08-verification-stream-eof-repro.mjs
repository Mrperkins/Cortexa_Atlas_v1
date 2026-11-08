// Verification artifact: execute the actual handleGenerate closure with fake
// state setters and a synthetic ReadableStream. No browser/server/model calls.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { parseDdxStreamEvent } from "../../../client/src/lib/ddx-stream-event.ts";

const source = ts.createSourceFile("ddx.tsx", readFileSync(new URL("../../../client/src/pages/ddx.tsx", import.meta.url), "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const callbacks = [];
function visit(node) {
  if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === "handleGenerate") callbacks.push(node.initializer);
  ts.forEachChild(node, visit);
}
visit(source);
assert.equal(callbacks.length, 1);
const js = ts.transpileModule(`(${callbacks[0].getText(source)})`, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText;
const results = [];
for (const fixture of ["complete", "explicit_error", "truncated"]) {
  const state = { loading: false, result: null, error: "", text: "", grounding: null };
  const frames = [JSON.stringify({ grounding: { status: "available", caseCount: 3, vector: "succeeded", text: "not_attempted" } })];
  if (fixture === "explicit_error") frames.push(JSON.stringify({ error: "synthetic model failure" }));
  else {
    frames.push(JSON.stringify({ delta: fixture === "complete" ? '{"differential":[]}' : '{"differential":[' }));
    if (fixture === "complete") frames.push(JSON.stringify({ done: true }));
  }
  const bytes = new TextEncoder().encode(frames.map(frame => `data: ${frame}\n\n`).join(""));
  const services = {
    input: "Synthetic presentation for stream lifecycle verification", loading: false, mode: "quick",
    setLoading: value => { state.loading = value; },
    setResult: value => { state.result = value; },
    setPanelResult: () => {},
    setGrounding: value => { state.grounding = value; },
    setStreamingText: value => { state.text = value; },
    setError: value => { state.error = value; },
    parseDdxStreamEvent,
    fetch: async () => new Response(new ReadableStream({ start(controller) { controller.enqueue(bytes); controller.close(); } })),
  };
  const run = new Function(...Object.keys(services), `return ${js}`)(...Object.values(services));
  await run();
  results.push({ fixture, loading: state.loading, hasResult: state.result !== null, hasError: state.error.length > 0, retainsPartialText: state.text.length > 0 });
}
console.log(JSON.stringify({ actualNetworkRequests: 0, results }, null, 2));
assert.equal(results[0].hasResult, true, "Completed-stream positive control must work");
assert.equal(results[1].hasError, true, "Explicit SSE errors must remain visible");
assert.equal(results[2].hasError, true, "EOF without a done marker must be reported as incomplete");
assert.equal(results[2].retainsPartialText, false, "Partial response must not look like a continuing successful stream");
