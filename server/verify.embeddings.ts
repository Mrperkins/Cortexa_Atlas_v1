import assert from "node:assert/strict";
import { embedBatch, embedText, EMBED_MODEL } from "./embedding-client.ts";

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
  body: { input: ["Synthetic clinical question"], model: EMBED_MODEL, input_type: "query" },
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
}), /synthetic transport unavailable/);

console.log("Embedding transport tests passed (query/document modes, ordering, required mode, credential and provider failures; no network/DB).");
