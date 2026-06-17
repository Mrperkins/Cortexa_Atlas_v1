// Offline proof for the denial-prevention engine. No DB, no network, no node_modules.
// Run:  node --experimental-strip-types server/denial/verify.denial.ts
//
// Verifies: profile-pluggable rule selection, each seed rule's trigger/suppression,
// risk scoring + banding, CDI query generation, and profile isolation.

import { reviewEncounter } from "./engine.ts";
import { listPayers } from "./payerConfig.ts";
import type { DenialEncounterInput } from "../../shared/denial.ts";

let failures = 0;
function check(name: string, cond: boolean) {
  if (cond) {
    console.log(`  ok  - ${name}`);
  } else {
    failures++;
    console.log(`  FAIL- ${name}`);
  }
}

const base = (o: Partial<DenialEncounterInput>): DenialEncounterInput => ({
  profile: "ems",
  allergyStatusDocumented: true,
  ...o,
});

const has = (a: { findings: { ruleId: string }[] }, id: string) =>
  a.findings.some((f) => f.ruleId === id);

// --- EMS rules -------------------------------------------------------------
console.log("EMS rule pack:");
const emsNoDest = reviewEncounter(base({ transported: true, transportDestination: undefined, narrativeText: "Patient bed-confined, required monitoring." }));
check("transport without destination -> critical finding", has(emsNoDest, "ems-transport-destination"));
check("missing destination drives high risk band", emsNoDest.riskBand === "high");

const emsNec = reviewEncounter(base({ transported: true, transportDestination: "General Hospital", narrativeText: "Routine transport." }));
check("transport without medical necessity -> finding", has(emsNec, "ems-transport-medical-necessity"));

const emsNecOk = reviewEncounter(base({ transported: true, transportDestination: "General Hospital", narrativeText: "Patient bed-confined and required continuous monitoring en route." }));
check("documented medical necessity suppresses finding", !has(emsNecOk, "ems-transport-medical-necessity"));

const emsTrauma = reviewEncounter(base({ chiefComplaint: "MVC", narrativeText: "Restrained driver, airbag deployed." }));
check("trauma without spinal negatives -> finding", has(emsTrauma, "ems-trauma-spinal"));
const emsTraumaOk = reviewEncounter(base({ chiefComplaint: "MVC", narrativeText: "Denies neck/back pain, no midline cervical tenderness." }));
check("spinal negatives documented suppresses finding", !has(emsTraumaOk, "ems-trauma-spinal"));

// --- Shared rules ----------------------------------------------------------
console.log("shared rules:");
const cp = reviewEncounter(base({ chiefComplaint: "Chest pain", narrativeText: "Onset 1h ago." }));
check("chest pain without ECG -> finding", has(cp, "chest-pain-ecg"));
const cpOk = reviewEncounter(base({ chiefComplaint: "Chest pain", proceduresPerformed: ["12-lead ECG"] }));
check("ECG documented suppresses finding", !has(cpOk, "chest-pain-ecg"));

const ams = reviewEncounter(base({ chiefComplaint: "Altered mental status", narrativeText: "Confused on arrival." }));
check("AMS without etiology -> specificity finding", has(ams, "ams-specificity"));
check("AMS finding generates a CDI query", ams.cdiQueries.some((q) => q.findingRuleId === "ams-specificity"));
const amsOk = reviewEncounter(base({ chiefComplaint: "Altered mental status", primaryImpression: "Metabolic encephalopathy" }));
check("committed etiology suppresses AMS finding", !has(amsOk, "ams-specificity"));

const allergy = reviewEncounter(base({ allergyStatusDocumented: false, transportDestination: "x" }));
check("undocumented allergy status -> info finding", has(allergy, "allergy-status"));

// --- Hospital rules + profile isolation ------------------------------------
console.log("hospital rule pack + isolation:");
const resp = reviewEncounter(base({ profile: "hospital", primaryImpression: "Respiratory failure" }));
check("unspecified respiratory failure -> finding", has(resp, "hosp-respiratory-failure-specificity"));
check("respiratory failure finding carries ICD-10 suggestion", resp.findings.some((f) => f.codeSuggestion?.code === "J96.01"));
const respOk = reviewEncounter(base({ profile: "hospital", primaryImpression: "Acute hypoxic respiratory failure" }));
check("specified respiratory failure suppresses finding", !has(respOk, "hosp-respiratory-failure-specificity"));

const sepsis = reviewEncounter(base({ profile: "hospital", primaryImpression: "Sepsis" }));
check("sepsis without source -> finding", has(sepsis, "hosp-sepsis-source"));
const sepsisOk = reviewEncounter(base({ profile: "hospital", primaryImpression: "Sepsis due to pneumonia with septic shock" }));
check("sepsis with source/severity suppresses finding", !has(sepsisOk, "hosp-sepsis-source"));

check("EMS-only rule does not fire on hospital profile", !has(resp, "ems-transport-destination"));
check("hospital-only rule does not fire on EMS profile", !has(emsNoDest, "hosp-sepsis-source"));

// --- Clean encounter + scoring ---------------------------------------------
console.log("clean encounter + scoring:");
const clean = reviewEncounter(base({ chiefComplaint: "Ankle sprain", transported: true, transportDestination: "General Hospital", narrativeText: "Isolated ankle injury, bed-confined, neuro intact." }));
check("low-risk chart has no findings", clean.findings.length === 0);
check("clean chart -> risk score 0", clean.riskScore === 0);
check("clean chart -> low band", clean.riskBand === "low");
check("risk score never exceeds 100", emsNoDest.riskScore <= 100);

// --- Payer-specific rule configs (#20) -------------------------------------
console.log("payer rule configs:");
const necOnly = (payerId?: string) =>
  reviewEncounter(base({ payerId, transported: true, transportDestination: "General Hospital", narrativeText: "Routine transport." }));
const baseNec = necOnly();
const maNec = necOnly("medicare-advantage-generic");
check("base payer-less review bands transport-necessity as moderate", baseNec.riskBand === "moderate");
check("Medicare Advantage config escalates it to high risk", maNec.riskBand === "high");
check("applied payer name surfaced", maNec.appliedPayer === "Medicare Advantage (generic)");
check("MA escalates the finding severity to critical", maNec.findings.some((f) => f.ruleId === "ems-transport-medical-necessity" && f.severity === "critical"));
const unknownPayer = necOnly("does-not-exist");
check("unknown payer falls back to base rules", unknownPayer.riskBand === "moderate" && unknownPayer.appliedPayer === undefined);
check("listPayers returns seed configs", listPayers().length >= 2 && listPayers().every((p) => !!p.payerId && !!p.name));

console.log(`\n${failures === 0 ? "PASS" : "FAIL"} — ${failures} failure(s)`);
process.exit(failures === 0 ? 0 : 1);
