// Verification artifact only. Execute actual DDx callbacks with fake services;
// no HTTP server, credentials, database, model call or application change.
// Failed on the November 7 audited head; retained as a regression check.
import * as ddxContract from "../../../server/ddx-contract.ts";
import { describeExposures, exposureRecordSchema, exposuresFromExtraction, historyGaps } from "../../../shared/exposure-record.ts";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { summarizeCaseRetrieval } from "../../../shared/retrieval.ts";

import { assertLegacyModelInvocation } from "../../../server/inference/policy.ts";
import { LEGACY_REASONING_MODEL } from "../../../shared/model-policy.ts";

const previousEnvironment = process.env.ATLAS_DATA_ENVIRONMENT;
process.env.ATLAS_DATA_ENVIRONMENT = "synthetic_validation";
try {
const source = ts.createSourceFile("routes.ts", readFileSync(new URL("../../../server/routes.ts", import.meta.url), "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
const results = [];
for (const path of ["/api/ddx/generate", "/api/ddx/stream"]) {
  let callback;
  function visit(node) {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)
      && node.expression.expression.getText(source) === "app" && node.expression.name.text === "post"
      && ts.isStringLiteral(node.arguments[0]) && node.arguments[0].text === path) {
      callback = node.arguments.at(-1);
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  assert.ok(callback);
  const js = ts.transpileModule(`(${callback.getText(source)})`, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  }).outputText;
  let textSearches = 0;
  const modelInputs = [];
  const services = {
    ...ddxContract, describeExposures, exposureRecordSchema, historyGaps, summarizeCaseRetrieval,
    assertLegacyModelInvocation,
    LEGACY_REASONING_MODEL,
    getEmbeddingStatus: () => ({ running: false, done: 1 }),
    embedText: async () => { throw new Error("synthetic embedding provider unavailable"); },
    storage: {
      searchCasesByVector: async () => { throw new Error("Vector search should not follow failed embedding"); },
      searchCasesByText: async () => { textSearches++; return [{ id: "SYN-FALLBACK", flag: "XX", loc: "Synthetic", symptoms: "Synthetic source evidence", dx: null, cracked: null, pearl: null, tags: [], resolved: false }]; },
    },
    fetchLiteratureContext: async () => "",
    callClaude: async messages => { modelInputs.push(messages[0].content); return JSON.stringify({ differential: [] }); },
    repairJson: value => value,
    anthropic: { messages: { stream: request => {
      modelInputs.push(request.messages[0].content);
      return (async function* () { yield { type: "content_block_delta", delta: { type: "text_delta", text: "Synthetic response" } }; })();
    } } },
  };
  const run = new Function(...Object.keys(services), `return ${js}`)(...Object.values(services));
  const res = { statusCode: 200, setHeader() {}, status(code) { this.statusCode = code; return this; }, json() {}, write() {}, end() {} };
  await run({ body: { presentation: "Synthetic clinical presentation for retrieval degradation test" } }, res);
  results.push({ path, statusCode: res.statusCode, textSearches, downstreamModelRequests: modelInputs.length, fallbackEvidenceIncluded: modelInputs.some(text => text.includes("SYN-FALLBACK")) });
}
console.log(JSON.stringify({ actualNetworkRequests: 0, results }, null, 2));
assert.ok(results.every(result => result.textSearches === 1 && result.fallbackEvidenceIncluded), "Retrieval must attempt available text evidence when the embedding provider fails");

} finally {
  if (previousEnvironment === undefined) delete process.env.ATLAS_DATA_ENVIRONMENT;
  else process.env.ATLAS_DATA_ENVIRONMENT = previousEnvironment;
}
