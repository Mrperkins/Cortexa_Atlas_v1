import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CaseGroundingNotice } from "../client/src/components/case-grounding-notice.tsx";
import { summarizeCaseRetrieval } from "../shared/retrieval.ts";
import { parseDdxStreamEvent } from "../client/src/lib/ddx-stream-event.ts";

const render = (count: number, vector: any, text: any) => renderToStaticMarkup(React.createElement(CaseGroundingNotice, { grounding: summarizeCaseRetrieval(count, vector, text) }));
assert.equal(render(3, "succeeded", "not_attempted"), "");
assert.match(render(3, "failed", "succeeded"), /text matches were retrieved; vector matching is unavailable/);
assert.match(render(1, "succeeded", "failed"), /vector matches were retrieved; text search is unavailable/);
assert.match(render(0, "failed", "failed"), /no case-archive grounding/);
assert.doesNotMatch(render(0, "failed", "failed"), /No matching case evidence/);
assert.match(render(0, "succeeded", "succeeded"), /does not exclude a diagnosis/);
assert.match(render(0, "succeeded", "failed"), /Some retrieval methods were unavailable/);
assert.match(render(0, "not_ready", "succeeded"), /Some retrieval methods were unavailable/);
assert.match(render(3, "failed", "succeeded"), /role="status"/);
assert.equal(parseDdxStreamEvent("malformed"), null);
assert.equal(parseDdxStreamEvent("null"), null);
assert.deepEqual(parseDdxStreamEvent('{"delta":"synthetic token"}'), { delta: "synthetic token" });
assert.deepEqual(parseDdxStreamEvent('{"done":true}'), { done: true });
assert.equal(parseDdxStreamEvent(JSON.stringify({ grounding: summarizeCaseRetrieval(3, "failed", "succeeded") }))?.grounding?.status, "degraded");
assert.throws(() => parseDdxStreamEvent('{"error":"synthetic private provider details"}'), error => {
  assert.equal((error as Error).message, "Differential stream unavailable");
  return true;
});
console.log("Case grounding notice SSR tests passed (healthy, text/vector degradation, empty, unavailable and accessible status). Not browser E2E.");
