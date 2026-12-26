import { z } from "zod";
import { historyTimeBounds, historyTimeSchema, type HistoryTime } from "./case-history.ts";

/** What surrounded the patient, not only what the patient has. "Not asked" is kept
 * apart from "no", because a blank must never read as a negative finding.
 * Time and place are deliberately coarse: month or year, and region or country. */
export const EXPOSURE_CATEGORIES = [
  ["medication", "Medicines", "What prescribed or over-the-counter medicines, and what changed or stopped recently?"],
  ["supplement", "Supplements and herbal products", "Any supplements, herbal remedies, powders or unlabelled products?"],
  ["substance", "Alcohol, drugs and chemicals swallowed or inhaled", "Any recreational drugs, nitrous oxide, alcohol or accidental ingestion?"],
  ["diet", "Food and nutrition", "Any restricted diet, poor intake, home-preserved, foraged, raw or unusual food?"],
  ["water", "Water", "Any well or untreated water, fishing, swimming, aquariums or floods?"],
  ["animal", "Animals and bites", "Any pets, livestock, rodents, insects, ticks or bites?"],
  ["occupation", "Work and hobbies", "What does the patient do at work and as hobbies, and with what materials?"],
  ["environment", "Home and surroundings", "Any mould, heating fault, spill, renovation, smoke, heat or nearby industry?"],
  ["travel", "Travel", "Where has the patient travelled, including years ago?"],
  ["residence", "Where they have lived", "Where was the patient born, and where have they lived?"],
  ["contact", "Others affected", "Is anyone at home, at work or nearby ill, or do they have an infection?"],
  ["family_history", "Family history", "Any relatives with similar, early or unexplained illness, or related parents?"],
  ["event", "Past events", "Any past injury, choking, surgery, implant, childbirth or bleeding?"],
  ["timing", "Pattern over time", "Do episodes follow meals, periods, seasons, work days or places?"],
] as const;
export type ExposureCategory = (typeof EXPOSURE_CATEGORIES)[number][0];
const categoryNames = EXPOSURE_CATEGORIES.map(([id]) => id) as [ExposureCategory, ...ExposureCategory[]];
export const exposureCategorySchema = z.enum(categoryNames);

const coarseTime = historyTimeSchema.refine(
  time => time.precision !== "exact" && time.precision !== "day", "Use a month or year, not an exact date");
const shortText = z.string().trim().min(1).max(300);

const exposureItemSchema = z.object({
  category: exposureCategorySchema,
  state: z.enum(["present", "absent"]),
  detail: shortText.optional(),
  when: coarseTime.optional(),
}).strict().superRefine((item, context) => {
  if (item.state === "present" && !item.detail) context.addIssue({ code: "custom", message: "Say what the exposure was" });
});

export const exposureRecordSchema = z.object({
  version: z.literal("exposure_record_v1"),
  region: shortText.optional(),
  onset: coarseTime.optional(),
  items: z.array(exposureItemSchema).max(60),
}).strict().superRefine((record, context) => {
  for (const category of categoryNames) {
    const states = new Set(record.items.filter(item => item.category === category).map(item => item.state));
    if (states.size > 1) context.addIssue({ code: "custom", message: `${category} cannot be both present and absent` });
  }
});
export type ExposureRecord = z.infer<typeof exposureRecordSchema>;

/** Categories nobody has asked about yet, with the question to ask. */
export function historyGaps(record: ExposureRecord | null | undefined): Array<{ category: ExposureCategory; label: string; question: string }> {
  const asked = new Set(record?.items.map(item => item.category));
  return EXPOSURE_CATEGORIES.filter(([id]) => !asked.has(id)).map(([category, label, question]) => ({ category, label, question }));
}

const timeText = (time?: HistoryTime) => time?.value ? ` (${time.value})` : "";

/** Plain text for the model. States all three conditions so silence is not read as "no". */
export function describeExposures(record: ExposureRecord | null | undefined): string {
  if (!record) return "";
  const labels = new Map<string, string>(EXPOSURE_CATEGORIES.map(([id, label]) => [id, label]));
  const present = record.items.filter(item => item.state === "present").map(item => `- ${labels.get(item.category)}: ${item.detail}${timeText(item.when)}`);
  const absent = record.items.filter(item => item.state === "absent").map(item => labels.get(item.category));
  const gaps = historyGaps(record).map(gap => gap.label);
  return [
    "\n\nEXPOSURE AND CONTEXT HISTORY",
    record.region ? `Region: ${record.region}` : "",
    record.onset?.value ? `Onset: ${record.onset.value}` : "",
    present.length ? `Reported:\n${present.join("\n")}` : "Reported: none recorded",
    absent.length ? `Asked and denied: ${absent.join("; ")}` : "",
    gaps.length ? `Not asked (unknown, not negative): ${gaps.join("; ")}` : "",
  ].filter(Boolean).join("\n");
}

