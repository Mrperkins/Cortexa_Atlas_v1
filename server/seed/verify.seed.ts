// Offline proof for the seed pipeline. No DB, no network, no node_modules.
// Run:  node --experimental-strip-types server/seed/verify.seed.ts
//
// Verifies: (1) license gate allows commercial + rejects NonCommercial,
//           (2) DDXPlus row -> SeedCase translation, (3) SeedCase -> ImportCase
//           mapping matches the /api/sourcer/import field shape, (4) batching.

import { assertCommercialUse, isCommercialUseOk, LicenseViolationError } from "./license.ts";
import { intoBatches, normalizeCase, seedCaseId } from "./normalize.ts";
import {
  DDXPLUS_SOURCE,
  ddxplusPatientToSeedCase,
  translateEvidence,
  type DdxplusDicts,
  type DdxplusPatient,
} from "./sources/ddxplus.ts";

let failures = 0;
function check(name: string, cond: boolean) {
  if (cond) {
    console.log(`  ok  - ${name}`);
  } else {
    failures++;
    console.log(`  FAIL- ${name}`);
  }
}

// --- 1. License gate -------------------------------------------------------
console.log("license gate:");
check("CC-BY-4.0 is commercial-OK", isCommercialUseOk("CC-BY-4.0"));
check("US-PUBLIC-DOMAIN is commercial-OK", isCommercialUseOk("US-PUBLIC-DOMAIN"));
check("CC-BY-NC-4.0 is rejected", !isCommercialUseOk("CC-BY-NC-4.0"));
check("PHYSIONET-DUA (MIMIC) is rejected", !isCommercialUseOk("PHYSIONET-DUA"));
let threw = false;
try {
  assertCommercialUse("PMC-Patients", "CC-BY-NC-SA-3.0-IGO");
} catch (e) {
  threw = e instanceof LicenseViolationError;
}
check("assertCommercialUse throws on NonCommercial source", threw);

// --- 2 + 3. DDXPlus -> SeedCase -> ImportCase ------------------------------
console.log("ddxplus transform + normalize:");
const dicts: DdxplusDicts = {
  evidences: {
    E_55: { question_en: "Do you have a fever?" },
    E_77: { question_en: "Do you have a cough?" },
    E_204: {
      question_en: "Where is your pain located?",
      value_meaning: { V_89: { en: "right lower quadrant" } },
    },
  },
  conditions: {
    PATH_APP: { condition_name: "Acute appendicitis", icd10: "K35", category: "gastrointestinal" },
    PATH_GAS: { condition_name: "Gastroenteritis", icd10: "A09" },
  },
};
const patient: DdxplusPatient = {
  AGE: 23,
  SEX: "F",
  PATHOLOGY: "PATH_APP",
  INITIAL_EVIDENCE: "E_55",
  EVIDENCES: ["E_55", "E_77", "E_204_@_V_89"],
  DIFFERENTIAL_DIAGNOSIS: [
    ["PATH_APP", 0.71],
    ["PATH_GAS", 0.22],
  ],
};

check(
  "categorical evidence translates with value meaning",
  translateEvidence("E_204_@_V_89", dicts.evidences) === "Where is your pain located: right lower quadrant",
);
check("unknown evidence degrades to raw code", translateEvidence("E_999", dicts.evidences) === "E_999");

const seed = ddxplusPatientToSeedCase(patient, dicts, 7);
check("presentation includes age/sex + lead symptom", seed.presentation.startsWith("23-year-old female presenting with Do you have a fever"));
check("dx resolves to condition name", seed.dx === "Acute appendicitis");
check("differential marks ground truth", seed.differential?.[0]?.status === "Ground truth");
check("condition category becomes a tag", seed.tags.includes("GASTROINTESTINAL"));

const imp = normalizeCase(DDXPLUS_SOURCE, seed);
check("import id is deterministic + namespaced", imp.id === seedCaseId(DDXPLUS_SOURCE, "R7"));
check("import id stable across runs", imp.id === "SEED-DDXPLUS-R7");
check("symptoms flattened to string", typeof imp.symptoms === "string" && imp.symptoms.includes("fever"));
check("synthetic case sets no pivot (no misleading CaseStudy)", imp.pivot === undefined);
check("carries source license for provenance/admission", imp.license === "CC-BY-4.0");
check("provenance carries CC-BY attribution", imp.sourceAuthors === DDXPLUS_SOURCE.attribution);
check("resolved defaults true", imp.resolved === true);

// --- 4. Batching -----------------------------------------------------------
console.log("batching:");
const many = Array.from({ length: 123 }, (_, i) => i);
const batches = intoBatches(many, 50);
check("123 items -> 3 batches", batches.length === 3);
check("no batch exceeds limit", batches.every((b) => b.length <= 50));
check("last batch holds remainder", batches[2].length === 23);

console.log("");
if (failures === 0) {
  console.log("ALL SEED CHECKS PASSED");
} else {
  console.log(`${failures} CHECK(S) FAILED`);
  process.exit(1);
}
