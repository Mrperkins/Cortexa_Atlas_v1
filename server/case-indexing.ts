import { embedCases } from "./embeddings";
import { generateCaseAlerts } from "./matching";
import { storage } from "./storage";

/** Make newly saved cases searchable and look for their matches straight away.
 * Text search is already current through the database trigger. If embeddings are
 * unavailable the case stays saved and text-searchable, and startup retries. */
export async function indexNewCases(ids: string[]): Promise<{ matched: string[] }> {
  let matched: string[] = [];
  try {
    if (ids.length) matched = await embedCases(ids);
    for (const id of matched) await storage.refreshCaseSimilarity(id);
  } catch (error) {
    // Provider and database messages can echo clinical text.
    console.error("[case-index] New cases saved, but similarity matching is unavailable");
  }
  await generateCaseAlerts();
  return { matched };
}
