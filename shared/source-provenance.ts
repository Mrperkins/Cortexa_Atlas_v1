import { z } from "zod";

const text = z.string().min(1).max(1000);
const nullableText = text.nullable();
export const manualSourceProvenanceSchema = z.object({
  schemaVersion: z.literal(1),
  origin: z.literal("legacy_manual_import"),
  attestation: z.literal("unverified"),
  rightsVerification: z.literal("not_verified"),
  sourceName: nullableText,
  declaredLicense: text,
  sourceReference: z.object({ pmid: nullableText, url: nullableText }).strict(),
  publication: z.object({
    state: z.enum(["unknown", "reported", "unparsed", "conflicting", "future"]),
    value: nullableText,
    precision: z.enum(["year", "month", "day"]).nullable(),
    supplied: z.object({ sourcePubDate: nullableText, pubDate: nullableText }).strict(),
  }).strict(),
  reportedCaseDate: nullableText,
  ingestedAt: z.string().datetime(),
}).strict().superRefine((p, ctx) => {
  const known = p.publication.state === "reported";
  if (known !== (p.publication.value !== null && p.publication.precision !== null) ||
      (!known && (p.publication.value !== null || p.publication.precision !== null))) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Publication state and value disagree" });
  }
  const parsed = p.publication.value ? calendar(p.publication.value) : null;
  if (known && (!parsed || parsed.precision !== p.publication.precision || parsed.earliest > p.ingestedAt.slice(0, 10))) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Reported publication requires a compatible calendar value" });
  }
});
export type ManualSourceProvenance = z.infer<typeof manualSourceProvenanceSchema>;
const count = z.number().int().min(0).max(50);
export const sourceProvenanceCountsSchema = z.object({
  missingSource: count, publicationUnknown: count, publicationUnparsed: count,
  publicationConflicting: count, publicationFuture: count, unverifiedRights: count,
}).strict();
export function countSourceProvenance(rows: ManualSourceProvenance[]) {
  return sourceProvenanceCountsSchema.parse({
    missingSource: rows.filter(r => r.sourceName === null).length,
    publicationUnknown: rows.filter(r => r.publication.state === "unknown").length,
    publicationUnparsed: rows.filter(r => r.publication.state === "unparsed").length,
    publicationConflicting: rows.filter(r => r.publication.state === "conflicting").length,
    publicationFuture: rows.filter(r => r.publication.state === "future").length,
    unverifiedRights: rows.length,
  });
}

function clean(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const s = value.trim();
  return !s || /^(unknown|n\/a|none|null|undefined)$/i.test(s) ? null : s;
}

// Preserve publisher precision. Parse explicit calendar dates only; seasonal or
// ambiguous source wording stays available as supplied text, never an exact date.
function calendar(value: string) {
  const m = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(value);
  if (!m || Number(m[1]) < 1) return null;
  const year = Number(m[1]), month = m[2] ? Number(m[2]) : 1;
  if (month < 1 || month > 12) return null;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (m[3] && (Number(m[3]) < 1 || Number(m[3]) > days[month - 1])) return null;
  return { value, precision: m[3] ? "day" as const : m[2] ? "month" as const : "year" as const,
    earliest: `${m[1]}-${m[2] || "01"}-${m[3] || "01"}` };
}

/** Server creates this envelope after admission. Caller-provided provenance,
 * attestation, import timestamps and rights assertions are deliberately ignored.
 * This records declarations; it does not authorize a source or a clinical fact.
 */
export function buildManualSourceProvenance(input: Record<string, unknown>, ingestedAt: string): ManualSourceProvenance {
  const supplied = { sourcePubDate: clean(input.sourcePubDate), pubDate: clean(input.pubDate) };
  const dates = [supplied.sourcePubDate, supplied.pubDate].filter((v): v is string => v !== null);
  let state: ManualSourceProvenance["publication"]["state"] = "unknown";
  let chosen: ReturnType<typeof calendar> = null;
  if (dates.length) {
    const parsed = dates.map(calendar);
    if (dates.length === 2 && dates[0] !== dates[1] &&
        (!parsed[0] || !parsed[1] || !(dates[0].startsWith(dates[1]) || dates[1].startsWith(dates[0])))) state = "conflicting";
    else if (parsed.some(p => !p)) state = "unparsed";
    else {
      chosen = parsed.sort((a, b) => b!.value.length - a!.value.length)[0];
      state = chosen!.earliest > ingestedAt.slice(0, 10) ? "future" : "reported";
    }
  }
  return manualSourceProvenanceSchema.parse({
    schemaVersion: 1, origin: "legacy_manual_import", attestation: "unverified", rightsVerification: "not_verified",
    sourceName: clean(input.source), declaredLicense: clean(input.license) || "UNKNOWN",
    sourceReference: { pmid: clean(input.pmid), url: clean(input.sourceUrl) },
    publication: { state, value: state === "reported" ? chosen!.value : null,
      precision: state === "reported" ? chosen!.precision : null, supplied },
    reportedCaseDate: clean(input.date), ingestedAt,
  });
}
