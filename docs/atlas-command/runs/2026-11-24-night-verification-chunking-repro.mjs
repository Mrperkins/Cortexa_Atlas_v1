// Audit reproduction, pinned to application SHA 4fc8e1adfe180bd0f2005c8053819c5e6989a390.
// Run from repository root: node --experimental-strip-types docs/atlas-command/runs/2026-11-24-night-verification-chunking-repro.mjs
// Current implementation exits 1: silent code-unit truncation loses context and splits Unicode.
// This is an audit artifact, not a new application test/ingestion adapter or a clinical validation.
import assert from "node:assert/strict";
import { embedText } from "../../../server/embedding-client.ts";
const negative = "No prior snakebite.";
const input = "A".repeat(31999) + "🧬 " + negative;
let sent, mockedProviderRequests = 0;
await embedText(input, "query", {
  apiKey: "synthetic-fixture-only",
  fetch: async (_url, init) => {
    mockedProviderRequests++;
    sent = JSON.parse(init.body).input[0];
    return { ok: true, json: async () => ({ data: [{ index: 0, embedding: [0] }] }) };
  },
});
const finalCodeUnit = sent.charCodeAt(sent.length - 1);
const endsWithUnpairedHighSurrogate = finalCodeUnit >= 0xD800 && finalCodeUnit <= 0xDBFF;
const result = {
  fixture: "synthetic long query at UTF-16 boundary",
  originalCodeUnits: input.length,
  sentCodeUnits: sent.length,
  negativeContextRetained: sent.includes(negative),
  endsWithUnpairedHighSurrogate,
  mockedProviderRequests,
  actualNetworkRequests: 0,
  actualDatabaseWrites: 0,
};
console.log(JSON.stringify(result, null, 2));
assert.equal(result.negativeContextRetained, true, "TRUST-02: query context was silently discarded");
assert.equal(result.endsWithUnpairedHighSurrogate, false, "TRUST-02: Unicode character was split");
