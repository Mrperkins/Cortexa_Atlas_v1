import { assertLegacyModelInvocation } from "./inference/policy.ts";
import { LEGACY_EMBEDDING_MODEL, LEGACY_EMBEDDING_DIMENSIONS } from "../shared/model-policy.ts";
// Keep the legacy model/index pair unchanged in this repair. Its availability and
// replacement require separate admission and parallel-index evaluation (TRUST-08,
// RARE-04); changing input_type must not silently mix embedding spaces.
export const EMBED_MODEL = LEGACY_EMBEDDING_MODEL;
export const EMBED_DIM = LEGACY_EMBEDDING_DIMENSIONS;
export type EmbeddingInputType = "query" | "document";

// Application payload safety caps, NOT tokenizer/context allowances. The model
// and its tokenizer must be admitted separately before token-aware chunking.
export const MAX_EMBED_TEXT_BYTES = 1024 * 1024;
export const MAX_EMBED_BATCH_BYTES = 4 * 1024 * 1024;
export const MAX_EMBED_BATCH_ITEMS = 1000;

function assertEmbeddingInputs(texts: string[]): void {
  if (!Array.isArray(texts) || texts.length === 0 || texts.length > MAX_EMBED_BATCH_ITEMS) {
    throw new Error("Embedding batch size invalid");
  }
  let bytes = 0;
  const encoder = new TextEncoder();
  for (const text of texts) {
    if (typeof text === "string" && text.length > MAX_EMBED_TEXT_BYTES) {
      throw new Error("Embedding application payload limit exceeded; input was not truncated");
    }
    if (typeof text !== "string" || text.trim().length === 0) throw new Error("Embedding input text invalid");
    for (let i = 0; i < text.length; i++) {
      const unit = text.charCodeAt(i);
      if (unit >= 0xd800 && unit <= 0xdbff) {
        const next = text.charCodeAt(++i);
        if (!(next >= 0xdc00 && next <= 0xdfff)) throw new Error("Embedding input Unicode invalid");
      } else if (unit >= 0xdc00 && unit <= 0xdfff) throw new Error("Embedding input Unicode invalid");
    }
    const size = encoder.encode(text).length;
    bytes += size;
    if (size > MAX_EMBED_TEXT_BYTES || bytes > MAX_EMBED_BATCH_BYTES) {
      throw new Error("Embedding application payload limit exceeded; input was not truncated");
    }
  }
}

export interface EmbeddingTransport {
  apiKey?: string;
  fetch?: typeof globalThis.fetch;
}

// Database-free transport so the exact provider request can be tested offline.
// Callers must declare their purpose; a missing mode must never default to a
// document embedding for a clinical search query.
export async function embedBatch(
  texts: string[],
  inputType: EmbeddingInputType,
  transport: EmbeddingTransport = {},
): Promise<number[][]> {
  if (inputType !== "query" && inputType !== "document") {
    throw new Error("Embedding input type must be query or document");
  }
  assertEmbeddingInputs(texts);
  assertLegacyModelInvocation(inputType === "query" ? "embedding_query" : "embedding_document");
  const apiKey = transport.apiKey ?? process.env.VOYAGE_API_KEY;
  if (!apiKey) throw new Error("VOYAGE_API_KEY not set");
  let response: Response;
  try { response = await (transport.fetch ?? globalThis.fetch)(
    "https://api.voyageai.com/v1/embeddings",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      // Never let provider defaults silently remove negation, timelines or units.
      body: JSON.stringify({ input: texts, model: EMBED_MODEL, input_type: inputType, truncation: false }),
    },
  ); } catch { throw new Error("Embedding transport unavailable"); }
  if (!response.ok) {
    // Provider bodies may echo clinical input. Do not place them in errors/logs.
    throw new Error(`Voyage AI error ${response.status}`);
  }
  let data: unknown;
  try { data = await response.json(); } catch { throw new Error("Embedding provider response invalid"); }
  const rows = (data as { data?: unknown } | null)?.data;
  if (!Array.isArray(rows) || rows.length !== texts.length) throw new Error("Embedding provider response invalid");
  const seen = new Set<number>();
  let dimensions: number | undefined;
  for (const row of rows) {
    if (!row || !Number.isInteger(row.index) || row.index < 0 || row.index >= texts.length || seen.has(row.index) ||
        !Array.isArray(row.embedding) || row.embedding.length === 0 ||
        row.embedding.some((value: unknown) => typeof value !== "number" || !Number.isFinite(value))) {
      throw new Error("Embedding provider response invalid");
    }
    dimensions ??= row.embedding.length;
    if (row.embedding.length !== dimensions) throw new Error("Embedding provider response invalid");
    seen.add(row.index);
  }
  // Only return after the complete response is validated; callers must never
  // persist a partial or ambiguously aligned batch against the wrong case.
  return [...rows].sort((a, b) => a.index - b.index).map(row => row.embedding);
}

export async function embedText(
  text: string,
  inputType: EmbeddingInputType,
  transport: EmbeddingTransport = {},
): Promise<number[]> {
  const [vec] = await embedBatch([text], inputType, transport);
  return vec;
}
