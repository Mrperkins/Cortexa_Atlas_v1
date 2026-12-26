import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { EXPOSURE_CATEGORIES } from "../shared/exposure-record.ts";
import { rankOf, summarize } from "./eval-scoring.ts";

const { cases } = JSON.parse(readFileSync("eval/unsolved-cases.json", "utf8"));
const categories = new Set(EXPOSURE_CATEGORIES.map(([id]) => id));
assert.equal(cases.length, 50);
assert.equal(new Set(cases.map(entry => entry.pmid)).size, 50);
assert.ok(cases.filter(entry => entry.frequency === "common").length >= 10, "Common answers keep the set honest");
for (const entry of cases) {
  assert.ok(entry.doi && entry.early.length > 60, entry.id);
  assert.equal(rankOf(entry, [entry.answer]), 1, `${entry.id}: the stated answer must score`);
  assert.equal(rankOf(entry, [entry.early]), null, `${entry.id}: the early picture gives the answer away`);
  assert.equal(Boolean(entry.contextClue), Boolean(entry.contextType), entry.id);
  if (entry.contextType) assert.ok(categories.has(entry.contextType), `${entry.id}: Atlas has no field for ${entry.contextType}`);
  if (entry.contextClue && rankOf(entry, [entry.contextClue])) assert.ok(entry.clueNamesCause, `${entry.id}: clue names the cause and must be flagged`);
}
const fixture = [
  { id: "a", accept: ["alpha"], contextType: "diet", contextClue: "x", clueNamesCause: false, frequency: "rare", certainty: "confirmed" },
  { id: "b", accept: ["beta"], contextType: "water", contextClue: "x", clueNamesCause: true, frequency: "common", certainty: "probable" },
  { id: "c", accept: ["gamma"], contextType: null, contextClue: null, clueNamesCause: false, frequency: "common", certainty: "confirmed" },
];
const score = summarize(fixture, [
  { id: "a", arm: "early", diagnoses: ["x"], askedAbout: ["diet"] }, { id: "a", arm: "with_context", diagnoses: ["x", "Alpha disease"], askedAbout: [] },
  { id: "b", arm: "early", diagnoses: ["Beta"], askedAbout: [] }, { id: "b", arm: "with_context", diagnoses: [], askedAbout: [], error: true },
  { id: "c", arm: "early", diagnoses: ["x", "y", "z", "gamma"], askedAbout: [] },
]);
assert.deepEqual(score.earlyPictureOnly, { cases: 3, top1: 1, top3: 1, top5: 2 });
assert.deepEqual(score.contextEffect.indirectClues.gained, ["a"]);
assert.equal(score.contextEffect.cluesThatNameTheCause.early.cases, 0, "A failed call is not counted as a wrong answer");
assert.deepEqual(score.askedForTheClue, { cases: 2, asked: 1 });
assert.deepEqual(score.errors, ["b with_context"]);
console.log("Unsolved-case benchmark passed (50 distinct cases, no answer in the early picture, flagged clues, paired scoring).");