/** Keep only well-formed items from a model extraction. A missing category stays "not asked". */
export function exposuresFromExtraction(value: unknown): ExposureRecord | null {
  const raw = value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
  const candidates = Array.isArray(value) ? value : Array.isArray(raw.items) ? raw.items : [];
  const items: ExposureRecord["items"] = [];
  for (const candidate of candidates.slice(0, 60)) {
    const parsed = exposureItemSchema.safeParse(candidate);
    if (parsed.success && !items.some(item => item.category === parsed.data.category && item.state !== parsed.data.state)) items.push(parsed.data);
  }
  return items.length ? { version: "exposure_record_v1", items } : null;
}

const COMMON = new Set(`about after again also another around before being from have home house into kept lived living many month months
more most near none other over patient recent recently some such take takes taking that them then there they this took used using
week weeks went were when where which while with work worked working works year years daily regular regularly ate eaten eats
visited visit travel travelled traveled family people person place area local several history product products medicine tablet tablets`.split(/\s+/));
const words = (text: string) => new Set((text.toLowerCase().normalize("NFKD").match(/\p{L}{4,}/gu) ?? []).filter(word => !COMMON.has(word)));
const CLOSE_ONSET_DAYS = 92;

export interface ContextCase { country: string; symptoms: string; presentation?: string | null; exposures: ExposureRecord | null }
export interface ContextMatch { clinical: number; reasons: string[] }

export function exposureTerms(record: ExposureRecord | null): Map<ExposureCategory, Set<string>> {
  const terms = new Map<ExposureCategory, Set<string>>();
  for (const item of record?.items ?? []) {
    if (item.state !== "present" || !item.detail) continue;
    terms.set(item.category, new Set([...(terms.get(item.category) ?? []), ...words(item.detail)]));
  }
  return terms;
}

/** Compare two unsolved cases by symptoms, place, time and exposure. Returns null
 * unless the illness itself is alike AND something around the patients is shared:
 * the same exposure, or the same region at about the same time. `ignored` holds
 * exposure words too widespread to mean anything. This is a prompt to look, not
 * evidence of a common cause. */
export function matchContext(a: ContextCase, b: ContextCase, ignored: ReadonlySet<string> = new Set()): ContextMatch | null {
  const first = words(`${a.symptoms} ${a.presentation ?? ""}`), second = words(`${b.symptoms} ${b.presentation ?? ""}`);
  const shared = [...first].filter(word => second.has(word)).length;
  const smaller = Math.min(first.size, second.size);
  const clinical = smaller ? shared / smaller : 0;
  if (shared < 2 || clinical < 0.25) return null;

  const reasons: string[] = [];
  const labels = new Map<string, string>(EXPOSURE_CATEGORIES.map(([id, label]) => [id, label]));
  const left = exposureTerms(a.exposures), right = exposureTerms(b.exposures);
  for (const [category, terms] of left) {
    const overlap = [...terms].filter(term => right.get(category)?.has(term) && !ignored.has(term));
    if (overlap.length) reasons.push(`${labels.get(category)?.toLowerCase()}: ${overlap.slice(0, 3).join(", ")}`);
  }
  const place = (value?: string) => value?.trim().toLowerCase();
  const known = Boolean(a.country) && a.country !== "Unknown";
  const sameRegion = known && place(a.country) === place(b.country) &&
    Boolean(place(a.exposures?.region)) && place(a.exposures?.region) === place(b.exposures?.region);
  const from = a.exposures?.onset ? historyTimeBounds(a.exposures.onset) : null;
  const to = b.exposures?.onset ? historyTimeBounds(b.exposures.onset) : null;
  // A year alone is too vague to call two onsets close.
  const precise = a.exposures?.onset?.precision === "month" && b.exposures?.onset?.precision === "month";
  const closeInTime = Boolean(precise && from && to && Math.abs(from[0] - to[0]) <= CLOSE_ONSET_DAYS * 86_400_000);
  if (!reasons.length && !(sameRegion && closeInTime)) return null;
  if (sameRegion) reasons.push(`same region: ${a.exposures!.region}`);
  if (closeInTime) reasons.push("onset within three months");
  return { clinical, reasons };
}

/** Exposure words found in more than a quarter of a reasonably sized group. */
export function widespreadTerms(cases: ContextCase[]): Set<string> {
  if (cases.length < 12) return new Set();
  const counts = new Map<string, number>();
  for (const entry of cases) {
    const own = new Set([...exposureTerms(entry.exposures).values()].flatMap(set => [...set]));
    for (const term of own) counts.set(term, (counts.get(term) ?? 0) + 1);
  }
  return new Set([...counts].filter(([, count]) => count > cases.length / 4).map(([term]) => term));
}
