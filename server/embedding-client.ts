// Keep the legacy model/index pair unchanged in this repair. Its availability and
// replacement require separate admission and parallel-index evaluation (TRUST-08,
// RARE-04); changing input_type must not silently mix embedding spaces.
export const EMBED_MODEL = "voyage-medical-2";
export const EMBED_DIM = 1024;
export type EmbeddingInputType = "query" | "document";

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
  const apiKey = transport.apiKey ?? process.env.VOYAGE_API_KEY;
  if (!apiKey) throw new Error("VOYAGE_API_KEY not set");
  const response = await (transport.fetch ?? globalThis.fetch)(
    "https://api.voyageai.com/v1/embeddings",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ input: texts, model: EMBED_MODEL, input_type: inputType }),
    },
  );
  if (!response.ok) {
    // Provider bodies may echo clinical input. Do not place them in errors/logs.
    throw new Error(`Voyage AI error ${response.status}`);
  }
  const data = await response.json() as {
    data: Array<{ index: number; embedding: number[] }>;
  };
  return data.data.sort((a, b) => a.index - b.index).map(d => d.embedding);
}

export async function embedText(
  text: string,
  inputType: EmbeddingInputType,
  transport: EmbeddingTransport = {},
): Promise<number[]> {
  // Existing character guard retained for compatibility. This is NOT a token
  // allowance; token-aware chunking and source offsets are tracked in TRUST-02.
  const [vec] = await embedBatch([text.slice(0, 32000)], inputType, transport);
  return vec;
}
