// Offline proof for the DDXPlus release loader. No deps/DB/network.
// Run: node --experimental-strip-types server/seed/sources/verify.ddxplusLoader.ts

import { normalizeCase } from "../normalize.ts";
import { coerceRow, ddxplusFromRows, parseDifferential, parsePyList } from "./ddxplusLoader.ts";
import { DDXPLUS_SOURCE } from "./ddxplus.ts";

let failures = 0;
function check(name: string, cond: boolean) {
  console.log(`  ${cond ? "ok  " : "FAIL"}- ${name}`);
  if (!cond) failures++;
}

const evidencesJson = {
  E_55: { question_en: "Do you have a fever?" },
  E_77: { question_en: "Do you have a cough?" },
  E_204: { question_en: "Where is your pain located?", value_meaning: { V_89: { en: "right lower quadrant" } } },
};
const conditionsJson = {
  "Acute appendicitis": { condition_name: "Acute appendicitis", "icd10-id": "K35" },
  Gastroenteritis: { condition_name: "Gastroenteritis" },
};

console.log("python-literal parsing:");
check("single-quoted list parses", JSON.stringify(parsePyList("['E_55', 'E_77']", "x")) === '["E_55","E_77"]');
check("already-JSON list parses", JSON.stringify(parsePyList('["E_9"]', "x")) === '["E_9"]');
check("empty/nan/None -> []", parsePyList("nan", "x").length === 0 && parsePyList("[]", "x").length === 0 && parsePyList("None", "x").length === 0);
const diff = parseDifferential("[['Gastroenteritis', 0.22], ['Acute appendicitis', 0.71]]");
check("differential parsed", diff.length === 2);
check("differential sorted highest-first", diff[0][0] === "Acute appendicitis" && diff[0][1] === 0.71);

console.log("row coercion:");
const rawRow = {
  AGE: "23",
  SEX: "F",
  PATHOLOGY: "Acute appendicitis",
  INITIAL_EVIDENCE: "E_55",
  EVIDENCES: "['E_55', 'E_77', 'E_204_@_V_89']",
  DIFFERENTIAL_DIAGNOSIS: "[['Gastroenteritis', 0.22], ['Acute appendicitis', 0.71]]",
};
const p = coerceRow(rawRow);
check("AGE coerced to number", p.AGE === 23);
check("SEX normalized", p.SEX === "F");
check("EVIDENCES parsed to 3 codes", p.EVIDENCES.length === 3);
check("lowercase header variant tolerated", coerceRow({ age: "40", sex: "m", PATHOLOGY: "X", EVIDENCES: "[]", DIFFERENTIAL_DIAGNOSIS: "[]" }).AGE === 40);

console.log("end-to-end: rows -> adapter -> import case:");
const adapter = ddxplusFromRows([rawRow], evidencesJson, conditionsJson);
const seedCases = Array.from(adapter.build() as Iterable<any>);
check("one seed case produced", seedCases.length === 1);
const seed = seedCases[0];
check("presentation built from evidences", seed.presentation.startsWith("23-year-old female presenting with Do you have a fever"));
check("categorical evidence rendered in symptoms", seed.symptoms.some((s: string) => s.includes("right lower quadrant")));
check("dx = ground-truth condition name", seed.dx === "Acute appendicitis");
check("differential[0] is ground truth", seed.differential?.[0]?.status === "Ground truth");
const imp = normalizeCase(DDXPLUS_SOURCE, seed);
check(
  "normalizes to CC-BY import case",
  imp.source === "DDXPlus" && imp.sourceAuthors?.includes("CC BY") === true,
);
check("id namespaced + deterministic", imp.id === "SEED-DDXPLUS-R0");

console.log("");
if (failures === 0) console.log("ALL DDXPLUS LOADER CHECKS PASSED");
else { console.log(`${failures} CHECK(S) FAILED`); process.exit(1); }
