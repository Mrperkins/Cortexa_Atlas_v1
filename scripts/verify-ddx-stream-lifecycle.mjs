import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { parseDdxStreamEvent } from "../client/src/lib/ddx-stream-event.ts";
import { parseDdxResult } from "../client/src/lib/ddx-result.ts";

// Exercise the production callback with synthetic transport and state setters.
const source = ts.createSourceFile(
  "ddx.tsx",
  readFileSync(new URL("../client/src/pages/ddx.tsx", import.meta.url), "utf8"),
  ts.ScriptTarget.Latest,
  true,
  ts.ScriptKind.TSX,
);
const callbacks = [];
function visit(node) {
  if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === "handleGenerate") {
    callbacks.push(node.initializer);
  }
  ts.forEachChild(node, visit);
}
visit(source);
assert.equal(callbacks.length, 1);
const js = ts.transpileModule(`(${callbacks[0].getText(source)})`, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText;

const grounding = { status: "available", caseCount: 3, vector: "succeeded", text: "not_attempted" };
const result = { differential: [], summary: "Synthetic μ-test" };
const delta = { delta: JSON.stringify(result) };
const done = { done: true };
const fixtures = [
  { name: "complete with split UTF-8 and open transport", frames: [{ grounding }, delta, done], complete: true, leaveOpen: true },
  { name: "explicit error after partial", frames: [{ grounding }, delta, { error: "Synthetic provider failure" }] },
  { name: "truncated after valid JSON", frames: [{ grounding }, delta] },
  { name: "metadata only", frames: [{ grounding }] },
  { name: "empty body", frames: [] },
  { name: "non-boolean terminal marker", frames: [delta, { done: "true" }] },
  { name: "invalid JSON at terminal marker", frames: [{ delta: "{" }, done] },
  { name: "missing differential at terminal marker", frames: [{ delta: "{}" }, done] },
  { name: "read failure after partial", frames: [delta], failOnRead: true },
];

for (const fixture of fixtures) {
  const state = { loading: false, result: null, error: "", text: "", grounding: null };
  const previews = [];
  let canceled = false;
  const bytes = new TextEncoder().encode(fixture.frames.map(frame => `data: ${JSON.stringify(frame)}\n\n`).join(""));
  let offset = 0;
  const stream = new ReadableStream({
    pull(controller) {
      if (offset < bytes.length) {
        const chunkSize = fixture.complete ? 1 : bytes.length;
        controller.enqueue(bytes.subarray(offset, offset + chunkSize));
        offset += chunkSize;
      } else if (fixture.failOnRead) {
        controller.error(new Error("Synthetic transport failure"));
      } else if (!fixture.leaveOpen) {
        controller.close();
      }
    },
    cancel() { canceled = true; },
  });
  const services = {
    input: "Synthetic presentation for stream lifecycle verification", loading: false, mode: "quick",
    setLoading: value => { state.loading = value; },
    setResult: value => { state.result = value; },
    setPanelResult: () => {},
    setGrounding: value => { state.grounding = value; },
    setStreamingText: value => { state.text = value; previews.push(value); },
    setError: value => { state.error = value; },
    exposures: {}, toExposureRecord: () => undefined,
    parseDdxStreamEvent,
    parseDdxResult,
    fetch: async () => new Response(stream),
  };
  const run = new Function(...Object.keys(services), `return ${js}`)(...Object.values(services));
  const timeout = setTimeout(() => { throw new Error(`Stream did not settle: ${fixture.name}`); }, 3000);
  try {
    await run();
  } finally {
    clearTimeout(timeout);
  }
  assert.equal(state.loading, false, fixture.name);
  assert.equal(state.text, "", fixture.name);
  assert.equal(stream.locked, false, fixture.name);
  assert.deepEqual(state.grounding, fixture.frames.some(frame => frame.grounding) ? grounding : null, fixture.name);
  if (fixture.complete) {
    assert.equal(state.error, "", fixture.name);
    assert.deepEqual(state.result, result, fixture.name);
    assert.equal(canceled, true, fixture.name);
  } else {
    assert.match(state.error, /Could not complete the differential/, fixture.name);
    assert.equal(state.result, null, fixture.name);
  }
  if (fixture.frames.includes(delta)) {
    assert.ok(previews.includes(delta.delta), `Partial text was never exercised: ${fixture.name}`);
  }
}
console.log(`DDx lifecycle passed ${fixtures.length} synthetic stream fixtures.`);
