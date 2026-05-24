import OpenAI from "openai";
import { db } from "./db";
import { sql } from "drizzle-orm";

const EMBED_DIM = 1536;
const EMBED_MODEL = "text-embedding-3-small";
const BATCH_SIZE = 100;

let embeddingProgress = 0;
let embeddingTotal = 0;
let embeddingRunning = false;

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export function getEmbeddingStatus() {
  return { running: embeddingRunning, done: embeddingProgress, total: embeddingTotal };
}

async function embedBatch(texts: string[]): Promise<number[][]> {
  const response = await openai.embeddings.create({
    model: EMBED_MODEL,
    input: texts,
    dimensions: EMBED_DIM,
  });
  return response.data.sort((a, b) => a.index - b.index).map(d => d.embedding);
}

export async function embedText(text: string): Promise<number[]> {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY not set — cannot generate embeddings");
  }
  const [vec] = await embedBatch([text.slice(0, 8000)]);
  return vec;
}

export async function computeCaseEmbeddings(): Promise<void> {
  if (embeddingRunning) return;
  if (!process.env.OPENAI_API_KEY) {
    console.warn("[embed] OPENAI_API_KEY not set — skipping embedding computation");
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

    console.log(`[embed] Computing OpenAI embeddings for ${toProcess.length} cases...`);

    for (let i = 0; i < toProcess.length; i += BATCH_SIZE) {
      const batch = toProcess.slice(i, i + BATCH_SIZE);
      const texts = batch.map(row => (row.doc_text || "").slice(0, 8000));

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
        await new Promise(r => setTimeout(r, 500));
      }
    }

    console.log(`[embed] Complete: ${embeddingProgress}/${embeddingTotal} cases embedded`);
  } finally {
    embeddingRunning = false;
  }
}
