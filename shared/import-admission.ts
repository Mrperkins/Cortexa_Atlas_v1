import { z } from "zod";
import { sourceProvenanceCountsSchema } from "./source-provenance.ts";
import { DATA_ENVIRONMENTS, type DataEnvironment } from "./runtime.ts";
import { isDeclaredCommercialLicense } from "./source-license.ts";

export const IMPORT_ADMISSION_POLICY = "legacy_declared_license_minimum_v1" as const;
const short = z.string().max(1000).nullish();
const narrative = z.string().max(50000).nullish();
const candidateSchema = z.object({
  // Migration 0008 widens legacy keys without changing deterministic source IDs.
  id: z.string().min(1).max(160).refine(s => s.trim() === s && s.trim().length > 0),
  license: z.string().max(80), resolved: z.boolean(),
  recordType: z.enum(["clinical_case_extraction", "metadata_only"]).optional(),
  clinicalMatchingEligible: z.boolean().optional(), modelEvaluationEligible: z.boolean().optional(),
  synthetic: z.boolean().optional(), dataEnvironment: z.enum(DATA_ENVIRONMENTS).optional(),
  symptoms: z.union([z.string().max(50000), z.array(z.string().max(2000)).max(200)]).nullish(),
  tags: z.array(z.string().max(200)).max(100).optional(),
  differential: z.array(z.object({ num: z.string().max(40), name: z.string().max(1000), status: z.string().max(100) }).passthrough()).max(100).optional(),
  flag: short, loc: short, country: short, dx: narrative, cracked: narrative, crackedBy: short, crackedBySpec: short,
  diagnosisTime: short, date: short, keyMarker: narrative, response: narrative, presentation: narrative,
  pearl: narrative, treatment: narrative, outcome: narrative, followUp: narrative, source: short, pmid: short,
  sourceUrl: short, sourceAuthors: short, authors: short, sourceJournal: short, journal: short, sourcePubDate: short,
  pubDate: short, pivot: narrative, specialty: short, title: short, authorSpec: short, emoji: short,
}).passthrough();

export function canQueueSourceImport(input: { recordType?: unknown; clinicalMatchingEligible?: unknown; license?: unknown }): boolean {
  return input.recordType !== "metadata_only" && input.clinicalMatchingEligible !== false && isDeclaredCommercialLicense(input.license);
}

// Plan the complete batch before any source lookup/write. Rejection metadata
// contains counters only, never snippets from the clinical/source payload.
export function planLegacyImport(cases: unknown[], environment: DataEnvironment) {
  const accepted: z.infer<typeof candidateSchema>[] = [];
  const rejected = { rejectedLicense: 0, rejectedMetadataOnly: 0, rejectedSynthetic: 0, rejectedMalformed: 0 };
  for (const value of cases) {
    if (!value || typeof value !== "object" || Array.isArray(value)) { rejected.rejectedMalformed++; continue; }
    const c = value as Record<string, unknown>;
    if (c.recordType === "metadata_only" || c.clinicalMatchingEligible === false) { rejected.rejectedMetadataOnly++; continue; }
    if ((c.dataEnvironment !== undefined && DATA_ENVIRONMENTS.includes(c.dataEnvironment as DataEnvironment) && c.dataEnvironment !== environment) ||
        (["staging", "production"].includes(environment) && (c.synthetic === true || c.dataEnvironment === "demo" || c.dataEnvironment === "synthetic_validation"))) {
      rejected.rejectedSynthetic++; continue;
    }
    if (!isDeclaredCommercialLicense(c.license)) { rejected.rejectedLicense++; continue; }
    const parsed = candidateSchema.safeParse(c);
    if (!parsed.success) { rejected.rejectedMalformed++; continue; }
    accepted.push(parsed.data);
  }
  return { accepted, ...rejected };
}

export const importResultSchema = z.object({
  policyVersion: z.literal(IMPORT_ADMISSION_POLICY),
  provenance: sourceProvenanceCountsSchema.optional(),
  submittedCount: z.number().int().min(1).max(50),
  imported: z.array(z.string().min(1).max(160)).max(50), count: z.number().int().nonnegative().max(50),
  duplicateCount: z.number().int().nonnegative().max(50),
  conflictCount: z.number().int().nonnegative().max(50),
  rejectedLicense: z.number().int().nonnegative().max(50), rejectedMetadataOnly: z.number().int().nonnegative().max(50),
  rejectedSynthetic: z.number().int().nonnegative().max(50), rejectedMalformed: z.number().int().nonnegative().max(50),
  totalCases: z.number().int().nonnegative(), totalStudies: z.number().int().nonnegative(),
}).passthrough().superRefine((r,ctx) => {
  if (r.provenance && (r.provenance.unverifiedRights !== r.count || r.provenance.missingSource > r.count ||
      r.provenance.publicationUnknown + r.provenance.publicationUnparsed + r.provenance.publicationConflicting + r.provenance.publicationFuture > r.count)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Provenance counts are inconsistent" });
  }
  if (r.count !== r.imported.length || new Set(r.imported).size !== r.imported.length ||
      r.count + r.duplicateCount + r.conflictCount + r.rejectedLicense + r.rejectedMetadataOnly + r.rejectedSynthetic + r.rejectedMalformed !== r.submittedCount) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Import result counts are inconsistent" });
  }
});

export function summarizeSourceImport(input: unknown) {
  const r = importResultSchema.parse(input);
  const rejected = r.rejectedLicense + r.rejectedMetadataOnly + r.rejectedSynthetic + r.rejectedMalformed;
  const level = r.count === r.submittedCount ? "success" : rejected > 0 && r.count === 0 ? "error" : "info";
  const provenance = r.provenance ? ` Source declarations are unverified. Missing source: ${r.provenance.missingSource}; publication unknown/unparsed/conflicting/future: ${r.provenance.publicationUnknown}/${r.provenance.publicationUnparsed}/${r.provenance.publicationConflicting}/${r.provenance.publicationFuture}. Rights not verified: ${r.provenance.unverifiedRights}.` : "";
  return { level, count: r.count, message: `Imported ${r.count} of ${r.submittedCount} submitted cases. Skipped existing: ${r.duplicateCount}; write conflicts: ${r.conflictCount}. Rejected — license: ${r.rejectedLicense}, metadata: ${r.rejectedMetadataOnly}, environment: ${r.rejectedSynthetic}, malformed: ${r.rejectedMalformed}. Corpus totals: ${r.totalCases} cases, ${r.totalStudies} studies.${provenance}` } as const;
}
