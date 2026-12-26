import { db } from "./db";
import { sql } from "drizzle-orm";
import { embedBatch, EMBED_MODEL } from "./embedding-client";
export { embedText } from "./embedding-client";

const BATCH_SIZE = 96; // Application grouping only; provider limits remain authoritative.

const CASE_DOCUMENT_TEXT = sql`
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
        ) || ' ' ||
        COALESCE((SELECT string_agg(item->>'detail', ' ') FROM jsonb_array_elements(COALESCE(exposure_record->'items', '[]'::jsonb)) AS item
          WHERE item->>'state' = 'present'), '')`;

let embeddingProgress = 0;
let embeddingTotal = 0;
let embeddingRunning = false;

export function getEmbeddingStatus() {
  return { running: embeddingRunning, done: embeddingProgress, total: embeddingTotal };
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
        ${CASE_DOCUMENT_TEXT} AS doc_text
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
      const texts = batch.map(row => row.doc_text || "");

      try {
        const vectors = await embedBatch(texts, "document");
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

/** Embed specific cases now instead of waiting for the startup job. Returns the
 * ids that have a stored vector afterwards. Provider errors reach the caller. */
export async function embedCases(ids: string[]): Promise<string[]> {
  const embedded: string[] = [];
  for (let i = 0; i < ids.length; i += BATCH_SIZE) {
    const group = ids.slice(i, i + BATCH_SIZE);
    const found = await db.execute(sql`
      SELECT id, ${CASE_DOCUMENT_TEXT} AS doc_text
      FROM cases WHERE id IN (${sql.join(group.map(id => sql`${id}`), sql`, `)})
      ORDER BY id
    `);
    const rows = (found.rows as Array<{ id: string; doc_text: string }>).filter(row => row.doc_text?.trim());
    if (!rows.length) continue;
    const vectors = await embedBatch(rows.map(row => row.doc_text), "document");
    for (let j = 0; j < rows.length; j++) {
      await db.execute(sql`UPDATE cases SET embedding = ${`[${vectors[j].join(",")}]`}::vector WHERE id = ${rows[j].id}`);
      embedded.push(rows[j].id);
    }
  }
  return embedded;
}
