// Offline proof for denial analytics + RFI packaging. No DB/network.
// Run: node --experimental-strip-types server/denial/verify.denialAnalytics.ts

import { reviewEncounter } from "./engine.ts";
import { summarizeAssessments, buildDocumentationPackage, DEFAULT_PER_CLAIM_REWORK } from "./analytics.ts";
import type { DenialEncounterInput } from "../../shared/denial.ts";

let failures = 0;
const check = (name: string, cond: boolean) => {
  console.log(`  ${cond ? "ok  " : "FAIL"}- ${name}`);
  if (!cond) failures++;
};

const enc = (o: Partial<DenialEncounterInput>): DenialEncounterInput => ({ profile: "ems", allergyStatusDocumented: true, ...o });

// A spread of encounters: one clean, one moderate, one critical (missing destination).
const assessments = [
  reviewEncounter(enc({ chiefComplaint: "Ankle sprain", transported: true, transportDestination: "Gen", narrativeText: "Isolated injury, bed-confined." })),
  reviewEncounter(enc({ chiefComplaint: "Chest pain", narrativeText: "Onset 1h." })),
  reviewEncounter(enc({ transported: true, transportDestination: undefined, narrativeText: "Transported." })),
];

console.log("RCM summary:");
const sum = summarizeAssessments(assessments);
check("counts all encounters", sum.totalEncounters === 3);
check("risk bands sum to total", sum.byRiskBand.low + sum.byRiskBand.moderate + sum.byRiskBand.high === 3);
check("at least one high-risk (missing destination)", sum.highRiskCount >= 1);
check("top findings ranked", Array.isArray(sum.topFindings) && sum.topFindings.length > 0);
check("estimated rework = high-risk x per-claim cost", sum.estimatedReworkCost === sum.highRiskCount * DEFAULT_PER_CLAIM_REWORK);
check("custom per-claim cost respected", summarizeAssessments(assessments, 40).estimatedReworkCost === sum.highRiskCount * 40);
check("empty batch is safe", summarizeAssessments([]).averageRiskScore === 0);

console.log("RFI documentation package:");
const input = enc({ profile: "hospital", primaryImpression: "Sepsis", payerId: "commercial-generic" });
const pkg = buildDocumentationPackage(input, reviewEncounter(input));
check("package carries risk band + score", !!pkg.riskBand && typeof pkg.riskScore === "number");
check("package summary mentions the payer", pkg.summary.includes("Commercial"));
check("package summary lists the sepsis gap", /sepsis/i.test(pkg.summary));
check("package exposes structured gaps", pkg.gaps.length >= 1);

console.log(`\n${failures === 0 ? "PASS" : "FAIL"} — ${failures} failure(s)`);
process.exit(failures === 0 ? 0 : 1);
