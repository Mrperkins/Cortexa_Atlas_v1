import assert from "node:assert/strict";
import { EXPOSURE_CATEGORIES, describeExposures, exposureRecordSchema, exposuresFromExtraction, historyGaps, matchContext, widespreadTerms } from "../shared/exposure-record.ts";
import { parseDdxResult } from "../client/src/lib/ddx-result.ts";

const record = (items, extra = {}) => ({ version: "exposure_record_v1", items, ...extra });
const valid = value => exposureRecordSchema.safeParse(value).success;
assert.ok(valid(record([{ category: "diet", state: "present", detail: "Foraged mushrooms", when: { precision: "month", value: "2026-05" } }])));
assert.ok(!valid(record([{ category: "diet", state: "present" }])), "Present needs a detail");
assert.ok(!valid(record([{ category: "diet", state: "present", detail: "x", when: { precision: "day", value: "2026-05-04" } }])), "Exact dates are refused");
assert.ok(!valid(record([], { onset: { precision: "exact", value: "2026-05-04T00:00:00Z" } })));
assert.ok(!valid(record([{ category: "diet", state: "absent" }, { category: "diet", state: "present", detail: "x" }])));
assert.ok(!valid({ ...record([]), patientName: "x" }), "Unknown fields are refused");

const partial = record([{ category: "water", state: "present", detail: "Well water" }, { category: "travel", state: "absent" }]);
assert.equal(historyGaps(partial).length, EXPOSURE_CATEGORIES.length - 2);
assert.equal(historyGaps(null).length, EXPOSURE_CATEGORIES.length);
const text = describeExposures(partial);
assert.match(text, /Water: Well water/); assert.match(text, /Asked and denied: Travel/); assert.match(text, /Not asked \(unknown, not negative\): Medicines/);
assert.equal(describeExposures(undefined), "", "No record adds nothing to the case");

const extracted = exposuresFromExtraction([{ category: "animal", state: "present", detail: "Pet birds" }, { category: "invented", state: "present", detail: "x" }, { category: "water", state: "present" }, { category: "animal", state: "absent" }, "junk"]);
assert.deepEqual(extracted.items, [{ category: "animal", state: "present", detail: "Pet birds" }]);
for (const empty of [null, undefined, "x", [], {}, [{}]]) assert.equal(exposuresFromExtraction(empty), null);

const entry = (symptoms, exposures, country = "United States") => ({ country, symptoms, exposures });
const ill = "headache, vomiting, confusion";
const heater = region => record([{ category: "environment", state: "present", detail: "Faulty gas heater" }], region ? { region, onset: { precision: "month", value: "2026-12" } } : {});
assert.deepEqual(matchContext(entry(ill, heater()), entry(ill, heater(), "France")).reasons, ["home and surroundings: faulty, heater"]);
assert.equal(matchContext(entry(ill, heater()), entry("painless leg ulcer", heater())), null, "A shared exposure without a similar illness is not a match");
assert.equal(matchContext(entry(ill, record([])), entry(ill, record([]))), null, "Similar illness alone is not shared context");
const at = (region, precision, value) => record([], { region, onset: { precision, value } });
assert.ok(matchContext(entry(ill, at("Texas", "month", "2026-01")), entry(ill, at("texas ", "month", "2025-12"))));
assert.equal(matchContext(entry(ill, at("Texas", "month", "2026-01")), entry(ill, at("Texas", "month", "2025-01"))), null);
assert.equal(matchContext(entry(ill, at("Texas", "year", "2026")), entry(ill, at("Texas", "year", "2026"))), null, "A year is too vague to call close");
assert.equal(matchContext(entry(ill, at("Punjab", "month", "2026-01"), "India"), entry(ill, at("Punjab", "month", "2026-01"), "Pakistan")), null, "Same name in another country");
assert.equal(matchContext(entry(ill, record([{ category: "travel", state: "absent" }])), entry(ill, record([{ category: "travel", state: "absent" }]))), null, "Two denials are not a link");
const crowd = Array.from({ length: 20 }, (_, i) => entry(ill, record([{ category: "medication", state: "present", detail: i < 10 ? "Metformin" : `Drug${"abcdefghij"[i - 10]}xyz` }])));
assert.ok(widespreadTerms(crowd).has("metformin")); assert.equal(matchContext(crowd[0], crowd[1], widespreadTerms(crowd)), null, "An exposure everyone has explains nothing");
assert.equal(widespreadTerms(crowd.slice(0, 11)).size, 0);

const parsed = parseDdxResult({ differential: [{ diagnosis: "Synthetic", evidenceFor: ["a"], evidenceAgainst: [], missingEvidence: null }], nextTest: { test: "" }, historyQuestions: "bad" });
assert.deepEqual(parsed.differential[0].evidenceAgainst, []); assert.equal(parsed.differential[0].missingEvidence, undefined);
assert.equal(parsed.nextTest, undefined); assert.equal(parsed.historyQuestions, undefined);
assert.equal(parseDdxResult({ differential: [{ diagnosis: "Older result" }] }).differential[0].evidenceFor, undefined);
console.log("Exposure record passed (unknown versus denied, coarse dates, extraction filtering, context matching guards, evidence parsing).");
