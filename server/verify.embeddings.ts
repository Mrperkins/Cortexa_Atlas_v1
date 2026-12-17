import assert from "node:assert/strict";
import { embedBatch, embedText, EMBED_MODEL, MAX_EMBED_TEXT_BYTES, MAX_EMBED_BATCH_ITEMS } from "./embedding-client.ts";

const requests: Array<{ url: string; method: string; body: any }> = [];
const transport = {
  apiKey: "synthetic-test-key-not-a-real-credential",
  fetch: (async (url, init) => {
    const body = JSON.parse(String(init?.body));
    requests.push({ url: String(url), method: String(init?.method), body });
    // Deliberately reverse provider rows: output must follow input index.
    return new Response(JSON.stringify({ data: body.input.map((_: string, index: number) => ({
      index, embedding: [index, body.input_type === "query" ? 1 : 0],
    })).reverse() }), { status: 200 });
  }) as typeof globalThis.fetch,
};

assert.deepEqual(await embedText("Synthetic clinical question", "query", transport), [0, 1]);
assert.deepEqual(requests[0], {
  url: "https://api.voyageai.com/v1/embeddings", method: "POST",
  body: { input: ["Synthetic clinical question"], model: EMBED_MODEL, input_type: "query", truncation: false },
});
assert.deepEqual(await embedBatch(["Synthetic case A", "Synthetic case B"], "document", transport), [[0, 0], [1, 0]]);
assert.equal(requests[1].body.input_type, "document");
assert.equal(requests[1].body.model, requests[0].body.model, "Query/document mode must preserve the model/index space");
assert.deepEqual(await embedText("Synthetic source document", "document", transport), [0, 0]);

const beforeInvalid = requests.length;
for (const invalid of [undefined, null, "search", "", 0]) {
  await assert.rejects(embedText("Synthetic question", invalid as any, transport), /input type must be query or document/);
}
await assert.rejects(embedBatch(["Synthetic question"], undefined as any, transport), /input type must be query or document/);
await assert.rejects(embedText("Synthetic question", "query", { ...transport, apiKey: "" }), /VOYAGE_API_KEY not set/);
assert.equal(requests.length, beforeInvalid, "Invalid mode/credentials must fail before external transport");

await assert.rejects(embedText("Synthetic question", "query", {
  apiKey: transport.apiKey,
  fetch: (async () => new Response("Synthetic sensitive content must not appear in logs", { status: 429 })) as typeof globalThis.fetch,
}), error => {
  assert.equal((error as Error).message, "Voyage AI error 429");
  return true;
});
await assert.rejects(embedText("Synthetic question", "query", {
  apiKey: transport.apiKey,
  fetch: (async () => { throw new Error("synthetic transport unavailable"); }) as typeof globalThis.fetch,
}), /Embedding transport unavailable/);

// V-24N-01: retain the complete suffix and a supplementary Unicode character
// across the old 32,000 UTF-16 code-unit boundary, for both query and document.
for (const inputType of ["query", "document"] as const) {
  const text = "A".repeat(31999) + "🧬 No prior snakebite.\nT+35m: 0.05 mcg/kg/min.\nلا حمى。無発熱。";
  await embedText(text, inputType, transport);
  const request = requests.at(-1)!.body;
  assert.equal(request.input[0], text);
  assert.equal(request.truncation, false);
  assert.equal(request.input_type, inputType);
}
const beforeBad = requests.length;
for (const text of ["", "   ", "bad\ud800", "bad\udc00", "A".repeat(MAX_EMBED_TEXT_BYTES + 1), "é".repeat(MAX_EMBED_TEXT_BYTES / 2 + 1)]) {
  await assert.rejects(embedText(text, "query", transport), /Embedding (input|application)/);
}
await assert.rejects(embedBatch([], "document", transport), /batch size invalid/);
await assert.rejects(embedBatch(Array(MAX_EMBED_BATCH_ITEMS + 1).fill("case"), "document", transport), /batch size invalid/);
await assert.rejects(embedBatch(Array(5).fill("A".repeat(MAX_EMBED_TEXT_BYTES)), "document", transport), /application payload limit/);
assert.equal(requests.length, beforeBad, "Malformed/oversized inputs fail before provider access, never by slicing");
await assert.rejects(embedText("Synthetic too-many-tokens query", "query", {
  ...transport, fetch: (async (_url, init) => {
    const body = JSON.parse(String(init?.body)); assert.equal(body.truncation, false);
    return new Response("Synthetic sensitive provider rejection body", { status: 400 });
  }) as typeof globalThis.fetch,
}), /Voyage AI error 400/);
for (const data of [
  [], [{ index: 1, embedding: [1] }], [{ index: 0, embedding: [] }], [{ index: 0, embedding: ["bad"] }],
]) {
  await assert.rejects(embedText("Synthetic invalid provider result", "query", {
    ...transport, fetch: (async () => new Response(JSON.stringify({ data }))) as typeof globalThis.fetch,
  }), /Embedding provider response invalid/);
}
await assert.rejects(embedBatch(["case one", "case two"], "document", {
  ...transport, fetch: (async () => new Response(JSON.stringify({data:[{index:0,embedding:[1]},{index:0,embedding:[2]}]}))) as typeof globalThis.fetch,
}), /Embedding provider response invalid/);
await assert.rejects(embedBatch(["case one", "case two"], "document", {
  ...transport, fetch: (async () => new Response(JSON.stringify({data:[{index:0,embedding:[1]},{index:1,embedding:[2,3]}]}))) as typeof globalThis.fetch,
}), /Embedding provider response invalid/);
await assert.rejects(embedText("Synthetic malformed JSON response", "query", {
  ...transport, fetch: (async () => new Response("Synthetic confidential provider body")) as typeof globalThis.fetch,
}), error => { assert.equal((error as Error).message, "Embedding provider response invalid"); return true; });
console.log("Full-input embedding guard passed Unicode/negative/timeline/multilingual suffix, provider no-truncation/rejection, payload/invalid-input refusal and complete response alignment (fake transport; no token-limit or live-model admission claim).");

console.log("Embedding transport tests passed (query/document modes, ordering, required mode, credential and provider failures; no network/DB).");
