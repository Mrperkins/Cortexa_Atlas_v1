import { and, eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "../shared/schema.ts";
import type { Case, CaseStudy } from "../shared/schema.ts";
import type { AtlasDeploymentScope } from "./security/deployment-scope.ts";

export interface SourceImportEntry { case: Case; study?: CaseStudy }
export function caseInsertValues(c: Case) {
  return {
      id: c.id, flag: c.flag, loc: c.loc, country: c.country, symptoms: c.symptoms,
      tags: c.tags, resolved: c.resolved, dx: c.dx, cracked: c.cracked,
      crackedBy: c.crackedBy, crackedBySpec: c.crackedBySpec,
      diagnosisTime: c.diagnosisTime, dxDate: c.dxDate, keyMarker: c.keyMarker,
      response: c.response, differential: c.differential || [],
      presentation: c.presentation, pearl: c.pearl, treatment: c.treatment,
      outcome: c.outcome, followUp: c.followUp, aiNote: c.aiNote,
      experts: c.experts, timeline: c.timeline,
      source: c.source, pmid: c.pmid, sourceUrl: c.sourceUrl,
      sourceAuthors: c.sourceAuthors, sourceJournal: c.sourceJournal,
      sourcePubDate: c.sourcePubDate,
      sourceProvenance: c.sourceProvenance,
      importedAt: c.importedAt ? new Date(c.importedAt) : undefined,
      trajectorySteps: c.trajectorySteps || [],
      trajectoryText: c.trajectoryText ?? null,
      sessionRef: c.sessionRef ?? null,
      origin: c.origin ?? "literature",
      license: c.license ?? "UNKNOWN",
      exposureRecord: c.exposureRecord ?? null,
  };
}
export function studyInsertValues(cs: CaseStudy) {
  return {
      id: cs.id, flag: cs.flag, loc: cs.loc, specialty: cs.specialty,
      title: cs.title, pivot: cs.pivot, author: cs.author,
      authorSpec: cs.authorSpec, date: cs.date, emoji: cs.emoji,
      sourceProvenance: cs.sourceProvenance,
      tags: cs.tags, source: cs.source, pmid: cs.pmid, sourceUrl: cs.sourceUrl,
  };
}

/** One admitted manual batch is one transaction. No caller payload controls scope.
 * Existing cases are skipped; this never repairs historical partial imports.
 * Teaching-study conflicts/errors abort the whole batch rather than silently
 * publishing a case without its associated teaching record.
 */
export async function importLegacySourceBatch(
  database: Pick<NodePgDatabase<typeof schema>, "transaction">,
  entries: SourceImportEntry[],
  scope: Pick<AtlasDeploymentScope, "tenantId" | "dataEnvironment">,
) {
  if (!scope.tenantId || !scope.dataEnvironment || entries.length > 50) throw new Error("invalid_import_scope_or_batch");
  return database.transaction(async tx => {
    const imported: string[] = [];
    let duplicateCount = 0;
    let conflictCount = 0;
    for (const entry of entries) {
      const existing = await tx.select({ id: schema.casesTable.id }).from(schema.casesTable).where(and(
        eq(schema.casesTable.id, entry.case.id), eq(schema.casesTable.tenantId, scope.tenantId),
        eq(schema.casesTable.dataEnvironment, scope.dataEnvironment),
      ));
      if (existing.length) { duplicateCount++; continue; }
      const rows = await tx.insert(schema.casesTable).values({ ...caseInsertValues(entry.case), ...scope })
        .onConflictDoNothing().returning({ id: schema.casesTable.id });
      if (!rows.length) { conflictCount++; continue; }
      if (entry.study) await tx.insert(schema.caseStudiesTable).values({ ...studyInsertValues(entry.study), ...scope });
      imported.push(entry.case.id);
    }
    return { imported, duplicateCount, conflictCount };
  });
}
