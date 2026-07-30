// Offline proof for the synthetic demo seed. No network/DB.
// Run: node --experimental-strip-types server/seed/sources/verify.demoCases.ts

import { normalizeCase } from "../normalize.ts";
import { isCommercialUseOk } from "../license.ts";
import { DEMO_SOURCE, demoAdapter } from "./demoCases.ts";

let failures = 0;
const check = (name: string, cond: boolean) => { console.log(`  ${cond ? "ok  " : "FAIL"}- ${name}`); if (!cond) failures++; };

const cases = [];
for await (const seedCase of demoAdapter().build()) {
  cases.push(seedCase);
}
check("demo corpus is non-empty", cases.length >= 10);
check("source license is commercial-OK (CC0)", isCommercialUseOk(DEMO_SOURCE.license));

const imported = cases.map((c) => normalizeCase(DEMO_SOURCE, c));
check("all normalize and carry CC0 license", imported.every((c) => c.license === "CC0-1.0"));
check("ids are deterministic + namespaced", imported.every((c) => c.id.startsWith("SEED-CORTEXAD-")));
check("ids are unique", new Set(imported.map((c) => c.id)).size === imported.length);
check("resolved cases set a pivot (mints CaseStudy + matchable)", imported.every((c) => c.resolved && typeof c.pivot === "string" && c.pivot.length > 0));
check("every case has a diagnosis", imported.every((c) => typeof c.dx === "string" && c.dx.length > 0));
check("tagged SYNTHETIC/DEMO", imported.every((c) => c.tags.includes("SYNTHETIC") && c.tags.includes("DEMO")));
check("symptoms flattened to a non-empty string", imported.every((c) => typeof c.symptoms === "string" && c.symptoms.length > 0));

console.log("");
if (failures === 0) console.log("ALL DEMO-SEED CHECKS PASSED");
else { console.log(`${failures} CHECK(S) FAILED`); process.exit(1); }
