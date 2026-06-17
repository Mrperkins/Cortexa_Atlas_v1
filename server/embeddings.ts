import { db } from "./db";
import { sql } from "drizzle-orm";

// voyage-medical-2: Anthropic-backed, medical-domain-specific embeddings
const EMBED_DIM = 1024;
const EMBED_MODEL = "voyage-medical-2";
const BATCH_SIZE = 96; // Voyage AI allows up to 128 per batch; use 96 for safety

let embeddingProgress = 0;
let embeddingTotal = 0;
let embeddingRunning = false;

export function getEmbeddingStatus() {
  return { running: embeddingRunning, done: embeddingProgress, total: embeddingTotal };
}

async function embedBatch(texts: string[]): Promise<number[][]> {
  const apiKey = process.env.VOYAGE_API_KEY;
  if (!apiKey) throw new Error("VOYAGE_API_KEY not set");

  const response = await fetch("https://api.voyageai.com/v1/embeddings", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      input: texts,
      model: EMBED_MODEL,
      input_type: "document",
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Voyage AI error ${response.status}: ${body.slice(0, 200)}`);
  }

  const data = await response.json() as { data: Array<{ index: number; embedding: number[] }> };
  return data.data.sort((a, b) => a.index - b.index).map(d => d.embedding);
}

export async function embedText(text: string): Promise<number[]> {
  if (!process.env.VOYAGE_API_KEY) {
    throw new Error("VOYAGE_API_KEY not set — cannot generate embeddings");
  }
  const [vec] = await embedBatch([text.slice(0, 32000)]); // Voyage allows up to 32k tokens
  return vec;
}

export async function computeCaseEmbeddings(): Promise<void> {
  if (embeddingRunning) return;
  if (!process.env.VOYAGE_API_KEY) {
    console.warn("[embed] VOYAGE_API_KEY not set — skipping embedding computation");
    return;
  }
  embeddingRunning = true;

  try {
    const nullRows = await db.execute(sql`
      SELECT id,
        COALESCE(symptoms, '') || ' ' ||
        COALESCE(dx, '') || ' ' ||
        COALESCE(presentation, '') || ' ' ||
        COALESCE(cracked, '') || ' ' ||
        COALESCE(pearl, '') || ' ' ||
        COALESCE(treatment, '') || ' ' ||
        COALESCE(trajectory_text, '') || ' ' ||
        array_to_string(
          ARRAY(SELECT t FROM jsonb_array_elements_text(COALESCE(tags, '[]'::jsonb)) AS t),
          ' '
        ) AS doc_text
      FROM cases
      WHERE embedding IS NULL AND symptoms IS NOT NULL
      ORDER BY id
    `);

    const toProcess = nullRows.rows as Array<{ id: string; doc_text: string }>;
    embeddingTotal = toProcess.length;
    embeddingProgress = 0;

    if (toProcess.length === 0) {
      console.log("[embed] All cases already have embeddings");
      return;
    }

    console.log(`[embed] Computing Voyage AI (${EMBED_MODEL}) embeddings for ${toProcess.length} cases...`);

    for (let i = 0; i < toProcess.length; i += BATCH_SIZE) {
      const batch = toProcess.slice(i, i + BATCH_SIZE);
      const texts = batch.map(row => (row.doc_text || "").slice(0, 32000));

      try {
        const vectors = await embedBatch(texts);
        for (let j = 0; j < batch.length; j++) {
          const vecStr = `[${vectors[j].join(",")}]`;
          await db.execute(sql`
            UPDATE cases SET embedding = ${vecStr}::vector WHERE id = ${batch[j].id}
          `);
          embeddingProgress++;
        }
      } catch (err: any) {
        console.error(`[embed] Batch ${i}–${i + batch.length} failed:`, err.message);
      }

      if (i + BATCH_SIZE < toProcess.length) {
        await new Promise(r => setTimeout(r, 300));
      }
    }

    console.log(`[embed] Complete: ${embeddingProgress}/${embeddingTotal} cases embedded`);
  } finally {
    embeddingRunning = false;
  }
}
