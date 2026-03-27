import { db } from "./db";
import { sql } from "drizzle-orm";

const EMBED_DIM = 256;
const VOCAB_SIZE = 512;

let vocabulary: string[] | null = null;
let idfWeights: Map<string, number> | null = null;
let embeddingProgress = 0;
let embeddingTotal = 0;
let embeddingRunning = false;

export function getEmbeddingStatus() {
  return { running: embeddingRunning, done: embeddingProgress, total: embeddingTotal };
}

async function buildVocabulary(): Promise<{ vocab: string[]; idf: Map<string, number> }> {
  const rows = await db.execute(sql`
    SELECT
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
    WHERE symptoms IS NOT NULL
  `);

  const docs = (rows.rows as any[]).map(r => tokenize(r.doc_text || ""));
  const df = new Map<string, number>();

  for (const tokens of docs) {
    const uniq = new Set(tokens);
    for (const t of uniq) {
      df.set(t, (df.get(t) || 0) + 1);
    }
  }

  const N = docs.length;
  const sorted = [...df.entries()]
    .filter(([, cnt]) => cnt >= 2 && cnt < N * 0.9)
    .sort((a, b) => {
      const idfA = Math.log((N + 1) / (a[1] + 1));
      const idfB = Math.log((N + 1) / (b[1] + 1));
      return idfB - idfA;
    })
    .slice(0, VOCAB_SIZE)
    .map(([term]) => term);

  const idf = new Map<string, number>();
  for (const term of sorted) {
    const cnt = df.get(term) || 1;
    idf.set(term, Math.log((N + 1) / (cnt + 1)) + 1);
  }

  return { vocab: sorted, idf };
}

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s_-]/g, " ")
    .split(/\s+/)
    .filter(w => w.length >= 3 && w.length <= 30 && !/^\d+$/.test(w));
}

export function computeEmbedding(text: string, vocab: string[], idf: Map<string, number>): number[] {
  const tokens = tokenize(text);
  const tf = new Map<string, number>();
  for (const t of tokens) {
    tf.set(t, (tf.get(t) || 0) + 1);
  }
  const maxTf = Math.max(...tf.values(), 1);

  const vec = new Array(EMBED_DIM).fill(0);
  for (let i = 0; i < EMBED_DIM; i++) {
    const term = vocab[i];
    if (!term) break;
    const tfVal = (tf.get(term) || 0) / maxTf;
    const idfVal = idf.get(term) || 0;
    vec[i] = tfVal * idfVal;
  }

  const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0));
  if (norm > 0) {
    for (let i = 0; i < vec.length; i++) vec[i] /= norm;
  }
  return vec;
}

export async function ensureVocabulary(): Promise<{ vocab: string[]; idf: Map<string, number> }> {
  if (vocabulary && idfWeights) {
    return { vocab: vocabulary, idf: idfWeights };
  }
  const { vocab, idf } = await buildVocabulary();
  vocabulary = vocab;
  idfWeights = idf;
  return { vocab, idf };
}

export async function computeCaseEmbeddings(): Promise<void> {
  if (embeddingRunning) return;
  embeddingRunning = true;

  try {
    const { vocab, idf } = await ensureVocabulary();
    console.log(`[embed] Vocabulary built: ${vocab.length} clinical terms`);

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

    console.log(`[embed] Computing embeddings for ${toProcess.length} cases...`);

    const BATCH = 50;
    for (let i = 0; i < toProcess.length; i += BATCH) {
      const batch = toProcess.slice(i, i + BATCH);

      for (const row of batch) {
        const vec = computeEmbedding(row.doc_text || "", vocab, idf);
        const vecStr = `[${vec.join(",")}]`;
        await db.execute(sql`
          UPDATE cases SET embedding = ${vecStr}::vector WHERE id = ${row.id}
        `);
        embeddingProgress++;
      }

      if (i + BATCH < toProcess.length) {
        await new Promise(r => setTimeout(r, 200));
      }
    }

    console.log(`[embed] Embedding computation complete: ${embeddingProgress}/${embeddingTotal} cases`);
  } finally {
    embeddingRunning = false;
  }
}

export async function embedText(text: string): Promise<number[]> {
  const { vocab, idf } = await ensureVocabulary();
  return computeEmbedding(text, vocab, idf);
}
